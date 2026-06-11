import { createFileRoute, notFound } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";
import { SitePreview } from "@/components/SitePreview";
import type { SiteSpec } from "@/lib/site-generator.functions";
import { sanitizeSiteHtmlImages } from "@/lib/site-image-utils";

export const Route = createFileRoute("/s/$slug")({
  component: PublicSite,
  head: () => ({
    meta: [{ name: "robots", content: "index,follow" }],
  }),
  notFoundComponent: () => (
    <main className="grid min-h-screen place-items-center bg-background text-foreground">
      <div className="text-center">
        <h1 className="text-2xl font-semibold">Site não encontrado</h1>
        <p className="mt-2 text-sm text-muted-foreground">O link pode estar incorreto ou foi removido.</p>
      </div>
    </main>
  ),
});

function PublicSite() {
  const { slug } = Route.useParams();
  const [spec, setSpec] = useState<SiteSpec | null>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [showBadge, setShowBadge] = useState(true);

  useEffect(() => {
    supabase
      .from("published_sites")
      .select("spec, user_id")
      .eq("slug", slug)
      .maybeSingle()
      .then(async ({ data }) => {
        if (!data) { setMissing(true); setLoading(false); return; }
        setSpec(data.spec as SiteSpec);
        const { data: prof } = await supabase.from("profiles").select("plan").eq("id", data.user_id).maybeSingle();
        setShowBadge((prof as { plan?: string } | null)?.plan !== "pro");
        setLoading(false);
      });
  }, [slug]);


  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </main>
    );
  }

  if (missing || !spec) {
    return (
      <main className="grid min-h-screen place-items-center bg-background text-foreground">
        <div className="text-center">
          <h1 className="text-2xl font-semibold">Site não encontrado</h1>
          <p className="mt-2 text-sm text-muted-foreground">O link pode estar incorreto ou foi removido.</p>
        </div>
      </main>
    );
  }

  // AI Builder publica spec.html (HTML completo); demais usam SitePreview
  const aiHtml = (spec as unknown as { kind?: string; html?: string });
  if (aiHtml?.kind === "ai-builder" && aiHtml.html) {
    const safeHtml = sanitizeSiteHtmlImages(aiHtml.html);
    const html = showBadge
      ? safeHtml.replace(
          /<\/body>/i,
          `<a href="https://nexorasaas.lovable.app" target="_blank" rel="noopener" style="position:fixed;bottom:12px;right:12px;background:#0b0b0b;color:#fff;padding:6px 10px;border-radius:999px;font:600 11px system-ui;text-decoration:none;box-shadow:0 4px 14px rgba(0,0,0,.3);z-index:99999">Feito com Nexora</a></body>`,
        )
      : safeHtml;
    return <iframe title="site" srcDoc={html} className="w-full h-screen border-0" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" />;
  }
  return <SitePreview spec={spec} showNexoraBadge={showBadge} />;
}
