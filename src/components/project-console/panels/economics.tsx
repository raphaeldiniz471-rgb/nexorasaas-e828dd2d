import { AsyncArea, Block, DataView, Metric, Panel, RawDetails, StatusPill, normalizeStatus, useRpcQuery } from "../shared";
import { projectEconomics } from "@/lib/project-intelligence-phase3.functions";

export default function EconomicsPanel({ projectId }: { projectId: string }) {
  const eco = useRpcQuery<any>(["console", projectId, "economics"], projectEconomics, { projectId, days: 30 });

  return (
    <Panel title="Economia" description="Custos medidos, créditos, faturamento, detecção de abuso e analytics reais dos últimos 30 dias.">
      <AsyncArea query={eco}>
        {(d: any) => (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <Metric label="Custo medido (30d)" value={d.costs?.totalCost != null ? `US$ ${Number(d.costs.totalCost).toFixed(4)}` : "NOT MEASURED"} hint={`${d.costs?.calls ?? 0} chamadas`} />
              <Metric label="Créditos" value={d.credits?.unlimited ? "ILIMITADO" : (d.credits?.balance ?? d.credits?.daily ?? "NOT MEASURED")} hint={d.credits?.resetAt ? `reset ${new Date(d.credits.resetAt).toLocaleString()}` : ""} />
              <Metric label="Abuso" value={<StatusPill status={normalizeStatus(d.abuse?.status ?? (d.abuse?.suspicious ? "fail" : "pass"))} label={d.abuse?.suspicious ? "SUSPEITO" : "LIMPO"} />} />
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              <Block title="Custos"><div className="text-xs"><DataView value={d.costs} /></div></Block>
              <Block title="Créditos"><div className="text-xs"><DataView value={d.credits} /></div></Block>
              <Block title="Faturamento"><div className="text-xs"><DataView value={d.billing} /></div></Block>
              <Block title="Abuso"><div className="text-xs"><DataView value={d.abuse} /></div></Block>
            </div>
            <Block title="Analytics do projeto"><div className="text-xs"><DataView value={d.analytics} /></div></Block>
            <RawDetails value={d} />
          </div>
        )}
      </AsyncArea>
    </Panel>
  );
}
