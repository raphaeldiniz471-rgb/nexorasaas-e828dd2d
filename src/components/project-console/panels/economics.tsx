import { AsyncArea, Block, Metric, Panel, StatusPill, normalizeStatus, useRpcQuery } from "../shared";
import { projectEconomics } from "@/lib/project-intelligence-phase3.functions";

export default function EconomicsPanel({ projectId }: { projectId: string }) {
  const eco = useRpcQuery<any>(["console", projectId, "economics"], projectEconomics, { projectId, days: 30 });

  return (
    <Panel title="Economia" description="Custos, créditos e consumo reais dos últimos 30 dias.">
      <AsyncArea query={eco}>
        {(d: any) => (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <Metric label="Custo (30d)" value={d.costs?.totalCost != null ? `US$ ${Number(d.costs.totalCost).toFixed(4)}` : "—"} />
              <Metric label="Créditos" value={d.credits?.unlimited ? "ILIMITADO" : (d.credits?.balance ?? d.credits?.daily ?? "—")} />
              <Metric label="Abuso" value={<StatusPill status={normalizeStatus(d.abuse?.status ?? (d.abuse?.suspicious ? "fail" : "pass"))} label={d.abuse?.suspicious ? "SUSPEITO" : "LIMPO"} />} />
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              <Block title="Custos">
                <div className="text-xs text-muted-foreground">
                  {d.costs?.calls != null ? `${d.costs.calls} chamadas` : "Sem dados de chamadas"}
                  {d.costs?.totalCost != null && <span> · US$ {Number(d.costs.totalCost).toFixed(4)}</span>}
                </div>
              </Block>
              <Block title="Créditos">
                <div className="text-xs text-muted-foreground">
                  {d.credits?.unlimited ? "Uso ilimitado ativo" : `Saldo: ${d.credits?.balance ?? "—"}`}
                </div>
              </Block>
            </div>
          </div>
        )}
      </AsyncArea>
    </Panel>
  );
}
