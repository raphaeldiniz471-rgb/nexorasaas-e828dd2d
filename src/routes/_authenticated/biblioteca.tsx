import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listDesignComponents, listDesignReferences } from "@/lib/design-library.functions";
import { Library, Star, ExternalLink } from "lucide-react";

export const Route = createFileRoute("/_authenticated/biblioteca")({
  component: BibliotecaPage,
});

const CATEGORIES = [
  { id: "", label: "Todas" },
  { id: "navbar", label: "Navegação" },
  { id: "hero", label: "Heros" },
  { id: "benefits", label: "Benefícios" },
  { id: "social_proof", label: "Provas sociais" },
  { id: "pricing", label: "Preços" },
  { id: "faq", label: "FAQ" },
  { id: "forms", label: "Formulários" },
  { id: "dashboard", label: "Dashboards" },
  { id: "footer", label: "Footers" },
  { id: "animation", label: "Animações" },
];

function BibliotecaPage() {
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"components" | "references">("components");

  const list = useServerFn(listDesignComponents);
  const listRefs = useServerFn(listDesignReferences);

  const components = useQuery({
    queryKey: ["design-components", category, search],
    queryFn: () => list({ data: { category: category || undefined, search: search || undefined } }),
    enabled: tab === "components",
  });

  const references = useQuery({
    queryKey: ["design-references", category],
    queryFn: () => listRefs({ data: { category: category || undefined } }),
    enabled: tab === "references",
  });

  return (
    <div className="max-w-[1400px] mx-auto space-y-6">
      <header className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-violet-500/15 text-violet-400 grid place-items-center">
          <Library className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Nexora Design Library</h1>
          <p className="text-sm text-muted-foreground">
            Biblioteca global de componentes premium, animações e referências usadas pela IA.
          </p>
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setTab("components")}
          className={`px-3 py-1.5 rounded-md text-sm border ${tab === "components" ? "bg-violet-500/15 border-violet-500/40 text-violet-300" : "border-border/40"}`}
        >
          Componentes
        </button>
        <button
          onClick={() => setTab("references")}
          className={`px-3 py-1.5 rounded-md text-sm border ${tab === "references" ? "bg-violet-500/15 border-violet-500/40 text-violet-300" : "border-border/40"}`}
        >
          Referências
        </button>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        {CATEGORIES.map((c) => (
          <button
            key={c.id || "all"}
            onClick={() => setCategory(c.id)}
            className={`px-3 py-1.5 rounded-full text-xs border ${category === c.id ? "bg-foreground/10 border-foreground/30" : "border-border/40 text-muted-foreground"}`}
          >
            {c.label}
          </button>
        ))}
        {tab === "components" && (
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar componente…"
            className="ml-auto px-3 py-1.5 rounded-md bg-background border border-border/40 text-sm"
          />
        )}
      </div>

      {tab === "components" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {components.isLoading && <div className="text-sm text-muted-foreground">Carregando…</div>}
          {components.data?.length === 0 && (
            <div className="text-sm text-muted-foreground col-span-full text-center py-12 border border-dashed border-border/40 rounded-xl">
              Nenhum componente ainda nesta categoria. A biblioteca cresce com o uso.
            </div>
          )}
          {components.data?.map((c) => (
            <div key={c.id} className="rounded-xl border border-border/60 bg-card/60 overflow-hidden">
              <div className="aspect-video bg-muted/30 grid place-items-center">
                {c.preview_image_url ? (
                  <img src={c.preview_image_url} alt={c.name} className="w-full h-full object-cover" />
                ) : (
                  <Library className="h-8 w-8 text-muted-foreground/40" />
                )}
              </div>
              <div className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm">{c.name}</div>
                    <div className="text-xs text-muted-foreground capitalize">
                      {c.category} {c.niche && `· ${c.niche}`}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30">
                    <Star className="h-3 w-3" />
                    {Number(c.ranking_score).toFixed(1)}
                  </span>
                </div>
                {c.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2">{c.description}</p>
                )}
                <div className="flex flex-wrap gap-1">
                  {c.tags.slice(0, 4).map((t) => (
                    <span key={t} className="text-[10px] px-1.5 py-0.5 rounded bg-muted/40 text-muted-foreground">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {references.isLoading && <div className="text-sm text-muted-foreground">Carregando…</div>}
          {references.data?.length === 0 && (
            <div className="text-sm text-muted-foreground col-span-full text-center py-12 border border-dashed border-border/40 rounded-xl">
              Nenhuma referência cadastrada ainda.
            </div>
          )}
          {references.data?.map((r: any) => (
            <a
              key={r.id}
              href={r.url}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-border/60 bg-card/60 p-4 hover:border-violet-500/40 transition"
            >
              <div className="flex justify-between items-start gap-2">
                <div className="font-semibold text-sm">{r.title}</div>
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
              </div>
              <div className="text-xs text-muted-foreground mt-1 truncate">{r.url}</div>
              {r.notes && <p className="text-xs text-muted-foreground mt-2">{r.notes}</p>}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
