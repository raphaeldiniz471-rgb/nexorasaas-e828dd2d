import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Sparkles, Zap, Gift, Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getCreditsState, listPackages, listPurchases, listLedger } from "@/lib/credits.functions";
import { listCreditEconomy, listCreditOperationTypes } from "@/lib/credit-engine/credit-engine.functions";
import { reconcileMpPayments } from "@/lib/mp.functions";
import { CheckoutDialog } from "@/components/billing/checkout-dialog";

export const Route = createFileRoute("/_authenticated/creditos")({
  component: CreditosPage,
  head: () => ({ meta: [{ title: "Créditos Nexora" }] }),
});

function formatCountdown(target: string): string {
  const diff = new Date(target).getTime() - Date.now();
  if (diff <= 0) return "renovando…";
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return `${h}h ${m}m ${s}s`;
}

function CreditosPage() {
  const stateFn = useServerFn(getCreditsState);
  const pkgFn = useServerFn(listPackages);
  const purFn = useServerFn(listPurchases);
  const ledFn = useServerFn(listLedger);
  const reconcileFn = useServerFn(reconcileMpPayments);
  const economyFn = useServerFn(listCreditEconomy);
  const opsFn = useServerFn(listCreditOperationTypes);

  const state = useQuery({ queryKey: ["credits-state"], queryFn: () => stateFn(), refetchInterval: 15000 });
  const packages = useQuery({ queryKey: ["credit-packages"], queryFn: () => pkgFn() });
  const purchases = useQuery({ queryKey: ["credit-purchases"], queryFn: () => purFn(), refetchInterval: 10000 });
  const ledger = useQuery({ queryKey: ["credit-ledger"], queryFn: () => ledFn(), refetchInterval: 10000 });
  const economy = useQuery({ queryKey: ["credit-economy"], queryFn: () => economyFn(), refetchInterval: 20000 });
  const opTypes = useQuery({ queryKey: ["credit-operation-types"], queryFn: () => opsFn(), staleTime: 300000 });

  const [, force] = useState(0);
  useEffect(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("status") === "ok") {
      reconcileFn().then((r) => {
        if (r?.updated > 0) {
          toast.success("✅ Créditos liberados!");
          purchases.refetch();
          state.refetch();
          ledger.refetch();
        }
      }).catch(() => { /* silencioso */ });
    }
    const i = setInterval(() => force((x) => x + 1), 1000);
    return () => clearInterval(i);
     
  }, []);


  const [pack, setPack] = useState<{ id: string; name: string; credits: number; price: number } | null>(null);

  const s = state.data;

  return (
    <div className="container mx-auto py-8 px-4 max-w-6xl space-y-8">
      <header className="text-center space-y-3">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight flex items-center justify-center gap-2">
          <Sparkles className="h-7 w-7 text-violet-500" /> Créditos Nexora
        </h1>
        <p className="text-muted-foreground">
          {s?.plan === "pro_plus"
            ? "3.000 créditos por mês para criar e evoluir seus projetos com a Nexora."
            : s?.plan === "pro"
              ? "1.000 créditos por mês para criar e evoluir seus projetos com a Nexora."
              : "100 créditos gratuitos todos os dias para criar e evoluir seus projetos com a Nexora."}
        </p>
      </header>

      <div className="grid sm:grid-cols-4 gap-3">
        <Card className="p-5 bg-gradient-to-br from-violet-500/10 to-transparent border-violet-500/30">
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><Zap className="h-3.5 w-3.5" /> Créditos gratuitos</div>
          <div className="text-3xl font-bold mt-1">{s ? s.daily : "—"}</div>
          <div className="text-xs text-muted-foreground mt-1">
            {s ? `Seus créditos: ${s.daily} / ${s.cycleAllowance}` : "—"}
          </div>
        </Card>
        <Card className="p-5 bg-gradient-to-br from-amber-500/10 to-transparent border-amber-500/30">
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><Gift className="h-3.5 w-3.5" /> Comprados</div>
          <div className="text-3xl font-bold mt-1">{s?.bonus ?? "—"}</div>
          <div className="text-xs text-muted-foreground mt-1">Não expiram na renovação</div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><Sparkles className="h-3.5 w-3.5" /> Total disponível</div>
          <div className="text-3xl font-bold mt-1">{s?.unlimited ? "∞" : (s?.total ?? "—")}</div>
          <div className="text-xs text-muted-foreground mt-1">
            {s?.reserved ? `${s.reserved} em uso agora` : "Nada reservado"}
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><Clock className="h-3.5 w-3.5" /> Próxima renovação</div>
          <div className="text-2xl font-bold mt-1">{s ? formatCountdown(s.nextResetAt) : "—"}</div>
          <div className="text-xs text-muted-foreground mt-1">{s?.cycleLabel ?? "—"}</div>
        </Card>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">💎 Comprar créditos</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {packages.data?.map((p) => (
            <Card key={p.id} className="p-5 flex flex-col gap-3 hover:border-violet-500/60 transition">
              <div className="text-sm text-muted-foreground">{p.name}</div>
              <div className="text-2xl font-bold">⚡ {p.credits}</div>
              <div className="text-lg">R$ {Number(p.price_brl).toFixed(2).replace(".", ",")}</div>
              <Button
                onClick={() => setPack({ id: p.id, name: p.name, credits: p.credits, price: Number(p.price_brl) })}
                className="bg-gradient-to-r from-violet-500 to-blue-500"
              >
                Comprar
              </Button>
            </Card>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Métodos: Pix (QR Code + copia e cola) e cartão de crédito/débito, sem sair da Nexora.</p>
        <CheckoutDialog
          open={!!pack}
          onOpenChange={(v) => { if (!v) setPack(null); }}
          pack={pack ?? undefined}
          onPaid={() => { state.refetch(); purchases.refetch(); ledger.refetch(); }}
        />
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">📊 Economia de créditos</h2>
        <div className="grid lg:grid-cols-2 gap-4">
          <Card className="p-5">
            <h3 className="font-semibold mb-3">Operações recentes</h3>
            <div className="space-y-2 text-sm max-h-80 overflow-auto">
              {economy.data?.operations?.length ? economy.data.operations.map((o: any) => (
                <div key={o.id} className="flex items-center justify-between border-b border-border/40 pb-2">
                  <div>
                    <div className="font-medium">{o.operation_code}</div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(o.created_at).toLocaleString("pt-BR")} · {o.state}
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs">
                    <div>reserva {o.cost}</div>
                    <div className="text-muted-foreground">
                      consumido {o.consumed_amount} · estornado {o.released_amount}
                    </div>
                  </div>
                </div>
              )) : <div className="text-xs text-muted-foreground">Nenhuma operação registrada ainda.</div>}
            </div>
          </Card>
          <Card className="p-5">
            <h3 className="font-semibold mb-3">Quanto custa cada ação</h3>
            <div className="space-y-1.5 text-sm max-h-80 overflow-auto">
              {opTypes.data?.length ? (opTypes.data as any[]).map((t) => (
                <div key={t.code} className="flex items-center justify-between border-b border-border/30 pb-1.5">
                  <span>{t.name}</span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {t.min_cost === t.max_cost ? `${t.cost}` : `${t.min_cost}–${t.max_cost}`} ⚡
                  </span>
                </div>
              )) : <div className="text-xs text-muted-foreground">Carregando tabela de custos…</div>}
            </div>
          </Card>
        </div>
      </section>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="p-5">
          <h3 className="font-semibold mb-3">Histórico de compras</h3>
          <div className="space-y-2 text-sm max-h-80 overflow-auto">
            {purchases.data?.length ? purchases.data.map((p) => (
              <div key={p.id} className="flex items-center justify-between border-b border-border/40 pb-2">
                <div>
                  <div className="font-medium">⚡ {p.credits} créditos</div>
                  <div className="text-xs text-muted-foreground">{new Date(p.created_at).toLocaleString("pt-BR")} · {p.method ?? "—"}</div>
                </div>
                <div className="text-right">
                  <div>R$ {Number(p.amount).toFixed(2).replace(".", ",")}</div>
                  <Badge variant={p.status === "paid" ? "default" : "outline"} className="text-[10px]">{p.status}</Badge>
                </div>
              </div>
            )) : <div className="text-xs text-muted-foreground">Nenhuma compra ainda.</div>}
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="font-semibold mb-3">Histórico de uso</h3>
          <div className="space-y-2 text-sm max-h-80 overflow-auto">
            {ledger.data?.length ? ledger.data.map((l) => (
              <div key={l.id} className="flex items-center justify-between border-b border-border/40 pb-2">
                <div>
                  <div className="font-medium">{l.description ?? l.kind}</div>
                  <div className="text-xs text-muted-foreground">{new Date(l.created_at).toLocaleString("pt-BR")}</div>
                </div>
                <div className={`font-mono ${l.delta < 0 ? "text-rose-400" : "text-emerald-400"}`}>
                  {l.delta > 0 ? "+" : ""}{l.delta}
                </div>
              </div>
            )) : <div className="text-xs text-muted-foreground">Nenhuma movimentação ainda.</div>}
          </div>
        </Card>
      </div>
    </div>
  );
}
