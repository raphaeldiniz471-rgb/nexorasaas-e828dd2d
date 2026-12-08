import { useEffect, useState } from "react";
import { Check, ChevronDown, Copy, Cpu, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { codeResultSchema, formatCell, formatMetric } from "@/lib/assistant/code/present";
import { deliverResult, resultCsv, resultXlsx } from "@/lib/assistant/code/export";
import { toast } from "sonner";

/** Resultado de um cálculo executado: indicadores, tabela, premissas e a memória de cálculo recolhida. */
export function CodeResultCard({ result }: { result: unknown }) {
  const parsed = codeResultSchema.safeParse(result);
  const [copied, setCopied] = useState(false);
  const [xlsx, setXlsx] = useState<Blob | null>(null);
  const [exportError, setExportError] = useState(false);
  useEffect(() => {
    let active = true;
    const value = codeResultSchema.safeParse(result);
    setXlsx(null);
    setExportError(false);
    if (value.success) resultXlsx(value.data.output).then(blob => { if (active) setXlsx(blob); }).catch(() => { if (active) setExportError(true); });
    return () => { active = false; };
  }, [result]);
  if (!parsed.success) return null;
  const { output, code, attempts, executionTimeMs, logs } = parsed.data;
  const [lead, ...rest] = output.metrics;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { setCopied(false); }
  };
  const download = (kind: "csv" | "xlsx") => {
    const blob = kind === "csv" ? new Blob([resultCsv(output)], { type: "text/csv;charset=utf-8" }) : xlsx;
    if (blob) void deliverResult(blob, `nexora-resultado.${kind}`).catch(() => toast.error("Não foi possível baixar o resultado."));
  };
  return (
    <section className="nx-assist-card overflow-hidden rounded-2xl" aria-label="Resultado calculado">
      <div className="grid gap-px bg-border/60 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,2fr)]">
        {lead && (
          <div className="bg-card/80 px-4 py-4">
            <p className="text-[0.7rem] uppercase tracking-[0.14em] text-muted-foreground">{lead.label}</p>
            <p className="mt-1 break-words font-display text-3xl font-semibold tabular-nums tracking-tight text-foreground">{formatMetric(lead)}</p>
          </div>
        )}
        {rest.length > 0 && (
          <dl className="grid grid-cols-2 gap-px bg-border/60">
            {rest.map((m, i) => (
              <div key={i} className="min-w-0 bg-card/80 px-4 py-3 last:odd:col-span-2">
                <dt className="break-words text-[0.7rem] uppercase tracking-[0.12em] text-muted-foreground">{m.label}</dt>
                <dd className="mt-0.5 break-words text-base font-semibold tabular-nums text-foreground">{formatMetric(m)}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {output.table && output.table.rows.length > 0 && (
        <div className="max-h-80 overflow-auto border-t border-border/60">
          <table className="w-full min-w-max text-left text-xs">
            <thead className="sticky top-0 bg-card">
              <tr>{output.table.columns.map((c, i) => <th key={i} scope="col" className="px-4 py-2 font-medium text-muted-foreground">{c}</th>)}</tr>
            </thead>
            <tbody>
              {output.table.rows.map((row, r) => (
                <tr key={r} className="border-t border-border/40">
                  {row.map((cell, c) => <td key={c} className={`px-4 py-2 tabular-nums ${typeof cell === "number" ? "text-right" : ""}`}>{formatCell(cell)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {output.notes.length > 0 && (
        <ul className="space-y-1 border-t border-border/60 px-4 py-3 text-sm text-muted-foreground">
          {output.notes.map((n, i) => <li key={i} className="flex gap-2"><span aria-hidden className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />{n}</li>)}
        </ul>
      )}

      <div className="flex flex-wrap justify-end gap-2 border-t border-border/60 px-4 py-2.5">
        <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => download("csv")}><Download className="h-3.5 w-3.5" />Baixar CSV</Button>
        <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={!xlsx} onClick={() => download("xlsx")}>
          {!xlsx && !exportError ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}Baixar XLSX
        </Button>
        {exportError && <span role="alert" className="w-full text-right text-xs text-destructive">Não foi possível preparar o XLSX; o CSV continua disponível.</span>}
      </div>
      <details className="group border-t border-border/60">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-xs text-muted-foreground hover:text-foreground">
          <Cpu className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span className="min-w-0 truncate">Memória de cálculo · executado em {Math.max(1, Math.round(executionTimeMs))} ms{attempts > 1 ? ` · ${attempts} tentativas` : ""}</span>
          <ChevronDown className="ml-auto h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180" />
        </summary>
        <div className="space-y-2 px-4 pb-4">
          <p className="text-xs text-muted-foreground">O cálculo foi escrito pela IA e executado em ambiente isolado. Confira as premissas antes de usar em decisões.</p>
          <div className="flex flex-col items-end gap-1.5">
            <Button type="button" variant="outline" size="sm" onClick={copy} className="gap-1 text-muted-foreground">
              {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}{copied ? "Copiado" : "Copiar"}
            </Button>
            <pre className="max-h-72 w-full overflow-auto rounded-xl border border-border/60 bg-muted/40 p-3 text-[0.72rem] leading-relaxed"><code>{code}</code></pre>
          </div>
          {logs.length > 0 && <pre className="max-h-32 overflow-auto rounded-xl border border-border/60 bg-muted/20 p-3 text-[0.7rem] text-muted-foreground">{logs.join("\n")}</pre>}
        </div>
      </details>
    </section>
  );
}
