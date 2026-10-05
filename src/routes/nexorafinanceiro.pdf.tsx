import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { brl, extractPdfText, parseStatement, type ParsedTx } from "@/lib/nexorafinanceiro/parse";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/nexorafinanceiro/pdf")({
  head: () => ({ meta: [{ title: "Enviar PDF — NexoraFinanceiro" }, { name: "description", content: "Envie extratos e faturas em PDF para importar seus lançamentos." }, { property: "og:title", content: "Enviar PDF — NexoraFinanceiro" }, { property: "og:description", content: "Importação de extratos em PDF." }] }),
  component: PdfPage,
});

function PdfPage() {
  const nav = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [items, setItems] = useState<Array<ParsedTx & { on: boolean }> | null>(null);
  const [busy, setBusy] = useState(false);

  async function read(f: File) {
    if (f.type !== "application/pdf") return toast.error("Envie um arquivo PDF.");
    if (f.size > 20_000_000) return toast.error("O PDF deve ter até 20 MB.");
    setFile(f); setBusy(true); setItems(null);
    try {
      const text = await extractPdfText(f);
      const parsed = parseStatement(text);
      setItems(parsed.map((p) => ({ ...p, on: true })));
      if (!text.trim()) toast.error("Este PDF não tem texto legível (pode ser uma imagem escaneada).");
      else if (!parsed.length) toast.error("Não encontramos linhas com data e valor neste PDF.");
    } catch { toast.error("Não foi possível ler este PDF."); }
    finally { setBusy(false); }
  }

  async function confirmImport() {
    if (!file || !items) return;
    setBusy(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user!.id;
      const path = `${uid}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, "_")}`;
      const up = await supabase.storage.from("nf-pdfs").upload(path, file, { contentType: "application/pdf" });
      if (up.error) throw up.error;
      const chosen = items.filter((i) => i.on);
      const summary: Record<string, number> = {};
      chosen.filter((c) => c.kind === "expense").forEach((c) => (summary[c.category] = (summary[c.category] ?? 0) + c.amount));
      const { data: rep, error } = await supabase.from("nf_pdf_reports").insert({
        file_path: path, file_name: file.name, found_count: items.length, imported_count: chosen.length,
        total_income: chosen.filter((c) => c.kind === "income").reduce((s, c) => s + c.amount, 0),
        total_expense: chosen.filter((c) => c.kind === "expense").reduce((s, c) => s + c.amount, 0),
        category_summary: summary,
      }).select("id").single();
      if (error) throw error;
      if (chosen.length) {
        const { error: e2 } = await supabase.from("nf_transactions").insert(chosen.map(({ on: _on, ...c }) => ({ ...c, report_id: rep.id })));
        if (e2) throw e2;
      }
      toast.success(`${chosen.length} lançamentos importados.`);
      void nav({ to: "/nexorafinanceiro/historico" });
    } catch { toast.error("Não foi possível salvar a importação."); }
    finally { setBusy(false); }
  }

  const sel = items?.filter((i) => i.on) ?? [];
  return (
    <div className="space-y-5">
      <section className="rounded-2xl border bg-card p-5">
        <h1 className="text-lg font-bold">Enviar extrato ou fatura em PDF</h1>
        <p className="mb-4 text-sm text-muted-foreground">O app lê as linhas com data e valor. Você revisa antes de importar e nada é inventado.</p>
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed p-8 text-center hover:bg-accent">
          <span className="font-medium text-primary">{file ? file.name : "Toque para escolher um PDF"}</span>
          <span className="text-xs text-muted-foreground">Até 20 MB</span>
          <input type="file" accept="application/pdf" className="hidden" onChange={(e) => e.target.files?.[0] && read(e.target.files[0])} />
        </label>
        {busy && <p className="mt-3 text-sm text-muted-foreground">Processando…</p>}
      </section>
      {items && items.length > 0 && (
        <section className="rounded-2xl border bg-card">
          <div className="flex items-center justify-between border-b p-4"><h2 className="font-semibold">{items.length} lançamentos encontrados</h2><span className="text-sm text-muted-foreground">{sel.length} selecionados</span></div>
          <ul className="max-h-[50vh] divide-y overflow-auto">
            {items.map((it, i) => (
              <li key={i} className="flex items-center gap-3 p-3">
                <input type="checkbox" checked={it.on} onChange={() => setItems(items.map((x, j) => (j === i ? { ...x, on: !x.on } : x)))} className="accent-[var(--primary)]" aria-label="Importar" />
                <div className="min-w-0 flex-1"><p className="truncate text-sm">{it.description}</p><p className="text-xs text-muted-foreground">{it.occurred_on.split("-").reverse().join("/")} · {it.category}</p></div>
                <button type="button" className={`text-sm font-bold ${it.kind === "income" ? "text-primary" : "text-destructive"}`} title="Trocar ganho/gasto" onClick={() => setItems(items.map((x, j) => (j === i ? { ...x, kind: x.kind === "income" ? "expense" : "income" } : x)))}>{it.kind === "income" ? "+" : "−"}{brl(it.amount)}</button>
              </li>
            ))}
          </ul>
          <div className="border-t p-4"><Button className="w-full" disabled={busy} onClick={confirmImport}>Importar {sel.length} lançamentos</Button></div>
        </section>
      )}
    </div>
  );
}
