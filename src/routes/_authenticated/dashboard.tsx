import { createFileRoute, Link } from "@tanstack/react-router";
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
];

function Dashboard() {
  const qc = useQueryClient();
  const [goals, setGoals] = useGoals();
  const [editGoal, setEditGoal] = useState(false);
  const ym = currentMonth();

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
    <div className="space-y-5 sm:space-y-6 max-w-[1600px] mx-auto">
      <header className="relative overflow-hidden rounded-2xl border border-border/60 bg-card/50 p-6 sm:p-8">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/50 to-transparent" />
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
          <div className="min-w-0">
            <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Painel executivo
            </span>
            <h1 className="mt-2 truncate text-2xl sm:text-3xl font-semibold tracking-tight">
              {profile?.name ? profile.name : "Bem-vindo"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Visão consolidada da sua operação ·{" "}
              <span className="capitalize">
                {new Date().toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
              </span>
            </p>
          </div>
          <div className="hidden sm:block shrink-0 rounded-xl border border-border/60 bg-background/40 px-4 py-3 text-right">
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Resultado do mês
            </div>
            <div className="text-xl font-semibold tabular-nums">{brl(profit)}</div>
          </div>
        </div>
      </header>



      <TrialOfferCard />
      <TrialBanner />
      <StudySummaryCard />

      {projectCount === 0 && sites.length === 0 && <AhaMomentPanel name={profile?.name} />}

      {/* Visão geral do uso */}
      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <MiniCard
          icon={Globe}
          label="Sites publicados"
          value={String(sites.length)}
          accent="text-emerald-400 bg-emerald-500/10"
          to="/meus-sites"
        />
        <MiniCard
          icon={Rocket}
          label="Projetos criados"
          value={String(projectCount)}
          accent="text-violet-400 bg-violet-500/10"
          to="/projetos"
        />
        <MiniCard
          icon={CalIcon}
          label="Compromissos"
          value={String(appointments.length)}
          accent="text-sky-400 bg-sky-500/10"
          to="/agendamentos"
        />
        <MiniCard
          icon={FileBarChart}
          label="Avaliações financeiras"
          value={String(analyses.length)}
          accent="text-amber-400 bg-amber-500/10"
          to="/financas"
        />
      </div>

      {/* Faturamento do mês */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Receita do mês"
          value={income}
          icon={TrendingUp}
          color="text-emerald-400"
          ring="bg-emerald-500/10"
        />
        <StatCard
          label="Gastos do mês"
          value={expense}
          icon={TrendingDown}
          color="text-rose-400"
          ring="bg-rose-500/10"
        />
        <StatCard
          label="Quanto sobra"
          value={profit}
          icon={Wallet}
          color="text-violet-400"
          ring="bg-violet-500/10"
        />
      </div>

      {/* Meta de faturamento */}
      <div className="rounded-2xl border border-border/60 bg-card/50 p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-violet-500/10 text-violet-300 grid place-items-center">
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

        <div className="grid grid-cols-3 gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Realizado</div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums">{brl(income)}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Meta</div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums text-violet-300">
              {brl(goals.monthlyGoal)}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Restante</div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums text-amber-300">
              {brl(Math.max(0, goals.monthlyGoal - income))}
            </div>
          </div>
        </div>
        <div className="mt-4 h-1.5 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-violet-500 to-emerald-400 transition-all duration-700"
            style={{ width: `${goalPct}%` }}
          />
        </div>

        <div className="text-[11px] text-muted-foreground mt-1">
          {goalPct.toFixed(0)}% da meta deste mês · zera automaticamente no dia 1º
        </div>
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
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="d" tick={{ fontSize: 10, fill: "#9ca3af" }} />
                  <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} />
                  <Tooltip
                    formatter={(v: any) => brl(Number(v))}
                    contentStyle={{
                      background: "#1f1b2e",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="Receitas"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="Gastos"
                    stroke="#ef4444"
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
            <Link to="/agendamentos" className="text-xs text-violet-400">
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

      {/* Evolução das avaliações financeiras */}
      <Panel
        title="Evolução das avaliações financeiras"
        action={
          evolution.length >= 2 ? (
            <span
              className={`text-xs font-medium ${delta >= 0 ? "text-emerald-400" : "text-rose-400"}`}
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
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#9ca3af" }} />
                <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} />
                <Tooltip
                  formatter={(v: any) => brl(Number(v))}
                  contentStyle={{
                    background: "#1f1b2e",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="Sobra"
                  stroke="#8b5cf6"
                  strokeWidth={2.5}
                  fill="url(#sobra)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Últimos sites publicados"
          action={
            <Link to="/meus-sites" className="text-xs text-violet-400">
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
                  className="flex items-center gap-3 rounded-xl border border-border/50 bg-background/30 p-3 hover:border-violet-500/40 transition-colors"
                >
                  <div className="h-9 w-9 rounded-lg grid place-items-center bg-emerald-500/10 text-emerald-400">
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
            <Link to="/financas" className="text-xs text-violet-400">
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
                    className="flex items-center gap-3 rounded-xl border border-border/50 bg-background/30 p-3"
                  >
                    <div className="h-9 w-9 rounded-lg grid place-items-center bg-amber-500/10 text-amber-400">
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
                      className={`text-sm font-semibold ${saldo >= 0 ? "text-emerald-400" : "text-rose-400"}`}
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
      className="group relative overflow-hidden rounded-2xl border border-border/60 bg-card/60 p-4 transition-all duration-300 hover:-translate-y-1 hover:border-violet-500/50 hover:shadow-[0_12px_40px_-12px_rgba(139,92,246,0.45)]"
    >
      <div className="flex items-start justify-between">
        <div
          className={`h-9 w-9 rounded-xl grid place-items-center transition-transform duration-300 group-hover:scale-110 ${accent}`}
        >
          <Icon className="h-4 w-4" />
        </div>
        <ArrowUpRight className="h-4 w-4 text-muted-foreground/40 transition-all group-hover:text-violet-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </div>
      <div className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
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
      className={`rounded-2xl border border-border/60 bg-gradient-to-b from-card/80 to-card/40 p-5 shadow-[0_1px_0_0_rgba(255,255,255,0.04)_inset] transition-colors hover:border-violet-500/25 ${className}`}
    >
      <div className="flex justify-between items-center mb-4 gap-2">
        <h3 className="font-semibold flex items-center gap-2">
          <span className="h-4 w-1 rounded-full bg-gradient-to-b from-violet-400 to-emerald-400" />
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
        <Link to={to} className="text-violet-400 hover:underline mt-2 inline-block">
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
    <div className="group relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-b from-card/80 to-card/40 p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-500/35">
      <div className={`pointer-events-none absolute -top-16 -right-10 h-32 w-32 rounded-full blur-3xl opacity-40 ${ring}`} />
      <div className="relative flex items-center gap-3">
        <div className={`h-10 w-10 rounded-xl grid place-items-center ${ring} ${color}`}>
          <Icon className="h-4 w-4" />
        </div>
        <span className="text-sm text-muted-foreground">{label}</span>
      </div>
      <div className={`relative mt-4 text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums ${color}`}>
        {brl(value)}
      </div>

    </div>
  );

}
