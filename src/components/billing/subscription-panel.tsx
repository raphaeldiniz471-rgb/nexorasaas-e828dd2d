import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CalendarClock, CreditCard, Loader2, Receipt, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  cancelMySubscription,
  getMySubscription,
} from "@/lib/billing-subscription.functions";
import { formatBRL, formatLongDate, trialCountdownLabel } from "@/lib/billing/billing-core";

type Data = Awaited<ReturnType<typeof getMySubscription>>;

const STATUS_LABEL: Record<string, string> = {
  trialing: "Teste grátis ativo",
  active: "Assinatura ativa",
  past_due: "Pagamento pendente",
  canceled: "Cancelada",
  expired: "Expirada",
  pending: "Aguardando confirmação",
  paused: "Pausada",
};

const PAYMENT_LABEL: Record<string, string> = {
  paid: "Pago",
  pending: "Pendente",
  failed: "Falhou",
  refunded: "Reembolsado",
  canceled: "Cancelado",
};

export function SubscriptionPanel({ className = "" }: { className?: string }) {
  const load = useServerFn(getMySubscription);
  const cancel = useServerFn(cancelMySubscription);
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    load()
      .then((d) => setData(d as Data))
      .catch(() => undefined);
  }, [load]);

  useEffect(refresh, [refresh]);

  if (!data?.subscription) return null;
  const sub = data.subscription;
  const now = Date.now();

  async function handleCancel() {
    if (!confirm("Deseja cancelar sua assinatura? Você mantém o acesso até o fim do período atual.")) return;
    setBusy(true);
    try {
      await cancel();
      toast.success("Assinatura cancelada. Seu acesso continua até o fim do período.");
      refresh();
    } catch {
      toast.error("Não foi possível cancelar agora. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`rounded-2xl border bg-card p-5 sm:p-6 space-y-5 ${className}`}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Minha assinatura</h2>
          <p className="text-sm text-muted-foreground">
            {data.plan.name} — {formatBRL(sub.amount_cents || data.plan.priceCents)}/mês
          </p>
        </div>
        <span className="rounded-full border px-3 py-1 text-xs font-medium">
          {STATUS_LABEL[sub.status] ?? sub.status}
        </span>
      </header>

      <div className="grid gap-3 sm:grid-cols-3 text-sm">
        {sub.status === "trialing" ? (
          <div className="rounded-xl border p-3">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarClock className="h-3.5 w-3.5" /> Teste grátis
            </p>
            <p className="font-semibold">{trialCountdownLabel(sub.trial_ends_at, now)}</p>
            <p className="text-xs text-muted-foreground">Termina em {formatLongDate(sub.trial_ends_at)}</p>
          </div>
        ) : null}
        <div className="rounded-xl border p-3">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Receipt className="h-3.5 w-3.5" /> Próxima cobrança
          </p>
          <p className="font-semibold">
            {sub.cancel_at_period_end || sub.status === "canceled"
              ? "Sem novas cobranças"
              : formatLongDate(sub.status === "trialing" ? sub.trial_ends_at : sub.current_period_end)}
          </p>
        </div>
        <div className="rounded-xl border p-3">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CreditCard className="h-3.5 w-3.5" /> Cartão
          </p>
          <p className="font-semibold">
            {data.paymentMethod
              ? `${data.paymentMethod.brand ?? "Cartão"} •••• ${data.paymentMethod.last4 ?? "----"}`
              : "Não cadastrado"}
          </p>
        </div>
      </div>

      {data.payments.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm font-medium">Histórico de pagamentos</p>
          <ul className="divide-y rounded-xl border">
            {data.payments.slice(0, 10).map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate">{p.description ?? data.plan.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatLongDate(p.paid_at ?? p.created_at)}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-medium">{formatBRL(p.amount_cents ?? 0)}</p>
                  <p className="text-xs text-muted-foreground">
                    {PAYMENT_LABEL[p.status] ?? p.status}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {sub.status === "trialing" || sub.status === "active" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5" /> Cancele quando quiser, sem multa.
          </p>
          {sub.cancel_at_period_end ? (
            <span className="text-xs text-muted-foreground">Cancelamento agendado</span>
          ) : (
            <Button variant="outline" size="sm" disabled={busy} onClick={handleCancel}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Cancelar assinatura
            </Button>
          )}
        </div>
      ) : null}
    </section>
  );
}
