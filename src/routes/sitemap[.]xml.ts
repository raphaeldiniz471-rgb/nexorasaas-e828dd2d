import { createFileRoute } from "@tanstack/react-router";
import { nexoraSubdomainUrl } from "@/lib/public-site-routing";

const esc = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char] ?? char,
  );

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data } = await supabaseAdmin
          .from("published_sites")
          .select("slug,updated_at")
          .order("updated_at", { ascending: false })
          .limit(50000);
        const urls = (data ?? [])
          .map(
            (site) =>
              `<url><loc>${esc(nexoraSubdomainUrl(site.slug))}</loc><lastmod>${new Date(site.updated_at).toISOString()}</lastmod><changefreq>weekly</changefreq></url>`,
          )
          .join("");
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://mynexora.org/</loc><changefreq>weekly</changefreq></url>${urls}</urlset>`,
          {
            headers: {
              "Content-Type": "application/xml; charset=utf-8",
              "Cache-Control": "public, max-age=3600",
            },
          },
        );
      },
    },
  },
});
