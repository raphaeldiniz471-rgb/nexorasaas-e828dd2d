/**
 * Visualização pública (read-only) do sistema gerado. Usa o MESMO
 * SystemRenderEngine que aparece dentro do builder — garante que preview ==
 * site publicado. Hidrata o bundle via /api/public/system-bundle/$projectId
 * (token ?t= ou ?pub=<slug>).
 */
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { SystemRenderEngine } from "@/components/ai-builder/system-render-engine";
import { PreviewErrorBoundary } from "@/components/ai-builder/preview-error-boundary";

export const Route = createFileRoute("/sys/$projectId")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { title: "Aplicação Nexora" },
    ],
  }),
  component: SysView,
});

type Bundle = {
  spec?: unknown;
  builderPages?: unknown[];
  pageComponents?: unknown[];
} & Record<string, unknown>;

function SysView() {
  const { projectId } = Route.useParams();
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [nonce, setNonce] = useState(0);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get("t") ?? "";
    const pub = sp.get("pub") ?? "";
    const qs = new URLSearchParams();
    if (t) qs.set("t", t);
    if (pub) qs.set("pub", pub);
    fetch(`/api/public/system-bundle/${projectId}?${qs.toString()}`)
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "erro");
        return r.json();
      })
      .then((b: Bundle) => setBundle(b))
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [projectId]);

  useEffect(() => { load(); }, [load, nonce]);

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">
        <div className="flex items-center gap-3">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-foreground" />
          Carregando aplicação…
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="grid min-h-screen place-items-center bg-background p-8 text-center text-foreground">
        <div className="max-w-md">
          <h1 className="text-lg font-semibold">Pré-visualização indisponível</h1>
          <p className="mt-2 text-sm text-muted-foreground">{error}</p>
          <button
            type="button"
            onClick={() => setNonce((n) => n + 1)}
            className="mt-4 inline-flex items-center rounded-md border border-border bg-card px-3 py-1.5 text-sm hover:bg-accent"
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }
  if (!bundle || !bundle.spec) {
    return (
      <div className="grid min-h-screen place-items-center bg-background p-8 text-center text-foreground">
        <div className="max-w-md">
          <h1 className="text-lg font-semibold">Aplicação ainda vazia</h1>
          <p className="mt-2 text-sm text-muted-foreground">Nenhuma página foi materializada para este projeto.</p>
          <button
            type="button"
            onClick={() => setNonce((n) => n + 1)}
            className="mt-4 inline-flex items-center rounded-md border border-border bg-card px-3 py-1.5 text-sm hover:bg-accent"
          >
            Recarregar
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="h-screen w-screen overflow-hidden bg-background">
      <PreviewErrorBoundary><SystemRenderEngine projectId={projectId} initialBundle={bundle as never} readOnly /></PreviewErrorBoundary>
    </div>
  );
}
