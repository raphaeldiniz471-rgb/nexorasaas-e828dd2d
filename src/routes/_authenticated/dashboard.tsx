import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/page-shell";
import { Wallet, TrendingUp, TrendingDown, PiggyBank, FolderKanban, GraduationCap, Calendar, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});

const stats = [
  { label: "Receita do mês", value: "R$ 0,00", icon: TrendingUp, accent: "text-emerald-400" },
  { label: "Gastos do mês", value: "R$ 0,00", icon: TrendingDown, accent: "text-rose-400" },
  { label: "Lucro atual", value: "R$ 0,00", icon: Wallet, accent: "text-primary" },
  { label: "Reserva", value: "R$ 0,00", icon: PiggyBank, accent: "text-accent" },
];

const quick = [
  { label: "Projetos ativos", value: 0, icon: FolderKanban, to: "/projetos" as const },
  { label: "Cursos em andamento", value: 0, icon: GraduationCap, to: "/cursos" as const },
  { label: "Agendamentos próximos", value: 0, icon: Calendar, to: "/agendamentos" as const },
];

function Dashboard() {
  return (
    <PageShell title="Dashboard" description="Visão geral do seu negócio em tempo real.">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="card-premium rounded-xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">{s.label}</span>
              <s.icon className={`h-4 w-4 ${s.accent}`} />
            </div>
            <div className="mt-3 text-2xl font-bold">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {quick.map((q) => (
          <Link key={q.label} to={q.to} className="card-premium rounded-xl p-5 hover:border-primary/40">
            <q.icon className="h-5 w-5 text-primary" />
            <div className="mt-3 text-xl font-semibold">{q.value}</div>
            <div className="text-sm text-muted-foreground">{q.label}</div>
          </Link>
        ))}
      </div>

      <div className="card-premium rounded-xl p-6">
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <h2 className="font-semibold">Recomendações da IA Nexora</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Conecte suas finanças em Configurações → Integrações para receber recomendações personalizadas
          de gastos, reserva de emergência e investimentos.
        </p>
      </div>
    </PageShell>
  );
}
