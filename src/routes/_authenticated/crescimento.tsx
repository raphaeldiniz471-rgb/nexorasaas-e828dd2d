import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getNexoraGrowth } from "@/lib/growth.functions";
import type { GrowthStats } from "@/lib/growth.server";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { TrendingUp, Users, UserPlus, Radio, UserX, DollarSign, Crown, Shield, ChevronDown } from "lucide-react";

export const Route = createFileRoute("/_authenticated/crescimento")({
  component: Crescimento,
  head: () => ({
    title: "Crescimento da Nexora — Métricas de usuários e planos",
    meta: [
      { name: "description", content: "Painel de crescimento da Nexora: novos usuários, ativos agora, visitantes sem conta, planos Pro, Free e testes grátis." },
      { property: "og:title", content: "Crescimento da Nexora" },
      { property: "og:description", content: "Novos usuários, ativos agora, visitantes sem conta e distribuição de planos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

type UserRow = GrowthStats["users"][number];

function roleTone(label: string) {
  if (label === "Dono") return "border-amber-500/50 text-amber-300";
  if (label === "Administrador") return "border-violet-500/50 text-violet-300";
  if (label === "Admin afiliados") return "border-blue-500/50 text-blue-300";
  return "border-border/60 text-muted-foreground";
}

function UsersList({ users }: { users: UserRow[] }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const term = q.trim().toLowerCase();
  const list = term
    ? users.filter(
        (u) =>
          (u.name ?? "").toLowerCase().includes(term) ||
          (u.email ?? "").toLowerCase().includes(term) ||
          u.roleLabel.toLowerCase().includes(term) ||
          u.plan.includes(term),
      )
    : users;

  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h3 className="font-semibold flex items-center gap-2">
          <Users className="h-4 w-4 text-violet-400" /> Todos os usuários
          <span className="text-xs text-muted-foreground font-normal">({users.length})</span>
        </h3>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por nome, e-mail, plano ou cargo"
          className="h-9 w-full sm:w-72 rounded-lg border border-border/60 bg-background/60 px-3 text-sm outline-none focus:border-violet-500/60"
        />
      </div>

      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4 text-center">Nenhum usuário encontrado.</p>
      ) : (
        <div className="divide-y divide-border/40 max-h-[520px] overflow-y-auto -mx-2 px-2">
          {list.map((u) => {
            const isOpen = open === u.userId;
            return (
              <div key={u.userId}>
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : u.userId)}
                  className="w-full flex items-center justify-between gap-3 py-2.5 text-left hover:bg-muted/30 rounded-lg px-2 -mx-2 transition-colors"
                >
                  <span className="min-w-0">
                    <span className="block text-sm truncate">{u.name || "Usuário sem nome"}</span>
                    <span className="block text-[11px] text-muted-foreground truncate">{u.email || u.userId}</span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0 text-[11px]">
                    <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${roleTone(u.roleLabel)}`}>
                      {u.roleLabel === "Dono" ? <Crown className="h-3 w-3" /> : u.roleLabel !== "Usuário" ? <Shield className="h-3 w-3" /> : null}
                      {u.roleLabel}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded border ${
                        u.plan === "pro" ? "border-amber-500/40 text-amber-300" : "border-border/60 text-muted-foreground"
                      }`}
                    >
                      {u.plan === "pro" ? (u.isTrial ? "Pro (teste)" : "Pro") : "Free"}
                    </span>
                    <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </span>
                </button>

                {isOpen && (
                  <dl className="grid gap-2 sm:grid-cols-2 rounded-xl border border-border/50 bg-background/40 p-3 mb-3 text-xs">
                    <Detail label="Plano" value={u.plan === "pro" ? "Pro" : "Free"} />
                    <Detail label="Cargo" value={u.roleLabel} />
                    <Detail label="Origem do plano" value={u.planSource} />
                    <Detail label="Assinatura" value={u.subscriptionStatus} />
                    <Detail
                      label="Teste grátis"
                      value={
                        u.isTrial
                          ? `Ativo · ${u.trialDaysLeft} dia(s) restante(s)${u.trialEndsAt ? ` · até ${new Date(u.trialEndsAt).toLocaleDateString("pt-BR")}` : ""}`
                          : "Inativo"
                      }
                    />
                    <Detail label="Papéis atribuídos" value={u.roles.length ? u.roles.join(", ") : "nenhum"} />
                    <Detail label="Criado em" value={new Date(u.createdAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} />
                    <Detail
                      label="Última atividade"
                      value={u.lastSeenAt ? new Date(u.lastSeenAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—"}
                    />
                    <Detail label="ID" value={u.userId} />
                    <Detail label="E-mail" value={u.email ?? "—"} />
                  </dl>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium truncate">{value}</dd>
    </div>
  );
}

function money(v: number, currency: string) {
  try {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: currency || "BRL" }).format(v);
  } catch {
    return `${(currency || "BRL")} ${v.toFixed(2)}`;
  }
}

function Card({
  label,
  value,
  hint,
  icon: Icon,
  tone = "violet",
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: any;
  tone?: string;
}) {
  const tones: Record<string, string> = {
    violet: "bg-violet-500/15 text-violet-400",
    emerald: "bg-emerald-500/15 text-emerald-400",
    amber: "bg-amber-500/15 text-amber-400",
    blue: "bg-blue-500/15 text-blue-400",
    rose: "bg-rose-500/15 text-rose-400",
  };
  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 p-4">
      <div className="flex items-center gap-2">
        <div className={`h-8 w-8 rounded-lg grid place-items-center ${tones[tone] ?? tones.violet}`}>
          <Icon className="h-4 w-4" />
        </div>
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <div className="mt-3 text-2xl font-bold tracking-tight">{value}</div>
      {hint && <div className="text-xs text-muted-foreground mt-1">{hint}</div>}
    </div>
  );
}

function Crescimento() {
  const fetchGrowth = useServerFn(getNexoraGrowth);
  const { data, isLoading, error } = useQuery({
    queryKey: ["nexora-growth"],
    queryFn: () => fetchGrowth(),
    refetchInterval: 60_000,
  });

  if (isLoading) {
    return <div className="p-6 text-sm text-muted-foreground">Carregando métricas…</div>;
  }
  if (error || !data) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        Não foi possível carregar as métricas (acesso restrito ao dono da Nexora).
      </div>
    );
  }

  const pct = (n: number) => `${n.toFixed(1)}%`;

  return (
    <div className="space-y-5 max-w-[1600px] mx-auto">
      <header>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Crescimento da Nexora</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Usuários, atividade em tempo real, visitantes e planos.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Card
          label="Receita de assinaturas (total)"
          value={money(data.revenue.total, data.revenue.currency)}
          hint={`${money(data.revenue.last30d, data.revenue.currency)} em 30d · hoje ${money(data.revenue.today, data.revenue.currency)} · ${data.revenue.payments} pagamentos`}
          icon={DollarSign}
          tone="emerald"
        />
        <Card label="Entraram hoje (contas criadas)" value={data.signupsToday} icon={UserPlus} tone="emerald" />
        <Card
          label="Ativos agora"
          value={data.activeNow}
          hint={`${data.activeToday} hoje · ${data.active7d} em 7d (retenção ${pct(data.retention7dPct)})`}
          icon={Radio}
          tone="blue"
        />
        <Card
          label="Usuários totais"
          value={data.totalUsers}
          hint={`${data.plans.paid} pagantes · conversão paga ${pct(data.paidConversionPct)}`}
          icon={Users}
        />
        <Card
          label="Entraram e não criaram conta"
          value={data.visitors.notRegistered}
          hint={`${data.visitors.total} visitantes · conversão ${pct(data.visitors.conversionPct)}`}
          icon={UserX}
          tone="rose"
        />
      </div>

      {/* Funil: visitantes → cadastros → pro */}
      <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
        <h3 className="font-semibold mb-4">Funil de conversão</h3>
        {(() => {
          const v = Math.max(1, data.visitors.total);
          const steps = [
            { label: "Visitantes", n: data.visitors.total, w: 100, cls: "bg-blue-500/80" },
            { label: "Criaram conta", n: data.totalUsers, w: Math.max(4, (data.totalUsers / v) * 100), cls: "bg-violet-500/80" },
            { label: "Plano Pro", n: data.plans.pro, w: Math.max(4, (data.plans.pro / v) * 100), cls: "bg-amber-500/80" },
          ];
          return (
            <div className="space-y-3">
              {steps.map((s) => (
                <div key={s.label} className="flex items-center gap-3">
                  <span className="w-28 shrink-0 text-xs text-muted-foreground">{s.label}</span>
                  <div className="h-6 flex-1 rounded-md bg-muted/30 overflow-hidden">
                    <div
                      className={`h-full ${s.cls} transition-all`}
                      style={{ width: `${Math.min(100, s.w)}%` }}
                    />
                  </div>
                  <span className="w-14 shrink-0 text-right text-sm font-semibold">{s.n}</span>
                </div>
              ))}
            </div>
          );
        })()}
      </div>

      <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-violet-400" /> Crescimento por período
        </h3>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {data.windows.map((w) => (
            <div key={w.key} className="rounded-xl border border-border/40 p-3">
              <div className="text-xs text-muted-foreground">{w.label}</div>
              <div className="text-xl font-bold mt-1">+{w.signups}</div>
              <div
                className={`text-xs mt-0.5 ${
                  w.changePct == null
                    ? "text-muted-foreground"
                    : w.changePct >= 0
                      ? "text-emerald-400"
                      : "text-rose-400"
                }`}
              >
                {w.changePct == null
                  ? "—"
                  : `${w.changePct >= 0 ? "+" : ""}${w.changePct.toFixed(1)}% vs anterior`}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
        <h3 className="font-semibold mb-4">Últimos 30 dias</h3>
        <div className="h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.dailySeries} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#9ca3af" }} tickFormatter={(d: string) => d.slice(5)} />
              <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  background: "#1f1b2e",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <Legend />
              <Area type="monotone" name="Visitantes" dataKey="visitors" stroke="#3b82f6" fill="rgba(59,130,246,0.15)" strokeWidth={2} />
              <Area type="monotone" name="Contas criadas" dataKey="signups" stroke="#8b5cf6" fill="rgba(139,92,246,0.2)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Planos: cards + barra de distribuição */}
      <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
        <h3 className="font-semibold mb-4">Distribuição de planos</h3>
        {(() => {
          const t = Math.max(1, data.plans.pro + data.plans.free + data.plans.owner);
          const segs = [
            { label: `Pro ${data.plans.pro}`, n: data.plans.pro, cls: "bg-amber-500/80" },
            { label: `Free ${data.plans.free}`, n: data.plans.free, cls: "bg-violet-500/80" },
            { label: `Owner ${data.plans.owner}`, n: data.plans.owner, cls: "bg-blue-500/80" },
          ].filter((s) => s.n > 0);
          return (
            <>
              <div className="flex h-7 w-full overflow-hidden rounded-lg">
                {segs.map((s) => (
                  <div key={s.label} className={`${s.cls} grid place-items-center text-[10px] font-medium`} style={{ width: `${(s.n / t) * 100}%` }}>
                    {(s.n / t) * 100 >= 8 ? s.label : ""}
                  </div>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {segs.map((s) => (
                  <span key={s.label}>{s.label} ({((s.n / t) * 100).toFixed(0)}%)</span>
                ))}
                <span>🎁 Em teste grátis: {data.plans.trial}</span>
                <span>💳 Pagantes: {data.plans.paid}</span>
              </div>
            </>
          );
        })()}
      </div>

      {/* Todos os usuários */}
      <UsersList users={data.users} />


      <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
        <h3 className="font-semibold mb-4">Testes grátis — dias restantes</h3>
        {data.trialUsers.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">Nenhum teste grátis ativo.</p>
        ) : (
          <div className="space-y-2">
            {data.trialUsers.map((t) => (
              <div
                key={t.userId}
                className="flex items-center justify-between gap-3 rounded-lg border border-border/40 px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{t.name || "Usuário sem nome"}</div>
                  <div className="text-xs text-muted-foreground">
                    Termina em{" "}
                    {t.trialEndsAt ? new Date(t.trialEndsAt).toLocaleDateString("pt-BR") : "—"}
                  </div>
                </div>
                <span
                  className={`text-xs px-2 py-1 rounded-md border ${
                    t.daysLeft <= 1
                      ? "border-rose-500/40 text-rose-300"
                      : t.daysLeft <= 3
                        ? "border-amber-500/40 text-amber-300"
                        : "border-emerald-500/40 text-emerald-300"
                  }`}
                >
                  {t.daysLeft} {t.daysLeft === 1 ? "dia" : "dias"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
