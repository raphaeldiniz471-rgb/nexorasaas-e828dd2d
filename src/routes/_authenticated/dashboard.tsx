import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { getCreditsState } from "@/lib/credits.functions";
import { HudHero, HudWave } from "@/components/dashboard/hud";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";


import { supabase } from "@/integrations/supabase/client";
import { StudySummaryCard } from "@/components/assistant/aulas-workspace";
import { useGoals } from "@/lib/finance-ai";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  TrendingUp,
  Folder,
  Database,
  Activity,
  TrendingDown,
  Wallet,
  Globe,
  Rocket,
  Calendar as CalIcon,
  FileBarChart,
  Target,
  ArrowUpRight,
  Sparkles,

} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { NexoraAssistantButton } from "@/components/assistant/nexora-assistant-button";
import { AhaMomentPanel } from "@/components/onboarding/aha-moment";
import { TrialBanner } from "@/components/billing/trial-banner";
import { TrialOfferCard } from "@/components/billing/trial-offer-dialog";
import { useIsMobile } from "@/hooks/use-mobile";
import { MobileDashboard } from "@/components/dashboard/mobile-dashboard";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [
    { title: "Dashboard | Nexora" },
    { name: "description", content: "Seu painel Nexora com projetos, agenda, metas e resultados financeiros da sua conta." },
    { property: "og:title", content: "Dashboard | Nexora" },
    { property: "og:description", content: "Projetos, agenda e resultados em um só painel." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: DashboardRoot,
});

function DashboardRoot() {
  const isMobile = useIsMobile();
  return isMobile ? <MobileDashboard /> : <Dashboard />;
}

