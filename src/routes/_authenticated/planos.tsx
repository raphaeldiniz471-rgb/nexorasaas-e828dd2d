import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, X, Sparkles, Rocket, Bot, Calendar, CreditCard, Globe, Trophy, FolderKanban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { reconcileMpPayments } from "@/lib/mp.functions";
import { getMyBillingState } from "@/lib/billing.functions";
import type { BillingState } from "@/lib/billing-trial";
import { SubscriptionPanel } from "@/components/billing/subscription-panel";
import { TrialOfferCard, TrialOfferDialog } from "@/components/billing/trial-offer-dialog";
import { getTrialOffer } from "@/lib/billing-subscription.functions";
import { CheckoutDialog } from "@/components/billing/checkout-dialog";

export const Route = createFileRoute("/_authenticated/planos")({
  component: PlanosPage,
  head: () => ({ meta: [{ title: "Planos · Nexora" }] }),
});

const FREE_LIMITS = { pages: 1, projects: 3, tasks: 10, messages: 10 };

const freeFeatures = [
  "1 página publicada", "Até 3 projetos", "Até 10 tarefas",
  "10 mensagens/dia na Assistente Nexora", "10 Créditos Nexora/dia",
  "Templates básicos", "Hospedagem Nexora", "Suporte básico",
];
const freeMissing = ["Domínio personalizado", "Remoção da marca Nexora", "Páginas ilimitadas", "Projetos ilimitados", "Assistente Nexora ilimitada", "1.000 Créditos Nexora por mês"];
const proFeatures = [
  "Páginas ilimitadas", "Projetos ilimitados", "Tarefas ilimitadas",
  "Assistente Nexora ilimitada (texto e imagens)",
  "Automações inteligentes do dia a dia (rotina de estudo, revisões, lembretes)",
  "Automações programadas por dia e horário com objetivo definido",
  "Assistente que resolve matemática, ciências, redação e pesquisa",
  "Análise de imagens e documentos enviados no chat",
  "Memória pessoal do assistente (preferências e contexto)",
  "Análises financeiras com gráficos de evolução",
  "Dashboard em tempo real: ganhos, gastos, sobra e metas",
  "Criação de sites e aplicativos com IA (AI Builder)",
  "1.000 Créditos Nexora por mês",
  "200 Créditos Nexora bônus de boas-vindas",
  "Templates premium", "Domínio personalizado",
  "Remoção da marca Nexora", "Agenda completa", "Central de pagamentos completa",
  "Prioridade em novas funcionalidades", "Melhor experiência e desempenho",
];
const compareRows: Array<[string, string, string]> = [
  ["Páginas publicadas", "1", "Ilimitadas"],
  ["Projetos", "3", "Ilimitados"],
  ["Tarefas", "10", "Ilimitadas"],
  ["Assistente Nexora", "Incluída nos créditos", "Ilimitada"],
  ["Créditos Nexora", "100/dia", "1.000/mês"],
  ["Templates", "Básicos", "Premium"],
  ["Domínio personalizado", "x", "✓"],
  ["Marca Nexora", "Visível", "Removida"],
  ["Agenda", "Básica", "Completa"],
  ["Central de pagamentos", "x", "Completa"],
  ["Prioridade em atualizações", "x", "✓"],
  ["Automações inteligentes", "x", "Ilimitadas"],
  ["Rotina de estudos automatizada", "x", "✓"],
  ["Análise de imagens e documentos", "x", "✓"],
  ["Memória pessoal do assistente", "x", "✓"],
  ["Análises financeiras com gráficos", "Básicas", "Completas"],
];
const benefits = [
  { icon: Rocket, title: "Crie páginas e apps ilimitados" },
  { icon: Bot, title: "Assistente Nexora sem limites" },
  { icon: Calendar, title: "Automações de estudo e rotina no seu horário" },
  { icon: FolderKanban, title: "Organize todos os seus projetos" },
  { icon: CreditCard, title: "Gerencie pagamentos e finanças" },
  { icon: Globe, title: "Use seu próprio domínio" },
  { icon: Sparkles, title: "Analise imagens, documentos e dados" },
  { icon: Trophy, title: "Trabalhe de forma profissional" },
];

