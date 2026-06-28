import { createFileRoute } from "@tanstack/react-router";
import { preparePublishedHtml, renderLegacySite, renderSystemSite } from "@/lib/published-site";

export const Route = createFileRoute("/s/$slug")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: site } = await supabaseAdmin
          .from("published_sites")
          .select("spec")
          .eq("slug", params.slug)
          .maybeSingle();
        if (!site)
          return new Response(
            '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Site não encontrado</title><body><main><h1>Site não encontrado</h1><p>O link pode estar incorreto ou foi removido.</p></main></body></html>',
            { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } },
          );
        const spec = site.spec as { kind?: string; html?: string };
        const html =
          spec.kind === "ai-builder" && spec.html
            ? preparePublishedHtml(spec.html, params.slug)
            : spec.kind === "nexora-system"
              ? renderSystemSite(site.spec as Record<string, unknown>, params.slug)
            : renderLegacySite(site.spec as Record<string, unknown>, params.slug);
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
