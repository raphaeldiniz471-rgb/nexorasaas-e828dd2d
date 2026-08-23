import { useQueryClient } from "@tanstack/react-query";
import { Activity, HeartPulse, Wrench } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ActionResult, AsyncArea, Block, DataView, Metric, Panel, RawDetails, StatusPill, normalizeStatus, useRpcAction, useRpcQuery } from "../shared";
import { autoHealProject, listProjectAlerts, monitorProjectHealth, updateProjectAlert } from "@/lib/project-intelligence-phase3.functions";
import { projectCollaboration } from "@/lib/project-intelligence-phase3.functions";

export default function MonitoringPanel({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const monitor = useRpcAction<{ projectId: string }>(monitorProjectHealth);
  const heal = useRpcAction<{ projectId: string }>(autoHealProject);
  const alerts = useRpcQuery<any>(["console", projectId, "alerts"], listProjectAlerts, {});
  const ack = useRpcAction<{ id: string; status: "open" | "acknowledged" | "resolved" }>(updateProjectAlert);
  const collab = useRpcQuery<any>(["console", projectId, "collab"], projectCollaboration, { projectId });

  const refreshAlerts = () => qc.invalidateQueries({ queryKey: ["console", projectId, "alerts"] });

  return (
    <Panel
      title="Monitoramento"
      description="Monitoring, health score, alertas, auto-healing e atividade — sempre com dados medidos."
      actions={
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="gap-1" disabled={monitor.isPending} onClick={() => monitor.mutate({ projectId })}>
            <HeartPulse className="h-3.5 w-3.5" /> Medir agora
          </Button>
          <Button
            size="sm"
            variant="secondary"
            className="gap-1"
            disabled={heal.isPending}
            onClick={() => heal.mutate({ projectId }, { onSuccess: () => refreshAlerts() })}
          >
            <Wrench className="h-3.5 w-3.5" /> Auto-healing
          </Button>
        </div>
      }
    >
      <Block title="Health score">
        <ActionResult mutation={monitor}>
          {(d: any) => (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <Metric label="Score" value={d.health?.score ?? "NOT MEASURED"} hint={d.health?.grade ? `nota ${d.health.grade}` : ""} />
                <Metric label="Disponibilidade" value={<StatusPill status={normalizeStatus(d.report?.availability, d.report?.availability !== "unpublished")} label={d.report?.availability} />} />
                <Metric label="Checks" value={d.report?.checks?.length ?? 0} />
              </div>
              <div className="grid gap-2 md:grid-cols-2">
                {Object.entries(d.health?.breakdown ?? {}).map(([k, v]: [string, any]) => (
                  <div key={k} className="flex items-center justify-between gap-2 rounded-md border border-border/50 p-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium">{k}</div>
                      <div className="text-muted-foreground truncate">{v.detail}</div>
                    </div>
                    <StatusPill status={!v.measured ? "not_measured" : v.score >= 80 ? "pass" : v.score >= 50 ? "warning" : "fail"} label={v.measured ? String(v.score) : undefined} />
                  </div>
                ))}
              </div>
              <RawDetails value={d} />
            </div>
          )}
        </ActionResult>
      </Block>

      <Block title="Auto-healing">
        <ActionResult mutation={heal}>
          {(d: any) => (
            <div className="space-y-2 text-xs">
              <div className="flex flex-wrap gap-2">
                <StatusPill status={d.applied ? "pass" : d.attempted ? "warning" : "not_measured"} label={d.applied ? "CORRIGIDO" : d.attempted ? "TENTADO" : "SEM ANOMALIA"} />
                {d.destructiveBlocked && <StatusPill status="fail" label="AÇÃO DESTRUTIVA BLOQUEADA" />}
              </div>
              <DataView value={d} />
            </div>
          )}
        </ActionResult>
      </Block>

      <Block title="Alertas">
        <AsyncArea query={alerts} isEmpty={(d: any) => !(Array.isArray(d) ? d : d?.alerts)?.length} emptyLabel="Nenhum alerta registrado.">
          {(d: any) => {
            const list: any[] = Array.isArray(d) ? d : (d.alerts ?? []);
            return (
              <div className="space-y-2">
                {list.map((a: any) => (
                  <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/50 p-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{a.title ?? a.kind}</div>
                      <div className="text-muted-foreground truncate">{a.message}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {a.created_at ? new Date(a.created_at).toLocaleString() : ""} · projeto {String(a.project_id ?? "—").slice(0, 8)} · {a.severity}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusPill status={normalizeStatus(a.status)} label={a.status} />
                      {a.status !== "resolved" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={ack.isPending}
                          onClick={() =>
                            ack.mutate(
                              { id: a.id, status: a.status === "open" ? "acknowledged" : "resolved" },
                              { onSuccess: () => { toast.success("Alerta atualizado"); refreshAlerts(); }, onError: (e) => toast.error(e.message) },
                            )
                          }
                        >
                          {a.status === "open" ? "Reconhecer" : "Resolver"}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            );
          }}
        </AsyncArea>
      </Block>

      <Block title="Atividade" right={<Activity className="h-4 w-4 text-muted-foreground" />}>
        <AsyncArea query={collab} isEmpty={(d: any) => !d?.timeline?.length} emptyLabel="Sem atividade registrada.">
          {(d: any) => (
            <ul className="space-y-1 text-xs">
              {d.timeline.slice(0, 25).map((t: any, i: number) => (
                <li key={i} className="flex justify-between gap-2 border-b border-border/40 pb-1">
                  <span className="truncate">{t.title ?? t.action ?? t.kind}</span>
                  <span className="text-muted-foreground shrink-0">{t.at ? new Date(t.at).toLocaleString() : ""}</span>
                </li>
              ))}
            </ul>
          )}
        </AsyncArea>
      </Block>
    </Panel>
  );
}
