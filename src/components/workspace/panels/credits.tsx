import { AsyncArea, Block, EmptyState, Metric, Panel, useRpcQuery } from "@/components/project-console/shared";
import { Badge } from "@/components/ui/badge";
import { workspaceCredits } from "@/lib/workspace/resources.functions";

function Bars({ rows }: { rows: { label: string; credits: number }[] }) {
  if (!rows.length) return <EmptyState>Nenhum consumo registrado no período.</EmptyState>;
  const max = Math.max(...rows.map((r) => r.credits), 1);
  return (
    <div className="space-y-2">
      {rows.slice(0, 8).map((r) => (
        <div key={r.label} className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="truncate text-muted-foreground">{r.label}</span>
            <span className="tabular-nums font-medium">{r.credits}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted/40">
            <div className="h-full rounded-full bg-primary/70" style={{ width: `${(r.credits / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function WorkspaceCreditsPanel({ workspaceId }: { workspaceId: string }) {
  const q = useRpcQuery<any>(["workspace", workspaceId, "credits"], workspaceCredits, { workspaceId, days: 30 });

  return (
    <Panel title="Créditos, uso e custos" description="Economia de créditos oficial do Nexora — sempre pelo motor central.">
      <AsyncArea query={q}>
        {(d: any) => (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Metric label="Disponível agora" value={d.wallet.unlimited ? "ILIMITADO" : d.wallet.total} hint={`plano ${String(d.wallet.plan).toUpperCase()}`} />
              <Metric label="Do dia" value={d.wallet.free} hint={d.wallet.nextResetAt ? `renova em ${new Date(d.wallet.nextResetAt).toLocaleString("pt-BR")}` : undefined} />
              <Metric label="Comprados" value={d.wallet.purchased} hint="não expiram na renovação diária" />
              <Metric label="Reservados" value={d.wallet.reserved} hint="operações em andamento" />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Metric label={`Consumo (${d.period.days}d)`} value={d.period.consumed} hint={`${d.period.operations} operações`} />
              <Metric label="Estornado" value={d.period.refunded} hint="liberações e devoluções" />
              <Metric label="Média por operação" value={d.period.operations ? Math.round(d.period.consumed / d.period.operations) : 0} />
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              <Block title="Por tipo de operação"><Bars rows={d.byOperation} /></Block>
              <Block title="Por projeto"><Bars rows={d.byProject} /></Block>
            </div>

            <Block title="Histórico de transações">
              {d.history.length === 0 ? (
                <EmptyState>Nenhuma transação no período.</EmptyState>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-xs">
                    <thead>
                      <tr className="text-left text-muted-foreground">
                        <th className="py-2 pr-3 font-medium">Quando</th>
                        <th className="px-2 py-2 font-medium">Tipo</th>
                        <th className="px-2 py-2 font-medium">Operação</th>
                        <th className="px-2 py-2 font-medium">Projeto</th>
                        <th className="px-2 py-2 font-medium text-right">Créditos</th>
                        <th className="px-2 py-2 font-medium text-right">Saldo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.history.map((h: any) => (
                        <tr key={h.id} className="border-t border-border/40">
                          <td className="py-2 pr-3 whitespace-nowrap">{new Date(h.at).toLocaleString("pt-BR")}</td>
                          <td className="px-2 py-2"><Badge variant="outline" className="text-[10px]">{h.entryType}</Badge></td>
                          <td className="px-2 py-2 max-w-[220px] truncate">{h.description ?? h.kind ?? "—"}</td>
                          <td className="px-2 py-2">{h.projectName ?? "—"}</td>
                          <td className="px-2 py-2 text-right tabular-nums">{h.delta}</td>
                          <td className="px-2 py-2 text-right tabular-nums">{h.balanceAfter ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Block>
          </div>
        )}
      </AsyncArea>
    </Panel>
  );
}
