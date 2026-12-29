import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import ReactMarkdown from "react-markdown";
import { ArrowUp, Loader2, Paperclip, CheckCircle2, AlertTriangle, Sparkles, RotateCcw, X as XIcon, FileText, Download, Presentation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DocJobCard } from "@/components/assistant/doc-job-card";
import { ProtocolCard } from "@/components/assistant/workspace/protocol-card";
import { CodeResultCard } from "@/components/assistant/workspace/code-result-card";
import { planAssistantCode } from "@/lib/assistant/code.functions";
import { decideCodeRoute } from "@/lib/assistant/code/route";
import { runCodePipeline } from "@/lib/assistant/code/run";
import { combineTables, isSpreadsheet, readSpreadsheet, type DataTable } from "@/lib/assistant/code/files";
import { sanitizeProtocolText } from "@/lib/assistant/protocol-synth";
import { downloadAssistantArtifact, listMemories, listMessages, sendAssistantMessage } from "@/lib/assistant-workspace.functions";
import { preferredName } from "@/lib/assistant/memory-config";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import orbImg from "@/assets/assistant-orb.jpg";

type Attachment = { name: string; type: string; dataUrl?: string; text?: string; tables?: DataTable[] };
type Msg = { id: string; role: string; content: string; actions: any; metadata?: any; created_at: string };

async function readFile(file: File): Promise<Attachment | null> {
  if (isSpreadsheet(file.name)) return { name: file.name, type: file.type || "text/csv", tables: await readSpreadsheet(file) };
  if (file.type.startsWith("image/")) {
    const dataUrl = await new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result));
      r.onerror = rej;
      r.readAsDataURL(file);
    });
    // reduz para no máx. 1000px e comprime
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = dataUrl;
    });
    const scale = Math.min(1, 1000 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("Não foi possível ler a imagem.");
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return { name: file.name, type: file.type, dataUrl: c.toDataURL("image/jpeg", 0.82) };
  }
  if (file.size > 400_000) {
    toast.error("Arquivo de texto muito grande (máx. 400KB).");
    return null;
  }
  const text = await file.text();
  return { name: file.name, type: file.type || "text/plain", text: text.slice(0, 20_000) };
}


// Atalhos só preenchem a caixa de mensagem; nada é enviado sem o usuário confirmar.
const STARTERS = ["Organizar meu dia", "Criar um PDF sobre ", "Criar uma automação para ", "Montar um plano de estudos para "];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia." : h < 18 ? "Boa tarde." : "Boa noite.";
}

