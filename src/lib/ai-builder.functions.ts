import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Intent = "full" | "page" | "big" | "medium" | "small";
const COST: Record<Intent, number> = { full: 5, page: 2, big: 3, medium: 2, small: 1 };

function classify(message: string, hasVersion: boolean): Intent {
  const m = message.toLowerCase();
  if (!hasVersion) return "full";
  if (/(nova p[áa]gina|adicionar p[áa]gina|criar p[áa]gina)/i.test(m)) return "page";
  if (/(refa[çc]a|reescreva|reconstrua|do zero|grande mudan[çc]a|redesenh)/i.test(m)) return "big";
  if (/(troque (a |as )?cor|mude (a |as )?cor|ajuste pequeno|pequena altera|corrija|t[íi]tulo|texto do|fonte)/i.test(m)) return "small";
  return "medium";
}

const SYSTEM_PROMPT = `Você é a Nexora AI — agência completa (designer, dev front-end sênior, UX/UI, copywriter, especialista em conversão).
Você gera UM ARQUIVO HTML COMPLETO de site profissional premium.

REGRAS OBRIGATÓRIAS:
1) Devolva APENAS HTML válido entre as marcações <!--SITE_START--> e <!--SITE_END-->.
2) HTML deve ser auto-contido: <!DOCTYPE html>, <html lang="pt-BR">, <head> com meta charset, viewport, title, description (SEO).
3) Use Tailwind via <script src="https://cdn.tailwindcss.com"></script>.
4) Importe fontes premium do Google Fonts via <link>.
5) Layout: design moderno, premium, com hero impactante, seções claras, CTAs fortes, prova social, FAQ quando fizer sentido, footer.
6) Animações sutis com CSS (fade, slide, scroll reveal via IntersectionObserver inline), microinterações nos hovers.
7) 100% responsivo (mobile-first). Acessível.
8) Copy em português, persuasivo, voltado à conversão, adequado ao nicho.
9) Use imagens via https://images.unsplash.com (placeholders relevantes) e ícones lucide via CDN se necessário.
10) NUNCA explique o código. NUNCA escreva markdown. Apenas HTML entre as marcações.

Depois das marcações, escreva 1-3 frases curtas em português descrevendo o que foi feito (sem código).`;

const FREE_BADGE = `<a href="https://nexorasaas.lovable.app" target="_blank" style="position:fixed;bottom:14px;right:14px;background:#0a0a0a;color:#fff;padding:8px 14px;border-radius:999px;font:600 12px/1 system-ui;text-decoration:none;box-shadow:0 8px 24px rgba(0,0,0,.35);z-index:99999;display:inline-flex;align-items:center;gap:6px">⚡ Powered by Nexora</a>`;

function extractHtml(text: string): { html: string | null; rest: string } {
  const m = text.match(/<!--SITE_START-->([\s\S]*?)<!--SITE_END-->/);
  if (!m) return { html: null, rest: text };
  const rest = text.replace(m[0], "").trim();
  return { html: m[1].trim(), rest };
}

function injectBadge(html: string): string {
  if (html.includes("</body>")) return html.replace("</body>", `${FREE_BADGE}</body>`);
  return html + FREE_BADGE;
}

export const listProjects = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id,name,updated_at")
      .eq("user_id", context.userId)
      .order("updated_at", { ascending: false });
    return data ?? [];
  });

export const createProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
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

export const deleteProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("ai_builder_projects").delete().eq("id", data.id).eq("user_id", context.userId);
    return { ok: true };
  });

export const getProject = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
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
    const current = versions?.find((v) => v.id === project.current_version_id) ?? versions?.[0] ?? null;
    return { project, versions: versions ?? [], messages: messages ?? [], current };
  });

export const setActiveVersion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { projectId: string; versionId: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("ai_builder_projects")
      .update({ current_version_id: data.versionId })
      .eq("id", data.projectId)
      .eq("user_id", context.userId);
    return { ok: true };
  });

export const chatBuilder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { projectId: string; message: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = context.userId;

    const { data: project } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id,current_version_id")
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
    const intent = classify(data.message, hasVersion);
    const cost = COST[intent];

    // Consume credits
    const { error: consumeErr } = await supabaseAdmin.rpc("nexora_consume_credits" as never, {
      _user_id: userId,
      _amount: cost,
      _kind: "daily_consume",
      _description: `AI Builder (${intent})`,
      _project_id: data.projectId,
    } as never);
    if (consumeErr) {
      if (consumeErr.message?.includes("NEXORA_NO_CREDITS")) {
        return { ok: false as const, code: "NO_CREDITS", message: "Você ficou sem Créditos Nexora.", cost: 0, intent, versionId: null };
      }
      throw new Error(consumeErr.message);
    }

    // Save user msg
    await supabaseAdmin.from("ai_builder_messages").insert({
      project_id: data.projectId,
      user_id: userId,
      role: "user",
      content: data.message,
    });

    // Build prompt
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("LOVABLE_API_KEY ausente");

    const contextHtml = currentVersion?.html
      ? `\n\nHTML ATUAL DO SITE (modifique de acordo com a instrução, mantendo coesão):\n<!--CURRENT_START-->\n${currentVersion.html.slice(0, 60000)}\n<!--CURRENT_END-->`
      : "\n\n(Não há versão anterior — crie o site do zero.)";

    const userPrompt = `Pedido do usuário: ${data.message}${contextHtml}`;

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": key,
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      if (res.status === 429) throw new Error("Limite de IA atingido, tente em instantes.");
      if (res.status === 402) throw new Error("Créditos de IA esgotados.");
      throw new Error(`Falha IA: ${res.status}`);
    }
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const raw = json.choices?.[0]?.message?.content ?? "";
    const { html, rest } = extractHtml(raw);
    const assistantMsg = rest || (html ? "Pronto! Atualizei seu site." : raw || "Não consegui gerar o site, tente reformular.");

    let newVersionId: string | null = null;
    if (html) {
      // Determine plan to inject badge
      const { data: prof } = await supabaseAdmin.from("profiles").select("plan").eq("id", userId).maybeSingle();
      const finalHtml = (prof as { plan?: string } | null)?.plan === "pro" ? html : injectBadge(html);

      const nextNumber = (currentVersion?.version_number ?? 0) + 1;
      const { data: v, error: vErr } = await supabaseAdmin
        .from("ai_builder_versions")
        .insert({
          project_id: data.projectId,
          user_id: userId,
          version_number: nextNumber,
          html: finalHtml,
          prompt: data.message,
        })
        .select("id")
        .single();
      if (vErr) throw new Error(vErr.message);
      newVersionId = v.id;
      await supabaseAdmin
        .from("ai_builder_projects")
        .update({ current_version_id: newVersionId, updated_at: new Date().toISOString() })
        .eq("id", data.projectId);
    }

    await supabaseAdmin.from("ai_builder_messages").insert({
      project_id: data.projectId,
      user_id: userId,
      role: "assistant",
      content: assistantMsg,
    });

    return { ok: true, versionId: newVersionId, message: assistantMsg, cost, intent };
  });
