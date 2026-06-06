import { createFileRoute, Link } from "@tanstack/react-router";
import {
  TrendingUp, TrendingDown, Wallet, ShieldCheck, Info, MoreHorizontal,
  Globe, FileText, ShoppingCart, PenSquare, Sparkles, ArrowRight,
  PiggyBank, TrendingUp as TUp, Lightbulb, Wallet as WalletIcon,
  ArrowDownCircle, ArrowUpCircle, LineChart as LineIcon,
} from "lucide-react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from "recharts";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});

const chartData = [
  { d: "01 Mai", Receitas: 14000, Gastos: 7000 },
  { d: "04 Mai", Receitas: 15500, Gastos: 7300 },
  { d: "08 Mai", Receitas: 17000, Gastos: 7800 },
  { d: "12 Mai", Receitas: 19000, Gastos: 8200 },
  { d: "15 Mai", Receitas: 21000, Gastos: 8400 },
  { d: "19 Mai", Receitas: 22500, Gastos: 8700 },
  { d: "22 Mai", Receitas: 23000, Gastos: 9000 },
  { d: "26 Mai", Receitas: 24000, Gastos: 9300 },
  { d: "29 Mai", Receitas: 24580, Gastos: 8430 },
];

const stats = [
  {
    label: "Receita mensal", value: "R$ 24.580,00", delta: "18,6% em relação ao mês anterior",
    up: true, icon: TrendingUp, ring: "bg-emerald-500/10 text-emerald-400",
  },
  {
    label: "Gastos mensais", value: "R$ 8.430,00", delta: "7,3% em relação ao mês anterior",
    up: false, icon: TrendingDown, ring: "bg-rose-500/10 text-rose-400",
  },
  {
    label: "Lucro atual", value: "R$ 16.150,00", delta: "28,4% em relação ao mês anterior",
    up: true, icon: Wallet, ring: "bg-violet-500/10 text-violet-400",
  },
];

const projects = [
  { icon: Globe, color: "bg-blue-500/15 text-blue-400", title: "Landing Page - Clínica", status: "Em andamento", pct: 75, statusColor: "text-violet-400" },
  { icon: FileText, color: "bg-violet-500/15 text-violet-400", title: "Site Institucional - Advogado", status: "Em andamento", pct: 45, statusColor: "text-violet-400" },
  { icon: ShoppingCart, color: "bg-amber-500/15 text-amber-400", title: "E-commerce - Moda", status: "Aguardando cliente", pct: 25, statusColor: "text-amber-400" },
  { icon: PenSquare, color: "bg-emerald-500/15 text-emerald-400", title: "Blog - Marketing Digital", status: "Em andamento", pct: 60, statusColor: "text-violet-400" },
];

const appointments = [
  { day: "20", title: "Avaliação de Projeto", time: "10:00", where: "Reunião online", dot: "bg-emerald-400" },
  { day: "22", title: "Consultoria Estratégica", time: "14:00", where: "Google Meet", dot: "bg-blue-400" },
  { day: "24", title: "Reunião de Alinhamento", time: "09:30", where: "Google Meet", dot: "bg-blue-400" },
];

const recs = [
  { icon: PiggyBank, color: "bg-emerald-500/15 text-emerald-400", title: 'Você pode reduzir gastos na categoria "Softwares".', desc: "Economia potencial: R$ 320,00/mês" },
  { icon: ShieldCheck, color: "bg-violet-500/15 text-violet-400", title: "Sua reserva de emergência pode atingir a meta", desc: "em 3 meses mantendo o ritmo atual!" },
  { icon: TUp, color: "bg-amber-500/15 text-amber-400", title: "Que tal investir parte do seu lucro?", desc: "Diversificar é o caminho para crescer." },
];

