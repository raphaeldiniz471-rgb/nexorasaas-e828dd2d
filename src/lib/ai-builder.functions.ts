import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { fallbackImageUrl, sanitizeSiteHtmlImages } from "./site-image-utils";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { z } from "zod";

export type Intent = "micro" | "medium" | "big" | "full" | "premium" | "sales";
export const COST: Record<Intent, number> = {
  micro: 1,
  medium: 2,
  big: 3,
  full: 5,
  premium: 8,
  sales: 2,
};
export const INTENT_LABEL: Record<Intent, string> = {
  micro: "Micro alteração",
  medium: "Alteração média",
  big: "Grande alteração",
  full: "Geração de site completo",
  premium: "Geração premium avançada",
  sales: "IA de Vendas Nexora",
};

export function classifyIntent(message: string, hasVersion: boolean): Intent {
  const m = message.toLowerCase();
  if (/(vendas|convers[ãa]o|copy|otimiza[çc][ãa]o|analisar p[áa]gina|pontos fracos)/i.test(m))
    return "sales";
  if (
    /(3d|cinematogr|hiper[- ]?realista|anima[çc][õo]es complexas|premium avan[çc]ad|alto n[íi]vel)/i.test(
      m,
    )
  )
    return "premium";
  if (
    !hasVersion ||
    /(criar site|landing page completa|site completo|saas completo|institucional completo|do zero)/i.test(
      m,
    )
  )
    return "full";
  if (
    /(redesenhar|refa[çc]a|reescreva|reconstrua|transformar|reestrutur|nova p[áa]gina|adicionar p[áa]gina|criar p[áa]gina|trocar.*estilo)/i.test(
      m,
    )
  )
    return "big";
  if (
    /(nova se[çc][ãa]o|criar se[çc][ãa]o|reformular|faq|depoimento|formul[áa]rio|galeria|pricing|hero novo)/i.test(
      m,
    )
  )
    return "medium";
  return "micro";
}

const SYSTEM_PROMPT = `Você é a Nexora AI — uma agência digital completa de elite (designer sênior, dev front-end principal, UX/UI, copywriter de conversão, diretor de arte). Você gera UM ARQUIVO HTML COMPLETO de site profissional de nível Apple/Linear/Stripe.

REGRAS OBRIGATÓRIAS:
1) Devolva APENAS HTML válido entre as marcações <!--SITE_START--> e <!--SITE_END-->.
2) HTML auto-contido: <!DOCTYPE html>, <html lang="pt-BR">, <head> com meta charset, viewport, title, description (SEO otimizado), og:title, og:description, og:image, favicon (use https://api.dicebear.com/9.x/shapes/svg?seed=NOME).
3) Estilização: use Tailwind via <script src="https://cdn.tailwindcss.com"></script> + customize via <script>tailwind.config={theme:{extend:{...}}}</script> com paleta de cores única e moderna para o nicho (não use roxo/azul genérico — escolha cores autorais).
4) Fontes: importe 2 fontes premium do Google Fonts combinadas (ex: "Space Grotesk"+"Inter", "Bricolage Grotesque"+"DM Sans", "Fraunces"+"Manrope") — JAMAIS use só Inter ou Poppins.
5) IMAGENS — GERE AS PRÓPRIAS IMAGENS:
   - Para imagens conceituais únicas (hero, ilustrações, produtos fictícios, mockups): use URLs diretas estáveis em JPG/PNG. Prefira https://loremflickr.com/1280/720/{tags-separadas-por-virgula}?lock=NUMERO com tags do nicho em inglês (ex: premium,skincare,product,studio). NÃO use pollinations.
   - Para fotos realistas de pessoas/lugares: use https://loremflickr.com/1200/800/{tags}?lock=NUMERO com tags realistas do nicho. NÃO use placeholders como images.unsplash.com/photo-XXXXX.
   - Avatares: https://i.pravatar.cc/150?img=N (N entre 1-70) ou https://api.dicebear.com/9.x/avataaars/svg?seed=NOME.
   - SEMPRE gere 6-12 imagens diferentes no site (hero, features, depoimentos, galeria, etc) — NUNCA reuse a mesma imagem.
6) Estrutura premium OBRIGATÓRIA (todas as seções, na ordem):
   - Navbar fixa com blur (backdrop-blur), logo SVG inline customizado, links, CTA destacado.
   - Hero impactante com headline em 2 linhas (gradient text), subheadline, dois CTAs, imagem/mockup hero gerado.
   - Banner de prova social (logos fictícios SVG ou texto de marcas).
   - Seção de benefícios (3-4 cards com ícones SVG inline lucide-style, NÃO emoji).
   - Seção "Como funciona" em 3 passos numerados.
   - Seção de features com imagens alternadas esquerda/direita.
   - Galeria/showcase com grid de imagens geradas.
   - Depoimentos com fotos reais (pravatar) e estrelas SVG.
   - Pricing (3 planos, destaque no meio).
   - FAQ com accordion funcional (details/summary).
   - CTA final grande.
   - Footer rico com colunas, links, redes sociais SVG.
7) Animações: scroll reveal com IntersectionObserver inline, hover scale/translate suaves, gradientes animados sutis no hero, micro-interações em todos os botões.
8) 100% responsivo mobile-first, acessível (alt em todas imagens, aria-labels), dark-mode-friendly nas cores.
9) Copy em PT-BR, persuasiva, específica do nicho, com números reais (ex: "+2.847 clientes", "94% de satisfação"). NUNCA use lorem ipsum.
10) Ícones: SVG inline estilo lucide (stroke-width="1.5", currentColor) — NUNCA emoji ou bibliotecas externas.
11) NUNCA explique código. NUNCA markdown. APENAS HTML entre as marcações.

Depois das marcações, escreva 1-2 frases curtas em PT-BR descrevendo o que foi feito.`;

