import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Bot, MessageSquare, ListTodo, Zap, Brain, Activity, Plus, Trash2, Menu, X, ArrowLeft, GraduationCap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChatView } from "@/components/assistant/workspace/chat-view";
import { MemoryPanel, ActivityPanel, TasksPanel } from "@/components/assistant/workspace/panels";
import { AutomationsHub } from "@/components/assistant/workspace/automations/hub";
import { listConversations, deleteConversation } from "@/lib/assistant-workspace.functions";
import { toast } from "sonner";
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

type View = "chat" | "aulas" | "tasks" | "automations" | "memory" | "activity";

const NAV: { id: View; label: string; icon: any }[] = [
  { id: "chat", label: "Conversas", icon: MessageSquare },
  { id: "aulas", label: "Aulas", icon: GraduationCap },
  { id: "tasks", label: "Tarefas", icon: ListTodo },
  { id: "automations", label: "Automações", icon: Zap },
  { id: "memory", label: "Memória", icon: Brain },
  { id: "activity", label: "Atividade", icon: Activity },
];

function AssistentePage() {
  const qc = useQueryClient();
  const [view, setView] = useState<View>("chat");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const convFn = useServerFn(listConversations);
  const delConv = useServerFn(deleteConversation);
  const conversations = useQuery<any[]>({ queryKey: ["assistant-conversations"], queryFn: convFn as any, staleTime: 15_000 });

  const openChat = (id: string | null) => {
    setConversationId(id);
    setView("chat");
    setMobileNav(false);
  };

  return (
    <div className="flex h-dvh min-h-0 overflow-hidden">
      {/* painel lateral */}
      <aside
        className={`${mobileNav ? "fixed inset-y-0 left-0 z-50 w-60 shadow-2xl" : "hidden"} flex-col border-r border-border/50 bg-card/40 backdrop-blur md:relative md:flex md:w-64`}
      >
        <div className="flex items-center gap-2 border-b border-border/40 px-3 py-2.5 md:px-4 md:py-3">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-blue-500">
            <Bot className="h-4 w-4 text-white" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold">Assistente Nexora</div>
            <div className="truncate text-[11px] text-muted-foreground">Entende, planeja e executa</div>
          </div>
          <div className="hidden md:block"><AssistantLevelSelector compact /></div>
          <button className="md:hidden" onClick={() => setMobileNav(false)}><X className="h-4 w-4" /></button>
        </div>

        <div className="p-3">
          <Button className="w-full justify-start gap-2" size="sm" onClick={() => openChat(null)}>
            <Plus className="h-4 w-4" /> Nova conversa
          </Button>
        </div>

        <nav className="space-y-0.5 px-2">
          <Link
            to="/dashboard"
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent/50 hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Voltar ao dashboard
          </Link>
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => { setView(n.id); setMobileNav(false); }}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm transition ${
                view === n.id ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
              }`}
            >
              <n.icon className="h-4 w-4" /> {n.label}
            </button>
          ))}
        </nav>

        <div className="mt-4 min-h-0 flex-1 overflow-y-auto px-2 pb-4">
          <div className="px-3 pb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Recentes</div>
          {!conversations.data?.length ? (
            <p className="px-3 py-2 text-xs text-muted-foreground">Nenhuma conversa ainda.</p>
          ) : (
            conversations.data.map((c: any) => (
              <div
                key={c.id}
                className={`group flex items-center gap-1 rounded-lg px-2 ${conversationId === c.id && view === "chat" ? "bg-accent" : "hover:bg-accent/50"}`}
              >
                <button onClick={() => openChat(c.id)} className="min-w-0 flex-1 truncate py-2 text-left text-xs">
                  {c.title || "Conversa"}
                </button>
                <button
                  className="opacity-0 transition group-hover:opacity-100"
                  onClick={() =>
                    delConv({ data: { id: c.id } }).then(() => {
                      if (conversationId === c.id) setConversationId(null);
                      qc.invalidateQueries({ queryKey: ["assistant-conversations"] });
                      toast.success("Conversa excluída");
                    })
                  }
                >
                  <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* conteúdo */}
      <main className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-border/40 px-4 py-2 md:hidden">
          <Button size="icon" variant="ghost" aria-label="Abrir menu" onClick={() => setMobileNav(true)}><Menu className="h-5 w-5" /></Button>
          <span className="text-sm font-medium">Assistente Nexora</span>
          <div className="ml-auto"><AssistantLevelSelector compact /></div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {view === "chat" ? (
            <div className="h-full">
              <ChatView conversationId={conversationId} onConversationCreated={setConversationId} />
            </div>
          ) : view === "aulas" ? (
            <AulasWorkspace />
          ) : view === "tasks" ? (
            <TasksPanel />
          ) : view === "automations" ? (
            <AutomationsHub />
          ) : view === "memory" ? (
            <MemoryPanel />
          ) : (
            <ActivityPanel />
          )}
        </div>
      </main>
    </div>
  );
}
