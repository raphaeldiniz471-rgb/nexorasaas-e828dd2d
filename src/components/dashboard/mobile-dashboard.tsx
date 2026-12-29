import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Bell,
  Plus,
  Folder,
  Sparkles,
  Globe,
  Database,
  Activity,
  ChevronRight,
  ArrowRight,
  Image as ImageIcon,
  Rocket,
  RefreshCw,
  Clock,
  Target,
  FileBarChart2,
  Wallet,
  Box,
  BarChart3,
} from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, LineChart, Line, XAxis, Tooltip } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { getCreditsState } from "@/lib/credits.functions";
import { useGoals } from "@/lib/finance-ai";
import nexoraLogo from "@/assets/nexora-logo.png.asset.json";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import { Input } from "@/components/ui/input";
import earthArt from "@/assets/nexora-mobile-earth.webp.asset.json";
import { TrialOfferCard } from "@/components/billing/trial-offer-dialog";


type Project = {
  id: string;
  name: string | null;
  category: string | null;
  status: string | null;
  cover_image_url: string | null;
  updated_at: string;
  created_at: string;
  published_at: string | null;
};

type Site = {
  id: string;
  brand: string | null;
  published_slug: string | null;
  created_at: string;
  updated_at: string;
};

type Ledger = { id: string; delta: number; kind: string; description: string | null; created_at: string };

type Automation = {
  id: string;
  name: string;
  description: string | null;
  schedule_kind: string | null;
  weekday: number | null;
  run_time: string | null;
  run_at: string | null;
  next_run_at: string | null;
  status: string | null;
};

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const brl = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

function scheduleLabel(a: Automation) {
  const time = (a.run_time ?? "").slice(0, 5);
  if (a.schedule_kind === "daily") return time ? `Todo dia ${time}` : "Diária";
  if (a.schedule_kind === "weekly")
    return `${WEEKDAYS[a.weekday ?? 0]}${time ? ` ${time}` : ""}`;
  if (a.run_at || a.next_run_at)
    return new Date(a.run_at ?? a.next_run_at ?? "").toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  return time || "Programada";
}

const PERIODS = [
  { key: "7D", days: 7 },
  { key: "30D", days: 30 },
  { key: "90D", days: 90 },
  { key: "12M", days: 365 },
] as const;


function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

