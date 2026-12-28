import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { incrementSystemSpecVersion } from "./system-spec-version-registry.server";
import { buildProjectIntent, capUp, stripDot } from "./ui-intent-composer.server";

export type NexoraImage = {
  url: string;
  description: string;
  category: string;
  tags: string[];
  style?: string;
};

const curations: Record<string, NexoraImage[]> = {
  barbearia: [
    {
      url: "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=1200&q=80&auto=format&fit=crop",
      description: "Corte de cabelo masculino clássico em barbearia moderna",
      category: "Cortes",
      tags: ["Clássico", "Masculino", "Estilo"],
    },
    {
      url: "https://images.unsplash.com/photo-1599351431202-1e0f0137899a?w=1200&q=80&auto=format&fit=crop",
      description: "Barbeiro profissional trabalhando com navalha",
      category: "Serviços",
      tags: ["Barba", "Navalha", "Profissional"],
    },
    {
      url: "https://images.unsplash.com/photo-1585747860715-2ba37e788b70?w=1200&q=80&auto=format&fit=crop",
      description: "Ambiente interno de barbearia industrial vintage",
      category: "Ambiente",
      tags: ["Industrial", "Vintage", "Decoração"],
    },
    {
      url: "https://images.unsplash.com/photo-1621605815971-fbc98d665033?w=1200&q=80&auto=format&fit=crop",
      description: "Equipamentos de barbearia profissionais sobre bancada",
      category: "Equipamentos",
      tags: ["Tesouras", "Máquinas", "Ferramentas"],
    },
  ],
  clinica: [
    {
      url: "https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=1200&q=80&auto=format&fit=crop",
      description: "Consultório médico moderno e iluminado",
      category: "Ambiente",
      tags: ["Médico", "Limpo", "Saúde"],
    },
    {
      url: "https://images.unsplash.com/photo-1606811971618-4486d14f3f99?w=1200&q=80&auto=format&fit=crop",
      description: "Dentista realizando procedimento com tecnologia de ponta",
      category: "Serviços",
      tags: ["Odontologia", "Tecnologia", "Paciente"],
    },
    {
      url: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?w=1200&q=80&auto=format&fit=crop",
      description: "Recepção de clínica estética premium",
      category: "Ambiente",
      tags: ["Estética", "Recepção", "Premium"],
    },
  ],
  saas: [
    {
      url: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1200&q=80&auto=format&fit=crop",
      description: "Dashboard de análise de dados complexos",
      category: "Interface",
      tags: ["Dados", "Analytics", "Tech"],
    },
    {
      url: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=1200&q=80&auto=format&fit=crop",
      description: "Equipe de tecnologia trabalhando em software",
      category: "Equipe",
      tags: ["Software", "Trabalho", "Time"],
    },
    {
      url: "https://images.unsplash.com/photo-1551434678-e076c223a692?w=1200&q=80&auto=format&fit=crop",
      description: "Código de programação em tela de alta resolução",
      category: "Código",
      tags: ["Desenvolvimento", "Engenharia", "Inovação"],
    },
  ],
};

export const getIntelligentSuggestions = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), limit: z.number().int().min(1).max(200).optional() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { loadMasterDocument } = await import("./master-document.server");
    const { pickBankImages, MEDIA_BANK_NICHE_COUNT } = await import("./media-bank.server");

    const md = await loadMasterDocument(supabaseAdmin as never, data.projectId);
    const niche = md?.document?.identity?.niche || "business";
    const prompt = md?.document?.meta?.sourcePrompt || "";
    const limit = data.limit ?? 60;

    const { niche: bankNiche, images } = await pickBankImages({
      niche,
      prompt,
      seed: data.projectId,
      limit,
    });

    const suggestions: NexoraImage[] = images.map((img) => ({
      url: img.url,
      description: img.description,
      category: img.category,
      tags: img.tags,
    }));

    // Curadoria histórica entra primeiro quando existir para o nicho.
    const curated = curations[(bankNiche || niche).toLowerCase()] ?? [];
    const seen = new Set(suggestions.map((s) => s.url));
    const merged = [...curated.filter((c) => !seen.has(c.url)), ...suggestions].slice(0, limit);

    return {
      niche: bankNiche || niche,
      suggestions: merged,
      audit: {
        timestamp: new Date().toISOString(),
        nicheDetected: bankNiche || niche,
        uniqueCount: merged.length,
        bankSize: images.length,
        bankNiches: MEDIA_BANK_NICHE_COUNT,
        status: bankNiche ? "SUCCESS_NICHE_MATCH" : "SUCCESS_FALLBACK_MIXED",
      },
    };
  });


