import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Sparkles, Search, Star, Copy, ExternalLink, Loader2, ArrowLeft } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/central")({
  component: Central,
  head: () => ({ meta: [{ title: "Central de Recursos" }, { name: "robots", content: "noindex" }] }),
});

const SECTIONS = [
  { key: "prompts", label: "Prompts" },
  { key: "templates", label: "Templates" },
  { key: "copywriting", label: "Copywriting" },
  { key: "criativos", label: "Criativos" },
  { key: "automacoes", label: "Automações" },
  { key: "ferramentas", label: "Ferramentas" },
] as const;

type ResourceItem = {
  id: string;
  section: string;
  category: string | null;
  tool: string | null;
  title: string;
  description: string | null;
  content: string | null;
  url: string | null;
  tags: string[] | null;
};

function Central() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<ResourceItem[]>([]);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [tab, setTab] = useState<string>("prompts");

  useEffect(() => {
    (async () => {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) {
        navigate({ to: "/auth" });
        return;
      }
      const [{ data: res }, { data: favs }] = await Promise.all([
        supabase.from("resource_items").select("*").order("position", { ascending: true }),
        supabase.from("favorites").select("resource_id"),
      ]);
      setItems((res ?? []) as ResourceItem[]);
      setFavorites(new Set((favs ?? []).map((f: { resource_id: string }) => f.resource_id)));
      setLoading(false);
    })();
  }, [navigate]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => {
      if (i.section !== tab) return false;
      if (onlyFavs && !favorites.has(i.id)) return false;
      if (!q) return true;
      return [i.title, i.description, i.content, i.category, i.tool, ...(i.tags ?? [])]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [items, tab, search, onlyFavs, favorites]);

  const toggleFav = async (id: string) => {
    const isFav = favorites.has(id);
    const next = new Set(favorites);
    if (isFav) {
      next.delete(id);
      setFavorites(next);
      await supabase.from("favorites").delete().eq("resource_id", id);
    } else {
      next.add(id);
      setFavorites(next);
      const { data: u } = await supabase.auth.getUser();
      if (u.user) await supabase.from("favorites").insert({ resource_id: id, user_id: u.user.id });
    }
  };

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast.success("Copiado");
  };

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </main>
    );
  }

  return (
    <main className="relative min-h-screen bg-background text-foreground">
      <div className="pointer-events-none fixed inset-0 bg-grid opacity-[0.04]" />
      <header className="relative z-10 border-b border-white/5 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 py-4">
          <Link to="/dashboard" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Voltar
          </Link>
          <div className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-sky-400 text-black">
              <Sparkles className="h-4 w-4" />
            </span>
            Central de Recursos
          </div>
          <div className="w-16" />
        </div>
      </header>

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <div className="card-premium rounded-3xl p-6 md:p-8">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Biblioteca pessoal</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Tudo em um só lugar</h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Seus prompts, templates, copys, criativos, automações e ferramentas para consulta rápida.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar recurso..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 border-white/10 bg-white/[0.02]"
              />
            </div>
            <Button
              variant={onlyFavs ? "default" : "outline"}
              onClick={() => setOnlyFavs((v) => !v)}
              className={onlyFavs ? "" : "border-white/10 bg-white/[0.02]"}
            >
              <Star className={"h-4 w-4 " + (onlyFavs ? "fill-current" : "")} /> Favoritos
            </Button>
          </div>
        </div>

        <Tabs value={tab} onValueChange={setTab} className="mt-8">
          <TabsList className="flex flex-wrap h-auto bg-white/[0.03] border border-white/5">
            {SECTIONS.map((s) => (
              <TabsTrigger key={s.key} value={s.key}>{s.label}</TabsTrigger>
            ))}
          </TabsList>
          {SECTIONS.map((s) => (
            <TabsContent key={s.key} value={s.key} className="mt-6">
              {filtered.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 p-12 text-center text-sm text-muted-foreground">
                  Nenhum item seu nessa seção ainda.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filtered.map((i) => (
                    <div key={i.id} className="card-premium rounded-2xl p-5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          {i.category && (
                            <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                              {i.category}
                            </span>
                          )}
                          <h3 className="mt-2 truncate text-base font-semibold">{i.title}</h3>
                          {i.tool && <p className="text-xs text-violet-300">{i.tool}</p>}
                        </div>
                        <button onClick={() => toggleFav(i.id)} className="shrink-0 text-muted-foreground hover:text-amber-300">
                          <Star className={"h-4 w-4 " + (favorites.has(i.id) ? "fill-amber-300 text-amber-300" : "")} />
                        </button>
                      </div>
                      {i.description && <p className="mt-2 text-sm text-muted-foreground line-clamp-3">{i.description}</p>}
                      {i.content && (
                        <pre className="mt-3 max-h-32 overflow-auto rounded-lg border border-white/5 bg-black/40 p-3 text-[11px] leading-relaxed text-muted-foreground whitespace-pre-wrap">
{i.content}
                        </pre>
                      )}
                      <div className="mt-4 flex items-center gap-2">
                        {i.content && (
                          <Button size="sm" variant="outline" className="border-white/10 bg-white/[0.02]" onClick={() => copy(i.content!)}>
                            <Copy className="h-3.5 w-3.5" /> Copiar
                          </Button>
                        )}
                        {i.url && (
                          <a href={i.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.02] px-3 py-1.5 text-xs hover:bg-white/[0.05]">
                            <ExternalLink className="h-3.5 w-3.5" /> Abrir
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </main>
  );
}
