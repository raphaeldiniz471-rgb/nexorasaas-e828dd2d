import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AsyncArea, Block, Metric, Panel, StatusPill, normalizeStatus, useRpcQuery } from "../shared";
import { getProjectOverview } from "@/lib/project-intelligence.functions";
import { projectControlCenterData } from "@/lib/project-intelligence-phase3.functions";

export default function OverviewPanel({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const overview = useRpcQuery<any>(["console", projectId, "overview"], getProjectOverview, { projectId });
  const center = useRpcQuery<any>(["console", projectId, "control-center"], projectControlCenterData, { projectId });

  return (
    <Panel
      title="Visão geral"
      description="Estado atual do projeto e atividade recente."
      actions={
        <Button
          size="sm"
          variant="outline"
          className="gap-1"
          onClick={() => qc.invalidateQueries({ queryKey: ["console", projectId] })}
        >
          <RefreshCw className="h-3.5 w-3.5" /> Atualizar
        </Button>
      }
    >
      <AsyncArea query={overview}>
        {(data) => (
          <div className="grid gap-3 sm:grid-cols-3">
            <Metric label="Status geral" value={<StatusPill status={data?.ok ? "pass" : "warning"} label={data?.ok ? "ok" : "atenção"} />} />
            <Metric label="Confiança" value={data?.confidence ?? "—"} />
            <Metric label="Alertas" value={data?.findings?.length ?? 0} />
          </div>
        )}
      </AsyncArea>

      <AsyncArea query={center}>
        {(c) => (
          <div className="grid gap-3 md:grid-cols-2">
            <Block title="Alertas abertos">
              {c.alerts?.length ? (
                <div className="space-y-2">
                  {c.alerts.slice(0, 5).map((a: any) => (
                    <div key={a.id} className="flex items-start justify-between gap-2 rounded-md border border-border/50 p-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{a.title ?? a.kind}</div>
                        <div className="text-muted-foreground truncate">{a.message}</div>
                      </div>
                      <StatusPill status={normalizeStatus(a.severity === "critical" ? "fail" : a.severity)} label={a.severity} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Nenhum alerta aberto.</p>
              )}
            </Block>
            <Block title="Atividade recente">
              {c.timeline?.length ? (
                <ul className="space-y-1.5 text-xs">
                  {c.timeline.slice(0, 8).map((t: any, i: number) => (
                    <li key={i} className="flex justify-between gap-2 border-b border-border/40 pb-1">
                      <span className="truncate">{t.title ?? t.action ?? t.kind}</span>
                      <span className="text-muted-foreground shrink-0">{t.at ? new Date(t.at).toLocaleString("pt-BR") : ""}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">Sem atividade registrada.</p>
              )}
            </Block>
          </div>
        )}
      </AsyncArea>
    </Panel>
  );
}
