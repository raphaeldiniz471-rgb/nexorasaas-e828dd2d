import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useNfTransactions } from "@/components/nexorafinanceiro/shell";
import { brl } from "@/lib/nexorafinanceiro/parse";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/nexorafinanceiro/")({
  head: () => ({ meta: [{ title: "Painel — NexoraFinanceiro" }, { name: "description", content: "Resumo do mês, gastos mensais e onde você mais gastou." }, { property: "og:title", content: "Painel — NexoraFinanceiro" }, { property: "og:description", content: "Resumo financeiro mensal." }] }),
  component: Dashboard,
});

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function Dashboard() {
  const { rows } = useNfTransactions();
  const d = useMemo(() => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const all = rows ?? [];
    const cur = all.filter((r) => r.occurred_on.startsWith(ym));
    const income = cur.filter((r) => r.kind === "income").reduce((s, r) => s + r.amount, 0);
    const expense = cur.filter((r) => r.kind === "expense").reduce((s, r) => s + r.amount, 0);
    const months: Array<{ m: string; gastos: number; ganhos: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
      const inM = all.filter((r) => r.occurred_on.startsWith(k));
      months.push({ m: MONTHS[dt.getMonth()], gastos: inM.filter((r) => r.kind === "expense").reduce((s, r) => s + r.amount, 0), ganhos: inM.filter((r) => r.kind === "income").reduce((s, r) => s + r.amount, 0) });
    }
    const byCat = new Map<string, number>();
    cur.filter((r) => r.kind === "expense").forEach((r) => byCat.set(r.category, (byCat.get(r.category) ?? 0) + r.amount));
    const top = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
    return { income, expense, months, top, empty: all.length === 0 };
  }, [rows]);

  if (!rows) return <p className="text-muted-foreground">Carregando…</p>;
  if (d.empty) return (
    <div className="mt-10 space-y-4 rounded-2xl border bg-card p-6 text-center">
      <h1 className="text-xl font-bold">Comece seu controle financeiro</h1>
      <p className="text-muted-foreground">Adicione um ganho ou gasto, ou envie um extrato em PDF.</p>
      <div className="flex justify-center gap-2"><Button asChild><Link to="/nexorafinanceiro/lancamentos">Adicionar lançamento</Link></Button><Button asChild variant="secondary"><Link to="/nexorafinanceiro/pdf">Enviar PDF</Link></Button></div>
    </div>
  );
  const max = d.top[0]?.[1] ?? 1;
  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold">Este mês</h1>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Ganhei" value={brl(d.income)} tone="text-primary" />
        <Stat label="Gastei" value={brl(d.expense)} tone="text-destructive" />
        <Stat label="Saldo" value={brl(d.income - d.expense)} tone={d.income - d.expense >= 0 ? "text-primary" : "text-destructive"} />
      </div>
      <section className="rounded-2xl border bg-card p-4">
        <h2 className="mb-3 font-semibold">Gastos mensais (últimos 6 meses)</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={d.months}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="m" stroke="var(--muted-foreground)" fontSize={12} />
              <YAxis stroke="var(--muted-foreground)" fontSize={11} width={60} tickFormatter={(v) => `R$${Math.round(v)}`} />
              <Tooltip formatter={(v: number) => brl(v)} contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", color: "var(--foreground)" }} />
              <Bar dataKey="ganhos" fill="var(--muted-foreground)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="gastos" fill="var(--primary)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="rounded-2xl border bg-card p-4">
        <h2 className="mb-3 font-semibold">Onde você mais gastou este mês</h2>
        {d.top.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum gasto neste mês.</p> : (
          <ul className="space-y-3">
            {d.top.map(([cat, v], i) => (
              <li key={cat}>
                <div className="mb-1 flex justify-between text-sm"><span>{i === 0 ? "🏆 " : ""}{cat}</span><span className="font-semibold">{brl(v)} · {Math.round((v / d.expense) * 100)}%</span></div>
                <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary" style={{ width: `${(v / max) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return <div className="rounded-2xl border bg-card p-4"><p className="text-sm text-muted-foreground">{label}</p><p className={`text-2xl font-bold ${tone}`}>{value}</p></div>;
}