function ago(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "agora";
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h}h`;
  const d = Math.floor(h / 24);
  if (d === 1) return "ontem";
  if (d < 30) return `há ${d} dias`;
  return new Date(iso).toLocaleDateString("pt-BR");
}

function projectProgress(p: Project) {
  if (p.published_at) return 100;
  let v = 25;
  if (p.cover_image_url) v += 20;
  if (p.category) v += 15;
  if ((p.status ?? "").match(/ready|ok|complete|conclu/i)) v += 30;
  else if ((p.status ?? "").match(/build|gener|progress/i)) v += 15;
  return Math.min(95, v);
}

function statusLabel(p: Project) {
  if (p.published_at) return { text: "Publicado", cls: "bg-success/15 text-success" };
  if ((p.status ?? "").match(/review|revis/i)) return { text: "Em revisão", cls: "bg-warning/15 text-warning" };
  return { text: "Em construção", cls: "bg-primary/15 text-primary" };
}

export function MobileDashboard() {
  const { toggleSidebar, openMobile } = useSidebar();
  const qc = useQueryClient();
  const [goals, setGoals] = useGoals();
  const [goalDraft, setGoalDraft] = useState("");
  const [editGoal, setEditGoal] = useState(false);
  useEffect(() => {
    if (goals.monthlyGoal) setGoalDraft(String(goals.monthlyGoal));
  }, [goals.monthlyGoal]);
  const creditsFn = useServerFn(getCreditsState);
  const [period, setPeriod] = useState<(typeof PERIODS)[number]["key"]>("30D");

  const { data: me } = useQuery({
    queryKey: ["mobile-dash-me"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const user = u.user;
      if (!user) return null;
      const { data: p } = await supabase
        .from("profiles")
        .select("full_name,avatar_url")
        .eq("id", user.id)
        .maybeSingle();
      return {
        id: user.id,
        email: user.email ?? "",
        name: (p?.full_name ?? user.email?.split("@")[0] ?? "").split(" ")[0],
        avatar: p?.avatar_url ?? null,
      };
    },
    staleTime: 3 * 60_000,
  });

  const uid = me?.id;

  const projectsQ = useQuery({
    queryKey: ["mobile-dash-projects", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_builder_projects")
        .select("id,name,category,status,cover_image_url,updated_at,created_at,published_at")
        .eq("user_id", uid ?? "")
        .eq("is_archived", false)
        .order("updated_at", { ascending: false })
        .limit(12);
      if (error) throw error;
      return (data ?? []) as Project[];
    },
    staleTime: 3 * 60_000,
  });

  const sitesQ = useQuery({
    queryKey: ["mobile-dash-sites", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("generated_sites")
        .select("id,brand,published_slug,created_at,updated_at")
        .eq("user_id", uid ?? "")
        .not("published_slug", "is", null)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return (data ?? []) as Site[];
    },
    staleTime: 3 * 60_000,
  });

  const ledgerQ = useQuery({
    queryKey: ["mobile-dash-ledger", uid],
    enabled: !!uid,
    queryFn: async () => {
      const since = new Date(Date.now() - 365 * 86400_000).toISOString();
      const { data, error } = await supabase
        .from("nexora_credit_ledger")
        .select("id,delta,kind,description,created_at")
        .eq("user_id", uid ?? "")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as Ledger[];
    },
    staleTime: 3 * 60_000,
  });

  const domainsQ = useQuery({
    queryKey: ["mobile-dash-domains", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("custom_domains")
        .select("id,domain,status,project_id")
        .eq("user_id", uid ?? "")
        .limit(20);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 3 * 60_000,
  });

  const creditsQ = useQuery({
    queryKey: ["credits-state"],
    queryFn: () => creditsFn(),
    staleTime: 3 * 60_000,
  });

  const txQ = useQuery({
    queryKey: ["mobile-dash-tx", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("id,type,amount,occurred_at")
        .order("occurred_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as Array<{ id: string; type: string; amount: number; occurred_at: string }>;
    },
    staleTime: 3 * 60_000,
  });

  const autoQ = useQuery({
    queryKey: ["mobile-dash-automations", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assistant_automations")
        .select("id,name,description,schedule_kind,weekday,run_time,run_at,next_run_at,status")
        .eq("user_id", uid ?? "")
        .eq("status", "active")
        .order("next_run_at", { ascending: true, nullsFirst: false })
        .limit(4);
      if (error) throw error;
      return (data ?? []) as Automation[];
    },
    staleTime: 3 * 60_000,
  });

  const analysesQ = useQuery({
    queryKey: ["mobile-dash-analyses", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("finance_analyses")
        .select("id,file_name,period,created_at,analysis_result")
        .order("created_at", { ascending: true })
        .limit(24);
      if (error) throw error;
      return (data ?? []) as Array<{
        id: string;
        file_name: string | null;
        period: string | null;
        created_at: string;
        analysis_result: any;
      }>;
    },
    staleTime: 3 * 60_000,
  });


  // Realtime — mantém tudo sincronizado com o resto da Nexora
  useEffect(() => {
    if (!uid) return;
    const invalidate = () => {
      ["mobile-dash-projects", "mobile-dash-sites", "mobile-dash-ledger", "mobile-dash-domains", "credits-state"].forEach(
        (k) => void qc.invalidateQueries({ queryKey: [k] }),
      );
    };
    const ch = supabase.channel(`mobile-dash-${uid}`);
    (["ai_builder_projects", "generated_sites", "nexora_credits", "nexora_credit_ledger", "custom_domains"] as const).forEach(
      (table) => {
        ch.on("postgres_changes", { event: "*", schema: "public", table, filter: `user_id=eq.${uid}` }, invalidate);
      },
    );
    ch.subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [uid, qc]);

  const projects = projectsQ.data ?? [];
  const sites = sitesQ.data ?? [];
  const ledger = ledgerQ.data ?? [];
  const domains = domainsQ.data ?? [];
  const automations = autoQ.data ?? [];
  const analyses = analysesQ.data ?? [];

  const ym = new Date().toISOString().slice(0, 7);
  const fin = useMemo(() => {
    const txs = (txQ.data ?? []).filter((t) => (t.occurred_at ?? "").startsWith(ym));
    const income = txs.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
    const expense = txs.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount), 0);
    const goal = goals.monthlyGoal;
    return {
      income,
      expense,
      profit: income - expense,
      goalPct: goal > 0 ? Math.min(100, (income / goal) * 100) : 0,
    };
  }, [txQ.data, ym, goals.monthlyGoal]);

  const evolution = useMemo(
    () =>
      analyses
        .map((a) => {
          const s = a.analysis_result?.summary ?? {};
          const received = Number(s.totalReceived ?? 0);
          const spent = Number(s.totalSpent ?? 0);
          if (!received && !spent) return null;
          return {
            label: new Date(a.created_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
            Sobra: Number((received - spent).toFixed(2)),
          };
        })
        .filter(Boolean) as Array<{ label: string; Sobra: number }>,
    [analyses],
  );
  const evoDelta = evolution.length >= 2 ? evolution[evolution.length - 1].Sobra - evolution[0].Sobra : 0;

  const loading = projectsQ.isLoading || sitesQ.isLoading || creditsQ.isLoading;
  const error = projectsQ.error || sitesQ.error || ledgerQ.error;

  const now = Date.now();
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const projectsThisMonth = projects.filter((p) => new Date(p.created_at).getTime() >= monthStart).length;
  const sitesThisMonth = sites.filter((s) => new Date(s.created_at).getTime() >= monthStart).length;

  const credits = creditsQ.data;
  const creditsTotal = credits?.total ?? 0;
  const creditsCap = Math.max(creditsTotal, credits ? credits.daily + credits.bonus : 0, 1);

  const activity30 = ledger.filter((l) => now - new Date(l.created_at).getTime() <= 30 * 86400_000);
  const activityPrev = ledger.filter((l) => {
    const t = now - new Date(l.created_at).getTime();
    return t > 30 * 86400_000 && t <= 60 * 86400_000;
  });
  const used30 = activity30.reduce((s, l) => s + (l.delta < 0 ? -l.delta : 0), 0);
  const usedPrev = activityPrev.reduce((s, l) => s + (l.delta < 0 ? -l.delta : 0), 0);
  const activityDelta = usedPrev > 0 ? ((used30 - usedPrev) / usedPrev) * 100 : null;

  const chart = useMemo(() => {
    const days = (PERIODS.find((p) => p.key === period)?.days ?? 30);
    const buckets = Math.min(days, 24);
    const span = (days * 86400_000) / buckets;
    const start = now - days * 86400_000;
    const arr = Array.from({ length: buckets }, (_, i) => ({ i, v: 0 }));
    ledger.forEach((l) => {
      const t = new Date(l.created_at).getTime();
      if (t < start) return;
      const idx = Math.min(buckets - 1, Math.floor((t - start) / span));
      arr[idx].v += l.delta < 0 ? -l.delta : 0;
    });
    return arr;
  }, [ledger, period, now]);

  const periodUsed = chart.reduce((s, p) => s + p.v, 0);
  const hasChart = periodUsed > 0;

  const resume = projects[0];

  const insights = useMemo(() => {
    const out: Array<{ icon: any; tone: string; title: string; desc: string; to: string; params?: any }> = [];
    const unpublished = projects.find((p) => !p.published_at);
    if (unpublished) {
      out.push({
        icon: Rocket,
        tone: "bg-primary/15 text-primary",
        title: "Seu projeto está pronto para avançar",
        desc: `${unpublished.name ?? "Projeto"} está com ${projectProgress(unpublished)}% concluído.`,
        to: "/projetos",
      });
    }
    if (sites.length > 0 && domains.length === 0) {
      out.push({
        icon: Globe,
        tone: "bg-success/15 text-success",
        title: "Domínio não conectado",
        desc: "Conecte um domínio próprio aos seus sites publicados.",
        to: "/dominios",
      });
    }
    if (credits && creditsTotal < 200) {
      out.push({
        icon: Sparkles,
        tone: "bg-warning/15 text-warning",
        title: "Créditos baixos",
        desc: `Você tem ${creditsTotal.toLocaleString("pt-BR")} créditos disponíveis.`,
        to: "/creditos",
      });
    }
    return out.slice(0, 3);
  }, [projects, sites, domains, credits, creditsTotal]);

  const recent = useMemo(() => {
    const items: Array<{ id: string; kind: string; title: string; sub: string; at: string; tone: string }> = [];
    sites.forEach((s) =>
      items.push({
        id: `s-${s.id}`,
        kind: "site",
        title: "Site publicado",
        sub: s.brand ?? s.published_slug ?? "Site",
        at: s.created_at,
        tone: "text-success bg-success/10",
      }),
    );
    projects.forEach((p) =>
      items.push({
        id: `p-${p.id}`,
        kind: "project",
        title: p.published_at ? "Projeto publicado" : "Projeto atualizado",
        sub: p.name ?? "Projeto",
        at: p.updated_at,
        tone: "text-primary bg-primary/10",
      }),
    );
    ledger.slice(0, 10).forEach((l) =>
      items.push({
        id: `l-${l.id}`,
        kind: "credit",
        title: l.delta < 0 ? "Créditos usados" : "Créditos adicionados",
        sub: l.description ?? l.kind,
        at: l.created_at,
        tone: l.delta < 0 ? "text-primary bg-primary/10" : "text-success bg-success/10",
      }),
    );
    return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  }, [sites, projects, ledger]);

  if (error) {
    return (
      <div className="grid min-h-[60vh] place-items-center px-6 text-center">
        <div>
          <p className="text-sm text-muted-foreground">Não foi possível carregar seu painel.</p>
          <Button
            variant="outline"
            onClick={() => void qc.invalidateQueries()}
            className="mt-3 inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm"
          >
            <RefreshCw className="h-4 w-4" /> Tentar novamente
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="nx-account nx-suite nx-hud nx-hud-dashboard nx-mobile-executive w-full max-w-full overflow-x-hidden pb-10">
      <img src={earthArt.url} alt="" aria-hidden="true" className="nx-mobile-earth" width={1200} height={800} fetchPriority="high" />
      {/* Header */}
      <div className="nx-mobile-brandbar flex items-center justify-between gap-3">
        <Button variant="ghost" onClick={toggleSidebar} aria-label="Abrir menu de navegação" aria-expanded={openMobile} title="Abrir menu de navegação" className="h-12 min-w-0 justify-start gap-2 p-0 hover:bg-transparent">
          <img src={nexoraLogo.url} alt="" className="nx-mobile-logo h-9 w-9 shrink-0 rounded-lg object-contain" />
          <span className="truncate text-base font-semibold">NEXORA</span>
        </Button>
        <div className="flex shrink-0 items-center gap-3">
          <Link
            to="/mensagens" aria-label="Mensagens"
            className="relative grid h-10 w-10 place-items-center rounded-full border border-border bg-card/70"
          >
            <Bell className="h-4 w-4" />
          </Link>
          <Link to="/perfil" aria-label="Meu perfil" className="h-10 w-10 overflow-hidden rounded-full border border-border bg-card/70">
            {me?.avatar ? (
              <img src={me.avatar} alt="Perfil" className="h-full w-full object-cover" />
            ) : (
              <span className="grid h-full w-full place-items-center text-sm font-semibold text-primary">
                {(me?.name || "N").charAt(0).toUpperCase()}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* Saudação: arte atmosférica, sem painel em volta do conteúdo. */}
      <section className="nx-mobile-welcome">
        <h1>{greeting()}, {me?.name || "bem-vindo"}! <span aria-hidden="true">👋</span></h1>
        <p>Sua jornada com a Nexora continua evoluindo.</p>
        <Link to="/relatorios" className="nx-mobile-overview">
          <span aria-hidden="true" /> Visão geral da sua conta <ArrowRight className="size-3.5" />
        </Link>
      </section>

      {/* Métricas */}
      <Section title="Indicadores">
        <div className="grid grid-cols-2 gap-2.5">
          <Metric
            icon={Folder}
            tone="bg-primary/15 text-primary"
            label="Projetos"
            value={loading ? null : String(projects.length)}
            hint={projectsThisMonth ? `+${projectsThisMonth} este mês` : "Nenhum novo este mês"}
            to="/projetos"
          />
          <Metric
            icon={Database}
            tone="bg-success/15 text-success"
            label="Créditos"
            value={loading ? null : creditsTotal.toLocaleString("pt-BR")}
            hint={`de ${creditsCap.toLocaleString("pt-BR")}`}
            bar={Math.round((creditsTotal / creditsCap) * 100)}
            to="/creditos"
          />
          <Metric
            icon={Activity}
            tone="bg-warning/15 text-warning"
            label="Atividade 30 dias"
            value={loading ? null : String(activity30.length)}
            hint={activityDelta === null ? "eventos registrados" : `${activityDelta >= 0 ? "+" : "−"}${Math.abs(activityDelta).toFixed(1)}% vs mês anterior`}
            to="/relatorios"
          />
          <Metric
            icon={Globe}
            tone="bg-primary/15 text-primary"
            label="Sites publicados"
            value={loading ? null : String(sites.length)}
            hint={sitesThisMonth ? `+${sitesThisMonth} este mês` : "Nenhum novo este mês"}
            to="/meus-sites"
          />
        </div>
      </Section>

      {/* Analytics */}
      <Section title="Consumo de créditos">
        <div className="nx-mobile-consumption">
          <div className="nx-mobile-period-row">
            <div className="nx-mobile-periods">
              {PERIODS.map((p) => (
                <Button
                  key={p.key}
                  variant="ghost" size="sm" aria-pressed={period === p.key}
                  onClick={() => setPeriod(p.key)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                    period === p.key ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                  }`}
                >
                  {p.key}
                </Button>
              ))}
            </div>
          </div>
          <div className="nx-mobile-chart-body">
            <div className="min-w-0">
              <div className="text-[11px] text-muted-foreground">Créditos consumidos</div>
              <div className="truncate text-xl font-bold tabular-nums">{periodUsed.toLocaleString("pt-BR")}</div>
            </div>
            <div className="nx-mobile-chart">
              {hasChart ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chart} margin={{ top: 10, right: 8, left: 8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="nxmob" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.6} />
                        <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="i" tick={false} axisLine={{ stroke: "var(--border)" }} tickLine={false} />
                    <Tooltip formatter={(value: number) => [value.toLocaleString("pt-BR"), "Créditos"]} labelFormatter={() => "Consumo no período"} contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} />
                    <Area type="monotone" dataKey="v" stroke="var(--primary)" strokeWidth={2.5} fill="url(#nxmob)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="nx-mobile-chart-empty">Sem consumo de créditos neste período</div>
              )}
            </div>
          </div>
        </div>
      </Section>

      {/* Finanças do mês */}
      <Section title="Resumo financeiro" actionLabel="Ver detalhes" to="/relatorios">
        <div>
          <div className="pb-4">
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Lucro líquido</div>
            <div className={`mt-1 truncate text-2xl font-semibold tabular-nums ${fin.profit < 0 ? "text-destructive" : ""}`}>{brl(fin.profit)}</div>
            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border/60 pt-3">
              <FinCell label="Receitas" value={brl(fin.income)} tone="text-success" />
              <FinCell label="Despesas" value={brl(fin.expense)} tone="text-destructive" />
            </div>
          </div>
          <div className="border-t border-border/60 pt-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-medium"><Target className="h-3.5 w-3.5 shrink-0 text-primary" /> Meta de faturamento</div>
                <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                  {goals.monthlyGoal > 0 ? `${fin.goalPct.toFixed(0)}% de ${brl(goals.monthlyGoal)}` : "Nenhuma meta definida"}
                </div>
              </div>
              <Button variant="ghost" size="sm" aria-expanded={editGoal} onClick={() => setEditGoal((v) => !v)} className="h-8 shrink-0 px-2.5 text-xs text-primary">
                {editGoal ? "Fechar" : goals.monthlyGoal > 0 ? "Editar" : "Definir meta"}
              </Button>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${fin.goalPct}%` }} />
            </div>
            {editGoal && (
              <div className="mt-3 flex gap-2">
                <Input
                  aria-label="Meta de faturamento"
                  type="number"
                  placeholder="R$ 0,00"
                  value={goalDraft}
                  onChange={(e) => setGoalDraft(e.target.value)}
                  className="h-9 min-w-0 flex-1 rounded-lg text-xs tabular-nums"
                />
                <Button
                  variant="premium" size="sm"
                  onClick={() => { setGoals({ monthlyGoal: Number(goalDraft) || 0 }); setEditGoal(false); }}
                  className="h-9 shrink-0 rounded-lg px-4 text-xs font-semibold"
                >
                  Salvar
                </Button>
              </div>
            )}
          </div>
        </div>
      </Section>

      {/* Seus projetos */}
      <Section title="Projetos recentes" actionLabel="Ver todos" to="/projetos">
        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-lg bg-muted/40" />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <Empty
            title="Você ainda não criou nenhum projeto."
            cta="Comece seu primeiro projeto"
            to="/ai-builder"
          />
        ) : (
          <div className="divide-y divide-border/60">
            {projects.slice(0, 5).map((p) => {
              const st = statusLabel(p);
              return (
                <Link
                  key={p.id}
                  to="/projeto/$projectId/console"
                  params={{ projectId: p.id }}
                  className="nx-mobile-project-row"
                >
                  <span className="nx-mobile-project-cover" aria-hidden="true">
                    {p.cover_image_url ? <img src={p.cover_image_url} alt="" loading="lazy" /> : <Folder className="size-5" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{p.name ?? "Projeto"}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{p.category ?? "Projeto Nexora"} · {ago(p.updated_at)}</span>
                  </span>
                  <span className={`nx-mobile-project-status shrink-0 rounded-md px-2 py-1 text-[10px] font-medium ${st.cls}`}>{st.text}</span>
                </Link>
              );
            })}
          </div>
        )}
      </Section>

      <div className="nx-mobile-quick-actions">
        <Link to="/ai-builder" className="nx-account-create"><Plus className="size-4" /> Novo projeto</Link>
        <Link to="/relatorios"><FileBarChart2 className="size-4" /> Relatórios</Link>
      </div>
      <Link to="/assistente" className="nx-mobile-assistant">
        <Sparkles className="size-8" aria-hidden="true" />
        <span><strong>Precisa de ajuda?</strong><span>Converse com a IA da Nexora.</span></span>
        <ArrowRight className="size-5" aria-hidden="true" />
      </Link>
      <TrialOfferCard className="mt-4" />

      {/* Continue de onde parou */}
      {resume && (
        <Section title="Continue de onde parou">
          <div className="relative overflow-hidden py-1">
            <div className="text-lg font-bold">{resume.name ?? "Projeto"}</div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              Última edição {ago(resume.updated_at)} · {resume.category ?? "Projeto Nexora"}
            </div>
            <div className="mt-4 flex items-center gap-3"><span className="nx-hud-kpi-icon"><Folder className="size-6" /></span><span className="text-sm font-medium">{statusLabel(resume).text}</span></div>
            <Link
              to="/projeto/$projectId/console"
              params={{ projectId: resume.id }}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-border/70 bg-background/50 px-4 py-2.5 text-sm font-medium active:scale-95"
            >
              Continuar editando <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </Section>
      )}

      {/* Nexora Intelligence */}
      <Section title="Recomendações">
        <div className="space-y-2">
          {insights.length === 0 ? (
            <div className="nx-hud-list-item p-4">
              <div className="text-sm font-semibold">Tudo em ordem</div>
              <div className="text-xs text-muted-foreground">Você está em dia com seus projetos.</div>
            </div>
          ) : (
            insights.map((i) => (
              <Link
                key={i.title}
                to={i.to}
                className="flex items-center gap-3 nx-hud-list-item p-3"
              >
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${i.tone}`}>
                  <i.icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{i.title}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{i.desc}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </Link>
            ))
          )}
        </div>
      </Section>

      {/* Automações programadas */}
      <Section title="Automações programadas" actionLabel="Ver todas" to="/assistente">
        {automations.length === 0 ? (
          <Empty title="Nenhuma automação programada." cta="Criar com a IA Nexora" to="/assistente" />
        ) : (
          <div className="divide-y divide-border/60 nx-hud-list-item px-3">
            {automations.map((a) => (
              <div key={a.id} className="flex items-center gap-3 py-3">
                <Clock className="h-5 w-5 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{a.name}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{scheduleLabel(a)}</span>
                </span>
                <span className="relative h-6 w-11 shrink-0 rounded-full bg-primary" aria-label="Ativa">
                  <span className="absolute right-0.5 top-0.5 h-5 w-5 rounded-full bg-background" />
                </span>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Avaliações financeiras */}
      <Section title="Avaliações financeiras" actionLabel="Ver todas" to="/financas">
        {analyses.length === 0 ? (
          <Empty title="Nenhuma avaliação financeira ainda." cta="Analisar documento" to="/financas" />
        ) : (
          <>
            <div className="nx-hud-list-item p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-muted-foreground">Evolução da sobra</span>
                <span className={`text-[11px] font-semibold ${evoDelta >= 0 ? "text-success" : "text-destructive"}`}>
                  {evoDelta >= 0 ? "↑" : "↓"} {brl(Math.abs(evoDelta))}
                </span>
              </div>
              <div className="mt-2 h-28">
                {evolution.length >= 2 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={evolution} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                      <XAxis dataKey="label" tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                      <Tooltip
                        formatter={(v: any) => brl(Number(v))}
                        contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 11 }}
                      />
                      <Line type="monotone" dataKey="Sobra" stroke="var(--primary)" strokeWidth={2.5} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="grid h-full place-items-center text-[11px] text-muted-foreground">
                    Faça mais uma avaliação para ver a evolução.
                  </div>
                )}
              </div>
            </div>
            <div className="mt-2 space-y-2">
              {[...analyses].reverse().slice(0, 3).map((a) => {
                const s = a.analysis_result?.summary ?? {};
                const left = Number(s.totalReceived ?? 0) - Number(s.totalSpent ?? 0);
                return (
                  <div key={a.id} className="flex items-center gap-3 nx-hud-list-item p-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium">{a.file_name ?? "Avaliação"}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {a.period ?? ago(a.created_at)}
                      </span>
                    </span>
                    <span className={`shrink-0 text-xs font-semibold tabular-nums ${left >= 0 ? "text-success" : "text-destructive"}`}>
                      {brl(left)}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Section>


      {/* Atividade recente */}
      <Section title="Atividade recente" actionLabel="Ver tudo" to="/relatorios">
        {recent.length === 0 ? (
          <Empty title="Nenhuma atividade ainda." cta="Criar projeto" to="/ai-builder" />
        ) : (
          <div className="space-y-2">
            {recent.map((r) => (
              <div key={r.id} className="flex items-center gap-3 nx-hud-list-item p-3">
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${r.tone}`}>
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium">{r.title}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{r.sub}</span>
                </span>
                <span className="shrink-0 text-[10px] text-muted-foreground">{ago(r.at)}</span>
              </div>
            ))}
          </div>
        )}
      </Section>

    </div>
  );
}


function Metric({
  icon: Icon,
  tone,
  label,
  value,
  hint,
  bar,
  to,
}: {
  icon: any;
  tone: string;
  label: string;
  value: string | null;
  hint: string;
  bar?: number;
  to: string;
}) {
  return (
    <Link
      to={to}
      className="nx-hud-kpi" data-tone={tone.includes("success") ? "green" : tone.includes("warning") ? "violet" : label === "Sites publicados" ? "gold" : "blue"}
    >
      <span className="nx-mobile-metric-icon"><Icon aria-hidden="true" /></span>
      <span className="nx-mobile-metric-content">
        <span className="nx-mobile-metric-label">{label}</span>
        {value === null ? (
          <span className="mt-2 block h-7 w-16 animate-pulse rounded bg-muted/50" />
        ) : (
          <span className="nx-hud-kpi-value">{value}</span>
        )}
        <span className="nx-mobile-metric-hint">{hint}</span>
        {typeof bar === "number" && (
          <span className="nx-mobile-metric-bar"><span style={{ width: `${Math.min(100, bar)}%` }} /></span>
        )}
      </span>
      <ArrowRight className="nx-mobile-metric-go" aria-hidden="true" />
    </Link>
  );
}

function Section({
  title,
  actionLabel,
  to,
  children,
}: {
  title: string;
  actionLabel?: string;
  to?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={title === "Indicadores" ? "nx-mobile-indicators" : "nx-hud-panel nx-mobile-section mt-4 p-4"} data-section={title}>
      <div className={title === "Indicadores" ? "sr-only" : "nx-mobile-section-head mb-3"}>
        <h2 className="text-sm font-semibold">
          {title === "Resumo financeiro" ? <Wallet aria-hidden="true" /> : title === "Projetos recentes" ? <Box aria-hidden="true" /> : title === "Consumo de créditos" ? <BarChart3 aria-hidden="true" /> : null}
          {title}
        </h2>
        {actionLabel && to ? (
          <Link to={to} className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-primary">
            {actionLabel} <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function Empty({ title, cta, to }: { title: string; cta: string; to: string }) {
  return (
    <Link to={to} className="flex items-center gap-4 nx-hud-list-item p-4">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-muted/50 text-muted-foreground">
        <FileBarChart2 className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">{cta}</span>
      </span>
    </Link>
  );
}

function FinCell({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="min-w-0">
      <div className="truncate text-[11px] text-muted-foreground">{label}</div>
      <div className={`mt-0.5 truncate text-sm font-semibold tabular-nums ${tone}`}>{value}</div>
    </div>
  );
}
