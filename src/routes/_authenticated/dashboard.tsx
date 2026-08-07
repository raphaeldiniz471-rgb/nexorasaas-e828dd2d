import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Sparkles,
  ArrowRight,
  Globe,
  FileText,
  ShoppingCart,
  PenSquare,
  Calendar as CalIcon,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { NexoraAssistantButton } from "@/components/assistant/nexora-assistant-button";
import { AhaMomentPanel } from "@/components/onboarding/aha-moment";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});

const ICONS: Record<string, any> = {
  globe: Globe,
  file: FileText,
  cart: ShoppingCart,
  pen: PenSquare,
};
const COLORS: Record<string, string> = {
  blue: "bg-blue-500/15 text-blue-400",
  violet: "bg-violet-500/15 text-violet-400",
  emerald: "bg-emerald-500/15 text-emerald-400",
  amber: "bg-amber-500/15 text-amber-400",
  rose: "bg-rose-500/15 text-rose-400",
};

function brl(v: number) {
  return `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
}

function Dashboard() {
  const navigate = useNavigate();
  const { data: isOwner } = useQuery({
    queryKey: ["is-owner-redirect"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return false;
      if ((u.user.email ?? "").toLowerCase() === "raphaeldiniz471@gmail.com") return true;
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id).eq("role", "owner").maybeSingle();
      return !!data;
    },
    staleTime: 60_000,
  });
  useEffect(() => {
    // Apenas redireciona se não estivermos vindo do Owner Panel com um projeto específico
    const params = new URLSearchParams(window.location.search);
    const hasProjectOverride = params.has("projectId");
    
    if (isOwner && !hasProjectOverride) {
      navigate({ to: "/owner-core", search: { projectId: undefined }, replace: true });
    }
  }, [isOwner, navigate]);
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
  const { data: projects = [] } = useQuery({
    queryKey: ["projects"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(4);
      if (error) throw error;
      return data as Array<{
        id: string;
        title: string;
        status: string;
        progress: number;
        icon: string;
        color: string;
      }>;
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

  const income = txs.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
  const expense = txs.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount), 0);
  const profit = income - expense;

  const byDate = new Map<string, { d: string; Receitas: number; Gastos: number }>();
  txs.forEach((t) => {
    const cur = byDate.get(t.occurred_at) ?? { d: t.occurred_at, Receitas: 0, Gastos: 0 };
    if (t.type === "income") cur.Receitas += Number(t.amount);
    else cur.Gastos += Number(t.amount);
    byDate.set(t.occurred_at, cur);
  });
  const chartData = Array.from(byDate.values());

  return (
    <div className="space-y-5 sm:space-y-6 max-w-[1600px] mx-auto">
      <header>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          Olá{profile?.name ? `, ${profile.name}` : ""}! 👋
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground mt-1">
          Sua central de gestão Nexora.
        </p>
      </header>

      {projects.length === 0 && <AhaMomentPanel name={profile?.name} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Receita total"
          value={income}
          icon={TrendingUp}
          color="text-emerald-400"
          ring="bg-emerald-500/10"
        />
        <StatCard
          label="Gastos totais"
          value={expense}
          icon={TrendingDown}
          color="text-rose-400"
          ring="bg-rose-500/10"
        />
        <StatCard
          label="Lucro líquido"
          value={profit}
          icon={Wallet}
          color="text-violet-400"
          ring="bg-violet-500/10"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-border/60 bg-card/60 p-5 lg:col-span-2">
          <h3 className="font-semibold mb-4">Resumo financeiro</h3>
          <div className="h-[260px]">
            {chartData.length === 0 ? (
              <div className="h-full grid place-items-center text-sm text-muted-foreground text-center">
                Sem dados ainda. <br />
                <Link to="/financas" className="text-violet-400 hover:underline mt-2">
                  Adicionar lançamento →
                </Link>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="d" tick={{ fontSize: 10, fill: "#9ca3af" }} />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#9ca3af" }}
                    tickFormatter={(v) => `R$ ${v}`}
                  />
                  <Tooltip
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
        </div>

        <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-semibold">Próximos agendamentos</h3>
            <Link to="/agendamentos" className="text-xs text-violet-400">
              Ver todos
            </Link>
          </div>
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
        </div>
      </div>

      <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-semibold">Projetos ativos</h3>
          <Link to="/projetos" className="text-xs text-violet-400">
            Ver todos
          </Link>
        </div>
        {projects.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">
            Nenhum projeto.{" "}
            <Link to="/projetos" className="text-violet-400 hover:underline">
              Criar primeiro →
            </Link>
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {projects.map((p) => {
              const Icon = ICONS[p.icon] ?? Globe;
              return (
                <div
                  key={p.id}
                  className="flex items-center gap-3 p-3 rounded-lg border border-border/40"
                >
                  <div
                    className={`h-10 w-10 rounded-lg grid place-items-center ${COLORS[p.color] ?? COLORS.blue}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between text-sm">
                      <span className="truncate font-medium">{p.title}</span>
                      <span className="text-muted-foreground ml-2">{p.progress}%</span>
                    </div>
                    <div className="mt-1.5 h-1 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-violet-500 to-blue-500"
                        style={{ width: `${p.progress}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-violet-500/20 bg-gradient-to-r from-violet-500/10 via-card/60 to-card/60 p-4 flex flex-wrap items-center gap-3">
        <div className="h-8 w-8 rounded-lg grid place-items-center bg-violet-500/20 text-violet-300">
          <Sparkles className="h-4 w-4" />
        </div>
        <span className="font-semibold text-sm">Dica da IA Nexora</span>
        <p className="text-sm text-muted-foreground flex-1 min-w-[200px]">
          Conecte sua conta bancária em Finanças → Conexões para sincronizar saldos automaticamente.
        </p>
        <Link
          to="/financas"
          className="text-xs px-3 py-1.5 rounded-md border border-violet-500/40 text-violet-300 hover:bg-violet-500/10 inline-flex items-center gap-1"
        >
          Conectar <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
      <NexoraAssistantButton />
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
    <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
      <div className="flex items-center gap-3">
        <div className={`h-9 w-9 rounded-lg grid place-items-center ${ring} ${color}`}>
          <Icon className="h-4 w-4" />
        </div>
        <span className="text-sm text-muted-foreground">{label}</span>
      </div>
      <div className="mt-4 text-3xl font-bold tracking-tight">{brl(value)}</div>
    </div>
  );
}