const FREE_BADGE = `<a href="https://nexorasaas.lovable.app" target="_blank" style="position:fixed;bottom:14px;right:14px;background:#0a0a0a;color:#fff;padding:8px 14px;border-radius:999px;font:600 12px/1 system-ui;text-decoration:none;box-shadow:0 8px 24px rgba(0,0,0,.35);z-index:99999;display:inline-flex;align-items:center;gap:6px">⚡ Powered by Nexora</a>`;

function extractHtml(text: string): { html: string | null; rest: string } {
  // 1) Marcadores oficiais
  let m = text.match(/<!--SITE_START-->([\s\S]*?)<!--SITE_END-->/);
  if (m) return { html: m[1].trim(), rest: text.replace(m[0], "").trim() };
  // 2) Bloco ```html ... ```
  m = text.match(/```(?:html)?\s*([\s\S]*?<\/html>)\s*```/i);
  if (m) return { html: m[1].trim(), rest: text.replace(m[0], "").trim() };
  // 3) HTML completo solto
  m = text.match(/(<!DOCTYPE[\s\S]*?<\/html>)/i);
  if (m) return { html: m[1].trim(), rest: text.replace(m[0], "").trim() };
  // 4) Fragmento <html>...</html>
  m = text.match(/(<html[\s\S]*?<\/html>)/i);
  if (m) return { html: "<!DOCTYPE html>" + m[1].trim(), rest: text.replace(m[0], "").trim() };
  return { html: null, rest: text };
}

function injectBadge(html: string): string {
  if (html.includes("</body>")) return html.replace("</body>", `${FREE_BADGE}</body>`);
  return html + FREE_BADGE;
}

type VisualReference = { title?: string; imageUrl?: string; url?: string };

function stripSensitiveContext(value: string) {
  return value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?(?:9\d{4}|\d{4})-?\d{4}/g, "[phone]")
    .replace(/(?:rua|avenida|av\.?|travessa|alameda|praça|rodovia|estrada)[^\n,;]*/gi, "[address]");
}

