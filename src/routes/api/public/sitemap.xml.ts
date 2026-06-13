import { createServerFileRoute } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const BASE_URL = "https://mynexora.org";

export const ServerRoute = createServerFileRoute("/api/public/sitemap.xml").methods({
  GET: async () => {
    let rows: Array<{ slug: string; updated_at: string | null }> = [];

    try {
      const { data } = await supabaseAdmin
        .from("published_sites")
        .select("slug, updated_at")
        .order("updated_at", { ascending: false })
        .limit(5000);
      rows = (data ?? []) as typeof rows;
    } catch (err) {
      console.error("[sitemap] failed to query published_sites:", err);
    }

    const urls = rows
      .map(({ slug, updated_at }) => {
        const lastmod = updated_at ? updated_at.slice(0, 10) : new Date().toISOString().slice(0, 10);
        return `  <url>
    <loc>${BASE_URL}/s/${encodeURIComponent(slug)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>
  </url>`;
      })
      .join("\n");

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${BASE_URL}/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
${urls}
</urlset>`;

    return new Response(xml, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
      },
    });
  },
});