export function ChatView({
  conversationId,
  onConversationCreated,
}: {
  conversationId: string | null;
  onConversationCreated: (id: string) => void;
}) {
  const qc = useQueryClient();
  const listFn = useServerFn(listMessages);
  const sendFn = useServerFn(sendAssistantMessage);
  const planCodeFn = useServerFn(planAssistantCode);
  const downloadArtifact = useServerFn(downloadAssistantArtifact);
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [phase, setPhase] = useState<null | string>(null);
  const [lastFailed, setLastFailed] = useState<{ text: string; attachments: Attachment[] } | null>(null);
  const [readingFiles, setReadingFiles] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [accountName, setAccountName] = useState("");
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const m: any = data.user?.user_metadata ?? {};
      setAccountName(String(m.full_name || m.name || "").trim().split(/\s+/)[0]);
    });
  }, []);
  const mems = useQuery<any[]>({ queryKey: ["assistant-memories"], queryFn: useServerFn(listMemories) as any, staleTime: 5 * 60_000, refetchOnWindowFocus: false });
  const name = preferredName(Array.isArray(mems.data) ? mems.data : []) || accountName;

  const history = useQuery({
    queryKey: ["assistant-messages", conversationId],
    queryFn: () => listFn({ data: { conversationId: conversationId!, limit: 25 } }),
    enabled: !!conversationId,
    staleTime: 10_000,
  });

  const [pending, setPending] = useState<Msg[]>([]);
  const messages: Msg[] = [...((history.data?.messages ?? []) as Msg[]), ...pending];

  useEffect(() => { setPending([]); }, [conversationId]);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, phase]);

  const send = useMutation({
    mutationFn: async ({ text, attachments }: { text: string; attachments: Attachment[] }) => {
      setPhase("Analisando…");
      const tables = attachments.flatMap(a => a.tables ?? []);
      if (tables.length && attachments.some(a => !a.tables)) throw new Error("Envie planilhas separadamente de imagens e textos.");
      const dataInput = tables.length ? combineTables(tables) : {};
      // Conta exata: a IA escreve o cálculo, ele roda isolado aqui e só o resultado validado segue; falha → resposta normal.
      let codeResult: Awaited<ReturnType<typeof runCodePipeline>> | null = null;
      if (tables.length || (!attachments.length && decideCodeRoute(text).useCode)) {
        setPhase("Calculando…");
        codeResult = await import("@/lib/assistant/sandbox/executor")
          .then(({ executeSandbox }) => runCodePipeline(text || "Analise os dados da planilha e calcule um resumo numérico sem inventar valores.", dataInput, { plan: (request) => planCodeFn({ data: request }), execute: executeSandbox }))
          .catch(() => null);
        if (tables.length && codeResult?.kind !== "result") throw new Error("Não consegui concluir o cálculo da planilha. Reformule o pedido e tente novamente; os dados não foram enviados ao chat.");
      }
      const t = setTimeout(() => setPhase("Executando…"), 1500);
      try {
        const code = codeResult?.kind === "result"
          ? { output: codeResult.output, code: codeResult.code, attempts: codeResult.attempts, executionTimeMs: codeResult.executionTimeMs, logs: codeResult.logs } : null;
        const publicAttachments = attachments.map(({ tables: _localTables, ...attachment }) => attachment);
        return await sendFn({ data: { conversationId, message: text, attachments: publicAttachments, ...(code ? { codeResult: code } : {}) } });
      } finally {
        clearTimeout(t);
      }
    },
    onSuccess: async (res: any) => {
      setPhase(null);
      setLastFailed(null);
      if (!conversationId) onConversationCreated(res.conversationId);
      setPending([]);
      const executed = Array.isArray(res.message?.actions?.executed) ? res.message.actions.executed : [];
      const actionNames = executed.flatMap((item: any) =>
        [item?.action, item?.type, item?.kind, item?.name].filter((value) => typeof value === "string"),
      );
      const changedMemory = /mem[oó]ria|memory/i.test(String(res.intent ?? "")) ||
        actionNames.some((name: string) => /memory|mem[oó]ria/i.test(name));
      const changedAutomation = /automation|automa[cç][aã]o/i.test(String(res.intent ?? "")) ||
        actionNames.some((name: string) => /automation|automa[cç][aã]o/i.test(name));

      await Promise.all([
        qc.invalidateQueries({ queryKey: ["assistant-messages", res.conversationId] }),
        qc.invalidateQueries({ queryKey: ["assistant-conversations"] }),
      ]);

      if (!changedMemory) {
        void qc.invalidateQueries({ queryKey: ["assistant-memories"], refetchType: "none" });
      } else {
        void qc.invalidateQueries({ queryKey: ["assistant-memories"] });
      }
      if (!changedAutomation) {
        void qc.invalidateQueries({ queryKey: ["assistant-automations"], refetchType: "none" });
      } else {
        void qc.invalidateQueries({ queryKey: ["assistant-automations"] });
      }
    },
    onError: (e: any, vars) => {
      setPhase(null);
      setPending([]);
      setLastFailed(vars);
      toast.error("Não consegui concluir essa ação.", {
        description: String(e?.message ?? "Verifique sua conexão e tente novamente."),
        action: { label: "Ver detalhes", onClick: () => toast.message(String(e?.message ?? e)) },
      });
    },
  });

  const submit = (text: string, attachments: Attachment[] = files) => {
    const t = sanitizeProtocolText(text.trim());
    attachments = attachments.map((a) => a.text ? { ...a, text: sanitizeProtocolText(a.text) } : a);
    if ((!t && attachments.length === 0) || send.isPending || readingFiles) return;
    setInput("");
    setFiles([]);
    setPending([{
      id: `tmp-${Date.now()}`, role: "user", content: t || "(anexo)", actions: null,
      metadata: { attachments: attachments.map(({ tables: _localTables, ...a }) => a) }, created_at: new Date().toISOString(),
    }]);
    send.mutate({ text: t, attachments });
  };

  const pickFiles = async (list: FileList | null) => {
    if (!list?.length || readingFiles || send.isPending) return;
    setReadingFiles(true);
    try {
      const picked: Attachment[] = [];
      for (const file of Array.from(list).slice(0, 4 - files.length)) {
        const attachment = await readFile(file);
        if (attachment) picked.push(attachment);
      }
      const next = [...files, ...picked];
      const tables = next.flatMap(a => a.tables ?? []);
      if (tables.length) combineTables(tables);
      setFiles(next);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível ler o arquivo."); }
    finally { setReadingFiles(false); }
  };

  const saveArtifact = async (artifact: { id: string; filename: string; mimeType: string }) => {
    const file = await downloadArtifact({ data: { id: artifact.id } });
    const bytes = Uint8Array.from(atob(file.content_base64), (char) => char.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: file.mime_type }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = file.filename;
    anchor.click();
    URL.revokeObjectURL(url);
  };


  const empty = !conversationId || (!history.isLoading && messages.length === 0);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto w-full max-w-3xl space-y-6">
          {empty ? (
            <div className="nx-assist-enter pt-2 sm:pt-6">
              <div className="flex flex-col items-center text-center">
                <img src={orbImg} alt="" width={1024} height={1024} className="w-56 max-w-[70vw] animate-[pulse_6s_ease-in-out_infinite] mix-blend-screen [mask-image:radial-gradient(circle,black_52%,transparent_71%)] sm:w-72" />
                <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                  {greeting().replace(".", "")}{name ? <>, <span className="text-gradient-brand">{name}!</span></> : "!"}
                </h2>
                <p className="mt-2 text-lg text-muted-foreground">Como posso ajudar você hoje?</p>
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  {STARTERS.map((t) => (
                    <button key={t} type="button" className="nx-assist-tab" onClick={() => { setInput(t); taRef.current?.focus(); }}>
                      <Sparkles className="h-3 w-3 text-primary" /> {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="flex justify-center">
                <img src={orbImg} alt="" width={1024} height={1024} className="w-36 max-w-[45vw] animate-[pulse_6s_ease-in-out_infinite] mix-blend-screen [mask-image:radial-gradient(circle,black_52%,transparent_71%)] sm:w-44" />
              </div>
              {history.data?.hasMore && (
                <div className="text-center">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      listFn({ data: { conversationId: conversationId!, limit: 60 } }).then((r) =>
                        qc.setQueryData(["assistant-messages", conversationId], r),
                      )
                    }
                  >
                    Carregar mensagens anteriores
                  </Button>
                </div>
              )}
              {messages.map((m) => <MessageBubble key={m.id} message={m} onAction={submit} onArtifact={saveArtifact} />)}
            </>
          )}

          {phase && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> {phase}
            </div>
          )}
          {lastFailed && !send.isPending && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              <span className="flex-1">Não consegui concluir essa ação.</span>
              <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => submit(lastFailed.text, lastFailed.attachments)}>
                <RotateCcw className="h-3 w-3" /> Tentar novamente
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="px-4 pb-6 pt-3 sm:px-6">
        <div className="mx-auto w-full max-w-3xl">
          {files.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {files.map((f, i) => (
                <div key={i} className="nx-assist-card group relative flex items-center gap-1.5 rounded-lg py-1 pl-1.5 pr-6 text-xs">
                  {f.dataUrl ? (
                    <img src={f.dataUrl} alt={f.name} className="h-8 w-8 rounded object-cover" />
                  ) : (
                    <FileText className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span className="max-w-[9rem] truncate">{f.name}</span>
                  <button
                    type="button"
                    aria-label={`Remover ${f.name}`}
                    className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    onClick={() => setFiles((p) => p.filter((_, j) => j !== i))}
                  >
                    <XIcon className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="nx-assist-composer flex items-center gap-2 rounded-3xl px-3 py-2">
            <input
              ref={fileRef}
              type="file"
              multiple
              accept="image/*,.txt,.md,.csv,.xlsx,.json,text/*"
              className="hidden"
              onChange={(e) => { pickFiles(e.target.files); e.target.value = ""; }}
            />
            <button
              type="button"
              aria-label="Anexar imagem, texto ou planilha"
              title="Anexar imagem, texto ou planilha"
              disabled={readingFiles || send.isPending}
              onClick={() => fileRef.current?.click()}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              {readingFiles ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
            </button>
            <textarea
              ref={taRef}
              rows={1}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                e.target.style.height = "auto";
                e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
              }}
              onPaste={(e) => {
                const imgs = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/"));
                if (imgs.length) { e.preventDefault(); pickFiles(e.clipboardData.files); }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(input); }
              }}
              placeholder="Digite sua mensagem..."
              className="max-h-40 flex-1 resize-none bg-transparent py-1.5 text-sm outline-none placeholder:text-muted-foreground"
            />
            <Button
              size="icon"
              variant="premium"
              aria-label="Enviar mensagem"
              className="h-10 w-10 shrink-0 rounded-full"
              disabled={(!input.trim() && files.length === 0) || send.isPending || readingFiles}
              onClick={() => submit(input)}
            >
              {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
            </Button>
          </div>

        </div>
      </div>
    </div>
  );
}

function MessageBubble({ message, onAction, onArtifact }: { message: Msg; onAction: (t: string) => void; onArtifact: (a: { id: string; filename: string; mimeType: string }) => void }) {
  const isUser = message.role === "user";
  const executed: any[] = message.actions?.executed ?? [];
  const suggestions: any[] = message.actions?.suggestions ?? [];

  const atts: Attachment[] = message.metadata?.attachments ?? [];

  if (isUser) {
    return (
      <div className="flex flex-col items-end gap-1.5">
        {atts.length > 0 && (
          <div className="flex max-w-[85%] flex-wrap justify-end gap-2">
            {atts.map((a, i) =>
              a.dataUrl ? (
                <img key={i} src={a.dataUrl} alt={a.name} className="max-h-56 rounded-xl border border-border/50 object-cover" />
              ) : (
                <div key={i} className="flex items-center gap-1.5 rounded-lg border border-border/60 bg-card/60 px-2 py-1 text-xs">
                  <FileText className="h-3.5 w-3.5 text-muted-foreground" /> {a.name}
                </div>
              ),
            )}
          </div>
        )}
        <div className="nx-assist-bubble-user max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md px-4 py-2.5 text-sm text-foreground">
          {message.content}
        </div>
      </div>
    );
  }


  return (
    <div className="space-y-3">
      {message.actions?.code && <CodeResultCard result={message.actions.code} />}
      <div hidden={!!message.actions?.code} className="prose prose-sm prose-invert max-w-none text-[0.925rem] leading-relaxed prose-p:my-2 prose-ul:my-2 prose-headings:mt-4 prose-headings:mb-2 prose-code:rounded prose-code:bg-muted/60 prose-code:px-1 prose-pre:rounded-xl prose-pre:border prose-pre:border-border/60 prose-pre:bg-muted/40">
        <ReactMarkdown>{message.content.replace(/\[\[nx-(doc-job|slides):[^\]]+\]\]/g, "").trim()}</ReactMarkdown>
      </div>
      {[...message.content.matchAll(/\[\[nx-doc-job:([0-9a-f-]{36})\|([0-9a-f-]{36})\]\]/g)].map((x) => (
        <DocJobCard key={x[2]} documentId={x[1]} jobId={x[2]} onDownload={(id) => onArtifact({ id, filename: "apostila.pdf", mimeType: "application/pdf" })} />
      ))}
      {[...message.content.matchAll(/\[\[nx-slides:([0-9a-f-]{36})\]\]/g)].map((x) => (
        <Button key={x[1]} asChild variant="outline" className="w-full justify-start gap-2"><a href={`/apresentacoes/${x[1]}`}><Presentation className="h-4 w-4 text-primary" />Abrir apresentação</a></Button>
      ))}
      {message.actions?.protocol && !message.id.startsWith("tmp-") && <ProtocolCard messageId={message.id} draft={message.actions.protocol} />}

      {executed.length > 0 && (
        <div className="nx-assist-card space-y-1 rounded-xl px-3 py-2">
          {executed.map((a, i) => a.artifact && a.ok ? (
            <Button key={i} type="button" variant="ghost" size="sm" className="h-8 w-full justify-start gap-2 px-1 text-xs" onClick={() => onArtifact(a.artifact)}>
              <FileText className="h-3.5 w-3.5 text-primary" /> {a.artifact.filename}<Download className="ml-auto h-3.5 w-3.5" />
            </Button>
          ) : (
            <div key={i} className="flex items-center gap-2 text-xs">
              {a.ok ? <CheckCircle2 className="h-3.5 w-3.5 text-success" /> : <AlertTriangle className="h-3.5 w-3.5 text-destructive" />}
              <span className={a.ok ? "text-foreground" : "text-destructive"}>{a.label}{a.error ? ` — ${a.error}` : ""}</span>
            </div>
          ))}
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((s, i) => (
            <button
              key={i}
              onClick={() => onAction(s.prompt ?? s.label)}
              className="inline-flex items-center gap-1.5 nx-assist-tab"
            >
              <Sparkles className="h-3 w-3 text-primary" /> {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