export const addImageAsSection = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({
      projectId: z.string().uuid(),
      imageUrl: z.string().min(1),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { loadMasterDocument } = await import("./master-document.server");
    const { buildProjectIntent, heroCopy, ctaCopy, capUp, stripDot } = await import("./ui-intent-composer.server");

    // 1. CARREGAMENTO DOS DADOS DO PROJETO
    const mdRow = await loadMasterDocument(supabaseAdmin as never, data.projectId);
    if (!mdRow) throw new Error("MASTER_DOCUMENT_MISSING");

    const { data: specRow } = await supabaseAdmin
      .from("system_specs")
      .select("manifest, system_type, version")
      .eq("project_id", data.projectId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!specRow) throw new Error("SYSTEM_SPEC_MISSING");

    // 2. EXTRAÇÃO DA INTENÇÃO E GERAÇÃO DE CÓPIA LOCAL
    const manifest = (specRow.manifest || {}) as any;
    const intent = buildProjectIntent({ ...manifest, masterDocument: mdRow.document });
    if (!intent) throw new Error("INTENT_DERIVATION_FAILED");

    const isSaaS = /saas|tech|software|plataforma|app/i.test(`${intent.niche} ${intent.business}`);
    const kind = isSaaS ? "features" : "benefits";
    const hero = heroCopy(intent);
    const cta = ctaCopy(intent);

    // 3. CRIAÇÃO DO NOVO BLOCO DE SEÇÃO
    const newBlock: any = {
      kind,
      title: capUp(stripDot(intent.goal || "Solução Inteligente")),
      props: {
        subtitle: intent.description || hero.sub || "Inovação integrada à sua operação.",
        image: data.imageUrl,
        primaryCta: { label: cta.primary || "Saiba mais", href: "#" },
        meta: {
          origin: "intelligent_media_library_v2",
          trace: { 
            method: "direct_materialization",
            timestamp: new Date().toISOString()
          }
        }
      }
    };

    // 4. ATUALIZAÇÃO DO MANIFESTO (CÉREBRO)
    const pages = manifest.blueprint?.pages || [];
    let homePage = pages.find((p: any) => p.slug === "index" || p.slug === "home" || p.type === "landing" || p.slug === "");
    
    if (homePage) {
      homePage.sections = homePage.sections || [];
      homePage.sections.push(newBlock);
      
      await supabaseAdmin.from("system_specs").insert({
        project_id: data.projectId,
        user_id: context.userId,
        system_type: specRow.system_type || "saas",
        manifest,
        version: (specRow.version || 0) + 1,
        intention: { source: "media_library", action: "add_section_direct" } as any
      });

      // B6.1 — Runtime Cache Invalidation Authority.
      // Sempre que a spec muda via media library, forçamos a invalidação real do cache.
      const { invalidateBusinessRuntimeCache } = await import("./business-runtime-factory.server");
      await invalidateBusinessRuntimeCache(data.projectId, data.projectId);
    }


    // 5. MATERIALIZAÇÃO DIRETA NO BANCO (EDITOR/PREVIEW)
    const { data: builderPage } = await supabaseAdmin
      .from("builder_pages")
      .select("id")
      .eq("project_id", data.projectId)
      .eq("slug", homePage?.slug || "index")
      .maybeSingle();

    if (!builderPage) throw new Error("BUILDER_PAGE_NOT_FOUND");

    const { data: lastComp } = await supabaseAdmin
      .from("page_components")
      .select("order_index")
      .eq("page_id", builderPage.id)
      .order("order_index", { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextOrder = (lastComp?.order_index ?? 0) + 1;

    await supabaseAdmin.from("page_components").insert({
      page_id: builderPage.id,
      user_id: context.userId,
      type: kind,
      content: newBlock.props as any,
      styles: {} as any,
      order_index: nextOrder,
      meta: newBlock.props.meta as any
    } as any);

    return { success: true };
  });

/**
 * FUNDOS — aplica um fundo cinematográfico no hero do projeto.
 * A imagem vem do catálogo; as palavras continuam vindo do prompt do usuário.
 */
export const applyHeroBackground = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({
      projectId: z.string().uuid(),
      backgroundId: z.string().min(1),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { findHeroBackground } = await import("./hero-backgrounds");

    const bg = findHeroBackground(data.backgroundId);
    if (!bg) throw new Error("BACKGROUND_NOT_FOUND");

    const { data: specRow } = await supabaseAdmin
      .from("system_specs")
      .select("manifest, system_type, version")
      .eq("project_id", data.projectId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!specRow) throw new Error("SYSTEM_SPEC_MISSING");

    const manifest = (specRow.manifest || {}) as any;
    const pages = manifest.blueprint?.pages || [];
    const homePage = pages.find((p: any) => p.slug === "index" || p.slug === "home" || p.type === "landing" || p.slug === "");
    const hero = (homePage?.sections || []).find((s: any) => s.kind === "hero");
    if (!hero) throw new Error("HERO_SECTION_NOT_FOUND");

    hero.props = {
      ...(hero.props || {}),
      backgroundImage: bg.url,
      backgroundOverlay: bg.overlay,
      backgroundTextSide: bg.textSide,
    };

    await supabaseAdmin.from("system_specs").insert({
      project_id: data.projectId,
      user_id: context.userId,
      system_type: specRow.system_type || "website",
      manifest,
      version: (specRow.version || 0) + 1,
      intention: { source: "media_library", action: "apply_hero_background", backgroundId: bg.id } as any,
    });

    const { invalidateBusinessRuntimeCache } = await import("./business-runtime-factory.server");
    await invalidateBusinessRuntimeCache(data.projectId, data.projectId);

    // Materializa no editor/preview (page_components do hero).
    const { data: builderPage } = await supabaseAdmin
      .from("builder_pages")
      .select("id")
      .eq("project_id", data.projectId)
      .eq("slug", homePage?.slug || "index")
      .maybeSingle();

    if (builderPage) {
      const { data: heroComp } = await supabaseAdmin
        .from("page_components")
        .select("id, content")
        .eq("page_id", builderPage.id)
        .eq("type", "hero")
        .order("order_index", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (heroComp) {
        await supabaseAdmin
          .from("page_components")
          .update({
            content: {
              ...((heroComp.content || {}) as any),
              backgroundImage: bg.url,
              backgroundOverlay: bg.overlay,
              backgroundTextSide: bg.textSide,
            } as any,
          })
          .eq("id", heroComp.id);
      }
    }

    return { success: true, url: bg.url };
  });

export const replaceProjectImages = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({
      projectId: z.string().uuid(),
      oldUrl: z.string().optional(),
      newUrl: z.string().min(1),
      mode: z.enum(["all", "section"]).default("all"),
      sectionId: z.string().optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    
    const { data: project, error: projErr } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id, user_id")
      .eq("id", data.projectId)
      .single();

    if (projErr || !project || project.user_id !== context.userId) {
      throw new Error("Projeto não encontrado ou acesso negado");
    }

    const { data: version, error: verErr } = await supabaseAdmin
      .from("ai_builder_versions")
      .select("id, html, version_number")
      .eq("project_id", data.projectId)
      .order("version_number", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (verErr) throw new Error(`Erro ao buscar versão: ${verErr.message}`);
    if (!version) throw new Error("Nenhuma versão encontrada para este projeto.");

    let newHtml = version.html;
    if (data.mode === "all" || !data.sectionId) {
      if (data.oldUrl) {
        newHtml = newHtml.split(data.oldUrl).join(data.newUrl);
      } else {
        const imgRegex = /<img[^>]+src="([^">]+)"/g;
        const match = imgRegex.exec(newHtml);
        if (match && match[1]) {
           newHtml = newHtml.split(match[1]).join(data.newUrl);
        }
      }
    }

    const { error: insErr } = await supabaseAdmin
      .from("ai_builder_versions")
      .insert({
        project_id: data.projectId,
        html: newHtml,
        version_number: (version.version_number || 0) + 1,
        user_id: context.userId,
      });

    if (insErr) throw insErr;
    return { success: true };
  });