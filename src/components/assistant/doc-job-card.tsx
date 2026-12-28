import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Download, FileText, Loader2 } from "lucide-react";
import { deliverNexoraDocumentToChat, retryNexoraDocumentJob, runNexoraDocumentStep } from "@/lib/documents/documents.functions";

const LABEL: Record<string, string> = {
  QUEUED: "Na fila…", RESEARCHING: "Pesquisando fontes…", PLANNING: "Planejando os capítulos…", CREATING: "Escrevendo os capítulos…",
  VISUALIZING: "Montando mapa mental, linha do tempo e exercícios…", LAYOUT: "Diagramando as páginas…", RENDERING: "Gerando o PDF…",
  AUDITING: "Revisando a qualidade…", CORRECTING: "Corrigindo detalhes…", COMPLETED: "Anexando o PDF…", FAILED: "Tentando de novo…",
};

/** Mantém o pedido de apostila aberto no chat até o PDF ser entregue. */
export function DocJobCard({ documentId, jobId, onDownload, onReady }: { documentId: string; jobId: string; onDownload: (id: string) => void; onReady?: (id: string) => void }) {
  const step = useServerFn(runNexoraDocumentStep);
  const retry = useServerFn(retryNexoraDocumentJob);
  const deliver = useServerFn(deliverNexoraDocumentToChat);
  const [state, setState] = useState("QUEUED");
  const [progress, setProgress] = useState(0);
  const [file, setFile] = useState<{ id: string; filename: string } | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    let retries = 0;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    (async () => {
      while (alive.current) {
        try {
          const done = await deliver({ data: { documentId } });
          if (done.ready && done.id) { setFile({ id: done.id, filename: done.filename ?? "apostila.pdf" }); onReady?.(done.id); return; }
          const r = await step({ data: { jobId } });
          if (!alive.current) return;
          setState(r.state); setProgress(r.progress);
          if (r.state === "FAILED") { retries += 1; await wait(Math.min(30_000, 3_000 * retries)); await retry({ data: { jobId } }); }
          else if (r.state !== "COMPLETED") await wait(800);
        } catch {
          await wait(4_000); // rede/instabilidade: continua sem fechar o pedido
        }
      }
    })();
    return () => { alive.current = false; };
  }, [documentId, jobId, deliver, retry, step]);

  if (file) {
    return (
      <button type="button" onClick={() => onDownload(file.id)} className="mt-2 flex w-full items-center gap-2 rounded-lg border border-border/60 bg-background/60 px-2.5 py-2 text-xs font-medium hover:border-primary/60">
        <FileText className="h-4 w-4 text-primary" />
        <span className="truncate">{file.filename}</span>
        <Download className="ml-auto h-3.5 w-3.5" />
      </button>
    );
  }
  return (
    <div className="mt-2 rounded-lg border border-border/60 bg-background/60 px-2.5 py-2 text-xs" role="status" aria-live="polite">
      <div className="flex items-center gap-2">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
        <span>{LABEL[state] ?? "Criando a apostila…"}</span>
        <span className="ml-auto tabular-nums text-muted-foreground">{progress}%</span>
      </div>
      <div className="mt-1.5 h-1 overflow-hidden rounded bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${Math.max(4, progress)}%` }} /></div>
    </div>
  );
}