const quick = [
  { icon: WalletIcon, color: "text-emerald-400", label: "Saldo em contas", value: "R$ 12.430,00" },
  { icon: ArrowDownCircle, color: "text-blue-400", label: "Contas a receber", value: "R$ 7.250,00" },
  { icon: ArrowUpCircle, color: "text-rose-400", label: "Contas a pagar", value: "R$ 3.860,00" },
  { icon: LineIcon, color: "text-violet-400", label: "Investimentos", value: "R$ 5.420,00" },
];

function Dashboard() {
  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      <header>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          Olá, Matheus! <span className="text-2xl">👋</span>
        </h1>
        <p className="text-muted-foreground mt-1">Bem-vindo(a) de volta à sua central de gestão.</p>
      </header>

      {/* Top stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-border/60 bg-card/60 p-5">
            <div className="flex items-center gap-3">
              <div className={`h-9 w-9 rounded-lg grid place-items-center ${s.ring}`}>
                <s.icon className="h-4 w-4" />
              </div>
              <span className="text-sm text-muted-foreground">{s.label}</span>
            </div>
            <div className="mt-4 text-3xl font-bold tracking-tight">{s.value}</div>
            <div className={`mt-3 text-xs flex items-center gap-1 ${s.up ? "text-emerald-400" : "text-rose-400"}`}>
              <span>{s.up ? "↑" : "↓"}</span> {s.delta}
            </div>
          </div>
        ))}

        {/* Reserva */}
        <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg grid place-items-center bg-blue-500/10 text-blue-400">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <span className="text-sm text-muted-foreground">Reserva de emergência</span>
          </div>
          <div className="mt-4 text-3xl font-bold tracking-tight">R$ 12.750,00</div>
          <div className="mt-2 text-xs">
            <span className="text-emerald-400 font-semibold">63%</span>{" "}
            <span className="text-muted-foreground">da meta ideal atingida</span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-gradient-to-r from-blue-500 to-violet-500" style={{ width: "63%" }} />
          </div>
          <div className="mt-2 text-[11px] text-muted-foreground">Meta: R$ 20.000,00</div>
        </div>
      </div>

      {/* Mid row: chart + projects + appointments */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Chart */}
        <div className="rounded-2xl border border-border/60 bg-card/60 p-5 lg:col-span-1 xl:col-span-1">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold">Resumo financeiro</h3>
              <Info className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
            <select className="text-xs bg-muted/40 border border-border/60 rounded-md px-2 py-1">
              <option>Este mês</option>
              <option>Últimos 3 meses</option>
            </select>
          </div>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="d" tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false}
                  tickFormatter={(v) => `R$ ${v / 1000}k`} />
                <Tooltip contentStyle={{ background: "#1f1b2e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12 }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="Receitas" stroke="#10b981" strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} />
                <Line type="monotone" dataKey="Gastos" stroke="#ef4444" strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-border/40">
            <div>
              <div className="text-xs text-muted-foreground">Receita total</div>
              <div className="text-sm font-semibold text-emerald-400 mt-1">R$ 24.580,00</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Gasto total</div>
              <div className="text-sm font-semibold text-rose-400 mt-1">R$ 8.430,00</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Lucro líquido</div>
              <div className="text-sm font-semibold text-violet-400 mt-1">R$ 16.150,00</div>
            </div>
          </div>
        </div>

        {/* Projects */}
        <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Projetos ativos</h3>
            <Link to="/projetos" className="text-xs text-violet-400 hover:text-violet-300">Ver todos</Link>
          </div>
          <div className="space-y-4">
            {projects.map((p) => (
              <div key={p.title} className="flex items-center gap-3">
                <div className={`h-10 w-10 rounded-lg grid place-items-center ${p.color}`}>
                  <p.icon className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-medium truncate">{p.title}</div>
                    <div className="text-xs text-muted-foreground ml-2">{p.pct}%</div>
                  </div>
                  <div className={`text-xs ${p.statusColor}`}>{p.status}</div>
                  <div className="mt-1.5 h-1 w-full rounded-full bg-muted overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-violet-500 to-blue-500" style={{ width: `${p.pct}%` }} />
                  </div>
                </div>
                <MoreHorizontal className="h-4 w-4 text-muted-foreground shrink-0" />
              </div>
            ))}
          </div>
        </div>

        {/* Appointments */}
        <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Próximos agendamentos</h3>
            <Link to="/agendamentos" className="text-xs text-violet-400 hover:text-violet-300">Ver todos</Link>
          </div>
          <div className="space-y-4">
            {appointments.map((a) => (
              <div key={a.title} className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-lg grid place-items-center bg-muted/40 border border-border/40">
                  <div className="text-center leading-tight">
                    <div className="text-base font-bold">{a.day}</div>
                    <div className="text-[9px] text-muted-foreground uppercase">MAI</div>
                  </div>
                </div>
                <div className="flex-1">
                  <div className="text-sm font-medium">{a.title}</div>
                  <div className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
                    <span>{a.time}</span>
                    <span className={`h-1.5 w-1.5 rounded-full ${a.dot}`} />
                    <span>{a.where}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom row: courses + recs + quick */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Courses */}
        <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Cursos em andamento</h3>
            <Link to="/cursos" className="text-xs text-violet-400 hover:text-violet-300">Ver todos</Link>
          </div>
          <div className="space-y-4">
            {[
              { title: "Formação Completa em Criação de Sites", pct: 65, grad: "from-violet-600 to-indigo-700" },
              { title: "Método 21 - Marketing e Vendas", pct: 40, grad: "from-fuchsia-600 to-purple-800" },
            ].map((c) => (
              <div key={c.title} className="flex items-center gap-3">
                <div className={`h-14 w-20 rounded-lg bg-gradient-to-br ${c.grad} grid place-items-center text-[10px] font-bold text-white shrink-0`}>
                  NEXORA
                </div>
                <div className="flex-1">
                  <div className="text-sm font-medium">{c.title}</div>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-1 flex-1 rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-violet-500 to-blue-500" style={{ width: `${c.pct}%` }} />
                    </div>
                    <span className="text-xs text-muted-foreground">{c.pct}%</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recommendations */}
        <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Recomendações da IA</h3>
            <Link to="/ia" className="text-xs text-violet-400 hover:text-violet-300">Ver todas</Link>
          </div>
          <div className="space-y-3">
            {recs.map((r) => (
              <div key={r.title} className="flex items-center gap-3 p-2 -mx-1 rounded-lg hover:bg-muted/30">
                <div className={`h-9 w-9 rounded-lg grid place-items-center ${r.color}`}>
                  <r.icon className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium">{r.title}</div>
                  <div className="text-xs text-muted-foreground">{r.desc}</div>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
              </div>
            ))}
          </div>
        </div>

        {/* Quick summary */}
        <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
          <h3 className="font-semibold mb-4">Resumo rápido</h3>
          <div className="space-y-4">
            {quick.map((q) => (
              <div key={q.label} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-muted/50 grid place-items-center">
                    <q.icon className={`h-4 w-4 ${q.color}`} />
                  </div>
                  <span className="text-sm text-muted-foreground">{q.label}</span>
                </div>
                <span className="text-sm font-semibold">{q.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* AI Tip bar */}
      <div className="rounded-2xl border border-violet-500/20 bg-gradient-to-r from-violet-500/10 via-card/60 to-card/60 p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg grid place-items-center bg-violet-500/20 text-violet-300">
            <Sparkles className="h-4 w-4" />
          </div>
          <span className="font-semibold text-sm">Dica da IA Nexora</span>
        </div>
        <p className="text-sm text-muted-foreground flex-1 min-w-[200px]">
          Empreendedores que acompanham suas finanças diariamente têm 2x mais chances de crescer. Continue assim!
        </p>
        <Link to="/ia" className="text-xs px-3 py-1.5 rounded-md border border-violet-500/40 text-violet-300 hover:bg-violet-500/10">
          Ver insights
        </Link>
      </div>
    </div>
  );
}
