import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  MessageSquare, ListTodo, Zap, Brain, Activity, Trash2, GraduationCap, ChevronDown, Settings, LogOut, User, History,
} from "lucide-react";
import { ChatView } from "@/components/assistant/workspace/chat-view";
import { MemoryPanel, ActivityPanel, TasksPanel } from "@/components/assistant/workspace/panels";
import { AutomationsHub } from "@/components/assistant/workspace/automations/hub";
import { listConversations, deleteConversation } from "@/lib/assistant-workspace.functions";
import { toast } from "sonner";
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

const NAV: { id: View; label: string; icon: any }[] = [
  { id: "chat", label: "Conversas", icon: MessageSquare },
  { id: "history", label: "Histórico", icon: History },
  { id: "aulas", label: "Aulas", icon: GraduationCap },
  { id: "automations", label: "Automações", icon: Zap },
  { id: "memory", label: "Memória", icon: Brain },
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

  const [menuOpen, setMenuOpen] = useState(false);
  const active = NAV.find((n) => n.id === view);
  return (
    <div className="relative flex h-dvh min-h-0 flex-col overflow-hidden bg-background">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,hsl(230_90%_45%/0.22),transparent_60%)]" />
      <header className="relative z-30 flex items-center justify-between gap-2 px-4 pb-2 pt-4 sm:px-6">
        <div className="relative">
          <button
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-label="Abrir menu do Assistente"
            className="flex items-center gap-2 rounded-xl px-1 py-1"
          >
            <img src={logoAsset.url} alt="" className="h-9 w-9 object-contain" />
            <span className="bg-gradient-to-r from-violet-400 to-blue-400 bg-clip-text text-xl font-semibold tracking-[0.12em] text-transparent">NEXORA</span>
            <ChevronDown className={`h-4 w-4 text-violet-300 transition ${menuOpen ? "rotate-180" : ""}`} />
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
              <div className="absolute left-0 top-12 z-40 w-64 rounded-2xl border border-violet-400/25 bg-card/85 p-2 shadow-[0_20px_60px_-10px_hsl(240_90%_50%/0.45)] backdrop-blur-xl">
                {NAV.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => { if (n.id === "chat") openChat(null); else setView(n.id); setMenuOpen(false); }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                      view === n.id ? "border border-blue-400/40 bg-gradient-to-r from-blue-600/70 to-violet-600/50 text-foreground" : "text-foreground/85 hover:bg-accent/50"
                    }`}
                  >
                    <n.icon className="h-5 w-5 text-violet-200" /> {n.label}
                  </button>
                ))}
                <Link to="/jarvis" preload="intent" className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-cyan-200 hover:bg-accent/50"><Activity className="h-5 w-5 text-cyan-300" /> Next Sora Talk</Link>
                <div className="my-1 h-px bg-border/50" />
                <Link to="/configuracoes" className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-foreground/85 hover:bg-accent/50"><Settings className="h-5 w-5 text-violet-200" /> Configurações</Link>
                <div className="my-1 h-px bg-border/50" />
                <Link to="/dashboard" className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-foreground/85 hover:bg-accent/50"><LogOut className="h-5 w-5 text-violet-200" /> Sair do assistente</Link>
              </div>
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          <AssistantLevelSelector compact />
          <Link to="/configuracoes" aria-label="Perfil" className="grid h-10 w-10 place-items-center rounded-full border border-violet-400/30 bg-card/60"><User className="h-5 w-5" /></Link>
        </div>
      </header>
      {view !== "chat" && active && <div className="relative z-10 px-6 pb-1 text-xs uppercase tracking-wide text-muted-foreground">{active.label}</div>}
      <main className="relative z-10 min-h-0 flex-1 overflow-y-auto">
        {view === "chat" ? (
          <div className="h-full"><ChatView conversationId={conversationId} onConversationCreated={setConversationId} /></div>
        ) : view === "history" ? (
          <div className="mx-auto w-full max-w-2xl space-y-2 px-4 py-4">
            {conversations.isLoading ? <p className="text-sm text-muted-foreground">Carregando…</p>
              : !conversations.data?.length ? <p className="text-sm text-muted-foreground">Nenhuma conversa ainda.</p>
              : conversations.data.map((c: any) => (
                <div key={c.id} className="flex items-center gap-2 rounded-xl border border-border/50 bg-card/60 px-3 hover:bg-accent/40">
                  <button onClick={() => openChat(c.id)} className="min-w-0 flex-1 py-3 text-left">
                    <div className="truncate text-sm text-foreground">{c.title || "Conversa"}</div>
                    {(c.updated_at || c.created_at) && <div className="text-xs text-muted-foreground">{new Date(c.updated_at || c.created_at).toLocaleString("pt-BR")}</div>}
                  </button>
                  <button aria-label="Excluir conversa" className="p-2" onClick={() => delConv({ data: { id: c.id } }).then(() => { if (conversationId === c.id) setConversationId(null); qc.invalidateQueries({ queryKey: ["assistant-conversations"] }); toast.success("Conversa excluída"); })}>
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </button>
                </div>
              ))}
          </div>
        ) : view === "aulas" ? <AulasWorkspace /> : view === "tasks" ? <TasksPanel /> : view === "automations" ? <AutomationsHub /> : view === "memory" ? <MemoryPanel /> : <ActivityPanel />}
      </main>
    </div>
  );
}
