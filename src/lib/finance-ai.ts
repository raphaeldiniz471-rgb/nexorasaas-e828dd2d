import { useEffect, useState } from "react";

export type Tx = { id: string; type: "income" | "expense"; category: string | null; amount: number; occurred_at: string };

export type Insight = { level: "ok" | "warn" | "danger"; title: string; msg: string };

export function analyze(txs: Tx[]): {
  income: number; expense: number; profit: number;
  monthlyExpenseAvg: number; suggestedLimit: number; emergencyTarget: number;
  topCategory: { name: string; total: number } | null;
  insights: Insight[];
} {
  const income = txs.filter(t => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
  const expense = txs.filter(t => t.type === "expense").reduce((s, t) => s + Number(t.amount), 0);
  const profit = income - expense;

  // group expenses by month
  const months = new Map<string, number>();
  txs.filter(t => t.type === "expense").forEach(t => {
    const ym = t.occurred_at.slice(0, 7);
    months.set(ym, (months.get(ym) ?? 0) + Number(t.amount));
  });
  const monthlyExpenseAvg = months.size ? [...months.values()].reduce((a, b) => a + b, 0) / months.size : 0;
  const suggestedLimit = Math.max(0, monthlyExpenseAvg * 0.85);
  const emergencyTarget = monthlyExpenseAvg * 3;

  // top category
  const cats = new Map<string, number>();
  txs.filter(t => t.type === "expense").forEach(t => {
    const c = t.category || "Outros";
    cats.set(c, (cats.get(c) ?? 0) + Number(t.amount));
  });
  const top = [...cats.entries()].sort((a, b) => b[1] - a[1])[0];
  const topCategory = top ? { name: top[0], total: top[1] } : null;

  const insights: Insight[] = [];
  if (txs.length === 0) {
    insights.push({ level: "ok", title: "Comece a registrar", msg: "Adicione suas primeiras transações para receber análises personalizadas." });
  } else {
    if (profit < 0) insights.push({ level: "danger", title: "Resultado negativo", msg: `Você está gastando R$ ${Math.abs(profit).toFixed(2)} a mais do que recebe. Reduza despesas variáveis.` });
    else if (profit < income * 0.1) insights.push({ level: "warn", title: "Margem apertada", msg: "Sua margem está abaixo de 10%. Considere aumentar receita ou cortar gastos." });
    else insights.push({ level: "ok", title: "Saúde financeira boa", msg: `Margem de ${((profit / Math.max(income, 1)) * 100).toFixed(0)}% — continue assim.` });

    if (topCategory && topCategory.total > expense * 0.4) {
      insights.push({ level: "warn", title: `Concentração em "${topCategory.name}"`, msg: `Mais de 40% dos gastos. Avalie alternativas para reduzir essa categoria.` });
    }
    if (monthlyExpenseAvg > 0 && months.size >= 2) {
      const arr = [...months.entries()].sort((a, b) => a[0].localeCompare(b[0]));
      const last = arr[arr.length - 1][1];
      const prev = arr[arr.length - 2][1];
      if (last > prev * 1.2) insights.push({ level: "warn", title: "Gastos subindo", msg: `Aumento de ${(((last - prev) / prev) * 100).toFixed(0)}% no último mês.` });
    }
    if (profit > 0 && profit > income * 0.2) {
      insights.push({ level: "ok", title: "Hora de investir", msg: `Você tem sobra. Considere alocar parte em renda fixa (Tesouro Selic, CDB) ou reserva.` });
    }
  }

  return { income, expense, profit, monthlyExpenseAvg, suggestedLimit, emergencyTarget, topCategory, insights };
}

const KEY = "nexora.finance.goals";
export type Goals = { monthlyGoal: number; emergencyMonths: number; reserveCurrent: number };
const DEFAULT: Goals = { monthlyGoal: 5000, emergencyMonths: 3, reserveCurrent: 0 };

export function useGoals(): [Goals, (g: Partial<Goals>) => void] {
  const [g, setG] = useState<Goals>(DEFAULT);
  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); if (raw) setG({ ...DEFAULT, ...JSON.parse(raw) }); } catch {}
  }, []);
  const update = (patch: Partial<Goals>) => {
    setG(prev => {
      const next = { ...prev, ...patch };
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  };
  return [g, update];
}
