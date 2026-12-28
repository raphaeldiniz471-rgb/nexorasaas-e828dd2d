import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { supabase } from "@/integrations/supabase/client";
import { BrainCircuit, FileText, Download, Presentation } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { downloadAssistantArtifact } from "@/lib/assistant-workspace.functions";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { DocJobCard } from "@/components/assistant/doc-job-card";
import { AssistantLevelSelector } from "@/components/assistant/assistant-level-selector";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputFooter, PromptInputSubmit, PromptInputTextarea } from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";

export function AssistantChat({ suggestions = [], sessionId, journeyId, courseName }: { suggestions?: string[]; sessionId?: string | number; journeyId?: string; courseName?: string }) {
  const [token, setToken] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastSubmission = useRef("");

  useEffect(() => {
    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => { if (!cancelled) setToken(data.session?.access_token ?? null); });
    return () => { cancelled = true; };
  }, []);

  const transport = useMemo(() => new DefaultChatTransport({
    api: "/api/assistant-chat",
    headers: async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw new Error("Sessão indisponível. Entre novamente.");
      return { Authorization: `Bearer ${data.session.access_token}` };
    },
    body: journeyId ? { journeyId } : undefined,
  }), [journeyId]);

  const { messages, sendMessage, status, error, regenerate, stop } = useChat({ id: `nexora-assistant-${sessionId ?? "default"}`, transport,
    onError: () => { setInput((current) => current || lastSubmission.current); },
  });
  useEffect(() => () => { void stop(); }, [stop]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, status]);

  useEffect(() => { inputRef.current?.focus(); }, [status]);

  const isBusy = status === "submitted" || status === "streaming";
  useEffect(() => {
    if (!isBusy) return;
    const timer = setTimeout(() => {
      void stop();
      setInput((current) => current || lastSubmission.current);
      toast.error("A resposta demorou demais. Sua mensagem foi preservada; tente novamente.");
    }, 120_000);
    return () => clearTimeout(timer);
  }, [isBusy, stop]);
  const fetchArtifact = useServerFn(downloadAssistantArtifact);

  // Cache de PDFs já buscados: o clique abre na hora, sem nova espera.
  const fileCache = useRef(new Map<string, { url: string; filename: string }>());
  useEffect(() => {
    const cache = fileCache.current;
    return () => { for (const file of cache.values()) URL.revokeObjectURL(file.url); cache.clear(); };
  }, []);

  const prepareFile = async (id: string) => {
    const cached = fileCache.current.get(id);
    if (cached) return cached;
    const file = await fetchArtifact({ data: { id } });
    // Decodifica em partes para não travar a tela em PDFs grandes.
    const bin = atob(file.content_base64);
    const parts: Uint8Array[] = [];
    const CHUNK = 256 * 1024;
    for (let off = 0; off < bin.length; off += CHUNK) {
      const slice = bin.slice(off, off + CHUNK);
      const bytes = new Uint8Array(slice.length);
      for (let i = 0; i < slice.length; i++) bytes[i] = slice.charCodeAt(i);
      parts.push(bytes);
    }
    const url = URL.createObjectURL(new Blob(parts as BlobPart[], { type: file.mime_type || "application/pdf" }));
    const entry = { url, filename: file.filename };
    fileCache.current.set(id, entry);
    return entry;
  };

  const downloadFile = async (id: string) => {
    try {
      const entry = await prepareFile(id);
      const a = document.createElement("a");
      a.href = entry.url;
      a.download = entry.filename;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      toast.error("Não consegui baixar o PDF agora. Toque de novo em instantes.");
    }
  };

  const submit = (text: string) => {
    const t = text.trim();
    if (!t || isBusy || !token) return;
    lastSubmission.current = t;
    setInput("");
    void sendMessage({ text: t }).catch(() => { setInput((current) => current || t); });
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center justify-between border-b border-border/40 px-4 py-2">
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold"><BrainCircuit className="h-4 w-4 text-primary" /><span className="truncate">{courseName ? `IA · ${courseName}` : "Assistente Nexora"}</span></span>
        <AssistantLevelSelector compact />
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 && (
          <div className="space-y-3">
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <BrainCircuit className="h-4 w-4 text-primary" /> {courseName ? `Assistente do curso ${courseName}` : "Pergunte qualquer coisa para a Nexora"}
              </div>
              <p className="text-xs text-muted-foreground mt-1">{courseName ? "Tire dúvidas e ajuste ritmo, dificuldade ou prioridades deste curso." : "Eu analiso seus projetos, agenda, finanças e páginas em tempo real."}</p>
            </div>
            {suggestions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <Button
                    key={s}
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => submit(s)}
                    className="h-auto whitespace-normal text-xs"
                  >
                    {s}
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}

        {messages.map((m: UIMessage) => {
          const raw = m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
          const files = [...raw.matchAll(/\[\[nx-artifact:([0-9a-f-]{36})\|([^\]]+)\]\]/g)].map((x) => ({ id: x[1], filename: x[2] }));
          const jobs = [...raw.matchAll(/\[\[nx-doc-job:([0-9a-f-]{36})\|([0-9a-f-]{36})\]\]/g)].map((x) => ({ documentId: x[1], jobId: x[2] }));
          const decks = [...raw.matchAll(/\[\[nx-slides:([0-9a-f-]{36})\]\]/g)].map((x) => x[1]);
          const text = raw.replace(/\[\[nx-(artifact|doc-job|slides):[^\]]+\]\]/g, "").replace(/\*\*/g, "").trim();
          const isUser = m.role === "user";
          return (
            <Message key={m.id} from={m.role}>
              <MessageContent>
                {isUser ? <span className="whitespace-pre-wrap">{text}</span> : <MessageResponse>{text}</MessageResponse>}
                {jobs.map((j) => <DocJobCard key={j.jobId} documentId={j.documentId} jobId={j.jobId} onDownload={(id) => void downloadFile(id)} onReady={(id) => void prepareFile(id).catch(() => undefined)} />)}
                {decks.map((id) => <Button key={id} asChild variant="outline" className="mt-2 w-full justify-start gap-2"><a href={`/apresentacoes/${id}`}><Presentation className="h-4 w-4 text-primary" />Abrir apresentação</a></Button>)}
                {files.map((f) => (
                  <Button
                    key={f.id}
                    type="button"
                    onClick={() => void downloadFile(f.id)}
                    variant="outline"
                    className="mt-2 flex h-auto w-full items-center gap-2 px-2.5 py-2 text-xs"
                  >
                    <FileText className="h-4 w-4 text-primary" />
                    <span className="truncate">{f.filename}</span>
                    <Download className="ml-auto h-3.5 w-3.5" />
                  </Button>
                ))}
              </MessageContent>
            </Message>
          );
        })}

        {isBusy && messages[messages.length - 1]?.role === "user" && (
          <Message from="assistant"><MessageContent><Shimmer>Preparando uma resposta…</Shimmer></MessageContent></Message>
        )}
      </div>

      <div className="border-t border-border/40 p-3 bg-background/50">
      {error && <div role="alert" className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span>Não foi possível concluir a resposta. Sua mensagem foi preservada.</span><Button variant="outline" size="sm" disabled={isBusy} onClick={() => { setInput(""); void regenerate().catch(() => setInput(lastSubmission.current)); }}>Tentar novamente</Button></div>}
      <PromptInput onSubmit={() => submit(input)}>
        <PromptInputTextarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(input); }
          }}
          placeholder={courseName ? "Pergunte ou ajuste este curso…" : "Pergunte qualquer coisa…"}
          rows={1}
          className="max-h-32"
        />
        <PromptInputFooter className="justify-end">{isBusy ? <Button variant="outline" size="sm" onClick={() => void stop()}>Interromper</Button> : <PromptInputSubmit status={status} disabled={!input.trim() || !token} />}</PromptInputFooter>
      </PromptInput>
      </div>
    </div>
  );
}
