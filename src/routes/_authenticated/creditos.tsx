import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Sparkles, Zap, Gift, Clock, QrCode, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { getCreditsState, listPackages, listPurchases, listLedger } from "@/lib/credits.functions";
import { listCreditEconomy, listCreditOperationTypes } from "@/lib/credit-engine/credit-engine.functions";
import { quoteCreditPurchase, reconcileMpPayments } from "@/lib/mp.functions";
import { CreditCapsule } from "@/components/billing/credit-capsule";
import { CreditPixDialog, type CreditSelection } from "@/components/billing/credit-pix-dialog";

export const Route = createFileRoute("/_authenticated/creditos")({
  component: CreditosPage,
  head: () => ({ meta: [
    { title: "Comprar créditos | Nexora" },
    { name: "description", content: "Escolha seus créditos Nexora e pague com PIX em uma experiência segura." },
    { property: "og:title", content: "Comprar créditos | Nexora" },
    { property: "og:description", content: "Escolha seus créditos Nexora e pague com PIX em uma experiência segura." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
});

const PACKAGE_COPY: Record<number, string> = {
  500: "Para experimentar a Nexora",
  1000: "Para projetos pequenos",
  2500: "Para criadores",
  5000: "Para uso frequente",
  10000: "Para negócios",
  25000: "Para projetos maiores",
  50000: "Para pequenas startups",
  100000: "Para grandes empresas",
};

const formatMoney = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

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
  const quoteFn = useServerFn(quoteCreditPurchase);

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


  const [selection, setSelection] = useState<CreditSelection | null>(null);
  const [customCredits, setCustomCredits] = useState(500);
  const [customQuote, setCustomQuote] = useState<number | null>(null);
  const [selectedCredits, setSelectedCredits] = useState<number | null>(null);
  const customValid = customCredits >= 500 && customCredits <= 100_000;
  const quote = useMutation({
    mutationFn: (credits: number) => quoteFn({ data: { credits } }),
    onSuccess: (result) => setCustomQuote(result.amount),
    onError: (error: Error) => { setCustomQuote(null); toast.error(error.message); },
  });

  useEffect(() => {
    if (!customValid) { setCustomQuote(null); return; }
    setCustomQuote(null);
    const timer = setTimeout(() => quote.mutate(customCredits), 350);
    return () => clearTimeout(timer);
  }, [customCredits, customValid]);

  const sortedPackages = useMemo(() => [...(packages.data ?? [])].sort((a, b) => a.credits - b.credits), [packages.data]);

  const s = state.data;

  return (
    <div className="container mx-auto py-8 px-4 max-w-6xl space-y-8">
      <header className="text-center space-y-3">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight flex items-center justify-center gap-2">
          <Sparkles className="h-7 w-7 text-violet-500" /> Créditos Nexora
        </h1>
        <p className="text-muted-foreground">
          {s?.cycleLabel ? `${s.cycleLabel} para criar e evoluir seus projetos com a Nexora.` : "Créditos renovados todos os dias para criar e evoluir seus projetos com a Nexora."}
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

      <section className="credit-store space-y-6" aria-labelledby="credit-store-title">
        <div className="space-y-2">
          <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary">NÚCLEOS DE CRÉDITO</Badge>
          <h2 id="credit-store-title" className="font-display text-2xl font-semibold md:text-3xl">Carregue sua cápsula Nexora</h2>
          <p className="max-w-2xl text-sm text-muted-foreground">Quanto mais créditos você escolhe, mais carregado fica o núcleo. Créditos comprados não expiram na renovação diária.</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {sortedPackages.map((p) => {
            const active = selectedCredits === p.credits;
            return (
              <Card
                key={p.id}
                className={`credit-package-card group overflow-hidden p-0 ${active ? "is-selected" : ""}`}
                onMouseEnter={() => setSelectedCredits(p.credits)}
                onMouseLeave={() => setSelectedCredits(null)}
                onTouchStart={() => setSelectedCredits(p.credits)}
              >
                <div className="credit-package-card__visual"><CreditCapsule credits={p.credits} active={active} /></div>
                <div className="flex flex-1 flex-col p-5 pt-2">
                  <div className="text-3xl font-bold tabular-nums">{p.credits.toLocaleString("pt-BR")}</div>
                  <div className="mt-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Créditos</div>
                  <p className="mt-3 min-h-10 text-sm text-muted-foreground">{PACKAGE_COPY[p.credits] ?? "Créditos para criar com a Nexora"}</p>
                  <div className="mt-4 text-xl font-semibold">{formatMoney(Number(p.price_brl))}</div>
                  <Button
                    className="mt-4 h-11 w-full"
                    onClick={() => { setSelectedCredits(p.credits); setSelection({ packageId: p.id, credits: p.credits, amount: Number(p.price_brl) }); }}
                  >
                    <QrCode className="size-4" /> Comprar com PIX
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>

        <Card className="credit-custom-card overflow-hidden p-0">
          <div className="grid items-center gap-2 lg:grid-cols-[minmax(240px,0.8fr)_minmax(0,1.2fr)]">
            <div className="credit-custom-card__visual"><CreditCapsule credits={Math.min(100_000, Math.max(500, customCredits || 500))} active /></div>
            <div className="space-y-5 p-5 sm:p-7">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Quantidade personalizada</div>
                <h3 className="mt-2 text-2xl font-semibold">Defina o nível da cápsula</h3>
                <p className="mt-2 text-sm text-muted-foreground">Escolha entre 500 e 100.000 créditos. O preço definitivo é calculado no servidor.</p>
              </div>
              <div className="space-y-3">
                <Label htmlFor="custom-credits">Quantidade de créditos</Label>
                <Input
                  id="custom-credits"
                  type="number"
                  inputMode="numeric"
                  min={500}
                  max={100000}
                  step={100}
                  value={customCredits}
                  onChange={(event) => setCustomCredits(Number(event.target.value))}
                  aria-invalid={!customValid}
                  className="h-12 text-lg tabular-nums"
                />
                <Slider min={500} max={100000} step={500} value={[Math.min(100000, Math.max(500, customCredits || 500))]} onValueChange={([value]) => setCustomCredits(value ?? 500)} aria-label="Quantidade personalizada de créditos" />
                <div className="flex justify-between text-xs text-muted-foreground"><span>500</span><span>100.000</span></div>
                {!customValid && <p className="text-sm text-destructive">Informe uma quantidade entre 500 e 100.000 créditos.</p>}
              </div>
              <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-xs text-muted-foreground">Valor calculado</div>
                  <div className="mt-1 text-2xl font-bold tabular-nums">{quote.isPending || customQuote === null ? <span className="inline-flex items-center gap-2 text-base text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Calculando…</span> : formatMoney(customQuote)}</div>
                </div>
                <Button
                  className="h-12 sm:min-w-52"
                  disabled={!customValid || customQuote === null || quote.isPending}
                  onClick={() => { if (customQuote !== null) setSelection({ credits: customCredits, amount: customQuote }); }}
                >
                  <QrCode className="size-4" /> Comprar com PIX
                </Button>
              </div>
            </div>
          </div>
        </Card>

        <p className="text-center text-xs text-muted-foreground">Pagamento exclusivo por PIX. A liberação acontece automaticamente após a confirmação.</p>
        <CreditPixDialog selection={selection} onOpenChange={(open) => { if (!open) setSelection(null); }} onPaid={() => { state.refetch(); purchases.refetch(); ledger.refetch(); economy.refetch(); }} />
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
