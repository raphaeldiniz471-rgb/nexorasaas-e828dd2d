/**
 * NEXORA — SEGURANÇA E AUDITORIA: eventos críticos reais do projeto.
 */
import { ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AsyncArea, Block, Metric, Panel, useRpcQuery } from "../shared";
import { listProjectAudit, listProjectTransfers } from "@/lib/project-ecosystem.functions";

type Event = {
  id: string;
  action: string;
  entity: string;
  entity_id: string | null;
  result: string;
  metadata: Record<string, unknown>;
  created_at: string;
};

export default function SecurityPanel({ projectId }: { projectId: string }) {
  const audit = useRpcQuery<{ events: Event[] }>(["console", projectId, "audit"], listProjectAudit, { projectId });
  const transfers = useRpcQuery<{ transfers: any[] }>(["console", projectId, "transfers"], listProjectTransfers, { projectId });

  return (
    <Panel title="Segurança" description="Audit log real: quem fez, o que mudou, quando e com que resultado.">
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <Metric label="Eventos" value={audit.data?.events.length ?? "—"} />
          <Metric label="Transferências" value={transfers.data?.transfers.length ?? "—"} />
          <Metric label="Isolamento" value="RLS por conta" hint="políticas aplicadas no backend" />
        </div>

        <Block title="Transferências de propriedade" right={<ShieldCheck className="h-4 w-4 text-muted-foreground" />}>
          <AsyncArea query={transfers} isEmpty={(d) => !d.transfers.length} emptyLabel="Nenhuma transferência registrada.">
            {(d) => (
              <ul className="space-y-1.5 text-xs">
                {d.transfers.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-2 rounded border border-border/50 p-2">
                    <Badge
                      variant="outline"
                      className={t.status === "COMPLETED" ? "border-emerald-500/30 text-emerald-400" : "border-rose-500/30 text-rose-400"}
                    >
                      {t.status}
                    </Badge>
                    <span>{t.to_email}</span>
                    <span className="text-muted-foreground">{new Date(t.created_at).toLocaleString()}</span>
                    {t.failure_reason && <span className="text-rose-400">{t.failure_reason}</span>}
                  </li>
                ))}
              </ul>
            )}
          </AsyncArea>
        </Block>

        <Block title="Audit log">
          <AsyncArea query={audit} isEmpty={(d) => !d.events.length} emptyLabel="Nenhum evento crítico registrado ainda.">
            {(d) => (
              <ul className="max-h-80 space-y-1.5 overflow-auto text-xs">
                {d.events.map((e) => (
                  <li key={e.id} className="rounded border border-border/50 p-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{e.action}</span>
                      <Badge variant="outline" className="text-[10px]">{e.entity}</Badge>
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${e.result === "ok" ? "border-emerald-500/30 text-emerald-400" : "border-amber-500/30 text-amber-400"}`}
                      >
                        {e.result}
                      </Badge>
                      <span className="ml-auto text-muted-foreground">{new Date(e.created_at).toLocaleString()}</span>
                    </div>
                    {Object.keys(e.metadata ?? {}).length > 0 && (
                      <pre className="mt-1 overflow-x-auto text-[11px] text-muted-foreground">{JSON.stringify(e.metadata)}</pre>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </AsyncArea>
        </Block>
      </div>
    </Panel>
  );
}