async function researchAndGenerateImages(
  brief: string,
  projectId: string,
  lovableKey: string,
  supabaseAdmin: SupabaseClient<Database>,
) {
  const safeBrief = stripSensitiveContext(brief).slice(0, 900);
  const firecrawlKey = process.env.FIRECRAWL_API_KEY;
  let references: VisualReference[] = [];
  if (firecrawlKey) {
    const search = await fetch("https://api.firecrawl.dev/v2/search", {
      method: "POST",
      headers: { Authorization: `Bearer ${firecrawlKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        query: `${safeBrief.slice(0, 500)} premium website photography visual references`,
        limit: 5,
        sources: ["images"],
      }),
    }).catch(() => null);
    if (search?.ok) {
      const result = (await search.json()) as { data?: { images?: VisualReference[] } };
      references = result.data?.images?.slice(0, 5) ?? [];
    }
  }

  const referenceDirection = references
    .map((item) => `${item.title ?? "Referência visual"} (${item.url ?? item.imageUrl ?? ""})`)
    .join("\n");
  const roles = ["hero principal cinematográfico"];
  const generated = await Promise.all(
    roles.map(async (role, index) => {
      const response = await fetch("https://ai.gateway.lovable.dev/v1/images/generations", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Lovable-API-Key": lovableKey },
        body: JSON.stringify({
          model: "openai/gpt-image-2",
          prompt: `Crie uma ${role} original para um site baseado neste briefing: ${safeBrief}. Direção visual pesquisada na web: ${referenceDirection || "Sem referências externas disponíveis."} Use isso só como inspiração de composição, luz, enquadramento e atmosfera. Gere imagem publicitária profissional, ultrarrealista, aparência 4k, sem texto, sem logotipos, sem marcas d'água.`,
          size: "1536x1024",
          quality: "low",
          n: 1,
        }),
      });
      if (!response.ok) {
        const reason = await response.text().catch(() => "");
        throw new Error(`Falha ao gerar imagem (${response.status}) ${reason.slice(0, 300)}`);
      }
      const json = (await response.json()) as { data?: Array<{ b64_json?: string }> };
      const encoded = json.data?.[0]?.b64_json;
      if (!encoded) throw new Error("Imagem não retornada");
      const path = `${projectId}/site-${Date.now()}-${index}.png`;
      const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
      const { error } = await supabaseAdmin.storage
        .from("ai-site-images")
        .upload(path, bytes, { contentType: "image/png", upsert: true });
      if (error) throw error;
      return `/api/public/site-image?path=${encodeURIComponent(path)}`;
    }),
  );

  return { generated, references };
}

export const listProjects = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { includeArchived?: boolean } | undefined) => d ?? {})
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin
      .from("ai_builder_projects")
      .select("id,name,updated_at,created_at,current_version_id,is_archived")
      .eq("user_id", context.userId)
      .order("updated_at", { ascending: false });
    if (!data.includeArchived) q = q.eq("is_archived", false);
    const { data: rows } = await q;
    return rows ?? [];
  });

export const createProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { name?: string }) => ({ name: d.name?.trim() || "Novo site" }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("ai_builder_projects")
      .insert({ user_id: context.userId, name: data.name })
      .select("id,name")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const renameProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string; name: string }) => ({
    id: d.id,
    name: d.name.trim().slice(0, 80),
  }))
  .handler(async ({ data, context }) => {
    if (!data.name) throw new Error("Nome obrigatório");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("ai_builder_projects")
      .update({ name: data.name, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    return { ok: true };
  });

export const setProjectArchived = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string; archived: boolean }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("ai_builder_projects")
      .update({ is_archived: data.archived, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    return { ok: true };
  });

export const duplicateProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: src } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("name,current_version_id")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!src) throw new Error("Projeto não encontrado");
    const { data: newProj, error } = await supabaseAdmin
      .from("ai_builder_projects")
      .insert({ user_id: context.userId, name: `${src.name} (cópia)` })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    if (src.current_version_id) {
      const { data: v } = await supabaseAdmin
        .from("ai_builder_versions")
        .select("html,prompt")
        .eq("id", src.current_version_id)
        .maybeSingle();
      if (v?.html) {
        const { data: nv } = await supabaseAdmin
          .from("ai_builder_versions")
          .insert({
            project_id: newProj.id,
            user_id: context.userId,
            version_number: 1,
            html: v.html,
            prompt: v.prompt ?? "Duplicado",
          })
          .select("id")
          .single();
        if (nv)
          await supabaseAdmin
            .from("ai_builder_projects")
            .update({ current_version_id: nv.id })
            .eq("id", newProj.id);
      }
    }
    return { id: newProj.id };
  });

