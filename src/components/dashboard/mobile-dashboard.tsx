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
} from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, LineChart, Line, XAxis, Tooltip } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { getCreditsState } from "@/lib/credits.functions";
import { useGoals } from "@/lib/finance-ai";
import nexoraLogo from "@/assets/nexora-logo.png.asset.json";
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
    return new Date((a.run_at ?? a.next_run_at)!).toLocaleString("pt-BR", {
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
  if (p.published_at) return { text: "Publicado", cls: "bg-emerald-500/15 text-emerald-300" };
  if ((p.status ?? "").match(/review|revis/i)) return { text: "Em revisão", cls: "bg-amber-500/15 text-amber-300" };
  return { text: "Em construção", cls: "bg-violet-500/15 text-violet-300" };
}

export function MobileDashboard() {
  const qc = useQueryClient();
  const [goals, setGoals] = useGoals();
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
        .select("display_name,full_name,avatar_url")
        .eq("id", user.id)
        .maybeSingle();
      return {
        id: user.id,
        email: user.email ?? "",
        name: (p?.display_name ?? p?.full_name ?? user.email?.split("@")[0] ?? "").split(" ")[0],
        avatar: p?.avatar_url ?? null,
      };
    },
    staleTime: 5 * 60_000,
  });

  const uid = me?.id;

  const projectsQ = useQuery({
    queryKey: ["mobile-dash-projects", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_builder_projects")
        .select("id,name,category,status,cover_image_url,updated_at,created_at,published_at")
        .eq("user_id", uid!)
        .eq("is_archived", false)
        .order("updated_at", { ascending: false })
        .limit(12);
      if (error) throw error;
      return (data ?? []) as Project[];
    },
  });

  const sitesQ = useQuery({
    queryKey: ["mobile-dash-sites", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("generated_sites")
        .select("id,brand,published_slug,created_at,updated_at")
        .eq("user_id", uid!)
        .not("published_slug", "is", null)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return (data ?? []) as Site[];
    },
  });

  const ledgerQ = useQuery({
    queryKey: ["mobile-dash-ledger", uid],
    enabled: !!uid,
    queryFn: async () => {
      const since = new Date(Date.now() - 365 * 86400_000).toISOString();
      const { data, error } = await supabase
        .from("nexora_credit_ledger")
        .select("id,delta,kind,description,created_at")
        .eq("user_id", uid!)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as Ledger[];
    },
  });

  const domainsQ = useQuery({
    queryKey: ["mobile-dash-domains", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("custom_domains")
        .select("id,domain,status,project_id")
        .eq("user_id", uid!)
        .limit(20);
      if (error) throw error;
      return data ?? [];
    },
  });

  const creditsQ = useQuery({
    queryKey: ["credits-state"],
    queryFn: () => creditsFn(),
    staleTime: 15_000,
  });

  const txQ = useQuery({
    queryKey: ["mobile-dash-tx", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("id,type,amount,occurred_at")
        .order("occurred_at", { ascending: false })
        .limit(400);
      if (error) throw error;
      return (data ?? []) as Array<{ id: string; type: string; amount: number; occurred_at: string }>;
    },
  });

  const autoQ = useQuery({
    queryKey: ["mobile-dash-automations", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assistant_automations")
        .select("id,name,description,schedule_kind,weekday,run_time,run_at,next_run_at,status")
        .eq("user_id", uid!)
        .eq("status", "active")
        .order("next_run_at", { ascending: true, nullsFirst: false })
        .limit(4);
      if (error) throw error;
      return (data ?? []) as Automation[];
    },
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
    const onFocus = () => invalidate();
    window.addEventListener("focus", onFocus);
    return () => {
      supabase.removeChannel(ch);
      window.removeEventListener("focus", onFocus);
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
    const days = PERIODS.find((p) => p.key === period)!.days;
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
        tone: "bg-violet-500/15 text-violet-300",
        title: "Seu projeto está pronto para avançar",
        desc: `${unpublished.name ?? "Projeto"} está com ${projectProgress(unpublished)}% concluído.`,
        to: "/projetos",
      });
    }
    if (sites.length > 0 && domains.length === 0) {
      out.push({
        icon: Globe,
        tone: "bg-emerald-500/15 text-emerald-300",
        title: "Domínio não conectado",
        desc: "Conecte um domínio próprio aos seus sites publicados.",
        to: "/dominios",
      });
    }
    if (credits && creditsTotal < 200) {
      out.push({
        icon: Sparkles,
        tone: "bg-amber-500/15 text-amber-300",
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
        tone: "text-emerald-400 bg-emerald-500/10",
      }),
    );
    projects.forEach((p) =>
      items.push({
        id: `p-${p.id}`,
        kind: "project",
        title: p.published_at ? "Projeto publicado" : "Projeto atualizado",
        sub: p.name ?? "Projeto",
        at: p.updated_at,
        tone: "text-violet-400 bg-violet-500/10",
      }),
    );
    ledger.slice(0, 10).forEach((l) =>
      items.push({
        id: `l-${l.id}`,
        kind: "credit",
        title: l.delta < 0 ? "Créditos usados" : "Créditos adicionados",
        sub: l.description ?? l.kind,
        at: l.created_at,
        tone: l.delta < 0 ? "text-sky-400 bg-sky-500/10" : "text-emerald-400 bg-emerald-500/10",
      }),
    );
    return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  }, [sites, projects, ledger]);

  if (error) {
    return (
      <div className="grid min-h-[60vh] place-items-center px-6 text-center">
        <div>
          <p className="text-sm text-muted-foreground">Não foi possível carregar seu painel.</p>
          <button
            onClick={() => void qc.invalidateQueries()}
            className="mt-3 inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm"
          >
            <RefreshCw className="h-4 w-4" /> Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-full overflow-x-hidden pb-10">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <img src={nexoraLogo.url} alt="Nexora" className="h-7 w-7 shrink-0 rounded-lg object-contain" />
          <span className="truncate text-sm font-semibold tracking-[0.18em]">NEXORA</span>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <Link
            to="/mensagens"
            className="relative grid h-10 w-10 place-items-center rounded-full border border-border bg-card/70"
          >
            <Bell className="h-4 w-4" />
          </Link>
          <Link to="/perfil" className="h-10 w-10 overflow-hidden rounded-full border border-border bg-card/70">
            {me?.avatar ? (
              <img src={me.avatar} alt="Perfil" className="h-full w-full object-cover" />
            ) : (
              <span className="grid h-full w-full place-items-center text-sm font-semibold text-violet-300">
                {(me?.name || "N").charAt(0).toUpperCase()}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* Saudação */}
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold tracking-tight">
            {greeting()}, {me?.name || "bem-vindo"}! 👋
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Tudo sob controle. Continue criando experiências incríveis.
          </p>
        </div>
        <Link
          to="/ai-builder"
          className="shrink-0 inline-flex items-center gap-1.5 rounded-2xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-[0_10px_30px_-12px_rgba(139,92,246,0.9)] active:scale-95"
        >
          <Plus className="h-4 w-4" /> Criar
        </Link>
      </div>

      <TrialOfferCard className="mt-4" />



      {/* Métricas */}
      <div className="mt-4 -mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        <Metric
          icon={Folder}
          tone="bg-violet-500/15 text-violet-300"
          label="Projetos"
          value={loading ? null : String(projects.length)}
          hint={projectsThisMonth ? `↑ ${projectsThisMonth} este mês` : "—"}
          to="/projetos"
        />
        <Metric
          icon={Globe}
          tone="bg-sky-500/15 text-sky-300"
          label="Sites publicados"
          value={loading ? null : String(sites.length)}
          hint={sitesThisMonth ? `↑ ${sitesThisMonth} este mês` : "—"}
          to="/meus-sites"
        />
        <Metric
          icon={Database}
          tone="bg-emerald-500/15 text-emerald-300"
          label="Créditos"
          value={loading ? null : creditsTotal.toLocaleString("pt-BR")}
          hint={`de ${creditsCap.toLocaleString("pt-BR")}`}
          bar={Math.round((creditsTotal / creditsCap) * 100)}
          to="/creditos"
        />
        <Metric
          icon={Activity}
          tone="bg-orange-500/15 text-orange-300"
          label="Atividade (30 dias)"
          value={loading ? null : String(activity30.length)}
          hint={activityDelta === null ? "eventos" : `${activityDelta >= 0 ? "↑" : "↓"} ${Math.abs(activityDelta).toFixed(1)}% vs mês anterior`}
          to="/relatorios"
        />
      </div>

      {/* Finanças do mês */}
      <Section title="Ganhos e gastos do mês" actionLabel="Relatórios" to="/relatorios">
        <div className="grid grid-cols-3 gap-2">
          <FinCell label="Ganhos" value={brl(fin.income)} cls="text-emerald-400" />
          <FinCell label="Gastos" value={brl(fin.expense)} cls="text-rose-400" />
          <FinCell label="Sobra" value={brl(fin.profit)} cls={fin.profit >= 0 ? "text-violet-300" : "text-rose-400"} />
        </div>
        <div className="mt-3 rounded-2xl border border-border/70 bg-card/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">Meta de ganhos</span>
            <input
              type="number"
              value={goals.monthlyGoal}
              onChange={(e) => setGoals({ monthlyGoal: Number(e.target.value) })}
              className="w-28 rounded-lg border border-border bg-background px-2 py-1 text-right text-xs tabular-nums"
            />
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-violet-500" style={{ width: `${fin.goalPct}%` }} />
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
            <span>{fin.goalPct.toFixed(0)}% atingido</span>
            <span>Faltam {brl(Math.max(0, goals.monthlyGoal - fin.income))}</span>
          </div>
        </div>
      </Section>

      {/* Automações programadas */}
      <Section title="Automações programadas" actionLabel="Ver todas" to="/assistente">
        {automations.length === 0 ? (
          <Empty title="Nenhuma automação programada." cta="Criar com a IA Nexora" to="/assistente" />
        ) : (
          <div className="space-y-2">
            {automations.map((a) => (
              <div key={a.id} className="rounded-2xl border border-border/70 bg-card/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold">{a.name}</span>
                  <span className="shrink-0 rounded-lg bg-violet-500/15 px-2 py-0.5 text-[10px] font-medium text-violet-300">
                    {scheduleLabel(a)}
                  </span>
                </div>
                <div className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                  {a.description || "Executa automaticamente no horário programado."}
                </div>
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
            <div className="rounded-2xl border border-border/70 bg-card/60 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-muted-foreground">Evolução da sobra</span>
                <span className={`text-[11px] font-semibold ${evoDelta >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  {evoDelta >= 0 ? "↑" : "↓"} {brl(Math.abs(evoDelta))}
                </span>
              </div>
              <div className="mt-2 h-28">
                {evolution.length >= 2 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={evolution} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                      <XAxis dataKey="label" tick={{ fontSize: 9, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                      <Tooltip
                        formatter={(v: any) => brl(Number(v))}
                        contentStyle={{ background: "#1f1b2e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 11 }}
                      />
                      <Line type="monotone" dataKey="Sobra" stroke="#8b5cf6" strokeWidth={2.5} dot={{ r: 3 }} />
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
                  <div key={a.id} className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card/60 p-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium">{a.file_name ?? "Avaliação"}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {a.period ?? ago(a.created_at)}
                      </span>
                    </span>
                    <span className={`shrink-0 text-xs font-semibold tabular-nums ${left >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                      {brl(left)}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Section>


      {/* Seus projetos */}
      <Section title="Seus projetos" actionLabel="Ver todos" to="/projetos">
        {loading ? (
          <div className="flex gap-3">
            {[0, 1].map((i) => (
              <div key={i} className="h-52 w-[68%] shrink-0 animate-pulse rounded-2xl bg-muted/40" />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <Empty
            title="Você ainda não criou nenhum projeto."
            cta="Comece seu primeiro projeto"
            to="/ai-builder"
          />
        ) : (
          <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
            {projects.slice(0, 8).map((p) => {
              const st = statusLabel(p);
              const pct = projectProgress(p);
              return (
                <Link
                  key={p.id}
                  to="/projeto/$projectId/console"
                  params={{ projectId: p.id }}
                  className="w-[70%] max-w-[260px] shrink-0 overflow-hidden rounded-2xl border border-border/70 bg-card/60"
                >
                  <div className="relative h-28 w-full bg-gradient-to-br from-violet-600/30 via-violet-500/10 to-transparent">
                    {p.cover_image_url ? (
                      <img src={p.cover_image_url} alt={p.name ?? "Projeto"} className="h-full w-full object-cover" />
                    ) : (
                      <div className="grid h-full w-full place-items-center">
                        <ImageIcon className="h-6 w-6 text-violet-300/70" />
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <div className="truncate text-sm font-semibold">{p.name ?? "Projeto"}</div>
                    <div className="truncate text-[11px] text-muted-foreground">{p.category ?? "Projeto Nexora"}</div>
                    <span className={`mt-2 inline-block rounded-lg px-2 py-1 text-[10px] font-medium ${st.cls}`}>
                      {st.text}
                    </span>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-violet-500" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-[10px] tabular-nums text-muted-foreground">{pct}%</span>
                    </div>
                    <div className="mt-2 text-[10px] text-muted-foreground">Editado {ago(p.updated_at)}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </Section>

      {/* Continue de onde parou */}
      {resume && (
        <Section title="Continue de onde parou">
          <div className="relative overflow-hidden rounded-2xl border border-violet-500/30 bg-gradient-to-br from-violet-600/25 via-violet-700/10 to-transparent p-4">
            <div className="text-lg font-bold">{resume.name ?? "Projeto"}</div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              Última edição {ago(resume.updated_at)} · {resume.category ?? "Projeto Nexora"}
            </div>
            <div className="mt-3 text-2xl font-bold tabular-nums">{projectProgress(resume)}%</div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background/50">
              <div className="h-full rounded-full bg-violet-400" style={{ width: `${projectProgress(resume)}%` }} />
            </div>
            <Link
              to="/projeto/$projectId/console"
              params={{ projectId: resume.id }}
              className="mt-4 inline-flex items-center gap-2 rounded-xl border border-border/70 bg-background/50 px-4 py-2.5 text-sm font-medium active:scale-95"
            >
              Continuar editando <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </Section>
      )}

      {/* Nexora Intelligence */}
      <Section title="Nexora Intelligence">
        <div className="space-y-2">
          {insights.length === 0 ? (
            <div className="rounded-2xl border border-border/70 bg-card/60 p-4">
              <div className="text-sm font-semibold">Tudo em ordem ✨</div>
              <div className="text-xs text-muted-foreground">Você está em dia com seus projetos.</div>
            </div>
          ) : (
            insights.map((i) => (
              <Link
                key={i.title}
                to={i.to}
                className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card/60 p-3"
              >
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${i.tone}`}>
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

      {/* Analytics */}
      <Section title="Analytics">
        <div className="rounded-2xl border border-border/70 bg-card/60 p-4">
          <div className="flex justify-end">
            <div className="inline-flex rounded-xl bg-muted/50 p-1">
              {PERIODS.map((p) => (
                <button
                  key={p.key}
                  onClick={() => setPeriod(p.key)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                    period === p.key ? "bg-violet-600 text-white" : "text-muted-foreground"
                  }`}
                >
                  {p.key}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="min-w-0">
              <div className="text-[11px] text-muted-foreground">Créditos consumidos</div>
              <div className="truncate text-xl font-bold tabular-nums">{periodUsed.toLocaleString("pt-BR")}</div>
            </div>
            <div className="h-14 w-32 shrink-0">
              {hasChart ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chart} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="nxmob" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.6} />
                        <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <Area type="monotone" dataKey="v" stroke="#a78bfa" strokeWidth={2} fill="url(#nxmob)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="grid h-full place-items-center text-[10px] text-muted-foreground">Sem dados</div>
              )}
            </div>
          </div>
        </div>
      </Section>

      {/* Atividade recente */}
      <Section title="Atividade recente" actionLabel="Ver tudo" to="/relatorios">
        {recent.length === 0 ? (
          <Empty title="Nenhuma atividade ainda." cta="Criar projeto" to="/ai-builder" />
        ) : (
          <div className="space-y-2">
            {recent.map((r) => (
              <div key={r.id} className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card/60 p-3">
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
      className="w-[44%] max-w-[180px] shrink-0 snap-start rounded-2xl border border-border/70 bg-card/60 p-3"
    >
      <span className={`grid h-9 w-9 place-items-center rounded-xl ${tone}`}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="mt-3 truncate text-[11px] text-muted-foreground">{label}</div>
      {value === null ? (
        <div className="mt-1 h-6 w-16 animate-pulse rounded bg-muted/50" />
      ) : (
        <div className="truncate text-xl font-bold tabular-nums">{value}</div>
      )}
      {typeof bar === "number" ? (
        <div className="mt-2 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, bar)}%` }} />
          </div>
          <span className="text-[10px] text-emerald-400">{Math.min(100, bar)}%</span>
        </div>
      ) : (
        <div className="mt-1 truncate text-[10px] text-emerald-400">{hint}</div>
      )}
      {typeof bar === "number" && <div className="mt-1 truncate text-[10px] text-muted-foreground">{hint}</div>}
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
    <section className="mt-5 rounded-2xl border border-border/60 bg-card/30 p-3">
      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <h2 className="truncate text-base font-semibold">{title}</h2>
        {actionLabel && to ? (
          <Link to={to} className="shrink-0 text-xs font-medium text-violet-400">
            {actionLabel}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function Empty({ title, cta, to }: { title: string; cta: string; to: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border/70 bg-background/30 p-6 text-center">
      <div className="text-sm text-muted-foreground">{title}</div>
      <Link to={to} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-violet-400">
        {cta} <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

function FinCell({ label, value, cls }: { label: string; value: string; cls: string }) {
  return (
    <div className="rounded-2xl border border-border/70 bg-card/60 p-3">
      <div className="truncate text-[10px] text-muted-foreground">{label}</div>
      <div className={`mt-1 truncate text-sm font-bold tabular-nums ${cls}`}>{value}</div>
    </div>
  );
}
