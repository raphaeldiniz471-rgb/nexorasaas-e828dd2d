import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { brl } from "@/lib/nexorafinanceiro/parse";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/nexorafinanceiro/historico")({
  head: () => ({ meta: [{ title: "Histórico de avaliações — NexoraFinanceiro" }, { name: "description", content: "Todas as avaliações feitas a partir dos seus PDFs." }, { property: "og:title", content: "Histórico — NexoraFinanceiro" }, { property: "og:description", content: "Histórico das avaliações de PDFs." }] }),
  component: Historico,
});

type Rep = { id: string; file_name: string; file_path: string; total_income: number; total_expense: number; imported_count: number; found_count: number; category_summary: Record<string, number>; created_at: string };

function Historico() {
  const [reps, setReps] = useState<Rep[] | null>(null);
  useEffect(() => {
    supabase.from("nf_pdf_reports").select("*").order("created_at", { ascending: false }).then(({ data, error }) => {
      if (error) toast.error("Não foi possível carregar o histórico.");
      setReps((data ?? []) as unknown as Rep[]);
    });
  }, []);
  async function open(path: string) {
    const { data, error } = await supabase.storage.from("nf-pdfs").createSignedUrl(path, 300);
    if (error || !data) return toast.error("Não foi possível abrir o PDF.");
    window.open(data.signedUrl, "_blank", "noopener");
  }
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Histórico de avaliações por PDF</h1>
      {!reps ? <p className="text-muted-foreground">Carregando…</p> : reps.length === 0 ? <p className="rounded-2xl border bg-card p-5 text-sm text-muted-foreground">Nenhum PDF avaliado ainda.</p> : reps.map((r) => {
        const top = Object.entries(r.category_summary ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 3);
        return (
          <article key={r.id} className="space-y-3 rounded-2xl border bg-card p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><p className="truncate font-semibold">{r.file_name}</p><p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("pt-BR")} · {r.imported_count} de {r.found_count} lançamentos importados</p></div>
              <Button size="sm" variant="secondary" onClick={() => open(r.file_path)}>Abrir PDF</Button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-lg bg-muted p-2"><p className="text-xs text-muted-foreground">Ganhos</p><p className="font-bold text-primary">{brl(Number(r.total_income))}</p></div>
              <div className="rounded-lg bg-muted p-2"><p className="text-xs text-muted-foreground">Gastos</p><p className="font-bold text-destructive">{brl(Number(r.total_expense))}</p></div>
            </div>
            {top.length > 0 && <p className="text-sm text-muted-foreground">Maiores gastos: {top.map(([c, v]) => `${c} (${brl(v)})`).join(" · ")}</p>}
          </article>
        );
      })}
    </div>
  );
}
