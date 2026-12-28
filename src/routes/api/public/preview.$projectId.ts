/**
 * Pré-visualização pública. Para sistemas (system_specs) redireciona para
 * /sys/$projectId — garante que o preview use o MESMO renderer React do
 * builder. Para sites legados (ai-builder HTML) mantém o caminho HTML.
 */
import { createFileRoute } from "@tanstack/react-router";
import { preparePublishedHtml } from "@/lib/published-site";
import { normalizeWhatsAppLinks } from "@/lib/whatsapp-normalize";
import { injectAppAuthMeta, publicApiOrigin } from "@/lib/app-auth";

const notFound = (msg = "Pré-visualização indisponível") =>
  new Response(
    `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="robots" content="noindex"><title>${msg}</title><body style="font-family:system-ui;padding:40px"><h1>${msg}</h1><p>Verifique o link ou gere uma nova prévia no Criador de Sites.</p></body></html>`,
    { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );

export const Route = createFileRoute("/api/public/preview/$projectId")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const url = new URL(request.url);
        const token = url.searchParams.get("t") ?? "";
        if (!token) return notFound("Token ausente");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: project } = await supabaseAdmin
          .from("ai_builder_projects")
          .select("id,name,current_version_id,preview_token,category")
          .eq("id", params.projectId)
          .maybeSingle();
        if (!project) return notFound("Projeto não encontrado");
        const pToken = (project as { preview_token?: string }).preview_token ?? "";
        if (!pToken || pToken !== token) return notFound("Token inválido");

        // SYSTEM-FIRST: se houver SystemSpec, usa o renderer React (mesmo do builder).
        const { data: spec } = await supabaseAdmin
          .from("system_specs")
          .select("id")
          .eq("project_id", params.projectId)
          .order("version", { ascending: false })
          .limit(1)
          .maybeSingle();
        let v2Html = "";
        if (project.current_version_id) {
          const { data: cv } = await supabaseAdmin.from("ai_builder_versions").select("html").eq("id", project.current_version_id).maybeSingle();
          if (cv?.html && /data-app="/.test(cv.html)) v2Html = cv.html;
        }
        if (spec && !v2Html) {
          return Response.redirect(`${publicApiOrigin(request)}/sys/${params.projectId}?t=${encodeURIComponent(token)}`, 302);
        }

        if (!project.current_version_id) return notFound("Sem versão gerada");
        const { data: ver } = await supabaseAdmin
          .from("ai_builder_versions")
          .select("html")
          .eq("id", project.current_version_id)
          .maybeSingle();
        if (!ver?.html) return notFound("Sem conteúdo");
        const slug = `preview-${params.projectId.slice(0, 8)}`;
        const prepared = preparePublishedHtml(ver.html, slug);
        const normalized = injectAppAuthMeta(normalizeWhatsAppLinks(prepared).html, params.projectId, publicApiOrigin(request));
        return new Response(normalized, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store, max-age=0",
            "X-Robots-Tag": "noindex, nofollow",
            "Referrer-Policy": "strict-origin-when-cross-origin",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});

