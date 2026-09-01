import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import ReactMarkdown from "react-markdown";
import { ArrowUp, Loader2, Paperclip, CheckCircle2, AlertTriangle, Sparkles, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listMessages, sendAssistantMessage } from "@/lib/assistant-workspace.functions";
import { toast } from "sonner";

type Msg = { id: string; role: string; content: string; actions: any; created_at: string };

const HOME_SUGGESTIONS: { label: string; prompt: string }[] = [
  { label: "Organizar meu dia", prompt: "Organize meu dia: priorize minhas tarefas pendentes e compromissos de hoje." },
  { label: "Criar uma automação", prompt: "Crie uma automação que todo dia às 8h organize minhas prioridades." },
  { label: "Planejar minha semana", prompt: "Monte um planejamento da minha semana com base nas minhas tarefas e prazos." },
  { label: "Revisar minhas tarefas", prompt: "Revise minhas tarefas: o que está atrasado e o que é mais urgente?" },
  { label: "Estudar um assunto", prompt: "Quero estudar um assunto novo. Crie tarefas e lembretes de estudo para esta semana." },
  { label: "Organizar prioridades", prompt: "Organize minhas prioridades por impacto e prazo." },
];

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
  const [input, setInput] = useState("");
  const [phase, setPhase] = useState<null | string>(null);
  const [lastFailed, setLastFailed] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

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
    mutationFn: async (text: string) => {
      setPhase("Analisando…");
      const t = setTimeout(() => setPhase("Executando…"), 1500);
      try {
        return await sendFn({ data: { conversationId, message: text } });
      } finally {
        clearTimeout(t);
      }
    },
    onSuccess: async (res: any) => {
      setPhase(null);
      setLastFailed(null);
      if (!conversationId) onConversationCreated(res.conversationId);
      setPending([]);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["assistant-messages", res.conversationId] }),
        qc.invalidateQueries({ queryKey: ["assistant-conversations"] }),
        qc.invalidateQueries({ queryKey: ["assistant-automations"] }),
        qc.invalidateQueries({ queryKey: ["assistant-memories"] }),
        qc.invalidateQueries({ queryKey: ["assistant-activity"] }),
        qc.invalidateQueries({ queryKey: ["tasks"] }),
      ]);
    },
    onError: (e: any, text) => {
      setPhase(null);
      setPending((p) => p.filter((m) => m.role !== "user" || m.content !== text));
      setLastFailed(text);
      toast.error("Não consegui concluir essa ação.", {
        description: "Verifique sua conexão e tente novamente.",
        action: { label: "Ver detalhes", onClick: () => toast.message(String(e?.message ?? e)) },
      });
    },
  });

  const submit = (text: string) => {
    const t = text.trim();
    if (!t || send.isPending) return;
    setInput("");
    setPending([{ id: `tmp-${Date.now()}`, role: "user", content: t, actions: null, created_at: new Date().toISOString() }]);
    send.mutate(t);
  };

  const empty = !conversationId || (!history.isLoading && messages.length === 0);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto w-full max-w-3xl space-y-6">
          {empty ? (
            <div className="pt-6 sm:pt-16">
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{greeting()}</h1>
              <p className="mt-1 text-muted-foreground">Como posso ajudar você hoje?</p>
              <div className="mt-6 grid gap-2 sm:grid-cols-2">
                {HOME_SUGGESTIONS.map((s) => (
                  <button
                    key={s.label}
                    onClick={() => submit(s.prompt)}
                    className="group rounded-xl border border-border/70 bg-card/40 px-4 py-3 text-left text-sm transition hover:border-violet-500/40 hover:bg-accent/50"
                  >
                    <span className="font-medium">{s.label}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">{s.prompt}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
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
              {messages.map((m) => <MessageBubble key={m.id} message={m} onAction={submit} />)}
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
              <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => submit(lastFailed)}>
                <RotateCcw className="h-3 w-3" /> Tentar novamente
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-border/50 bg-background/80 px-4 py-3 backdrop-blur sm:px-6">
        <div className="mx-auto w-full max-w-3xl">
          <div className="flex items-end gap-2 rounded-2xl border border-border bg-card/70 px-3 py-2 focus-within:border-violet-500/50">
            <button
              type="button"
              title="Anexar arquivo (em breve)"
              onClick={() => toast.message("Anexos", { description: "Envie o conteúdo no texto por enquanto." })}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              <Paperclip className="h-4 w-4" />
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
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(input); }
              }}
              placeholder="Como posso ajudar você hoje?"
              className="max-h-40 flex-1 resize-none bg-transparent py-1.5 text-sm outline-none placeholder:text-muted-foreground"
            />
            <Button
              size="icon"
              className="h-8 w-8 shrink-0 rounded-lg"
              disabled={!input.trim() || send.isPending}
              onClick={() => submit(input)}
            >
              {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
            </Button>
          </div>
          <p className="mt-1.5 px-1 text-[11px] text-muted-foreground">
            O assistente executa ações reais na sua conta: tarefas, memória e automações.
          </p>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ message, onAction }: { message: Msg; onAction: (t: string) => void }) {
  const isUser = message.role === "user";
  const executed: any[] = message.actions?.executed ?? [];
  const suggestions: any[] = message.actions?.suggestions ?? [];

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl bg-primary px-4 py-2.5 text-sm text-primary-foreground">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="prose prose-sm prose-invert max-w-none text-[0.925rem] leading-relaxed prose-p:my-2 prose-ul:my-2 prose-headings:mt-4 prose-headings:mb-2 prose-code:rounded prose-code:bg-muted/60 prose-code:px-1 prose-pre:rounded-xl prose-pre:border prose-pre:border-border/60 prose-pre:bg-muted/40">
        <ReactMarkdown>{message.content}</ReactMarkdown>
      </div>

      {executed.length > 0 && (
        <div className="space-y-1 rounded-xl border border-border/60 bg-card/40 px-3 py-2">
          {executed.map((a, i) => (
            <div key={i} className="flex items-center gap-2 text-xs">
              {a.ok ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> : <AlertTriangle className="h-3.5 w-3.5 text-destructive" />}
              <span className={a.ok ? "text-foreground" : "text-destructive"}>{a.label}</span>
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
              className="inline-flex items-center gap-1.5 rounded-full border border-border/70 px-3 py-1.5 text-xs transition hover:border-violet-500/50 hover:bg-accent/60"
            >
              <Sparkles className="h-3 w-3 text-violet-300" /> {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
