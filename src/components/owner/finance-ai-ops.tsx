/**
 * Visão operacional do Finance AI para o proprietário.
 * Somente números agregados — nenhum dado financeiro pessoal.
 */
import { useQuery } from "@tanstack/react-query";
import { financeOwnerOps } from "@/lib/finance/finance-ai.functions";

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/60 p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-bold">{value}</div>
    </div>
  );
}

export function FinanceAIOps() {
  const q = useQuery({ queryKey: ["owner", "finance-ai-ops"], queryFn: () => financeOwnerOps() });

  if (q.isLoading) return <div className="text-sm text-muted-foreground">Carregando indicadores do Finance AI…</div>;
  if (q.isError || !q.data) return <div className="text-sm text-rose-300">Não foi possível carregar os indicadores do Finance AI.</div>;

  const d = q.data;
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold">Finance AI — operação</h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Usuários com Finance AI" value={d.usersWithFinance} />
        <Stat label="Conexões bancárias" value={d.connections} />
        <Stat label="Contas sincronizadas" value={d.accounts} />
        <Stat label="Movimentações" value={d.transactions} />
        <Stat label="Sincronizações" value={d.syncs} />
        <Stat label="Erros de sincronização" value={d.syncErrors} />
        <Stat label="Alertas gerados" value={d.alerts} />
        <Stat label="E-mails enviados" value={`${d.emailsSent} · ${d.emailsFailed} falhas`} />
      </div>
      <div className="text-xs text-muted-foreground">
        Provedor bancário: {d.providerConfigured ? "configurado" : "não configurado"} · Webhook do provedor:{" "}
        {d.webhookConfigured ? "configurado" : "não configurado"}
      </div>
    </div>
  );
}
