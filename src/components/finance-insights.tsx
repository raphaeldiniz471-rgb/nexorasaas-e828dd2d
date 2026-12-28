import { analyze, useGoals, type Tx } from "@/lib/finance-ai";
import { Sparkles, Target, ShieldCheck, AlertTriangle, CheckCircle2, TrendingUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useState } from "react";

const brl = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

export function FinanceInsights({ txs }: { txs: Tx[] }) {
  const a = analyze(txs);
  const [goals, setGoals] = useGoals();
  const [editing, setEditing] = useState(false);

  const monthIncome = sumThisMonth(txs, "income");
  const monthExpense = sumThisMonth(txs, "expense");
  const goalProgress = goals.monthlyGoal > 0 ? Math.min(100, (monthIncome / goals.monthlyGoal) * 100) : 0;
  const emergencyTarget = a.monthlyExpenseAvg * goals.emergencyMonths;
  const reservePct = emergencyTarget > 0 ? Math.min(100, (goals.reserveCurrent / emergencyTarget) * 100) : 0;

  return (
    <div className="space-y-4 mb-6">
      <div className="grid gap-4 md:grid-cols-3">
        <Card icon={Target} title="Meta mensal" accent="text-violet-400 bg-violet-500/10">
          <div className="text-2xl font-bold">{brl(monthIncome)}</div>
          <div className="text-xs text-muted-foreground mt-1">de {brl(goals.monthlyGoal)}</div>
          <Bar value={goalProgress} className="from-violet-500 to-sky-400" />
          <div className="text-[11px] text-muted-foreground mt-1">{goalProgress.toFixed(0)}% atingido</div>
        </Card>

        <Card icon={ShieldCheck} title="Reserva de emergência" accent="text-emerald-400 bg-emerald-500/10">
          <div className="text-2xl font-bold">{brl(goals.reserveCurrent)}</div>
          <div className="text-xs text-muted-foreground mt-1">meta: {brl(emergencyTarget)} ({goals.emergencyMonths}× média)</div>
          <Bar value={reservePct} className="from-emerald-500 to-teal-400" />
          <div className="text-[11px] text-muted-foreground mt-1">{reservePct.toFixed(0)}% da reserva</div>
        </Card>

        <Card icon={TrendingUp} title="Limite sugerido (IA)" accent="text-amber-400 bg-amber-500/10">
          <div className="text-2xl font-bold">{brl(a.suggestedLimit)}/mês</div>
          <div className="text-xs text-muted-foreground mt-1">Média atual: {brl(a.monthlyExpenseAvg)}</div>
          <Bar value={a.monthlyExpenseAvg > 0 ? Math.min(100, (monthExpense / a.suggestedLimit) * 100) : 0} className="from-amber-500 to-rose-400" />
          <div className="text-[11px] text-muted-foreground mt-1">Gastos do mês: {brl(monthExpense)}</div>
        </Card>
      </div>

      <div className="rounded-2xl border border-violet-500/20 bg-gradient-to-br from-violet-500/5 to-card/60 p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-violet-500/20 text-violet-300 grid place-items-center"><Sparkles className="h-4 w-4" /></div>
            <h3 className="font-semibold">IA Financeira Nexora</h3>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setEditing(v => !v)}>{editing ? "Fechar" : "Editar metas"}</Button>
        </div>

        {editing && (
          <div className="grid gap-3 sm:grid-cols-3 mb-4 p-3 rounded-lg bg-background/40 border border-border/40">
            <div><Label className="text-xs">Meta mensal (R$)</Label><Input type="number" value={goals.monthlyGoal} onChange={e => setGoals({ monthlyGoal: Number(e.target.value) })} /></div>
            <div><Label className="text-xs">Meses de reserva</Label><Input type="number" min={1} max={12} value={goals.emergencyMonths} onChange={e => setGoals({ emergencyMonths: Number(e.target.value) })} /></div>
            <div><Label className="text-xs">Reserva atual (R$)</Label><Input type="number" value={goals.reserveCurrent} onChange={e => setGoals({ reserveCurrent: Number(e.target.value) })} /></div>
          </div>
        )}

        <div className="space-y-2">
          {a.insights.map((i, idx) => (
            <div key={idx} className={`flex gap-3 p-3 rounded-lg border ${
              i.level === "danger" ? "border-rose-500/30 bg-rose-500/5" :
              i.level === "warn" ? "border-amber-500/30 bg-amber-500/5" :
              "border-emerald-500/30 bg-emerald-500/5"
            }`}>
              {i.level === "danger" || i.level === "warn"
                ? <AlertTriangle className={`h-4 w-4 mt-0.5 shrink-0 ${i.level === "danger" ? "text-rose-400" : "text-amber-400"}`} />
                : <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-emerald-400" />}
              <div>
                <div className="text-sm font-medium">{i.title}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{i.msg}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Card({ icon: Icon, title, accent, children }: { icon: any; title: string; accent: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
      <div className="flex items-center gap-2 mb-3">
        <div className={`h-8 w-8 rounded-lg grid place-items-center ${accent}`}><Icon className="h-4 w-4" /></div>
        <span className="text-sm text-muted-foreground">{title}</span>
      </div>
      {children}
    </div>
  );
}

function Bar({ value, className }: { value: number; className: string }) {
  return (
    <div className="mt-3 h-1.5 rounded-full bg-muted overflow-hidden">
      <div className={`h-full bg-gradient-to-r ${className}`} style={{ width: `${value}%` }} />
    </div>
  );
}

function sumThisMonth(txs: Tx[], type: "income" | "expense") {
  const ym = new Date().toISOString().slice(0, 7);
  return txs.filter(t => t.type === type && t.occurred_at.startsWith(ym)).reduce((s, t) => s + Number(t.amount), 0);
}
