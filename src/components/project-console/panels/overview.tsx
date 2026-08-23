import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AsyncArea, Block, DataView, Metric, Panel, RawDetails, StatusPill, normalizeStatus, useRpcQuery } from "../shared";
import { getProjectOverview } from "@/lib/project-intelligence.functions";
import { projectControlCenterData } from "@/lib/project-intelligence-phase3.functions";

export default function OverviewPanel({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const overview = useRpcQuery<any>(["console", projectId, "overview"], getProjectOverview, { projectId });
  const center = useRpcQuery<any>(["console", projectId, "control-center"], projectControlCenterData, { projectId });

  return (
    <Panel
      title="Visão geral"
      description="Dados reais do Project Brain, Control Center, alertas, atividade e ambientes."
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
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Metric label="Project Brain" value={<StatusPill status={data?.ok ? "pass" : "warning"} />} />
              <Metric label="Achados" value={data?.findings?.length ?? 0} hint={data?.findings?.[0]?.message ?? data?.findings?.[0] ?? ""} />
              <Metric label="Confiança" value={data?.confidence ?? "—"} />
              <Metric label="Fonte" value={data?.source ?? "project_brain"} />
            </div>
            <Block title="Resumo do projeto">
              <DataView value={data?.data ?? data} />
            </Block>
          </div>
        )}
      </AsyncArea>

      <AsyncArea query={center}>
        {(c) => (
          <div className="grid gap-3 lg:grid-cols-2">
            <Block title="Alertas abertos">
              {c.alerts?.length ? (
                <div className="space-y-2">
                  {c.alerts.slice(0, 8).map((a: any) => (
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
                      <span className="text-muted-foreground shrink-0">{t.at ? new Date(t.at).toLocaleString() : ""}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">Sem atividade registrada.</p>
              )}
            </Block>
            <Block title="Ambientes"><DataView value={c.environments} /></Block>
            <Block title="Créditos e analytics">
              <DataView value={{ credits: c.credits, analytics: c.analytics }} />
            </Block>
            <div className="lg:col-span-2"><RawDetails value={c} /></div>
          </div>
        )}
      </AsyncArea>
    </Panel>
  );
}
