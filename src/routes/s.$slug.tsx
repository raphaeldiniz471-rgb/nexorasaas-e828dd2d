import { createFileRoute } from "@tanstack/react-router";
import { preparePublishedHtml } from "@/lib/published-site";

export const Route = createFileRoute("/s/$slug")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: site } = await supabaseAdmin
          .from("published_sites")
          .select("spec,project_id")
          .eq("slug", params.slug)
          .maybeSingle();
        if (!site)
          return new Response(
            '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Site não encontrado</title><body><main><h1>Site não encontrado</h1><p>O link pode estar incorreto ou foi removido.</p></main></body></html>',
            { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } },
          );
        const spec = site.spec as { kind?: string; html?: string };

        // SYSTEM-FIRST: usa o MESMO renderer React do builder (preview == publicado).
        if (spec.kind === "nexora-system" && site.project_id) {
          const url = new URL(request.url);
          return Response.redirect(
            `${url.origin}/sys/${site.project_id}?pub=${encodeURIComponent(params.slug)}`,
            302,
          );
        }

        if (spec.kind !== "ai-builder" || !spec.html)
          return new Response(
            '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Publicação inválida</title><body><main><h1>Publicação inválida</h1><p>Este site não foi gerado pela cadeia oficial da Nexora.</p></main></body></html>',
            { status: 410, headers: { "Content-Type": "text/html; charset=utf-8" } },
          );
        let html = preparePublishedHtml(spec.html, params.slug);

        // Marca d'água da Nexora — removível apenas por projetos de contas Pro.
        let hideWatermark = false;
        if (site.project_id) {
          const { data: st } = await supabaseAdmin
            .from("project_settings")
            .select("preferences,user_id")
            .eq("project_id", site.project_id)
            .maybeSingle();
          const prefs = (st?.preferences ?? {}) as Record<string, unknown>;
          if (prefs.hide_nexora_watermark && st?.user_id) {
            const { data: prof } = await supabaseAdmin
              .from("profiles")
              .select("plan")
              .eq("id", st.user_id)
              .maybeSingle();
            const plan = String((prof as { plan?: string } | null)?.plan ?? "free").toLowerCase();
            hideWatermark = plan !== "free" && plan !== "trial";
          }
        }
        if (!hideWatermark) {
          const badge =
            '<a href="https://mynexora.org" target="_blank" rel="noopener" style="position:fixed;right:12px;bottom:12px;z-index:2147483000;display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;background:rgba(9,9,11,.82);color:#fafafa;font:500 12px/1 system-ui,sans-serif;text-decoration:none;box-shadow:0 6px 18px rgba(0,0,0,.25)">Feito com Nexora</a>';
          html = html.includes("</body>") ? html.replace("</body>", `${badge}</body>`) : html + badge;
        }
        return new Response(html, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=86400",
            "Content-Security-Policy":
              "default-src 'self' https: data: blob:; script-src 'unsafe-inline' https://cdn.tailwindcss.com https:; style-src 'unsafe-inline' https:; img-src https: data: blob:; font-src https: data:; connect-src 'self' https:; frame-src https:; base-uri 'none'; object-src 'none'; frame-ancestors 'self'",
            "Referrer-Policy": "strict-origin-when-cross-origin",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
