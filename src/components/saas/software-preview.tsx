import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

/** Explicit local run of the exported modules. Never replaces the accepted preview or mounts its session. */
export function SoftwarePreview({ html, brand }: { html: string; brand: string }) {
  const [open, setOpen] = useState(false), [doc, setDoc] = useState(""), [status, setStatus] = useState(""), [error, setError] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (!open) return;
    let active = true, timer: ReturnType<typeof setTimeout> | undefined;
    const abort = new AbortController();
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, "0")).join("");
    setDoc(""); setError(""); setStatus("Compilando módulos…");
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || !e.data || e.data.nx !== nonce) return;
      clearTimeout(timer);
      if (e.data.ok === true && Array.isArray(e.data.mounted)) setStatus("Módulos abertos. Registros apenas nesta janela, sem acesso à conta.");
      else { setError(Array.isArray(e.data.errors) ? e.data.errors.slice(0, 8).join(" · ") : "Erro na execução."); setStatus("Execução não aprovada."); }
    };
    addEventListener("message", onMessage);
    void (async () => {
      try {
        const [{ splitProject }, { softwareDocument }, { transform }, response] = await Promise.all([
          import("@/lib/nexora-engine-v2/saas/exporter"), import("@/lib/nexora-engine-v2/universal/software-runtime"), import("sucrase"),
          fetch("/nx-react-runtime.js", { signal: abort.signal, cache: "force-cache" }),
        ]);
        if (!response.ok) throw new Error("Não foi possível carregar o React.");
        const runtime = await response.text();
        if (!active) return;
        const files: Record<string, string> = {};
        for (const [path, content] of Object.entries(splitProject(html, brand))) if (path.startsWith("software/")) files[path.slice(9)] = content;
        const result = softwareDocument(files, (source, path) => transform(source, { transforms: path.endsWith(".tsx") ? ["typescript", "jsx", "imports"] : path.endsWith(".ts") ? ["typescript", "imports"] : ["imports"], jsxRuntime: "automatic", production: true, filePath: path }).code, runtime, nonce, brand);
        if ("errors" in result) throw new Error(result.errors.join(" · "));
        setDoc(result.html); setStatus("Abrindo módulos…");
        timer = setTimeout(() => { if (active) { setDoc(""); setStatus("Execução não confirmada."); setError("O aplicativo não confirmou a abertura dos módulos. Feche e tente novamente."); } }, 15_000);
      } catch (e) { if (active) { setError(e instanceof Error ? e.message : "Falha ao abrir os módulos."); setStatus("Execução não iniciada."); } }
    })();
    return () => { active = false; abort.abort(); clearTimeout(timer); removeEventListener("message", onMessage); };
  }, [open, html, brand]);
  if (!html.includes('"software"')) return null;
  return <>
    <button type="button" onClick={() => setOpen(true)} className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted">Testar módulos React</button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-5xl">
      <DialogTitle>Execução local dos módulos React</DialogTitle>
      <DialogDescription>Teste dos arquivos gerados. Não substitui o desenho do projeto, não acessa registros da conta e não publica alterações.</DialogDescription>
      <p role="status" className="text-sm text-muted-foreground">{status}</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {doc && <iframe ref={frame} title="Módulos React" sandbox="allow-scripts allow-forms" referrerPolicy="no-referrer" srcDoc={doc} className="h-[65dvh] w-full rounded-lg border border-border" />}
    </DialogContent></Dialog>
  </>;
}