function PlanosPage() {
  const reconcile = useServerFn(reconcileMpPayments);
  const loadBilling = useServerFn(getMyBillingState);
  const loading = false;
  const [isPro, setIsPro] = useState(false);
  const [billing, setBilling] = useState<BillingState | null>(null);
  const [usage, setUsage] = useState({ pages: 0, projects: 0, tasks: 0, messages: 0 });

  useEffect(() => {
    (async () => {
      // Reconcilia pagamento se voltou do checkout MP
      if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("status") === "ok") {
        try {
          const { updated } = await reconcile();
          if (updated > 0) toast.success("✅ Plano Pro liberado!");
        } catch { /* silencioso */ }
      }
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (!uid) return;
      // Estado autoritativo (servidor): free · trial · pago · expirado
      const state = (await loadBilling()) as BillingState;
      setBilling(state);
      setIsPro(state.isPro);
      const [pages, projects, tasks] = await Promise.all([
        supabase.from("published_sites").select("id", { count: "exact", head: true }).eq("user_id", uid),
        supabase.from("crm_projects").select("id", { count: "exact", head: true }).eq("user_id", uid),
        supabase.from("appointments").select("id", { count: "exact", head: true }).eq("user_id", uid),
      ]);
      setUsage({ pages: pages.count ?? 0, projects: projects.count ?? 0, tasks: tasks.count ?? 0, messages: 0 });
    })();
     
  }, []);


  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [trialOpen, setTrialOpen] = useState(false);
  const [trialEligible, setTrialEligible] = useState(false);
  const loadOffer = useServerFn(getTrialOffer);
  useEffect(() => {
    loadOffer()
      .then((o) => setTrialEligible(o.eligibility.eligible === true))
      .catch(() => undefined);
  }, [loadOffer]);
  const handleUpgrade = () => setCheckoutOpen(true);

  const nearLimit = !isPro && (
    usage.pages / FREE_LIMITS.pages >= 0.8 ||
    usage.projects / FREE_LIMITS.projects >= 0.8 ||
    usage.tasks / FREE_LIMITS.tasks >= 0.8
  );

  return (
    <div className="container mx-auto py-10 px-4 max-w-6xl space-y-12">
      <header className="text-center space-y-3">
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight">💎 Planos Nexora</h1>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          Escolha o plano ideal para criar páginas, organizar projetos e utilizar todo o potencial da Nexora.
        </p>
      </header>

      <CheckoutDialog
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        onPaid={async () => { const st = (await loadBilling()) as BillingState; setBilling(st); setIsPro(st.isPro); }}
      />

      <TrialOfferDialog
        open={trialOpen}
        onOpenChange={setTrialOpen}
        onActivated={async () => {
          setTrialEligible(false);
          const st = (await loadBilling()) as BillingState;
          setBilling(st);
          setIsPro(st.isPro);
        }}
      />

      <SubscriptionPanel />
      <TrialOfferCard />

      {trialEligible && !billing?.isPaid && (
        <Card className="p-6 border-primary/40 bg-gradient-to-br from-primary/10 via-card to-accent/10 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="font-semibold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" /> Teste grátis de 15 dias do Plano Pro
            </p>
            <p className="text-sm text-muted-foreground max-w-xl">
              Cadastre seu cartão de crédito, aceite os termos e libere todos os recursos Pro na hora.
              Após os 15 dias, R$ 29,90 será cobrado no cartão para a renovação mensal — cancele quando quiser.
            </p>
          </div>
          <Button size="lg" onClick={() => setTrialOpen(true)} className="bg-gradient-to-r from-primary to-accent">
            🎁 Fazer teste grátis
          </Button>
        </Card>
      )}



      {billing?.isTrial && (
        <Card className="p-5 border-primary/40 bg-primary/5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /> Plano Pro — Trial gratuito</p>
            <p className="text-sm text-muted-foreground">
              Seu acesso Pro termina em {billing.daysLeft === 1 ? "1 dia" : `${billing.daysLeft} dias`}.
            </p>
          </div>
          <Button onClick={handleUpgrade} disabled={loading}>Continuar com Pro</Button>
        </Card>
      )}

      {billing?.trialExpired && !billing.isPro && (
        <Card className="p-5 border-destructive/40 bg-destructive/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold">Seu período Pro gratuito terminou.</p>
            <p className="text-sm text-muted-foreground">Sua conta voltou para o Plano Free.</p>
          </div>
          <Button onClick={handleUpgrade} disabled={loading}>Continuar com Pro</Button>
        </Card>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {/* Free */}
        <Card className="p-7 flex flex-col gap-5 bg-card/60 backdrop-blur">
          <div>
            <h3 className="text-xl font-semibold">Plano Gratuito</h3>
            <p className="text-sm text-muted-foreground mt-1">Ideal para conhecer a plataforma.</p>
          </div>
          <div className="text-4xl font-bold">R$ 0</div>
          <ul className="space-y-2 text-sm">
            {freeFeatures.map(f => (
              <li key={f} className="flex gap-2"><Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />{f}</li>
            ))}
            {freeMissing.map(f => (
              <li key={f} className="flex gap-2 text-muted-foreground line-through"><X className="h-4 w-4 shrink-0 mt-0.5" />{f}</li>
            ))}
          </ul>
          <Button variant="outline" disabled>
            {billing?.isPaid ? "Você fez upgrade" : billing?.isTrial ? "Após o teste você volta para este plano" : "Plano Atual"}
          </Button>
        </Card>

        {/* Pro */}
        <Card className="relative p-7 flex flex-col gap-5 border-primary/40 bg-gradient-to-b from-primary/10 to-card shadow-[0_0_60px_-15px_hsl(var(--primary)/0.5)]">
          <Badge className="absolute -top-3 right-6 bg-gradient-to-r from-primary to-accent text-primary-foreground">⭐ Mais Popular</Badge>
          <div>
            <h3 className="text-xl font-semibold flex items-center gap-2"><Sparkles className="h-5 w-5 text-primary" /> Plano Pro</h3>
            <p className="text-sm text-muted-foreground mt-1">Para profissionais que querem crescer sem limites.</p>
          </div>
          <div className="text-4xl font-bold">R$ 29,90<span className="text-base font-normal text-muted-foreground">/mês</span></div>
          <ul className="space-y-2 text-sm">
            {proFeatures.map(f => (
              <li key={f} className="flex gap-2"><Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />{f}</li>
            ))}
          </ul>
          {billing?.isTrial && (
            <p className="text-sm text-primary font-medium -mt-2">
              🎁 Teste grátis de 14 dias ativo — {billing.daysLeft === 1 ? "1 dia restante" : `${billing.daysLeft} dias restantes`}
            </p>
          )}
          <Button
            onClick={trialEligible && !billing?.isPaid ? () => setTrialOpen(true) : handleUpgrade}
            disabled={loading || billing?.isPaid === true}
            className="bg-gradient-to-r from-primary to-accent"
          >
            {billing?.isPaid
              ? "Plano Ativo"
              : trialEligible
                ? "🎁 Fazer teste grátis"
                : billing?.isTrial
                  ? "🎁 Teste grátis ativo — Adquirir Plano Pro"
                  : "🚀 Adquirir Plano Pro"}
          </Button>
        </Card>
      </div>

      {/* Comparativo */}
      <Card className="p-6 overflow-x-auto">
        <h2 className="text-lg font-semibold mb-4">Comparativo completo</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b">
              <th className="text-left py-2 font-medium">Recurso</th>
              <th className="py-2 font-medium text-muted-foreground">Gratuito</th>
              <th className="py-2 font-medium text-primary">Pro ⭐</th>
            </tr>
          </thead>
          <tbody>
            {compareRows.map(([r, a, b]) => (
              <tr key={r} className="border-b last:border-0">
                <td className="py-2.5">{r}</td>
                <td className="py-2.5 text-center text-muted-foreground">{a === "x" ? <X className="h-4 w-4 mx-auto" /> : a}</td>
                <td className="py-2.5 text-center text-primary font-medium bg-primary/5">{b === "✓" ? <Check className="h-4 w-4 mx-auto" /> : b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="p-6 text-center bg-gradient-to-r from-primary/10 to-accent/10 border-primary/30">
        <p className="text-lg font-semibold">Por menos de R$ 1 por dia você desbloqueia todos os recursos da Nexora.</p>
      </Card>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-center">Por que escolher o Plano Pro?</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {benefits.map(b => (
            <Card key={b.title} className="p-5 flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/15 grid place-items-center"><b.icon className="h-5 w-5 text-primary" /></div>
              <span className="font-medium">{b.title}</span>
            </Card>
          ))}
        </div>
      </section>

      {!isPro && (
        <Card className="p-4 space-y-3">
          <h3 className="font-semibold">Seu uso no plano gratuito</h3>
          {[
            { label: "Páginas publicadas", v: usage.pages, max: FREE_LIMITS.pages },
            { label: "Projetos", v: usage.projects, max: FREE_LIMITS.projects },
            { label: "Tarefas / agendamentos", v: usage.tasks, max: FREE_LIMITS.tasks },
            { label: "Mensagens da Assistente (hoje)", v: usage.messages, max: FREE_LIMITS.messages },
          ].map(u => (
            <div key={u.label} className="space-y-1">
              <div className="flex justify-between text-xs"><span>{u.label}</span><span>{u.v} de {u.max}</span></div>
              <Progress value={Math.min(100, (u.v / u.max) * 100)} />
            </div>
          ))}
          {nearLimit && (
            <div className="mt-2 p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-sm flex items-center justify-between gap-3 flex-wrap">
              <span>Você está próximo do limite do plano gratuito.</span>
              <Button size="sm" onClick={handleUpgrade}>Fazer Upgrade</Button>
            </div>
          )}
        </Card>
      )}

      <Card className="p-8 text-center space-y-4 bg-gradient-to-br from-primary/15 via-card to-accent/10 border-primary/30">
        <h2 className="text-2xl md:text-3xl font-bold">Pronto para utilizar todo o potencial da Nexora?</h2>
        <p className="text-muted-foreground max-w-xl mx-auto">
          Desbloqueie recursos ilimitados e transforme sua produtividade com uma plataforma completa para criar, organizar e crescer.
        </p>
        <Button size="lg" onClick={handleUpgrade} disabled={loading || billing?.isPaid === true} className="bg-gradient-to-r from-primary to-accent">
          {billing?.isTrial ? "🎁 Continuar com Pro após o teste" : "🚀 Assinar Plano Pro Agora"}
        </Button>
      </Card>
    </div>
  );
}
