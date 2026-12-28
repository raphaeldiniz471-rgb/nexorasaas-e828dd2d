import { AsyncArea, Block, Metric, Panel, StatusPill, normalizeStatus, useRpcQuery } from "@/components/project-console/shared";
import { workspaceHealth, workspaceOverview } from "@/lib/workspace/workspace.functions";

export default function WorkspaceOverviewPanel({ workspaceId }: { workspaceId: string }) {
  const ov = useRpcQuery<any>(["workspace", workspaceId, "overview"], workspaceOverview, { workspaceId });
  const health = useRpcQuery<any>(["workspace", workspaceId, "health"], workspaceHealth, { workspaceId });

  return (
    <Panel title="Visão geral" description="O estado real deste espaço de trabalho agora.">
      <AsyncArea query={ov}>
        {(d: any) => (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Metric label="Projetos ativos" value={d.projects?.active ?? 0} hint={`${d.projects?.archived ?? 0} arquivados · ${d.projects?.trashed ?? 0} na lixeira`} />
              <Metric label="Pessoas" value={d.team?.members ?? 1} hint={`${d.team?.pendingInvites ?? 0} convite(s) pendente(s)`} />
              <Metric
                label="Créditos disponíveis"
                value={d.credits?.unlimited ? "ILIMITADO" : (d.credits?.available ?? 0)}
                hint={d.credits?.unlimited ? "conta sem limite" : `${d.credits?.daily ?? 0} do dia + ${d.credits?.purchased ?? 0} comprados`}
              />
              <Metric label="Créditos usados (30d)" value={d.credits?.consumed30d ?? 0} hint="somente operações de IA/processamento" />
            </div>

            <Block title="Saúde do espaço" right={health.data ? <StatusPill status={normalizeStatus(health.data.overall)} label={String(health.data.overall ?? "").toUpperCase()} /> : undefined}>
              <AsyncArea query={health}>
                {(h: any) => (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(h.checks ?? []).map((c: any) => (
                      <div key={c.key} className="flex items-start justify-between gap-3 rounded-lg border border-border/50 bg-muted/10 p-3">
                        <div className="min-w-0">
                          <div className="text-xs font-medium">{c.label}</div>
                          <div className="text-[11px] text-muted-foreground break-words">{c.detail}</div>
                        </div>
                        <StatusPill status={normalizeStatus(c.status)} label={String(c.status).toUpperCase()} />
                      </div>
                    ))}
                  </div>
                )}
              </AsyncArea>
            </Block>
          </div>
        )}
      </AsyncArea>
    </Panel>
  );
}
