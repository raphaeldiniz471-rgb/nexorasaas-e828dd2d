import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useServerFn } from "@tanstack/react-start";
import { ownerAppSession } from "@/lib/app-owner.functions";
import { supabase } from "@/integrations/supabase/client";
import { softwareRequest, sendSoftwareRequest, SoftwareOutcomeUnknown } from "@/lib/nexora-engine-v2/universal/software-bridge";

/** Explicit local run of the exported modules. Never replaces the accepted preview or mounts its session. */
export function SoftwarePreview({ html, brand, projectId }: { html: string; brand: string; projectId?: string | null }) {
  const [open, setOpen] = useState(false), [doc, setDoc] = useState(""), [status, setStatus] = useState(""), [error, setError] = useState("");
  const [cloud, setCloud] = useState(false);
  const [pending, setPending] = useState<{ text: string; decide: (approved: boolean) => void } | null>(null);
  const ownerSession = useServerFn(ownerAppSession);
  const frame = useRef<HTMLIFrameElement>(null);
  const unknownProjects = useRef(new Set<string>());
  useEffect(() => {
    if (!open) return;
    let active = true, timer: ReturnType<typeof setTimeout> | undefined, confirmTimer: ReturnType<typeof setTimeout> | undefined;
    let token = "", modules: string[] = [], busy = false, lastId = 0, accountId = "";
    let inFlight: string | null = null;
    let cancelPending: (() => void) | undefined;
    const calls: number[] = [];
    const abort = new AbortController();
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, "0")).join("");
    setDoc(""); setError(""); setPending(null); setStatus("Compilando módulos…");
    const invalidate = (message?: string) => {
      if (inFlight && projectId) { unknownProjects.current.add(projectId); if (message) message += ` Uma alteração pode ter sido salva. Confira o registro ${inFlight} na prévia.`; }
      active = false; token = ""; clearTimeout(timer); clearTimeout(confirmTimer); cancelPending?.(); abort.abort();
      setDoc(""); setPending(null);
      if (message) { setError(message); setStatus("Execução interrompida."); }
    };
    const { data: auth } = supabase.auth.onAuthStateChange((event, session) => {
      const next = session?.user.id ?? "";
      if (event === "SIGNED_OUT" || (accountId && next && accountId !== next)) invalidate("A conta mudou. Entre novamente para continuar.");
      else if (next) accountId = next;
    });
    const onMessage = async (e: MessageEvent) => {
      if (!active || e.source !== frame.current?.contentWindow || !e.data || e.data.nx !== nonce) return;
      if (e.data.kind === "records") {
        if (!active || !cloud || !token || !projectId) return;
        const id = String(e.data.id), number = Number(id);
        const respond = (result: unknown, message?: string) => { if (active) frame.current?.contentWindow?.postMessage({ nx: nonce, kind: "record-result", id, result, error: message }, "*"); };
        if (!/^\d{1,8}$/.test(id) || number <= lastId) return;
        lastId = number;
        const request = softwareRequest(e.data.body, projectId, modules);
        const now = Date.now();
        while (calls.length && calls[0]! < now - 60_000) calls.shift();
        if (!request || busy || calls.length >= 240) { respond(null, "Operação recusada. Aguarde e confira os dados."); return; }
        calls.push(now);
        busy = true;
        try {
          if (request.a !== "list") {
            const approved = await new Promise<boolean>(resolve => {
              let decided = false;
              const decide = (yes: boolean) => { if (decided) return; decided = true; cancelPending = undefined; clearTimeout(confirmTimer); setPending(null); resolve(yes && active); };
              cancelPending = () => decide(false);
              setPending({ text: JSON.stringify(request.a === "put" ? { cadastro: request.e, registro: request.id, valores: request.row } : { excluir: request.e, registro: request.id }, null, 2), decide });
              confirmTimer = setTimeout(() => decide(false), 60_000);
            });
            if (!approved || !active) { respond(null, "Alteração não autorizada."); return; }
          }
          if (!active) return;
          inFlight = request.a === "list" ? null : request.id;
          const result = await sendSoftwareRequest(request, token, abort.signal);
          inFlight = null;
          respond(result);
        } catch (e) {
          inFlight = null;
          if (e instanceof SoftwareOutcomeUnknown) {
            unknownProjects.current.add(projectId);
            if (active) invalidate(`${e.message} Registro: ${request.a === "list" ? "—" : request.id}`);
          } else if (active) respond(null, e instanceof Error ? e.message : "Operação não confirmada. Confira os registros antes de tentar novamente.");
        }
        finally { busy = false; }
        return;
      }
      clearTimeout(timer);
      if (e.data.ok === true && Array.isArray(e.data.mounted)) setStatus(cloud ? "Módulos abertos na sua conta. Alterações reais exigem confirmação." : "Módulos abertos. Registros apenas nesta janela, sem acesso à conta.");
      else invalidate(Array.isArray(e.data.errors) ? e.data.errors.slice(0, 8).join(" · ") : "Erro na execução.");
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
        if (cloud) {
          if (!projectId) throw new Error("Projeto indisponível.");
          if (unknownProjects.current.has(projectId)) throw new Error("Há uma alteração não confirmada neste projeto. Confira os registros na prévia antes de recarregar o Criador e testar novamente.");
          let s: string | null = null;
          try { s = (JSON.parse(localStorage.getItem(`nx-sess:${projectId}`) ?? "null") as { s?: string } | null)?.s ?? null; } catch { /* only a session hint; verified on the server */ }
          const account = await ownerSession({ data: { projectId, s } });
          if (!active) return;
          if (!account.session) throw new Error(account.error || "Abra a conta do dono na prévia antes de testar.");
          token = account.session.s; // Never reaches the iframe or exported modules.
        }
        const files: Record<string, string> = {};
        for (const [path, content] of Object.entries(splitProject(html, brand))) if (path.startsWith("software/")) files[path.slice(9)] = content;
        let theme: { primary?: string; mode?: "dark" | "light" } | undefined;
        try {
          const raw = /<script type="application\\/json" id="nx-data">([\\s\\S]*?)<\\/script>/.exec(html)?.[1];
          const saved = raw ? JSON.parse(raw) as { tokens?: { primary?: string; mode?: "dark" | "light" } } : null;
          theme = saved?.tokens;
        } catch { /* older versions use the default palette */ }
        const result = softwareDocument(files, (source, path) => transform(source, { transforms: path.endsWith(".tsx") ? ["typescript", "jsx", "imports"] : path.endsWith(".ts") ? ["typescript", "imports"] : ["imports"], jsxRuntime: "automatic", production: true, filePath: path }).code, runtime, nonce, brand, { cloud, role: cloud ? "owner" : "client", theme });
        if ("errors" in result) throw new Error(result.errors.join(" · "));
        modules = result.modules;
        setDoc(result.html); setStatus("Abrindo módulos…");
        timer = setTimeout(() => { if (active) invalidate("O aplicativo não confirmou a abertura dos módulos. Feche e tente novamente."); }, 15_000);
      } catch (e) { if (active) invalidate(e instanceof Error ? e.message : "Falha ao abrir os módulos."); }
    })();
    return () => { invalidate(); auth.subscription.unsubscribe(); removeEventListener("message", onMessage); };
  }, [open, html, brand, projectId, cloud, ownerSession]);
  if (!html.includes('"software"')) return null;
  return <>
    <button type="button" onClick={() => { setCloud(false); setOpen(true); }} className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted">Testar módulos React</button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-5xl">
      <DialogTitle>{cloud ? "Módulos React na minha conta" : "Execução local dos módulos React"}</DialogTitle>
      <DialogDescription>{cloud ? "Somente os módulos nativos e os registros da sua conta. Cada alteração precisa de confirmação e pode acionar as regras reais do aplicativo. Não publica o projeto." : "Teste dos arquivos gerados. Não substitui o desenho do projeto, não acessa registros da conta e não publica alterações."}</DialogDescription>
      {!cloud && projectId && <button type="button" onClick={() => setCloud(true)} className="rounded-lg border border-border px-3 py-2 text-sm">Conectar aos meus registros reais</button>}
      <p role="status" className="text-sm text-muted-foreground">{status}</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {pending && <section aria-label="Confirmar alteração real" className="rounded-lg border border-border p-3">
        <p className="text-sm font-semibold">Esta alteração será salva na sua conta e pode executar as regras do aplicativo.</p>
        <pre className="max-h-40 overflow-auto whitespace-pre-wrap text-xs">{pending.text}</pre>
        <div className="flex gap-2"><button type="button" onClick={() => pending.decide(true)} className="rounded-lg border border-border px-3 py-2">Confirmar alteração real</button><button type="button" onClick={() => pending.decide(false)} className="rounded-lg border border-border px-3 py-2">Cancelar alteração</button></div>
      </section>}
      {doc && <iframe ref={frame} title="Módulos React" sandbox="allow-scripts allow-forms" referrerPolicy="no-referrer" srcDoc={doc} className="h-[65dvh] w-full rounded-lg border border-border" />}
    </DialogContent></Dialog>
  </>;
}
