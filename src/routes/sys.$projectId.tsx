/**
 * Visualização pública (read-only) do sistema gerado. Usa o MESMO
 * SystemRenderEngine que aparece dentro do builder — garante que preview ==
 * site publicado. Hidrata o bundle via /api/public/system-bundle/$projectId
 * (token ?t= ou ?pub=<slug>).
 */
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SystemRenderEngine } from "@/components/ai-builder/system-render-engine";

export const Route = createFileRoute("/sys/$projectId")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { title: "Aplicação Nexora" },
    ],
  }),
  component: SysView,
});

function SysView() {
  const { projectId } = Route.useParams();
  const [bundle, setBundle] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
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
      .then((b) => setBundle(b))
      .catch((e: Error) => setError(e.message));
  }, [projectId]);

  if (error) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-950 p-8 text-center text-slate-300">
        <div>
          <h1 className="text-lg font-semibold">Pré-visualização indisponível</h1>
          <p className="mt-2 text-sm text-slate-500">{error}</p>
        </div>
      </div>
    );
  }
  if (!bundle) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-950 text-sm text-slate-400">
        Carregando aplicação…
      </div>
    );
  }
  return (
    <div className="h-screen w-screen overflow-hidden bg-slate-950">
      <SystemRenderEngine projectId={projectId} initialBundle={bundle as never} readOnly />
    </div>
  );
}
