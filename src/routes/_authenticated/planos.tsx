import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { reconcileMpPayments } from "@/lib/mp.functions";
import { getMyBillingState, getPlansCatalog, type PublicPlan } from "@/lib/billing.functions";
import type { BillingState, Plan } from "@/lib/billing-trial";
import { SubscriptionPanel } from "@/components/billing/subscription-panel";
import { TrialOfferDialog } from "@/components/billing/trial-offer-dialog";
import { getTrialOffer } from "@/lib/billing-subscription.functions";
import { CheckoutDialog } from "@/components/billing/checkout-dialog";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/planos")({
  component: PlanosPage,
  head: () => ({
    meta: [
      { title: "Planos Nexora — Free, Pro e Pro+" },
      { name: "description", content: "Compare os planos Free, Pro e Pro+ da Nexora e escolha sua quantidade de créditos, domínios e prioridade." },
      { property: "og:title", content: "Planos Nexora — Free, Pro e Pro+" },
      { property: "og:description", content: "Planos claros para criar com IA, publicar projetos e ampliar sua capacidade na Nexora." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const PLAN_META: Record<PublicPlan["slug"], { emoji: string; highlight: string; domainIcon: string }> = {
  free: { emoji: "🆓", highlight: "50 créditos por dia", domainIcon: "🌐" },
  pro: { emoji: "🚀", highlight: "150 créditos por dia", domainIcon: "🌐" },
  pro_plus: { emoji: "💎", highlight: "300 créditos por dia", domainIcon: "🌐" },
};

const COMPARE_ROWS: Array<[string, string, string, string]> = [
  ["Créditos", "50/dia", "150/dia", "300/dia"],
  ["Renovação", "Diária", "Diária", "Diária"],
  ["Projetos", "✓", "✓", "✓"],
  ["IA Nexora", "✓", "✓", "✓"],
  ["Publicação", "✓", "✓", "✓"],
  ["Domínio personalizado", "—", "1 grátis", "até 3"],
  ["Recursos avançados", "—", "✓", "✓"],
  ["Prioridade", "Normal", "Alta", "Máxima"],
  ["Créditos adicionais", "✓", "✓", "✓"],
];


const CREDIT_EXAMPLES = [
  ["⚡", "Alterações simples", "poucos créditos"],
  ["🏗️", "Criação de páginas", "mais créditos"],
  ["🤖", "Projetos complexos", "maior consumo"],
  ["💳", "Ficou sem créditos?", "Compre créditos adicionais"],
] as const;

function formatPrice(cents: number) {
  if (cents === 0) return "R$ 0";
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function buttonLabel(slug: PublicPlan["slug"], current: Plan | undefined) {
  if (slug === "free") return current === "free" ? "Começar grátis" : "Plano gratuito";
  if (slug === current) return "Plano atual";
  if (slug === "pro_plus" && current === "pro") return "Fazer upgrade";
  return slug === "pro_plus" ? "Assinar Pro+" : "Assinar Pro";
}

function PlanosPage() {
  const reconcile = useServerFn(reconcileMpPayments);
  const loadBilling = useServerFn(getMyBillingState);
  const loadPlans = useServerFn(getPlansCatalog);
  const loadOffer = useServerFn(getTrialOffer);
  const [billing, setBilling] = useState<BillingState | null>(null);
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkoutPlan, setCheckoutPlan] = useState<PublicPlan | null>(null);
  const [trialOpen, setTrialOpen] = useState(false);
  const [trialEligible, setTrialEligible] = useState(false);

  const refresh = useCallback(async () => {
    const [state, catalog] = await Promise.all([loadBilling(), loadPlans()]);
    setBilling(state as BillingState);
    setPlans(catalog as PublicPlan[]);
  }, [loadBilling, loadPlans]);

  useEffect(() => {
    void (async () => {
      try {
        if (new URLSearchParams(window.location.search).get("status") === "ok") {
          const { updated } = await reconcile();
          if (updated > 0) toast.success("Seu plano foi liberado.");
        }
        await refresh();
        const offer = await loadOffer();
        setTrialEligible(offer.eligibility.eligible === true);
      } catch {
        toast.error("Não foi possível carregar os planos agora.");
      } finally {
        setLoading(false);
      }
    })();
  }, [loadOffer, reconcile, refresh]);

  const orderedPlans = useMemo(
    () => (["free", "pro", "pro_plus"] as const).map((slug) => plans.find((plan) => plan.slug === slug)).filter((plan): plan is PublicPlan => Boolean(plan)),
    [plans],
  );

  function choosePlan(plan: PublicPlan) {
    if (plan.slug === "free" || plan.slug === billing?.plan) return;
    if (plan.slug === "pro" && trialEligible && billing?.plan === "free") {
      setTrialOpen(true);
      return;
    }
    setCheckoutPlan(plan);
  }

  return (
    <main className="mx-auto w-full max-w-[1320px] space-y-12 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <header className="mx-auto max-w-3xl space-y-3 text-center">
        <p className="text-sm font-semibold uppercase text-primary">Planos Nexora</p>
        <h1 className="text-3xl font-bold sm:text-4xl lg:text-5xl">Crie no seu ritmo. Evolua sem limites.</h1>
        <p className="text-base leading-7 text-muted-foreground sm:text-lg">
          Escolha a capacidade ideal para seus projetos. Todos os planos permitem criar, editar e publicar com a Nexora.
        </p>
      </header>

      <TrialOfferDialog
        open={trialOpen}
        onOpenChange={setTrialOpen}
        onActivated={async () => {
          setTrialEligible(false);
          await refresh();
        }}
      />
      <CheckoutDialog
        open={checkoutPlan !== null}
        onOpenChange={(open) => { if (!open) setCheckoutPlan(null); }}
        onPaid={refresh}
        plan={checkoutPlan && checkoutPlan.slug !== "free" ? {
          slug: checkoutPlan.slug,
          name: checkoutPlan.name,
          price: checkoutPlan.priceCents / 100,
        } : undefined}
      />

      <section aria-label="Planos disponíveis" className="grid items-stretch gap-5 lg:grid-cols-3">
        {orderedPlans.map((plan) => {
          const current = billing?.plan === plan.slug;
          const meta = PLAN_META[plan.slug];
          const popular = plan.slug === "pro";
          const disabled = loading || current || plan.slug === "free" || (billing?.plan === "pro_plus" && plan.slug === "pro");
          return (
            <Card
              key={plan.slug}
              className={cn(
                "relative flex min-h-full flex-col overflow-visible border-border/70 bg-card/80 p-6 shadow-lg backdrop-blur sm:p-7",
                popular && "border-primary/60 bg-gradient-to-b from-primary/10 via-card to-card shadow-[0_18px_70px_-34px_var(--primary)] lg:-translate-y-2",
              )}
            >
              {popular ? (
                <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap border border-primary/40 bg-primary px-3 py-1 text-primary-foreground">
                  ⭐ MAIS POPULAR
                </Badge>
              ) : null}
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl" aria-hidden="true">{meta.emoji}</span>
                    <h2 className="text-xl font-bold uppercase">{plan.name}</h2>
                  </div>
                  {current ? <Badge variant="outline">Seu plano</Badge> : null}
                </div>
                <div>
                  <p className="text-4xl font-bold">
                    {formatPrice(plan.priceCents)}
                    {plan.priceCents > 0 ? <span className="text-sm font-normal text-muted-foreground">/mês</span> : null}
                  </p>
                  <p className="mt-2 min-h-6 text-sm text-muted-foreground">{plan.limits.subtitle}</p>
                </div>
                <div className={cn("rounded-lg border border-border/80 bg-secondary/45 p-4", popular && "border-primary/35 bg-primary/10")}>
                  <p className="flex items-center gap-2 font-semibold text-foreground">
                    <Zap className="h-5 w-5 text-primary" aria-hidden="true" /> {meta.highlight}
                  </p>
                </div>
              </div>

              <ul className="my-6 flex-1 space-y-3 text-sm leading-6">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <Check className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <div className="mb-5 border-t border-border/70 pt-5">
                <p className="font-medium">{meta.domainIcon} {plan.limits.domain_text}</p>
                {plan.limits.domain_description ? <p className="mt-1 text-xs leading-5 text-muted-foreground">{plan.limits.domain_description}</p> : null}
              </div>

              <Button
                size="lg"
                variant={popular ? "default" : "outline"}
                className={cn("min-h-12 w-full", popular && "shadow-md shadow-primary/15")}
                disabled={disabled}
                onClick={() => choosePlan(plan)}
              >
                {buttonLabel(plan.slug, billing?.plan)}
              </Button>
            </Card>
          );
        })}
      </section>

      {billing?.isTrial ? (
        <section className="flex flex-wrap items-center justify-between gap-4 border-y border-primary/25 bg-primary/5 px-4 py-5 sm:px-6">
          <div>
            <p className="flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-primary" /> Teste Pro ativo</p>
            <p className="mt-1 text-sm text-muted-foreground">{billing.daysLeft === 1 ? "Resta 1 dia." : `Restam ${billing.daysLeft} dias.`}</p>
          </div>
          <Button onClick={() => { const pro = plans.find((plan) => plan.slug === "pro"); if (pro) setCheckoutPlan(pro); }}>Continuar com Pro</Button>
        </section>
      ) : null}

      <section aria-labelledby="compare-heading" className="space-y-5">
        <div>
          <p className="text-sm font-semibold text-primary">Visão rápida</p>
          <h2 id="compare-heading" className="mt-1 text-2xl font-bold sm:text-3xl">Compare os planos</h2>
        </div>
        <div className="overflow-x-auto rounded-lg border border-border/70 bg-card/60">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="border-b border-border/70 bg-secondary/35">
                <th className="px-5 py-4 text-left font-semibold">Recurso</th>
                <th className="px-5 py-4 text-center font-semibold">Free</th>
                <th className="bg-primary/10 px-5 py-4 text-center font-semibold text-primary">Pro</th>
                <th className="px-5 py-4 text-center font-semibold">Pro+</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE_ROWS.map(([resource, free, pro, proPlus]) => (
                <tr key={resource} className="border-b border-border/60 last:border-0">
                  <td className="px-5 py-4 font-medium">{resource}</td>
                  <td className="px-5 py-4 text-center text-muted-foreground">{free}</td>
                  <td className="bg-primary/5 px-5 py-4 text-center font-medium">{pro}</td>
                  <td className="px-5 py-4 text-center font-medium">{proPlus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="credits-heading" className="border-y border-border/70 py-8">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold text-primary">Economia de créditos</p>
            <h2 id="credits-heading" className="mt-1 text-2xl font-bold sm:text-3xl">Como funcionam os créditos?</h2>
            <p className="mt-3 max-w-xl leading-7 text-muted-foreground">
              Na Nexora, você utiliza créditos quando usa recursos de IA e processamento. Cada ação possui um custo proporcional à sua complexidade.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {CREDIT_EXAMPLES.map(([emoji, title, detail]) => (
              <div key={title} className="flex min-h-20 items-center gap-3 rounded-lg border border-border/70 bg-card/55 p-4">
                <span className="text-xl" aria-hidden="true">{emoji}</span>
                <p className="text-sm"><span className="font-semibold">{title}</span><br /><span className="text-muted-foreground">{detail}</span></p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <SubscriptionPanel />
    </main>
  );
}