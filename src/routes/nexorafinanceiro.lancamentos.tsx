import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Pencil, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_CATS, useNfCategories, useNfTransactions, type NfTx } from "@/components/nexorafinanceiro/shell";
import { brl } from "@/lib/nexorafinanceiro/parse";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/nexorafinanceiro/lancamentos")({
  head: () => ({ meta: [{ title: "Lançamentos — NexoraFinanceiro" }, { name: "description", content: "Adicione, edite e exclua ganhos e gastos." }, { property: "og:title", content: "Lançamentos — NexoraFinanceiro" }, { property: "og:description", content: "Seus ganhos e gastos." }] }),
  component: Lancamentos,
});

const today = () => new Date().toISOString().slice(0, 10);
const blank = { kind: "expense" as "income" | "expense", amount: "", occurred_on: today(), category: "Outros", description: "" };

function Lancamentos() {
  const { rows, reload } = useNfTransactions();
  const { cats } = useNfCategories();
  const [f, setF] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const allCats = [...new Set([...DEFAULT_CATS, ...cats])];

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(f.amount.replace(/\./g, "").replace(",", "."));
    if (!(amount > 0)) return toast.error("Informe um valor maior que zero.");
    const payload = { kind: f.kind, amount, occurred_on: f.occurred_on, category: f.category, description: f.description || null };
    const { error } = editing ? await supabase.from("nf_transactions").update(payload).eq("id", editing) : await supabase.from("nf_transactions").insert(payload);
    if (error) return toast.error("Não foi possível salvar.");
    toast.success(editing ? "Lançamento atualizado." : "Lançamento adicionado.");
    setF({ ...blank, occurred_on: f.occurred_on }); setEditing(null); void reload();
  }
  function edit(r: NfTx) { setEditing(r.id); setF({ kind: r.kind, amount: String(r.amount).replace(".", ","), occurred_on: r.occurred_on, category: r.category, description: r.description ?? "" }); window.scrollTo({ top: 0, behavior: "smooth" }); }
  async function remove(id: string) {
    if (!confirm("Excluir este lançamento?")) return;
    const { error } = await supabase.from("nf_transactions").delete().eq("id", id);
    if (error) return toast.error("Não foi possível excluir.");
    toast.success("Excluído."); void reload();
  }

  return (
    <div className="space-y-5">
      <form onSubmit={save} className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2">
        <h1 className="text-lg font-bold sm:col-span-2">{editing ? "Editar lançamento" : "Novo lançamento"}</h1>
        <div className="flex gap-2 sm:col-span-2">
          {(["income", "expense"] as const).map((k) => <Button key={k} type="button" variant={f.kind === k ? "default" : "secondary"} className="flex-1" onClick={() => setF({ ...f, kind: k, category: k === "income" ? "Salário" : "Outros" })}>{k === "income" ? "Ganho" : "Gasto"}</Button>)}
        </div>
        <div className="space-y-1"><Label htmlFor="v">Valor (R$)</Label><Input id="v" inputMode="decimal" placeholder="0,00" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required /></div>
        <div className="space-y-1"><Label htmlFor="d">Data</Label><Input id="d" type="date" value={f.occurred_on} onChange={(e) => setF({ ...f, occurred_on: e.target.value })} required /></div>
        <div className="space-y-1"><Label htmlFor="c">Categoria</Label>
          <select id="c" className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{allCats.map((c) => <option key={c}>{c}</option>)}</select>
        </div>
        <div className="space-y-1"><Label htmlFor="ds">Descrição</Label><Input id="ds" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
        <div className="flex gap-2 sm:col-span-2"><Button type="submit" className="flex-1">{editing ? "Salvar alterações" : "Adicionar"}</Button>{editing && <Button type="button" variant="secondary" onClick={() => { setEditing(null); setF(blank); }}>Cancelar</Button>}</div>
      </form>
      <section className="rounded-2xl border bg-card">
        <h2 className="border-b p-4 font-semibold">Histórico de lançamentos</h2>
        {!rows ? <p className="p-4 text-muted-foreground">Carregando…</p> : rows.length === 0 ? <p className="p-4 text-sm text-muted-foreground">Nenhum lançamento ainda.</p> : (
          <ul className="divide-y">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center gap-3 p-3">
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{r.description || r.category}</p><p className="text-xs text-muted-foreground">{r.occurred_on.split("-").reverse().join("/")} · {r.category}{r.report_id ? " · PDF" : ""}</p></div>
                <span className={`text-sm font-bold ${r.kind === "income" ? "text-primary" : "text-destructive"}`}>{r.kind === "income" ? "+" : "−"}{brl(r.amount)}</span>
                <Button size="icon" variant="ghost" onClick={() => edit(r)} aria-label="Editar"><Pencil className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" onClick={() => remove(r.id)} aria-label="Excluir"><Trash2 className="h-4 w-4" /></Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