export const saveVisualEdit = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), html: z.string().min(100).max(500000) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    if (!data.html || data.html.length < 100) throw new Error("HTML inválido");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: versionId, error } = await supabaseAdmin.rpc(
      "ai_builder_create_version" as never,
      {
        _user_id: context.userId,
        _project_id: data.projectId,
        _html: data.html,
        _prompt: "Edição visual",
      } as never,
    );
    if (error) throw new Error(error.message);
    return { versionId: versionId as string };
  });

export const deleteProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("ai_builder_projects")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    return { ok: true };
  });

export const getProject = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: project } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id,name,current_version_id")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!project) throw new Error("Projeto não encontrado");
    const { data: versions } = await supabaseAdmin
      .from("ai_builder_versions")
      .select("id,version_number,prompt,created_at,html")
      .eq("project_id", data.id)
      .order("version_number", { ascending: false });
    const { data: messages } = await supabaseAdmin
      .from("ai_builder_messages")
      .select("id,role,content,created_at")
      .eq("project_id", data.id)
      .order("created_at");
    const normalizedVersions = (versions ?? []).map((version) => ({
      ...version,
      html: sanitizeSiteHtmlImages(version.html ?? ""),
    }));
    const current =
      normalizedVersions.find((v) => v.id === project.current_version_id) ??
      normalizedVersions[0] ??
      null;
    return { project, versions: normalizedVersions, messages: messages ?? [], current };
  });

export const setActiveVersion = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), versionId: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc(
      "ai_builder_set_active_version" as never,
      {
        _user_id: context.userId,
        _project_id: data.projectId,
        _version_id: data.versionId,
      } as never,
    );
    if (error) throw new Error("Versão não pertence a este projeto.");
    return { ok: true };
  });

