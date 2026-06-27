import { createFileRoute } from "@tanstack/react-router";
import { preparePublishedHtml } from "@/lib/published-site";
import { normalizeWhatsAppLinks } from "@/lib/whatsapp-normalize";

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
          .select("id,name,current_version_id,preview_token")
          .eq("id", params.projectId)
          .maybeSingle();
        if (!project) return notFound("Projeto não encontrado");
        const pToken = (project as { preview_token?: string }).preview_token ?? "";
        if (!pToken || pToken !== token) return notFound("Token inválido");
        if (!project.current_version_id) return notFound("Sem versão gerada");
        const { data: ver } = await supabaseAdmin
          .from("ai_builder_versions")
          .select("html")
          .eq("id", project.current_version_id)
          .maybeSingle();
        if (!ver?.html) return notFound("Sem conteúdo");
        const slug = `preview-${params.projectId.slice(0, 8)}`;
        const prepared = preparePublishedHtml(ver.html, slug);
        const normalized = normalizeWhatsAppLinks(prepared).html;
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
