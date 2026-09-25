import { useEffect, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { supabase } from "@/integrations/supabase/client";
import { Bot, Send, Loader2, User, FileText, Download } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { downloadAssistantArtifact } from "@/lib/assistant-workspace.functions";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { DocJobCard } from "@/components/assistant/doc-job-card";
import { AssistantLevelSelector } from "@/components/assistant/assistant-level-selector";

export function AssistantChat({ suggestions = [], sessionId }: { suggestions?: string[]; sessionId?: string | number }) {
  const [token, setToken] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setToken(data.session?.access_token ?? null));
  }, []);

  const transport = new DefaultChatTransport({
    api: "/api/assistant-chat",
    headers: () => (token ? { Authorization: `Bearer ${token}` } : {}) as Record<string, string>,
  });

  const { messages, sendMessage, status } = useChat({ id: `nexora-assistant-${sessionId ?? "default"}`, transport });

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, status]);

  useEffect(() => { inputRef.current?.focus(); }, [status]);

  const isBusy = status === "submitted" || status === "streaming";
  const fetchArtifact = useServerFn(downloadAssistantArtifact);

  // Cache de PDFs já buscados: o clique abre na hora, sem nova espera.
  const fileCache = useRef(new Map<string, { url: string; filename: string }>());

  const prepareFile = async (id: string) => {
    if (fileCache.current.has(id)) return fileCache.current.get(id)!;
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
    setInput("");
    void sendMessage({ text: t });
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center justify-between border-b border-border/40 px-4 py-2">
        <span className="text-sm font-semibold">Assistente Nexora</span>
        <AssistantLevelSelector compact />
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 && (
          <div className="space-y-3">
            <div className="rounded-xl border border-violet-500/20 bg-gradient-to-br from-violet-500/10 to-transparent p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-violet-200">
                <Bot className="h-4 w-4" /> Pergunte qualquer coisa para a Nexora
              </div>
              <p className="text-xs text-muted-foreground mt-1">Eu analiso seus projetos, agenda, finanças e páginas em tempo real.</p>
            </div>
            {suggestions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => submit(s)}
                    className="text-xs px-3 py-1.5 rounded-full border border-border/60 hover:border-violet-500/60 hover:bg-violet-500/5 transition"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {messages.map((m: UIMessage) => {
          const raw = m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
          const files = [...raw.matchAll(/\[\[nx-artifact:([0-9a-f-]{36})\|([^\]]+)\]\]/g)].map((x) => ({ id: x[1], filename: x[2] }));
          const jobs = [...raw.matchAll(/\[\[nx-doc-job:([0-9a-f-]{36})\|([0-9a-f-]{36})\]\]/g)].map((x) => ({ documentId: x[1], jobId: x[2] }));
          const text = raw.replace(/\[\[nx-(artifact|doc-job):[^\]]+\]\]/g, "").replace(/\*\*/g, "").trim();
          const isUser = m.role === "user";
          return (
            <div key={m.id} className={`flex gap-2 ${isUser ? "justify-end" : "justify-start"}`}>
              {!isUser && (
                <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-violet-500 to-blue-500 grid place-items-center shrink-0">
                  <Bot className="h-3.5 w-3.5 text-white" />
                </div>
              )}
              <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap leading-relaxed ${
                isUser ? "bg-primary text-primary-foreground" : "bg-muted/60 text-foreground"
              }`}>
                {text || (isBusy ? "…" : "")}
                {jobs.map((j) => <DocJobCard key={j.jobId} documentId={j.documentId} jobId={j.jobId} onDownload={(id) => void downloadFile(id)} onReady={(id) => void prepareFile(id).catch(() => undefined)} />)}
                {files.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => void downloadFile(f.id)}
                    className="mt-2 flex w-full items-center gap-2 rounded-lg border border-border/60 bg-background/60 px-2.5 py-2 text-xs font-medium hover:border-primary/60"
                  >
                    <FileText className="h-4 w-4 text-primary" />
                    <span className="truncate">{f.filename}</span>
                    <Download className="ml-auto h-3.5 w-3.5" />
                  </button>
                ))}
              </div>
              {isUser && (
                <div className="h-7 w-7 rounded-lg bg-muted grid place-items-center shrink-0">
                  <User className="h-3.5 w-3.5" />
                </div>
              )}
            </div>
          );
        })}

        {isBusy && messages[messages.length - 1]?.role === "user" && (
          <div className="flex gap-2">
            <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-violet-500 to-blue-500 grid place-items-center">
              <Bot className="h-3.5 w-3.5 text-white" />
            </div>
            <div className="rounded-2xl px-3.5 py-2 text-sm bg-muted/60 inline-flex items-center gap-2">
              <Loader2 className="h-3 w-3 animate-spin" /> Pensando…
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); submit(input); }}
        className="border-t border-border/40 p-3 flex gap-2 items-end bg-background/50"
      >
        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(input); }
          }}
          placeholder="Pergunte qualquer coisa…"
          rows={1}
          className="flex-1 resize-none bg-muted/40 border border-border/60 rounded-xl px-3 py-2 text-sm outline-none focus:border-violet-500/60 max-h-32"
        />
        <Button type="submit" size="icon" disabled={isBusy || !input.trim() || !token} className="rounded-xl h-9 w-9 shrink-0">
          {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </form>
    </div>
  );
}
