import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Download, TrendingUp, TrendingDown, Wallet, FolderKanban } from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, Legend, LineChart, Line,
} from "recharts";

export const Route = createFileRoute("/_authenticated/relatorios")({ component: Relatorios });

const brl = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
const COLORS = ["#8b5cf6", "#06b6d4", "#10b981", "#f59e0b", "#ef4444", "#ec4899", "#6366f1"];

export function Relatorios() {
  const { data: txs = [] } = useQuery({
    queryKey: ["transactions"],
    queryFn: async () => {
      const { data, error } = await supabase.from("transactions").select("*").order("occurred_at", { ascending: true });
      if (error) throw error;
      return data as Array<{ id: string; type: string; category: string | null; amount: number; occurred_at: string; description: string }>;
    },
  });
  const { data: projects = [] } = useQuery({
    queryKey: ["projects"],
    queryFn: async () => {
      const { data, error } = await supabase.from("projects").select("*");
      if (error) throw error;
      return data as Array<{ status: string; progress: number }>;
    },
  });

  const income = txs.filter(t => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
  const expense = txs.filter(t => t.type === "expense").reduce((s, t) => s + Number(t.amount), 0);
  const profit = income - expense;

  // monthly
  const monthly = new Map<string, { m: string; Receitas: number; Gastos: number; Lucro: number }>();
  txs.forEach(t => {
    const m = t.occurred_at.slice(0, 7);
    const cur = monthly.get(m) ?? { m, Receitas: 0, Gastos: 0, Lucro: 0 };
    if (t.type === "income") cur.Receitas += Number(t.amount); else cur.Gastos += Number(t.amount);
    cur.Lucro = cur.Receitas - cur.Gastos;
    monthly.set(m, cur);
  });
  const monthlyData = [...monthly.values()].sort((a, b) => a.m.localeCompare(b.m));

  // categories
  const catMap = new Map<string, number>();
  txs.filter(t => t.type === "expense").forEach(t => {
    const c = t.category || "Outros";
    catMap.set(c, (catMap.get(c) ?? 0) + Number(t.amount));
  });
  const catData = [...catMap.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 7);

  const exportCsv = () => {
    const rows = [["Data", "Tipo", "Categoria", "Descrição", "Valor"]];
    txs.forEach(t => rows.push([t.occurred_at, t.type, t.category || "", t.description, String(t.amount)]));
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `nexora-relatorio-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <PageShell title="Relatórios" description="Visão estratégica do seu negócio."
      actions={<Button variant="outline" onClick={exportCsv}><Download className="h-4 w-4 mr-1" /> Exportar CSV</Button>}>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <Stat icon={TrendingUp} label="Receita total" value={brl(income)} color="text-emerald-400 bg-emerald-500/10" />
        <Stat icon={TrendingDown} label="Gastos totais" value={brl(expense)} color="text-rose-400 bg-rose-500/10" />
        <Stat icon={Wallet} label="Lucro líquido" value={brl(profit)} color="text-violet-400 bg-violet-500/10" />
        <Stat icon={FolderKanban} label="Projetos ativos" value={String(projects.filter(p => p.status === "em_andamento").length)} color="text-sky-400 bg-sky-500/10" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 mb-4">
        <Panel title="Evolução mensal">
          {monthlyData.length === 0 ? <Empty /> : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="m" tick={{ fontSize: 10, fill: "#9ca3af" }} />
                <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} />
                <Tooltip contentStyle={{ background: "#1f1b2e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12 }} />
                <Legend />
                <Bar dataKey="Receitas" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Gastos" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Panel>

        <Panel title="Gastos por categoria">
          {catData.length === 0 ? <Empty /> : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={catData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={90} paddingAngle={2}>
                  {catData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v: any) => brl(Number(v))} contentStyle={{ background: "#1f1b2e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Panel>
      </div>

      <Panel title="Crescimento do lucro">
        {monthlyData.length === 0 ? <Empty /> : (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="m" tick={{ fontSize: 10, fill: "#9ca3af" }} />
              <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} />
              <Tooltip contentStyle={{ background: "#1f1b2e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12 }} />
              <Line type="monotone" dataKey="Lucro" stroke="#8b5cf6" strokeWidth={3} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </Panel>
    </PageShell>
  );
}

function Stat({ icon: Icon, label, value, color }: any) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
      <div className="flex items-center gap-2"><div className={`h-8 w-8 rounded-lg grid place-items-center ${color}`}><Icon className="h-4 w-4" /></div>
        <span className="text-sm text-muted-foreground">{label}</span></div>
      <div className="mt-3 text-2xl font-bold tracking-tight">{value}</div>
    </div>
  );
}
function Panel({ title, children }: any) {
  return <div className="rounded-2xl border border-border/60 bg-card/60 p-5"><h3 className="font-semibold mb-4">{title}</h3>{children}</div>;
}
function Empty() {
  return <div className="h-[240px] grid place-items-center text-sm text-muted-foreground">Sem dados ainda.</div>;
}
