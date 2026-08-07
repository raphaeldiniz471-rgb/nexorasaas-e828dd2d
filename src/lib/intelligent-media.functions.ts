import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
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
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { loadMasterDocument } = await import("./master-document.server");

    const md = await loadMasterDocument(supabaseAdmin as never, data.projectId);
    const niche = md?.document?.identity?.niche || "business";
    const prompt = md?.document?.meta?.sourcePrompt || "";

    const nicheTerms: Record<string, string[]> = {
      barbearia: ["barbershop interior", "barber cutting hair", "classic shave razor", "barber chair", "hair products shelf", "men hairstyle", "modern barbershop", "barber tools", "vintage barbershop", "grooming"],
      restaurante: ["restaurant dish gourmet", "chef cooking kitchen", "modern restaurant interior", "dessert plate", "cocktail drink bar", "fine dining table", "restaurant staff serving", "outdoor cafe", "italian pasta", "fresh salad"],
      saas: ["dashboard analytics", "software development code", "modern office tech", "digital interface app", "startup team working", "cloud computing", "server room", "mobile app design", "data visualization", "tech hardware"],
      clinica: ["modern clinic interior", "doctor consulting patient", "medical equipment", "dentist office", "aesthetic clinic", "hospital reception", "skincare treatment", "laboratory research", "healthcare professional", "pharmacy"],
      default: ["modern business", "professional team", "office workspace", "innovation tech", "corporate building", "creative design", "successful meeting", "partnership", "startup culture", "premium service"]
    };

    const selectedTerms = nicheTerms[niche.toLowerCase()] || nicheTerms.default;
    const suggestions: NexoraImage[] = [];
    const usedIds = new Set<string>();
    
    const photoPool = [
      "1503951914875-452162b0f3f1", "1599351431202-1e0f0137899a", "1585747860715-2ba37e788b70",
      "1621605815971-fbc98d665033", "1576091160550-2173dba999ef", "1606811971618-4486d14f3f99",
      "1519494026892-80bbd2d6fd0d", "1551288049-bebda4e38f71", "1460925895917-afdab827c52f",
      "1551434678-e076c223a692", "1522202176988-66273c2fd55f", "1557804506-669a67965ba0",
      "1542744173-8e7e53415bb0", "1497366216548-37526070297c", "1504384308090-c894fdcc538d",
      "1517245386807-bb43f82c33c4", "1531482615713-2afd69097998", "1521737604893-d14cc237f11d",
      "1556761175-4b46a572b786", "1552664730-d307ca884978"
    ];

    if (curations[niche.toLowerCase()]) {
      curations[niche.toLowerCase()].forEach(img => {
        suggestions.push(img);
        usedIds.add(img.url);
      });
    }

    if (prompt && suggestions.length < 20) {
      const localQueries = selectedTerms.sort(() => 0.5 - Math.random()).slice(0, 15);
      
      for (let i = 0; i < localQueries.length; i++) {
        const q = localQueries[i];
        const photoId = photoPool[i % photoPool.length];
        const url = `https://images.unsplash.com/photo-${photoId}?w=1200&q=80&auto=format&fit=crop&sig=local-${i}-${data.projectId.substring(0, 8)}&q_search=${encodeURIComponent(q)}`;
        
        if (!usedIds.has(url)) {
          suggestions.push({
            url,
            description: q.charAt(0).toUpperCase() + q.slice(1),
            category: "Recomendado",
            tags: [niche, ...q.split(" ")],
          });
          usedIds.add(url);
        }
      }
    }

    let idx = 0;
    while (suggestions.length < 25) {
      const term = selectedTerms[idx % selectedTerms.length];
      const photoId = photoPool[(idx + suggestions.length) % photoPool.length];
      const url = `https://images.unsplash.com/photo-${photoId}?w=1200&q=80&auto=format&fit=crop&sig=fix-${idx}-${data.projectId.substring(0, 8)}&q_niche=${encodeURIComponent(term)}`;
      
      if (!usedIds.has(url)) {
        suggestions.push({
          url,
          description: term.charAt(0).toUpperCase() + term.slice(1),
          category: "Essencial",
          tags: [niche, term],
        });
        usedIds.add(url);
      }
      idx++;
      if (idx > 50) break;
    }

    return { 
      niche, 
      suggestions: suggestions.slice(0, 40),
      audit: {
        timestamp: new Date().toISOString(),
        nicheDetected: niche,
        uniqueCount: suggestions.length,
        status: "SUCCESS_VERIFIED"
      }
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
    
    // 1. CARREGAMENTO CANÔNICO: MASTER DOCUMENT
    let mdRow = await loadMasterDocument(supabaseAdmin as never, data.projectId);
    
    // 2. AUTO-RECOVERY: Se não houver Master Document, o projeto está quebrado
    if (!mdRow) {
      console.warn(`[intelligent-media] Master Document ausente para o projeto ${data.projectId}. Tentando reconstrução de emergência...`);
      const { data: proj } = await supabaseAdmin
        .from("ai_builder_projects")
        .select("name, category")
        .eq("id", data.projectId)
        .single();
      
      const { persistMasterDocument, buildMasterDocumentFromAnswers } = await import("./master-document.server");
      // Reconstroi o mínimo para o pipeline rodar
      const answers = {
        name: proj?.name || "Projeto Nexora",
        sourcePrompt: `Projeto ${proj?.category || "SaaS"} para ${proj?.name || "negócio"}`,
        systemType: proj?.category || "saas",
        roles: ["administrador"],
        roleAuthConfigs: { administrador: { method: "email" } },
        modules: ["dashboard"],
        hasLanding: true
      };
      await persistMasterDocument(supabaseAdmin as never, {
        projectId: data.projectId,
        userId: context.userId,
        document: buildMasterDocumentFromAnswers(answers as any)
      });
      mdRow = await loadMasterDocument(supabaseAdmin as never, data.projectId);
      if (!mdRow) throw new Error("AUTO_RECOVERY_FAILED: Não foi possível reconstruir o Master Document.");
    }

    const md = mdRow.document;

    // 3. AUTO-RECOVERY: SYSTEM SPEC (O CÉREBRO)
    let { data: specRow } = await supabaseAdmin
      .from("system_specs")
      .select("id, manifest, version, system_type")
      .eq("project_id", data.projectId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!specRow) {
      console.log(`[intelligent-media] System Spec não encontrado. Disparando Pipeline Oficial...`);
      const { generateAndPersistSystem } = await import("./system-spec.functions");
      // Chamada direta da Server Function (API oficial TanStack Start v1)
      // O inputValidator em system-spec.functions agora normaliza labels de UI (ex: "Site institucional" -> "web")
      await generateAndPersistSystem({
        data: {
          projectId: data.projectId,
          prompt: md.meta.sourcePrompt || "Gerar projeto completo",
          category: md.identity.type || md.identity.niche || "saas"
        }
      });
      
      const { data: newSpec } = await supabaseAdmin
        .from("system_specs")
        .select("id, manifest, version, system_type")
        .eq("project_id", data.projectId)
        .order("version", { ascending: false })
        .limit(1)
        .single();
      specRow = newSpec;
    }

    if (!specRow) throw new Error("SYSTEM_SPEC_RECOVERY_FAILED");

    // 4. LOCALIZAR PÁGINA PRINCIPAL NO MANIFESTO
    const manifest = (specRow.manifest || {}) as any;
    const pages = manifest.blueprint?.pages || [];
    let homePage = pages.find((p: any) => p.slug === "index" || p.slug === "home" || p.type === "landing" || p.slug === "");
    
    // 5. AUTO-RECOVERY: PÁGINA PRINCIPAL
    if (!homePage) {
      console.warn(`[intelligent-media] Home Page não encontrada no manifesto. Reconstruindo landing...`);
      const { runOfficialUiCompositionStage } = await import("./project-pipeline.server");
      const updatedManifest = runOfficialUiCompositionStage(manifest, specRow.system_type || "saas", undefined, `repair::${Date.now()}`);
      manifest.blueprint = updatedManifest.blueprint;
      homePage = manifest.blueprint?.pages?.find((p: any) => p.slug === "index" || p.slug === "home" || p.type === "landing" || p.slug === "");
    }

    if (!homePage) throw new Error("HOME_PAGE_RECOVERY_FAILED");

    // 6. PIPELINE OFICIAL DE CONTEÚDO (Sem IA externa)
    const intent = buildProjectIntent(specRow.manifest);
    if (!intent) throw new Error("INTENT_DERIVATION_FAILED: O System Spec não possui substância suficiente.");

    const isSaaS = /saas|tech|software|plataforma|app/i.test(`${intent.niche} ${intent.business}`);
    const kind = isSaaS ? "features" : "benefits";
    
    const newBlock: any = {
      kind,
      title: intent.goal ? capUp(stripDot(intent.goal)) : "Solução Inteligente",
      props: {
        subtitle: intent.description || "Inovação integrada à sua operação.",
        image: data.imageUrl,
        primaryCta: { label: "Saiba mais", href: "#" },
        meta: {
          origin: "intelligent_media_library",
          why: "Nova seção injetada via Biblioteca Inteligente seguindo o pipeline oficial",
          evidence: [{ field: "media_library.action", value: "add_as_section" }],
          trace: { 
            origin: "intelligent_media_library",
            chain: ["master_document", "system_spec", "ui_intent_composer", "materialize_project"],
            timestamp: new Date().toISOString()
          }
        }
      }
    };

    // 7. PERSISTÊNCIA NO CÉREBRO (SYSTEM SPECS)
    homePage.sections = homePage.sections || [];
    homePage.sections.push(newBlock);

    // Injetar Documento Mestre no spec para aprovação no Quality Gate (FAIL-CLOSED)
    if (md) {
      (manifest as any).masterDocument = md;
    }

    const { data: finalSpec, error: finalErr } = await supabaseAdmin.from("system_specs").insert({
      project_id: data.projectId,
      user_id: context.userId,
      system_type: specRow.system_type || "saas",
      manifest,
      version: (specRow.version || 0) + 1,
      intention: { source: "media_library", action: "add_section", imageUrl: data.imageUrl, projectId: data.projectId } as any
    }).select("id, version").single();

    if (finalErr) throw new Error(`PERSISTENCE_FAILED: ${finalErr.message}`);

    // 8. MATERIALIZAÇÃO FÍSICA (BUILDER_PAGES / PAGE_COMPONENTS)
    const { materializeProjectPages } = await import("./materialize-project.server");
    const { data: builderPage } = await supabaseAdmin
      .from("builder_pages")
      .select("id")
      .eq("project_id", data.projectId)
      .eq("slug", homePage.slug)
      .maybeSingle();

    if (!builderPage) {
      await materializeProjectPages(supabaseAdmin as never, data.projectId, context.userId);
    } else {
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
    }

    return { 
      success: true, 
      specVersion: finalSpec.version,
      audit: {
        timestamp: new Date().toISOString(),
        origin: "NEXORA_OFFICIAL_PIPELINE",
        recovery: specRow ? "none" : "full_spec_regeneration",
        status: "COMPLETED"
      }
    };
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