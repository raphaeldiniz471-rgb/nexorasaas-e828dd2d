import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Globe, Users, ExternalLink, Loader2, Rocket } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { listMySites } from "@/lib/site-publish.functions";
import { supabase } from "@/integrations/supabase/client";

export function SiteAnalyticsModule() {
  const listFn = useServerFn(listMySites);
  const sites = useQuery({ queryKey: ["my-sites"], queryFn: () => listFn() });

  const leads = useQuery({
    queryKey: ["site-lead-counts"],
    queryFn: async () => {
      const { data } = await supabase.from("site_leads").select("project_id");
      const map = new Map<string, number>();
      (data ?? []).forEach((r: any) => {
        if (!r.project_id) return;
        map.set(r.project_id, (map.get(r.project_id) ?? 0) + 1);
      });
      return map;
    },
  });

  const total = sites.data?.length ?? 0;
  const published = sites.data?.filter((s) => s.publication).length ?? 0;
  const totalLeads = leads.data ? [...leads.data.values()].reduce((a, b) => a + b, 0) : 0;

  return (
    <div className="space-y-6 max-w-5xl">
      <header className="flex items-center gap-2">
        <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-violet-500 to-blue-500 grid place-items-center">
          <BarChart3 className="h-5 w-5 text-foreground" />
        </div>
        <div>
          <h1 className="text-xl font-semibold">Analytics dos Sites</h1>
          <p className="text-xs text-muted-foreground">Métricas e desempenho de cada site criado.</p>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Sites criados</div>
          <div className="text-2xl font-bold mt-1">{total}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Publicados</div>
          <div className="text-2xl font-bold mt-1 text-emerald-300">{published}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Leads capturados</div>
          <div className="text-2xl font-bold mt-1 text-violet-300">{totalLeads}</div>
        </Card>
      </div>

      {sites.isLoading ? (
        <Card className="p-10 grid place-items-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></Card>
      ) : !sites.data?.length ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">Nenhum site criado ainda.</Card>
      ) : (
        <div className="space-y-2">
          {sites.data.map((s) => {
            const count = leads.data?.get(s.id) ?? 0;
            const url = s.publication
              ? ((s as unknown as { publicUrl?: string | null }).publicUrl ?? `https://${s.publication.slug}.mynexora.org`)
              : null;
            return (
              <Card key={s.id} className="p-4 flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-violet-500/15 grid place-items-center shrink-0">
                  <Rocket className="h-4 w-4 text-violet-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{s.name}</div>
                  <div className="text-[11px] text-muted-foreground inline-flex items-center gap-2">
                    {s.publication ? (
                      <Badge variant="outline" className="border-emerald-500/40 text-emerald-300">Publicado</Badge>
                    ) : (
                      <Badge variant="outline" className="border-border/60 text-muted-foreground">Rascunho</Badge>
                    )}
                    {s.domains.length > 0 && (
                      <span className="inline-flex items-center gap-1"><Globe className="h-3 w-3" />{s.domains.length} domínio(s)</span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <div className="inline-flex items-center gap-1 text-sm font-semibold text-violet-300">
                    <Users className="h-3.5 w-3.5" /> {count}
                  </div>
                  <div className="text-[10px] text-muted-foreground">leads</div>
                </div>
                {url && (
                  <a href={url} target="_blank" rel="noopener" className="text-violet-300 hover:text-violet-200">
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
