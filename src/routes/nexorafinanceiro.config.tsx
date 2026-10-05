import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useNfCategories } from "@/components/nexorafinanceiro/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/nexorafinanceiro/config")({
  head: () => ({ meta: [{ title: "Configurações — NexoraFinanceiro" }, { name: "description", content: "Seu nome, categorias personalizadas e exportação de dados." }, { property: "og:title", content: "Configurações — NexoraFinanceiro" }, { property: "og:description", content: "Configurações do seu painel financeiro." }] }),
  component: Config,
});

function Config() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [newCat, setNewCat] = useState("");
  const { cats, reload } = useNfCategories();
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ""));
    supabase.from("nf_settings").select("display_name").maybeSingle().then(({ data }) => setName(data?.display_name ?? ""));
  }, []);
  async function saveName() {
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("nf_settings").upsert({ user_id: u.user!.id, display_name: name || null, updated_at: new Date().toISOString() });
    toast[error ? "error" : "success"](error ? "Não foi possível salvar." : "Dados salvos.");
  }
  async function addCat() {
    const n = newCat.trim(); if (!n) return;
    const { error } = await supabase.from("nf_categories").insert({ name: n });
    if (error) return toast.error("Categoria já existe ou não pôde ser salva.");
    setNewCat(""); void reload();
  }
  async function delCat(n: string) { await supabase.from("nf_categories").delete().eq("name", n); void reload(); }
  async function exportCsv() {
    const { data } = await supabase.from("nf_transactions").select("occurred_on,kind,category,description,amount").order("occurred_on");
    const rows = [["data", "tipo", "categoria", "descricao", "valor"], ...(data ?? []).map((r) => [r.occurred_on, r.kind === "income" ? "ganho" : "gasto", r.category, (r.description ?? "").replace(/"/g, "'"), String(r.amount).replace(".", ",")])];
    const blob = new Blob(["\ufeff" + rows.map((r) => r.map((c) => `"${c}"`).join(";")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "nexorafinanceiro.csv"; a.click();
  }
  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold">Configurações</h1>
      <section className="space-y-3 rounded-2xl border bg-card p-4">
        <h2 className="font-semibold">Meus dados</h2>
        <p className="text-sm text-muted-foreground">E-mail: {email}</p>
        <div className="space-y-1"><Label htmlFor="nm">Nome</Label><Input id="nm" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <p className="text-sm text-muted-foreground">Moeda: Real (R$)</p>
        <Button onClick={saveName}>Salvar</Button>
      </section>
      <section className="space-y-3 rounded-2xl border bg-card p-4">
        <h2 className="font-semibold">Categorias personalizadas</h2>
        <div className="flex gap-2"><Input placeholder="Ex.: Pet" value={newCat} onChange={(e) => setNewCat(e.target.value)} /><Button onClick={addCat}>Adicionar</Button></div>
        <div className="flex flex-wrap gap-2">{cats.map((c) => <span key={c} className="flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-sm">{c}<button onClick={() => delCat(c)} aria-label={`Remover ${c}`}><X className="h-3 w-3" /></button></span>)}</div>
      </section>
      <section className="space-y-3 rounded-2xl border bg-card p-4">
        <h2 className="font-semibold">Exportar dados</h2>
        <Button variant="secondary" onClick={exportCsv}>Baixar planilha (CSV)</Button>
      </section>
    </div>
  );
}
