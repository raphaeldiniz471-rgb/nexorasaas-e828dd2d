import { createFileRoute } from "@tanstack/react-router";
import { preparePublishedHtml } from "@/lib/published-site";
import { injectAppAuthMeta, publicApiOrigin } from "@/lib/app-auth";
import { publicErrorResponse } from "@/lib/public-site-errors";
import { nexoraSubdomainUrl, normalizeHostname, classifyHost } from "@/lib/public-site-routing";

export const Route = createFileRoute("/s/$slug")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: site } = await supabaseAdmin
          .from("published_sites")
          .select("spec,project_id,is_published,publication_status,primary_domain,thumbnail_url")
          .eq("slug", params.slug)
          .maybeSingle();
        if (!site) return publicErrorResponse("not-found");

        const status = String((site as { publication_status?: string }).publication_status ?? "published");
        if (site.is_published === false || status === "unpublished" || status === "draft")
          return publicErrorResponse("unpublished");

        // URL canônica: domínio personalizado quando ativo, senão subdomínio Nexora.
        const url = new URL(request.url);
        const hostParam = normalizeHostname(url.searchParams.get("host") ?? "");
        const primary = normalizeHostname((site as { primary_domain?: string | null }).primary_domain ?? "");
        const canonicalHost =
          primary ||
          (hostParam && classifyHost(hostParam).kind !== "app" ? hostParam : "") ||
          normalizeHostname(nexoraSubdomainUrl(params.slug));
        const canonicalOrigin = `https://${canonicalHost}`;

        const spec = site.spec as { kind?: string; html?: string };

        // SYSTEM-FIRST: usa o MESMO renderer React do builder (preview == publicado).
        if (spec.kind === "nexora-system" && site.project_id) {
          return Response.redirect(
            `${publicApiOrigin(request)}/sys/${site.project_id}?pub=${encodeURIComponent(params.slug)}`,
            302,
          );
        }

        if (spec.kind !== "ai-builder" || !spec.html) return publicErrorResponse("unpublished");
        let html = preparePublishedHtml(spec.html, params.slug, canonicalOrigin, site.thumbnail_url);
        if (site.project_id) html = injectAppAuthMeta(html, site.project_id, publicApiOrigin(request));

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
              "default-src 'self' https: data: blob:; script-src 'unsafe-inline' https://cdn.tailwindcss.com https:; style-src 'unsafe-inline' https:; img-src 'self' https: data: blob:; font-src https: data:; connect-src 'self' https:; frame-src https:; base-uri 'none'; object-src 'none'; frame-ancestors 'self'",
            "Referrer-Policy": "strict-origin-when-cross-origin",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
