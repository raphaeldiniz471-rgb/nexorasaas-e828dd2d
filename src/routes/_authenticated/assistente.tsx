import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  MessageSquare, Zap, Brain, AudioLines, Trash2, GraduationCap, Settings, LogOut, User, History, Plus, ArrowLeft,
} from "lucide-react";
import { ChatView } from "@/components/assistant/workspace/chat-view";
import { MemoryPanel, ActivityPanel, TasksPanel } from "@/components/assistant/workspace/panels";
import { AutomationsHub } from "@/components/assistant/workspace/automations/hub";
import { listConversations, deleteConversation } from "@/lib/assistant-workspace.functions";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import logoAsset from "@/assets/nexora-logo.png.asset.json";
import { AssistantLevelSelector } from "@/components/assistant/assistant-level-selector";
import { AulasWorkspace } from "@/components/assistant/aulas-workspace";

export const Route = createFileRoute("/_authenticated/assistente")({
  component: AssistentePage,
  head: () => ({
    meta: [
      { title: "Assistente Nexora — seu assistente pessoal inteligente" },
      { name: "description", content: "Converse, organize tarefas, memórias e automações reais com o Assistente Nexora." },
      { property: "og:title", content: "Assistente Nexora" },
      { property: "og:description", content: "Assistente pessoal inteligente que entende, planeja e executa dentro da sua conta." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

type View = "chat" | "history" | "aulas" | "tasks" | "automations" | "memory" | "activity";

const NAV: { id: View; label: string; hint: string; icon: any }[] = [
  { id: "chat", label: "Conversas", hint: "Converse, peça e acompanhe o que foi feito.", icon: MessageSquare },
  { id: "history", label: "Histórico", hint: "Retome qualquer conversa anterior.", icon: History },
  { id: "aulas", label: "Aulas", hint: "Seus cursos e trilhas de estudo.", icon: GraduationCap },
  { id: "automations", label: "Automações", hint: "Rotinas que a Nexora executa por você.", icon: Zap },
  { id: "memory", label: "Memória", hint: "O que o assistente sabe e como ele se comporta.", icon: Brain },
];

function AssistentePage() {
  const qc = useQueryClient();
  const [view, setView] = useState<View>("chat");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const convFn = useServerFn(listConversations);
  const delConv = useServerFn(deleteConversation);
  const conversations = useQuery<any[]>({ queryKey: ["assistant-conversations"], queryFn: convFn as any, staleTime: 15_000 });

  const openChat = (id: string | null) => {
    setConversationId(id);
    setView("chat");
  };

  const active = NAV.find((n) => n.id === view);
  const recent = (conversations.data ?? []).slice(0, 8);
  const removeConversation = (id: string) => delConv({ data: { id } }).then(() => {
    if (conversationId === id) setConversationId(null);
    qc.invalidateQueries({ queryKey: ["assistant-conversations"] });
    toast.success("Conversa excluída");
  });
  return (
    <div className="nx-assist relative flex h-dvh min-h-0 overflow-hidden bg-background">
      <div aria-hidden className="nx-assist-aura pointer-events-none absolute inset-0" />
      <aside className="nx-assist-rail relative z-20 hidden w-64 shrink-0 flex-col border-r border-border lg:flex">
        <div className="flex items-center gap-3 px-5 pb-4 pt-5">
          <img src={logoAsset.url} alt="" className="h-9 w-9 object-contain" />
          <div className="min-w-0">
            <div className="text-gradient-brand font-display text-sm font-semibold tracking-[0.14em]">NEXORA</div>
            <div className="text-[11px] text-muted-foreground">Assistente IA</div>
          </div>
        </div>
        <div className="px-3">
          <Button variant="premium" className="w-full justify-start gap-2" onClick={() => openChat(null)}><Plus className="h-4 w-4" /> Nova conversa</Button>
        </div>
        <nav aria-label="Áreas do Assistente" className="mt-4 space-y-1 px-3">
          {NAV.map((n) => (
            <button key={n.id} type="button" aria-current={view === n.id ? "page" : undefined} onClick={() => setView(n.id)} className="nx-assist-nav-item">
              <n.icon className="h-4 w-4 shrink-0" /> {n.label}
            </button>
          ))}
        </nav>
        <div className="mt-5 flex min-h-0 flex-1 flex-col px-3">
          {recent.length > 0 && (
            <>
              <div className="px-2.5 pb-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Recentes</div>
              <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto pb-2">
                {recent.map((c: any) => (
                  <button key={c.id} type="button" onClick={() => openChat(c.id)} aria-current={view === "chat" && conversationId === c.id ? "page" : undefined} className="nx-assist-nav-item py-1.5 text-xs">
                    <span className="min-w-0 flex-1 truncate">{c.title || "Conversa"}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="space-y-1 border-t border-border p-3">
          <Link to="/jarvis" reloadDocument className="nx-assist-talk mb-2 flex items-center gap-3 rounded-xl px-3 py-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[image:var(--gradient-primary)] text-primary-foreground"><AudioLines className="h-4 w-4" /></span>
            <span className="min-w-0"><span className="block text-sm font-semibold">Nexora Talk</span><span className="block text-[11px] text-muted-foreground">Conversa por voz</span></span>
          </Link>
          <Link to="/configuracoes" className="nx-assist-nav-item"><Settings className="h-4 w-4 shrink-0" /> Configurações</Link>
          <Link to="/dashboard" className="nx-assist-nav-item"><LogOut className="h-4 w-4 shrink-0" /> Sair do assistente</Link>
        </div>
      </aside>

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="nx-assist-topbar relative z-30 border-b border-border">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-2.5 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <Link to="/dashboard" aria-label="Sair do assistente" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground lg:hidden"><ArrowLeft className="h-4 w-4" /></Link>
                            <div className="min-w-0">
                <h1 className="truncate font-display text-base font-semibold">{active?.label ?? "Assistente"}</h1>
                {active && <p className="hidden truncate text-xs text-muted-foreground sm:block">{active.hint}</p>}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button variant="outline" size="icon" aria-label="Nova conversa" title="Nova conversa" className="rounded-full lg:hidden" onClick={() => openChat(null)}><Plus className="h-4 w-4" /></Button>
              <AssistantLevelSelector compact />
              <Link to="/configuracoes" aria-label="Perfil" className="grid h-9 w-9 place-items-center rounded-full border border-border bg-[color:var(--surface-1)] text-muted-foreground hover:text-foreground"><User className="h-4 w-4" /></Link>
            </div>
          </div>
          <nav aria-label="Áreas do Assistente" className="nx-assist-tabs flex gap-1.5 overflow-x-auto px-3 pb-2.5 lg:hidden">
            {NAV.map((n) => (
              <button key={n.id} type="button" aria-current={view === n.id ? "page" : undefined} onClick={() => setView(n.id)} className="nx-assist-tab">
                <n.icon className="h-3.5 w-3.5" /> {n.label}
              </button>
            ))}
            <Link to="/jarvis" reloadDocument className="nx-assist-tab"><AudioLines className="h-3.5 w-3.5 text-primary" /> Nexora Talk</Link>
          </nav>
        </header>
        <main className="relative min-h-0 flex-1 overflow-y-auto">
          <div className={view === "chat" ? "block h-full" : "hidden"}>
            <ChatView conversationId={conversationId} onConversationCreated={setConversationId} />
          </div>
          <div className={view === "history" ? "block min-h-full" : "hidden"}>
            <div className="nx-assist-enter mx-auto w-full max-w-3xl space-y-2 px-4 py-6 sm:px-6">
              {conversations.isLoading ? <p className="text-sm text-muted-foreground">Carregando…</p>
                : !conversations.data?.length ? (
                  <div className="nx-assist-empty flex flex-col items-center gap-3 px-4 py-12 text-center">
                    <span className="nx-assist-empty-icon grid h-12 w-12 place-items-center rounded-2xl"><History className="h-5 w-5" /></span>
                    <p className="text-sm text-muted-foreground">Nenhuma conversa ainda.</p>
                    <Button size="sm" variant="outline" onClick={() => openChat(null)}>Começar uma conversa</Button>
                  </div>
                ) : conversations.data.map((c: any) => (
                  <div key={c.id} className="nx-assist-card grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-3">
                    <span className="nx-assist-empty-icon grid h-9 w-9 place-items-center rounded-lg"><MessageSquare className="h-4 w-4" /></span>
                    <button type="button" onClick={() => openChat(c.id)} className="min-w-0 py-3 text-left">
                      <div className="truncate text-sm font-medium text-foreground">{c.title || "Conversa"}</div>
                      {(c.updated_at || c.created_at) && <div className="text-xs text-muted-foreground">{new Date(c.updated_at || c.created_at).toLocaleString("pt-BR")}</div>}
                    </button>
                    <Button variant="ghost" size="icon" aria-label="Excluir conversa" title="Excluir conversa" onClick={() => removeConversation(c.id)}>
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                ))}
            </div>
          </div>
          <div className={view === "aulas" ? "block min-h-full" : "hidden"}><AulasWorkspace /></div>
          <div className={view === "tasks" ? "block min-h-full" : "hidden"}><TasksPanel /></div>
          <div className={view === "automations" ? "block min-h-full" : "hidden"}><AutomationsHub /></div>
          <div className={view === "memory" ? "block min-h-full" : "hidden"}><MemoryPanel /></div>
          <div className={view === "activity" ? "block min-h-full" : "hidden"}><ActivityPanel /></div>
        </main>
      </div>
    </div>
  );
}
