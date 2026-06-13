import { createFileRoute, notFound } from "@tanstack/react-router";
import { fetchPublishedSite } from "@/lib/site-publish.functions";
import { SitePreview } from "@/components/SitePreview";
import { sanitizeSiteHtmlImages } from "@/lib/site-image-utils";
import type { SiteSpec } from "@/lib/site-generator.functions";

export const Route = createFileRoute("/s/")({
  // ── SSR loader: dados disponíveis antes de renderizar e antes do <head> ──
  loader: async ({ params }) => {
    const site = await fetchPublishedSite({ data: { slug: params.slug } });
    if (!site) throw notFound();
    return site;
  },

  // ── Metadata dinâmica injetada no <head> pelo SSR ──
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ name: "robots", content: "noindex" }] };

    const spec = loaderData.spec as SiteSpec & { kind?: string };
    // AI Builder sites: sem title dinâmico, pois spec.brand pode não existir
    const brand = spec?.brand ?? "Site";
    const tagline = spec?.tagline ?? "";
    const title = tagline ? `${brand} — ${tagline}` : brand;
    const description = tagline || brand;

    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: `https://mynexora.org/s/${loaderData.slug}` },
        { name: "twitter:card", content: "summary" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "robots", content: "index,follow" },
      ],
    };
  },

  notFoundComponent: () => (
    <main className="grid min-h-screen place-items-center bg-background text-foreground">
      <div className="text-center">
        <h1 className="text-2xl font-semibold">Site não encontrado</h1>
        <p className="mt-2 text-sm text-muted-foreground">O link pode estar incorreto ou foi removido.</p>
      </div>
    </main>
  ),

  component: PublicSite,
});

function PublicSite() {
  const { spec, showBadge } = Route.useLoaderData();

  const aiHtml = spec as { kind?: string; html?: string };
  if (aiHtml?.kind === "ai-builder" && aiHtml.html) {
    return (
      <iframe
        title="site"
        srcDoc={sanitizeSiteHtmlImages(aiHtml.html)}
        className="w-full h-screen border-0"
        // allow-same-origin removido para reforçar isolamento
        sandbox="allow-scripts allow-forms allow-popups"
      />
    );
  }

  return <SitePreview spec={spec as SiteSpec} showNexoraBadge={showBadge} />;
}
