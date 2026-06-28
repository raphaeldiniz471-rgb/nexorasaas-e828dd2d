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

        // SYSTEM-FIRST: se houver SystemSpec, renderiza snapshot do sistema.
        const { data: spec } = await supabaseAdmin
          .from("system_specs")
          .select("id,system_type,intention,manifest,version")
          .eq("project_id", params.projectId)
          .order("version", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (spec) {
          const { data: entities } = await supabaseAdmin
            .from("system_entities")
            .select("name,label,schema")
            .eq("spec_id", spec.id)
            .order("order_index");
          const safe = (s: string) => String(s).replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]!));
          const entList = (entities ?? [])
            .map((e) => `<li><strong>${safe(e.label ?? e.name)}</strong> <code>${safe(e.name)}</code></li>`)
            .join("");
          const body = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="robots" content="noindex"><title>${safe(project.name ?? "Sistema")} — Nexora System Preview</title><body style="font-family:system-ui;max-width:900px;margin:40px auto;padding:0 20px;color:#111"><header style="border-bottom:1px solid #eee;padding-bottom:16px;margin-bottom:24px"><div style="font-size:11px;letter-spacing:.1em;color:#6366f1;text-transform:uppercase">Nexora System Preview · v${spec.version}</div><h1 style="margin:8px 0 4px">${safe(project.name ?? "Sistema")}</h1><div style="color:#666;font-size:14px">Tipo: <code>${safe(spec.system_type ?? "—")}</code></div></header><section><h2 style="font-size:14px;text-transform:uppercase;letter-spacing:.08em;color:#666">Entidades</h2><ul>${entList || "<li>—</li>"}</ul></section><footer style="margin-top:40px;color:#999;font-size:12px">Este projeto é um sistema (data-first). A renderização completa acontece no editor da Nexora.</footer></body></html>`;
          return new Response(body, {
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store, max-age=0",
              "X-Robots-Tag": "noindex, nofollow",
            },
          });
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
