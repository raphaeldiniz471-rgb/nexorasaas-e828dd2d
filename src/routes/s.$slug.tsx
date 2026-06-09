import { createFileRoute, notFound } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";
import { SitePreview } from "@/components/SitePreview";
import type { SiteSpec } from "@/lib/site-generator.functions";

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

  return <SitePreview spec={spec} showNexoraBadge={showBadge} />;
}