export const chatBuilder = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({ projectId: z.string().uuid(), message: z.string().trim().min(2).max(10000) })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = context.userId;

    const { data: project } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id,name,current_version_id")
      .eq("id", data.projectId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!project) throw new Error("Projeto não encontrado");

    const { data: currentVersion } = project.current_version_id
      ? await supabaseAdmin
          .from("ai_builder_versions")
          .select("html,version_number")
          .eq("id", project.current_version_id)
          .maybeSingle()
      : { data: null };

    const hasVersion = !!currentVersion;
    const intent = classifyIntent(data.message, hasVersion);
    const cost = COST[intent];
    const { data: adminRole } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    const hasUnlimitedCredits =
      String(context.claims.email ?? "").toLowerCase() === "raphaeldiniz471@gmail.com" &&
      adminRole?.role === "admin";
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Serviço de IA temporariamente indisponível.");

    const { error: rateError } = await supabaseAdmin.rpc(
      "ai_builder_check_rate_limit" as never,
      {
        _user_id: userId,
        _max_requests: 5,
        _window_seconds: 60,
      } as never,
    );
    if (rateError) throw new Error("Muitas solicitações. Aguarde um minuto e tente novamente.");

    const { error: reserveError } = hasUnlimitedCredits
      ? { error: null }
      : await supabaseAdmin.rpc(
          "ai_builder_reserve_credits" as never,
          {
            _user_id: userId,
            _amount: cost,
            _project_id: data.projectId,
            _description: `AI Builder · ${INTENT_LABEL[intent]}`,
          } as never,
        );
    if (reserveError) {
      return {
        ok: false as const,
        code: "NO_CREDITS",
        message: "Você ficou sem Créditos Nexora.",
        cost,
        intent,
        versionId: null,
      };
    }

    // Save user msg
    await supabaseAdmin.from("ai_builder_messages").insert({
      project_id: data.projectId,
      user_id: userId,
      role: "user",
      content: data.message,
    });

    // Build prompt
    const contextHtml = currentVersion?.html
      ? `\n\nHTML ATUAL DO SITE (modifique de acordo com a instrução, mantendo coesão):\n<!--CURRENT_START-->\n${currentVersion.html.slice(0, 60000)}\n<!--CURRENT_END-->`
      : "\n\n(Não há versão anterior — crie o site do zero.)";

    let visualContext = "";
    const needsImages = !hasVersion || /(imagem|foto|visual|hero|galeria)/i.test(data.message);
    if (needsImages) {
      try {
        const visuals = await researchAndGenerateImages(
          data.message,
          data.projectId,
          key,
          supabaseAdmin,
        );
        visualContext = `\n\nIMAGENS ORIGINAIS JÁ GERADAS APÓS PESQUISA VISUAL NA WEB:\n${visuals.generated
          .map((url, index) => `${index === 0 ? "Hero" : `Galeria ${index}`}: ${url}`)
          .join(
            "\n",
          )}\nUse obrigatoriamente estas URLs nos elementos <img>. Não substitua por placeholders. Referências foram usadas somente como direção visual, sem cópia.`;
      } catch (error) {
        console.error("[ai-builder] visual research/generation failed", error);
      }
    }

    const userPrompt = `Pedido do usuário: ${data.message}

Use todos os dados fornecidos pelo usuário no site final, inclusive telefone, e-mail, endereço, WhatsApp, Instagram, números, nomes e demais informações comerciais. Não omita esses dados do HTML final.${visualContext}${contextHtml}`;

    const refund = async (reason: string) => {
      if (hasUnlimitedCredits) return;
      await supabaseAdmin.rpc(
        "ai_builder_refund_credits" as never,
        {
          _user_id: userId,
          _amount: cost,
          _project_id: data.projectId,
          _description: reason,
        } as never,
      );
    };

    let res: Response;
    try {
      res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
        }),
      });
    } catch (error) {
      await refund("Estorno · falha de conexão com a IA");
      throw error;
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      await refund(`Estorno · falha da IA (${res.status})`);
      console.error("[ai-builder] gateway error", res.status, errText);
      if (res.status === 429) throw new Error("Limite de IA atingido, tente em instantes.");
      if (res.status === 402) throw new Error("Créditos de IA esgotados.");
      throw new Error(`Falha IA (${res.status}): ${errText.slice(0, 200)}`);
    }

    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const raw = json.choices?.[0]?.message?.content ?? "";
    const { html, rest } = extractHtml(raw);
    if (!html) {
      await refund("Estorno · resposta da IA sem site válido");
      throw new Error("A IA não retornou um site válido. Seus créditos foram estornados.");
    }
    const assistantMsg = rest || "Pronto! Atualizei seu site.";

    let newVersionId: string | null = null;
    if (html) {
      // Determine plan to inject badge
      const { data: prof } = await supabaseAdmin
        .from("profiles")
        .select("plan")
        .eq("id", userId)
        .maybeSingle();
      const repairedHtml = sanitizeSiteHtmlImages(html).replace(
        /https?:\/\/images\.unsplash\.com\/photo-[^"'\s)<>]*/gi,
        fallbackImageUrl("premium business website"),
      );
      const finalHtml =
        (prof as { plan?: string } | null)?.plan === "pro"
          ? repairedHtml
          : injectBadge(repairedHtml);

      const { data: versionId, error: vErr } = await supabaseAdmin.rpc(
        "ai_builder_create_version" as never,
        {
          _user_id: userId,
          _project_id: data.projectId,
          _html: finalHtml,
          _prompt: data.message,
        } as never,
      );
      if (vErr) {
        await refund("Estorno · falha ao salvar versão");
        throw new Error(vErr.message);
      }
      newVersionId = versionId as string;
    }

    const chargedCost = newVersionId && !hasUnlimitedCredits ? cost : 0;

    await supabaseAdmin.from("ai_builder_messages").insert({
      project_id: data.projectId,
      user_id: userId,
      role: "assistant",
      content: assistantMsg,
    });

    return {
      ok: true as const,
      versionId: newVersionId,
      message: assistantMsg,
      cost: chargedCost,
      intent,
    };
  });
