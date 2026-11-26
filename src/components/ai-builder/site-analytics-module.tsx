import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Globe, Users, ExternalLink, Loader2, Rocket } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { listMySites } from "@/lib/site-publish.functions";
import { supabase } from "@/integrations/supabase/client";
import { useProjectPages } from "@/hooks/use-project-pages";
import { ProjectLoadMore } from "./project-load-more";
import { mapWithConcurrency } from "@/lib/async-pool";

export function SiteAnalyticsModule() {
  const sites = useProjectPages();

  const leads = useQuery({
    queryKey: ["site-lead-counts", sites.items.map((s) => s.id)],
    queryFn: async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) throw new Error("Sessão indisponível.");
      const uid = data.user.id;
      const rows = await mapWithConcurrency(sites.items.filter((s) => s.publication), 3, async (site) => {
        const { count, error } = await supabase.from("site_leads").select("id", { count: "exact", head: true }).eq("site_id", site.publication?.id ?? "").eq("owner_id", uid);
        if (error) throw new Error("Métricas indisponíveis.");
        return [site.id, count ?? 0] as const;
      });
      return new Map(rows);
    },
    enabled: sites.items.length > 0,
    staleTime: 60_000,
    retry: 1,
  });

  const totals = useQuery({ queryKey: ["site-analytics-totals"], queryFn: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw new Error("Sessão indisponível.");
    const [published, captured] = await Promise.all([
      supabase.from("published_sites").select("id", { head: true, count: "exact" }).eq("user_id", data.user.id),
      supabase.from("site_leads").select("id", { head: true, count: "exact" }).eq("owner_id", data.user.id),
    ]);
    if (published.error || captured.error) throw new Error("Métricas indisponíveis.");
    return { published: published.count ?? 0, leads: captured.count ?? 0 };
  }, staleTime: 60_000, retry: 1 });
  const total = sites.total;
  const published = totals.data?.published ?? 0;
  const totalLeads = totals.data?.leads ?? 0;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 pb-6">
      <header className="flex items-center gap-2">
        <div className="h-10 w-10 rounded-lg bg-secondary grid place-items-center">
          <BarChart3 className="h-5 w-5 text-foreground" />
        </div>
        <div>
          <h1 className="text-xl font-semibold">Analytics dos Sites</h1>
          <p className="text-xs text-muted-foreground">Métricas e desempenho de cada site criado.</p>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="card-premium rounded-lg p-5">
          <div className="text-xs text-muted-foreground">Sites criados</div>
          <div className="text-2xl font-bold mt-1">{total}</div>
        </Card>
        <Card className="card-premium rounded-lg p-5">
          <div className="text-xs text-muted-foreground">Publicados</div>
          <div className="text-2xl font-bold mt-1 text-foreground">{published}</div>
        </Card>
        <Card className="card-premium rounded-lg p-5">
          <div className="text-xs text-muted-foreground">Leads capturados</div>
          <div className="text-2xl font-bold mt-1 text-primary">{totalLeads}</div>
        </Card>
      </div>

      {sites.isLoading ? (
        <Card className="p-10 grid place-items-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></Card>
      ) : sites.isError && !sites.items.length ? <Button variant="outline" onClick={() => void sites.refetch()}>Tentar novamente</Button> : !sites.items.length ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">Nenhum site criado ainda.</Card>
      ) : (
        <div className="space-y-2">
          {sites.items.map((s) => {
            const count = leads.data?.get(s.id) ?? 0;
            const url = s.publication
              ? ((s as unknown as { publicUrl?: string | null }).publicUrl ?? `https://${s.publication.slug}.mynexora.org`)
              : null;
            return (
              <Card key={s.id} className="card-premium rounded-lg p-4 flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-primary/10 grid place-items-center shrink-0">
                  <Rocket className="h-4 w-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{s.name}</div>
                  <div className="text-[11px] text-muted-foreground inline-flex items-center gap-2">
                    {s.publication ? (
                      <Badge variant="outline" className="border-primary/30 text-foreground">Publicado</Badge>
                    ) : (
                      <Badge variant="outline" className="border-border/60 text-muted-foreground">Rascunho</Badge>
                    )}
                    {s.domains.length > 0 && (
                      <span className="inline-flex items-center gap-1"><Globe className="h-3 w-3" />{s.domains.length} domínio(s)</span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <div className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
                    <Users className="h-3.5 w-3.5" /> {count}
                  </div>
                  <div className="text-[10px] text-muted-foreground">leads</div>
                </div>
                {url && (
                  <a href={url} target="_blank" rel="noopener" className="text-primary hover:text-primary">
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </Card>
            );
          })}
        </div>
      )}
      <ProjectLoadMore hasMore={sites.hasNextPage} loading={sites.isFetchingNextPage} failed={sites.isFetchNextPageError} onLoad={() => void sites.fetchNextPage()} />
    </div>
  );
}
