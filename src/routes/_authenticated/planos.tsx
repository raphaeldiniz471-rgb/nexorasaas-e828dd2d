import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Sparkles, Zap, Globe, Layers, Send, Crown, Diamond, ShieldCheck, CalendarDays, ArrowRight, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HudHero } from "@/components/dashboard/hud";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { reconcileMpPayments } from "@/lib/mp.functions";
import { getMyBillingState, getPlansCatalog, type PublicPlan } from "@/lib/billing.functions";
import type { BillingState, Plan } from "@/lib/billing-trial";
import { SubscriptionPanel } from "@/components/billing/subscription-panel";
import { TrialOfferDialog } from "@/components/billing/trial-offer-dialog";
import { getTrialOffer } from "@/lib/billing-subscription.functions";
import { CheckoutDialog } from "@/components/billing/checkout-dialog";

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

const PLAN_META: Record<PublicPlan["slug"], { icon: typeof Layers; highlight: string }> = {
  free: { icon: Send, highlight: "50 créditos por dia" },
  pro: { icon: Diamond, highlight: "150 créditos por dia" },
  pro_plus: { icon: Crown, highlight: "300 créditos por dia" },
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



function formatPrice(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
    <main className="nx-suite nx-billing nx-hud mx-auto w-full max-w-[1320px] space-y-10 px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
      <HudHero>
        <p className="nx-hud-pill">Nexora · Assinatura</p>
        <h1 className="nx-hud-hero-title mt-5">Planos <span className="nx-hud-accent">Nexora</span></h1>
        <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">Sua próxima criação começa com a capacidade certa.</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {billing ? <Badge variant="outline">Plano atual: {plans.find((plan) => plan.slug === billing.plan)?.name ?? billing.plan}</Badge> : null}
          <Button variant="outline" size="sm" asChild><Link to="/creditos">Créditos <ArrowUpRight className="size-4" /></Link></Button>
          <span className="text-xs text-muted-foreground">Assinatura mensal</span>
        </div>
      </HudHero>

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

      <section aria-label="Planos disponíveis" className="nx-hud-plans">
        {orderedPlans.map((plan) => {
          const current = billing?.plan === plan.slug;
          const meta = PLAN_META[plan.slug];
          const PlanIcon = meta.icon;
          const popular = plan.slug === "pro";
          const disabled = loading || current || plan.slug === "free" || (billing?.plan === "pro_plus" && plan.slug === "pro");
          return (
            <article key={plan.slug} data-tier={plan.slug} className="nx-hud-plan">
              {popular ? <span className="nx-hud-plan-flag"><Sparkles className="size-3.5" /> Em destaque</span> : null}
              {plan.slug === "pro_plus" ? <span className="nx-hud-plan-corner"><Crown className="size-3.5" /> Premium</span> : null}
              <div className="flex min-h-24 items-center gap-4">
                <span className="nx-hud-plan-icon"><PlanIcon className="size-8" aria-hidden="true" /></span>
                <div className="min-w-0">
                  <h2 className="nx-hud-plan-name">{plan.name}</h2>
                  {current ? <Badge variant="outline" className="mt-2 text-[10px]">Seu plano</Badge> : null}
                </div>
              </div>
              <p className="mt-3 min-h-12 text-sm leading-6 text-muted-foreground">{plan.limits.subtitle}</p>
              <p className="nx-hud-plan-price mb-6 mt-6"><span className="cur">R$</span><strong>{formatPrice(plan.priceCents)}</strong>{plan.priceCents > 0 ? <span className="per">/mês</span> : null}</p>
              <div className="flex items-center gap-2 border-y border-border py-4 text-sm font-semibold">
                <Zap className="nx-hud-plan-check size-4 shrink-0" aria-hidden="true" /> {meta.highlight}
              </div>
              <ul className="my-6 flex-1 space-y-3 text-sm leading-6">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5"><Check className="nx-hud-plan-check mt-1 size-4 shrink-0" aria-hidden="true" /><span>{feature}</span></li>
                ))}
              </ul>
              <div className="mb-6 border-t border-border pt-4">
                <p className="flex items-start gap-2 text-sm font-medium"><Globe className="nx-hud-plan-check mt-0.5 size-4 shrink-0" />{plan.limits.domain_text}</p>
                {plan.limits.domain_description ? <p className="mt-1 text-xs leading-5 text-muted-foreground">{plan.limits.domain_description}</p> : null}
              </div>
              <Button size="lg" variant="outline" className="nx-hud-plan-cta" disabled={disabled} onClick={() => choosePlan(plan)}>
                {buttonLabel(plan.slug, billing?.plan)}<ArrowRight className="size-4 shrink-0" />
              </Button>
            </article>
          );
        })}
      </section>

      <section className="nx-hud-trust" aria-label="Informações da assinatura">
        <div><ShieldCheck className="size-7" /><span><strong className="block text-sm">Pagamento via Pix</strong><span className="text-xs text-muted-foreground">Confira antes de confirmar</span></span></div>
        <div><CalendarDays className="size-7" /><span><strong className="block text-sm">Assinatura mensal</strong><span className="text-xs text-muted-foreground">Gerencie seu plano na conta</span></span></div>
        <div><Zap className="size-7" /><span><strong className="block text-sm">Créditos diários</strong><span className="text-xs text-muted-foreground">Capacidade de acordo com o plano</span></span></div>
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

      <section aria-labelledby="compare-heading" className="nx-billing-plan-summary space-y-5">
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

      <SubscriptionPanel className="nx-billing-subscription" />
    </main>
  );
}