import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  getOperationsOverview,
  listOperationalProjects,
  rollbackToVersion,
  runHealthCheckNow,
} from "@/lib/saas-operations.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/operacoes")({
  head: () => ({
    meta: [
      { title: "Operações dos SaaS · Nexora" },
      { name: "description", content: "Monitoramento, health check, erros por tenant e histórico de releases dos SaaS gerados pela Nexora." },
      { property: "og:title", content: "Operações dos SaaS · Nexora" },
      { property: "og:description", content: "Painel operacional: saúde, logs isolados por tenant, métricas e rollback de releases." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: OperationsPage,
});

const statusTone: Record<string, string> = {
  healthy: "bg-primary/15 text-primary",
  degraded: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  down: "bg-destructive/15 text-destructive",
};

function OperationsPage() {
  const qc = useQueryClient();
  const listProjects = useServerFn(listOperationalProjects);
  const overviewFn = useServerFn(getOperationsOverview);
  const healthFn = useServerFn(runHealthCheckNow);
  const rollbackFn = useServerFn(rollbackToVersion);
  const [selected, setSelected] = useState<string>("");

  const projects = useQuery({ queryKey: ["ops-projects"], queryFn: () => listProjects() });
  const current = useMemo(
    () => projects.data?.find((p) => p.projectId === selected) ?? projects.data?.[0],
    [projects.data, selected],
  );

  const overview = useQuery({
    queryKey: ["ops-overview", current?.projectId],
    enabled: Boolean(current),
    queryFn: () =>
      overviewFn({ data: { projectId: current!.projectId, organizationId: current!.organizationId } }),
  });

  const health = useMutation({
    mutationFn: () => healthFn({ data: { projectId: current!.projectId, organizationId: current!.organizationId } }),
    onSuccess: (r) => {
      toast.success(`Health check: ${r.status} (${r.latency}ms)`);
      qc.invalidateQueries({ queryKey: ["ops-overview", current?.projectId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const rollback = useMutation({
    mutationFn: (version: number) =>
      rollbackFn({
        data: {
          projectId: current!.projectId,
          organizationId: current!.organizationId,
          targetVersion: version,
          reason: "rollback manual pelo painel de operações",
        },
      }),
    onSuccess: (r) => {
      toast.success(`Rollback aplicado → ${r.releaseId}`);
      qc.invalidateQueries({ queryKey: ["ops-overview", current?.projectId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const h = overview.data?.health as
    | { status: string; database_status: string; runtime_status: string; frontend_status: string; latency: number; last_check: string }
    | null
    | undefined;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-8">
      <header className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Operações dos SaaS</h1>
          <p className="text-sm text-muted-foreground">
            Saúde, erros isolados por tenant, métricas de runtime e histórico de releases.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={current?.projectId ?? ""} onValueChange={setSelected}>
            <SelectTrigger className="w-full sm:w-[240px]">
              <SelectValue placeholder="Selecionar SaaS" />
            </SelectTrigger>
            <SelectContent>
              {(projects.data ?? []).map((p) => (
                <SelectItem key={p.projectId} value={p.projectId}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={() => health.mutate()} disabled={!current || health.isPending}>
            {health.isPending ? "Verificando…" : "Health check"}
          </Button>
        </div>
      </header>

      <section className="grid gap-4 md:grid-cols-4">
        {[
          { label: "Status geral", value: h?.status ?? "—" },
          { label: "Banco", value: h?.database_status ?? "—" },
          { label: "Runtime", value: h?.runtime_status ?? "—" },
          { label: "Frontend", value: h?.frontend_status ?? "—" },
        ].map((k) => (
          <Card key={k.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{k.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <Badge className={statusTone[k.value] ?? "bg-muted text-muted-foreground"}>{k.value}</Badge>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Erros (24h)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(overview.data?.errors24h ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhum erro registrado nas últimas 24 horas.</p>
            )}
            {(overview.data?.errors24h ?? []).map((e) => (
              <div key={e.id} className="flex items-center justify-between rounded-md border border-border/60 px-3 py-2 text-sm">
                <span className="font-medium">{e.error_code}</span>
                <span className="text-muted-foreground">{e.component ?? e.route ?? "—"}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Eventos operacionais</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(overview.data?.events ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">Sem eventos registrados.</p>
            )}
            {(overview.data?.events ?? []).slice(0, 12).map((ev) => (
              <div key={ev.id} className="rounded-md border border-border/60 px-3 py-2 text-sm">
                <div className="flex items-center justify-between">
                  <Badge variant="outline">{ev.event_type}</Badge>
                  <span className="text-xs text-muted-foreground">{ev.source}</span>
                </div>
                <p className="mt-1 text-muted-foreground">{ev.message}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Releases</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {(overview.data?.releases ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhum release registrado para este SaaS.</p>
          )}
          {(overview.data?.releases ?? []).map((r) => (
            <div key={r.release_id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 px-3 py-2 text-sm">
              <div className="flex items-center gap-3">
                <span className="font-medium">v{r.version}</span>
                <span className="text-muted-foreground">{r.release_id}</span>
                <Badge variant={r.status === "published" ? "default" : "outline"}>{r.status}</Badge>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={rollback.isPending || r.status !== "published"}
                onClick={() => rollback.mutate(r.version)}
              >
                Rollback para v{r.version}
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
