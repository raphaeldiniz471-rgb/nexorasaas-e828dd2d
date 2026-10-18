import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getTalkMonitor } from "@/lib/talk-core/monitor.functions";
export function TalkMonitor() {
  const query = useQuery({ queryKey: ["owner-talk-monitor"], queryFn: useServerFn(getTalkMonitor), refetchInterval: 15000 });
  const data = query.data;
  return <section className="space-y-5 text-foreground" aria-label="Supervisão Talk Core">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">Supervisão Talk Core</h2>
      <Button size="sm" variant="outline" onClick={() => query.refetch()} disabled={query.isFetching}><RefreshCw className="mr-2 size-4" />Atualizar</Button>
    </header>
    {query.isPending && <p role="status">Consultando registros…</p>}
    {query.isError && <p role="alert" className="text-destructive">Não foi possível consultar a supervisão.</p>}
    {data && <>
      <p className="text-xs text-muted-foreground">Últimas 24 horas · até 30 registros por área · atualizado {new Date(data.updatedAt).toLocaleString("pt-BR")}</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data.modules.map((module) => <article key={module.name} className="rounded-md border border-border bg-card p-4 text-card-foreground">
          <h3 className="font-medium">{module.name}</h3>
          {!module.available ? <p className="mt-2 text-destructive">Consulta indisponível</p> : <>
            <p className="my-2 text-xs text-muted-foreground">{module.rows.length} registros · {module.rows.filter((r) => r.status === "falha").length} falhas</p>
            {module.rows.length === 0 && <p className="text-sm text-muted-foreground">Sem registros recentes.</p>}
            {module.rows.slice(0, 3).map((row) => <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-2 text-xs">
              <Badge variant={row.status === "falha" ? "destructive" : "outline"}>{row.status}</Badge>
              <span>{row.ms === null ? "—" : `${row.ms} ms`}</span>
              <time className="text-muted-foreground">{row.at ? new Date(row.at).toLocaleTimeString("pt-BR") : "—"}</time>
            </div>)}
          </>}
        </article>)}
      </div>
      <section className="space-y-2">
        <h3 className="font-semibold">Execuções supervisionadas do Assistente</h3>
        {!data.executionsAvailable && <p className="text-destructive">Histórico indisponível.</p>}
        {data.executionsAvailable && !data.executions.length && <p className="text-sm text-muted-foreground">Nenhuma execução supervisionada registrada.</p>}
        {data.executions.map((run) => <div key={run.id} className="flex flex-wrap justify-between gap-2 border-b border-border py-2 text-sm">
          <span>{run.guardian} · {run.kind}</span><span>{run.ms} ms · {run.verified}/{run.units} contratos válidos</span>
          <time className="text-muted-foreground">{new Date(run.at).toLocaleString("pt-BR")}</time>
        </div>)}
      </section>
      <p className="text-xs text-muted-foreground">Criador de Criativos: preservado. Avatar: não exibido. Custos exatos por turno: indisponíveis.</p>
    </>}
  </section>;
}