function brl(v: number) {
  return `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const currentMonth = () => new Date().toISOString().slice(0, 7);

const LIVE_KEYS = [
  "transactions",
  "dashboard-published-sites",
  "dashboard-project-count",
  "appointments-upcoming",
  "dashboard-finance-analyses",
  "aulas",
  "credits-state",
  "dashboard-latest-project",
  "dashboard-recent-ledger",
];

const LIVE_TABLES = [
  "appointments",
  "transactions",
  "generated_sites",
  "ai_builder_projects",
  "finance_analyses",
  "edu_plan_items",
  "edu_lessons",
  "edu_reviews",
  "nexora_credit_ledger",
];

function Dashboard() {
  const qc = useQueryClient();
  const [goals, setGoals] = useGoals();
  const [editGoal, setEditGoal] = useState(false);
  const ym = currentMonth();
  const creditsFn = useServerFn(getCreditsState);
  const { data: credits } = useQuery({ queryKey: ["credits-state"], queryFn: () => creditsFn(), staleTime: 15_000 });
  const { data: latestProject } = useQuery({
    queryKey: ["dashboard-latest-project"],
    queryFn: async () => {
      const { data, error } = await supabase.from("ai_builder_projects").select("id,name,status,updated_at,published_at").eq("is_archived", false).order("updated_at", { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const { data: activity = [] } = useQuery({
    queryKey: ["dashboard-recent-ledger"],
    queryFn: async () => {
      const { data, error } = await supabase.from("nexora_credit_ledger").select("id,delta,description,kind,created_at").gte("created_at", new Date(Date.now() - 30 * 86400_000).toISOString()).order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });

  // Dashboard sempre atualizado com tudo que o usuário faz na Nexora
  useEffect(() => {
    const invalidate = () => {
      LIVE_KEYS.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    };
    // Sem recarga forçada ao abrir: usa o cache na hora; tempo real e foco mantêm tudo atualizado.
    const channel = supabase.channel("dashboard-live");

    LIVE_TABLES.forEach((table) => {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, invalidate);
    });
    channel.subscribe();

    const onFocus = () => {
      if (document.visibilityState === "visible") invalidate();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    const timer = window.setInterval(invalidate, 30000);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      window.clearInterval(timer);
    };
  }, [qc]);


  const { data: profile } = useQuery({
    queryKey: ["profile-greeting"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const { data } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", u.user.id)
        .maybeSingle();
      return { name: (data?.full_name ?? u.user.email?.split("@")[0] ?? "").split(" ")[0] };
    },
    staleTime: 5 * 60 * 1000,
  });

  const { data: txs = [] } = useQuery({
    queryKey: ["transactions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .order("occurred_at", { ascending: true });
      if (error) throw error;
      return data as Array<{ id: string; type: string; amount: number; occurred_at: string }>;
    },
  });

  const { data: sites = [] } = useQuery({
    queryKey: ["dashboard-published-sites"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("generated_sites")
        .select("id,brand,published_slug,created_at")
        .not("published_slug", "is", null)
        .order("created_at", { ascending: false })
        .limit(6);
      if (error) throw error;
      return data as Array<{
        id: string;
        brand: string | null;
        published_slug: string;
        created_at: string;
      }>;
    },
  });

  const { data: projectCount = 0 } = useQuery({
    queryKey: ["dashboard-project-count"],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("ai_builder_projects")
        .select("id", { count: "exact", head: true });
      if (error) throw error;
      return count ?? 0;
    },
  });

  const { data: appointments = [] } = useQuery({
    queryKey: ["appointments-upcoming"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("appointments")
        .select("*")
        .gte("starts_at", new Date().toISOString())
        .order("starts_at", { ascending: true })
        .limit(5);
      if (error) throw error;
      return data as Array<{
        id: string;
        title: string;
        starts_at: string;
        location: string | null;
      }>;
    },
  });

  const { data: analyses = [] } = useQuery({
    queryKey: ["dashboard-finance-analyses"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("finance_analyses")
        .select("id,file_name,period,created_at,analysis_result")
        .order("created_at", { ascending: true })
        .limit(24);
      if (error) throw error;
      return data as Array<{
        id: string;
        file_name: string | null;
        period: string | null;
        created_at: string;
        analysis_result: any;
      }>;
    },
  });

  // Faturamento do mês corrente (zera automaticamente a cada novo mês)
  const monthTxs = txs.filter((t) => (t.occurred_at ?? "").startsWith(ym));
  const income = monthTxs
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + Number(t.amount), 0);
  const expense = monthTxs
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + Number(t.amount), 0);
  const profit = income - expense;
  const goalPct = goals.monthlyGoal > 0 ? Math.min(100, (income / goals.monthlyGoal) * 100) : 0;

  const byDate = new Map<string, { d: string; Receitas: number; Gastos: number }>();
  monthTxs.forEach((t) => {
    const d = t.occurred_at.slice(8, 10);
    const cur = byDate.get(d) ?? { d, Receitas: 0, Gastos: 0 };
    if (t.type === "income") cur.Receitas += Number(t.amount);
    else cur.Gastos += Number(t.amount);
    byDate.set(d, cur);
  });
  const chartData = Array.from(byDate.values()).sort((a, b) => a.d.localeCompare(b.d));

  // Evolução das avaliações financeiras
  const evolution = analyses
    .map((a) => {
      const s = a.analysis_result?.summary ?? {};
      const received = Number(s.totalReceived ?? 0);
      const spent = Number(s.totalSpent ?? 0);
      if (!received && !spent) return null;
      return {
        label: new Date(a.created_at).toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "2-digit",
        }),
        Sobra: Number((received - spent).toFixed(2)),
      };
    })
    .filter(Boolean) as Array<{ label: string; Sobra: number }>;

  const lastAnalyses = [...analyses].reverse().slice(0, 4);
  const delta =
    evolution.length >= 2 ? evolution[evolution.length - 1].Sobra - evolution[0].Sobra : 0;

  return (
    <div className="nx-account nx-suite nx-hud nx-hud-dashboard space-y-5 sm:space-y-6 max-w-[1600px] mx-auto">
      <HudHero>
        <p className="nx-hud-pill">Nexora · Visão geral</p>
        <h1 className="nx-hud-hero-title mt-5">{new Date().getHours() < 12 ? "Bom dia" : new Date().getHours() < 18 ? "Boa tarde" : "Boa noite"}, <span className="nx-hud-accent">{profile?.name || "bem-vindo"}</span></h1>
        <p className="mt-3 text-sm capitalize text-muted-foreground">{new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button asChild variant="premium"><Link to="/ai-builder"><Rocket className="h-4 w-4" />Criar projeto</Link></Button>
          <Button asChild variant="outline"><Link to="/assistente"><Sparkles className="h-4 w-4" />Assistente</Link></Button>
        </div>
        <div className="nx-hud-strip mt-6"><Rocket className="size-8" /><div><p className="font-semibold">Continue evoluindo!</p><p className="mt-1 text-xs text-muted-foreground">Seu próximo projeto começa aqui.</p></div></div>
      </HudHero>

      <TrialOfferCard />
      <TrialBanner />
      <StudySummaryCard />

      {projectCount === 0 && sites.length === 0 && <AhaMomentPanel name={profile?.name} />}

      <section aria-label="Indicadores" className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <MiniCard icon={Folder} label="Seus projetos" value={String(projectCount)} accent="blue" to="/projetos" />
        <MiniCard icon={Database} label="Créditos" value={credits ? credits.unlimited ? "∞" : credits.total.toLocaleString("pt-BR") : "—"} accent="green" to="/creditos" />
        <MiniCard icon={Activity} label="Atividade 30 dias" value={String(activity.length)} accent="violet" to="/relatorios" />
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
      {/* Evolução das avaliações financeiras */}
      <Panel
        title="Evolução das avaliações financeiras"
        action={
          evolution.length >= 2 ? (
            <span
              className={`text-xs font-medium ${delta >= 0 ? "text-success" : "text-destructive"}`}
            >
              {delta >= 0 ? "Melhora" : "Queda"} de {brl(Math.abs(delta))}
            </span>
          ) : null
        }
      >
        <div className="h-[240px]">
          {evolution.length === 0 ? (
            <EmptyState
              text="Envie um extrato em Finanças para ver sua evolução."
              to="/financas"
              cta="Analisar extrato"
            />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={evolution} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="sobra" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
                <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  formatter={(v: any) => brl(Number(v))}
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="Sobra"
                  stroke="var(--primary)"
                  strokeWidth={2.5}
                  fill="url(#sobra)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </Panel>


        <aside className="nx-hud-panel flex flex-col items-center justify-center p-6 text-center">
          <h2 className="text-base font-semibold">Continue de onde parou</h2>
          <span className="nx-hud-resume-icon my-5"><Rocket className="size-12" /></span>
          {latestProject ? <>
            <p className="w-full truncate text-lg font-semibold">{latestProject.name ?? "Projeto"}</p>
            <p className="mt-2 text-xs text-muted-foreground">{latestProject.published_at ? "Publicado" : "Em construção"} · {new Date(latestProject.updated_at).toLocaleDateString("pt-BR")}</p>
            <Button asChild variant="premium" className="mt-5 w-full"><Link to="/projeto/$projectId/console" params={{ projectId: latestProject.id }}>Continuar editando<ArrowUpRight className="size-4" /></Link></Button>
          </> : <><p className="text-sm text-muted-foreground">Nenhum projeto criado ainda.</p><Button asChild variant="premium" className="mt-5 w-full"><Link to="/ai-builder">Criar projeto<ArrowUpRight className="size-4" /></Link></Button></>}
        </aside>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="nx-hud-panel p-6">
          <div className="nx-hud-panel-head mb-3"><h2><Activity className="size-5 text-primary" />Atividades recentes</h2><Link to="/creditos" className="nx-hud-link">Ver tudo<ArrowUpRight className="size-4" /></Link></div>
          {activity.length === 0 ? <EmptyState text="Nenhuma movimentação de créditos neste período." to="/ai-builder" cta="Criar projeto" /> : activity.slice(0, 5).map((item) => <div key={item.id} className="nx-hud-row">
            <span className={`nx-hud-dot ${item.delta < 0 ? "bg-primary/10 text-primary" : "bg-success/10 text-success"}`}><Sparkles className="size-4" /></span>
            <span className="min-w-0"><span className="block truncate text-sm font-medium">{item.delta < 0 ? "Créditos usados" : "Créditos adicionados"}</span><span className="block truncate text-xs text-muted-foreground">{item.description ?? item.kind}</span></span>
            <time className="text-xs text-muted-foreground">{new Date(item.created_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</time>
          </div>)}
        </section>
        <section className="nx-hud-panel p-6">
          <div className="nx-hud-panel-head"><h2><Wallet className="size-5 text-primary" />Resumo financeiro</h2><Link to="/financas" className="nx-hud-link">Ver detalhes<ArrowUpRight className="size-4" /></Link></div>
          <p className="mt-6 text-xs uppercase text-muted-foreground">Lucro líquido do mês</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums">{brl(profit)}</p>
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-border pt-4"><div><p className="text-xs text-muted-foreground">Receitas</p><p className="mt-1 font-semibold text-success">{brl(income)}</p></div><div><p className="text-xs text-muted-foreground">Despesas</p><p className="mt-1 font-semibold text-destructive">{brl(expense)}</p></div></div>
      {/* Meta de faturamento */}
      <div className="mt-5 border-t border-border pt-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary grid place-items-center">
              <Target className="h-4 w-4" />
            </div>
            <h3 className="font-semibold">Meta de faturamento</h3>
          </div>

          <Button size="sm" variant="ghost" onClick={() => setEditGoal((v) => !v)}>
            {editGoal ? "Fechar" : "Editar"}
          </Button>
        </div>

        {editGoal && (
          <div className="grid gap-3 sm:grid-cols-2 mb-4 p-3 rounded-lg bg-background/40 border border-border/40">
            <div>
              <Label className="text-xs">Quanto quer ganhar por mês (R$)</Label>
              <Input
                type="number"
                value={goals.monthlyGoal}
                onChange={(e) => setGoals({ monthlyGoal: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label className="text-xs">Reserva atual (R$)</Label>
              <Input
                type="number"
                value={goals.reserveCurrent}
                onChange={(e) => setGoals({ reserveCurrent: Number(e.target.value) })}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Realizado</div>
            <div className="text-base font-semibold tabular-nums">{brl(income)}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Meta</div>
            <div className="text-base font-semibold tabular-nums text-primary">
              {brl(goals.monthlyGoal)}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Restante</div>
            <div className="text-base font-semibold tabular-nums text-warning">
              {brl(Math.max(0, goals.monthlyGoal - income))}
            </div>
          </div>
        </div>
        <div className="mt-4 h-1.5 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full bg-primary transition-all duration-700"
            style={{ width: `${goalPct}%` }}
          />
        </div>

        <div className="text-[11px] text-muted-foreground mt-1">
          {goalPct.toFixed(0)}% da meta deste mês · zera automaticamente no dia 1º
        </div>
      </div>


        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Resumo financeiro do mês" className="lg:col-span-2">
          <div className="h-[260px]">
            {chartData.length === 0 ? (
              <EmptyState
                text="Sem lançamentos neste mês."
                to="/financas"
                cta="Adicionar lançamento"
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="d" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
                  <Tooltip
                    formatter={(v: any) => brl(Number(v))}
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="Receitas"
                    stroke="var(--success)"
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="Gastos"
                    stroke="var(--destructive)"
                    strokeWidth={2.5}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </Panel>

        <Panel
          title="Próximos agendamentos"
          action={
            <Link to="/agendamentos" className="text-xs text-primary">
              Ver todos
            </Link>
          }
        >
          {appointments.length === 0 ? (
            <div className="text-sm text-muted-foreground text-center py-6">
              <CalIcon className="h-6 w-6 mx-auto mb-2 opacity-50" />
              Nenhum agendamento
            </div>
          ) : (
            <div className="space-y-3">
              {appointments.map((a) => {
                const dt = new Date(a.starts_at);
                return (
                  <div key={a.id} className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-lg grid place-items-center bg-muted/40 border border-border/40 text-center">
                      <div>
                        <div className="text-base font-bold leading-none">{dt.getDate()}</div>
                        <div className="text-[9px] uppercase text-muted-foreground mt-1">
                          {dt.toLocaleDateString("pt-BR", { month: "short" })}
                        </div>
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{a.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                        {a.location && ` · ${a.location}`}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Últimos sites publicados"
          action={
            <Link to="/meus-sites" className="text-xs text-primary">
              Ver todos
            </Link>
          }
        >
          {sites.length === 0 ? (
            <EmptyState text="Nenhum site publicado ainda." to="/ai-builder" cta="Criar site" />
          ) : (
            <div className="space-y-2">
              {sites.map((s) => (
                <Link
                  key={s.id}
                  to="/s/$slug"
                  params={{ slug: s.published_slug }}
                  className="flex items-center gap-3 rounded-lg border border-border/50 bg-background/30 p-3 hover:border-primary/40 transition-colors"
                >
                  <div className="h-9 w-9 rounded-lg grid place-items-center bg-success/10 text-success">
                    <Globe className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{s.brand ?? s.published_slug}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      /{s.published_slug} ·{" "}
                      {new Date(s.created_at).toLocaleDateString("pt-BR")}
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                </Link>
              ))}
            </div>
          )}
        </Panel>

        <Panel
          title="Últimas avaliações financeiras"
          action={
            <Link to="/financas" className="text-xs text-primary">
              Ver todas
            </Link>
          }
        >
          {lastAnalyses.length === 0 ? (
            <EmptyState text="Nenhuma avaliação ainda." to="/financas" cta="Analisar extrato" />
          ) : (
            <div className="space-y-2">
              {lastAnalyses.map((a) => {
                const s = a.analysis_result?.summary ?? {};
                const saldo = Number(s.totalReceived ?? 0) - Number(s.totalSpent ?? 0);
                return (
                  <div
                    key={a.id}
                    className="flex items-center gap-3 rounded-lg border border-border/50 bg-background/30 p-3"
                  >
                    <div className="h-9 w-9 rounded-lg grid place-items-center bg-warning/10 text-warning">
                      <FileBarChart className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">
                        {a.file_name ?? "Extrato"}
                      </div>
                      <div className="text-xs text-muted-foreground truncate">
                        {a.period ?? new Date(a.created_at).toLocaleDateString("pt-BR")}
                      </div>
                    </div>
                    <div
                      className={`text-sm font-semibold ${saldo >= 0 ? "text-success" : "text-destructive"}`}
                    >
                      {brl(saldo)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      </div>

      <NexoraAssistantButton />
    </div>
  );
}

function MiniCard({
  icon: Icon,
  label,
  value,
  accent,
  to,
}: {
  icon: any;
  label: string;
  value: string;
  accent: string;
  to: string;
}) {
  return (
    <Link
      to={to}
      className="nx-hud-kpi group" data-tone={accent}
    >
      <HudWave />
      <div className="flex items-center gap-4">
        <span className="nx-hud-kpi-icon"><Icon className="size-6" /></span>
        <span className="min-w-0"><span className="block text-sm text-muted-foreground">{label}</span><span className="nx-hud-kpi-value mt-2 block">{value}</span></span>
        <span className="nx-hud-kpi-go ml-auto"><ArrowUpRight className="size-4" /></span>
      </div>
    </Link>
  );
}


function Panel({
  title,
  action,
  className = "",
  children,
}: {
  title: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`nx-hud-panel min-w-0 p-6 ${className}`}
    >
      <div className="flex justify-between items-center mb-4 gap-2">
        <h3 className="font-semibold flex items-center gap-2">
          <span className="h-4 w-1 rounded-full bg-primary" />
          {title}
        </h3>
        {action}
      </div>
      {children}
    </div>
  );
}


function EmptyState({ text, to, cta }: { text: string; to: string; cta: string }) {
  return (
    <div className="h-full min-h-[120px] grid place-items-center text-sm text-muted-foreground text-center">
      <div>
        {text}
        <br />
        <Link to={to} className="text-primary hover:underline mt-2 inline-block">
          {cta} →
        </Link>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  ring,
}: {
  label: string;
  value: number;
  icon: any;
  color: string;
  ring: string;
}) {
  return (
    <div className="nx-suite-card group relative overflow-hidden rounded-lg border p-5">
      <div className="relative flex items-center gap-3">
        <div className={`h-10 w-10 rounded-lg grid place-items-center ${ring} ${color}`}>
          <Icon className="h-4 w-4" />
        </div>
        <span className="text-sm text-muted-foreground">{label}</span>
      </div>
      <div className={`relative mt-4 text-2xl sm:text-3xl font-semibold tracking-normal tabular-nums ${color}`}>
        {brl(value)}
      </div>

    </div>
  );

}
