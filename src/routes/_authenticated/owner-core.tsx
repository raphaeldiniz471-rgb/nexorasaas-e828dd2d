import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Brain, Activity, BookOpen, Sparkles, Cpu, TrendingUp, ShieldCheck,
  Loader2, Trash2, Plus, Server, Users, LogOut, ArrowLeft,
  ChevronRight, ChevronDown, Plug, Bot, MessageSquare, Contact, Hammer,
  Palette, Database, ScrollText, BarChart3, Lock, Network, HardDriveDownload, Settings2, Menu, X,
  Eye, EyeOff, Copy, KeyRound, Rocket,
} from "lucide-react";
import { ownerCheck } from "@/lib/owner.functions";
import {
  brainOverview, brainMemory, brainRulesList, brainRuleCreate,
  brainRuleToggle, brainRuleDelete, brainAIMonitor, brainAIToggle, brainHistory, brainLiveFlow,
} from "@/lib/nexora-brain.functions";
import { ownerMetrics, ownerSecurityEvents, ownerAdminLog, ownerListAllApiKeys } from "@/lib/owner.functions";
import { ownerChatbotData, ownerMessagesData, ownerCrmData, ownerBackupsData } from "@/lib/owner-tabs.functions";
import { supabase } from "@/integrations/supabase/client";
import { NeuralGraph } from "@/components/owner/neural-graph";
import { RadialBrainMap, NeuralFlowStrip, SubBrainSidePanel } from "@/components/owner/radial-brain-map";
import { SUB_BRAINS, type SubBrain } from "@/lib/sub-brains-catalog";
import { Mensagens } from "@/routes/_authenticated/mensagens";
import { CriativosPage } from "@/components/creative-studio-page";
import { BuilderPage } from "@/routes/_authenticated/ai-builder";
import { OwnerDatabaseBrowser } from "@/components/owner/database-browser";
import { ChatbotConfigPage } from "@/components/owner/chatbot-config";
import { TalkMonitor } from "@/components/owner/talk-monitor";
import { TalkOffice } from "@/components/owner/talk-office";

export const Route = createFileRoute("/_authenticated/owner-core")({
  validateSearch: (search: Record<string, unknown>) => {
    return {
      projectId: (search.projectId as string) || undefined,
    };
  },
  component: OwnerCorePage,
  head: () => ({ meta: [{ title: "Nexora Owner Core — Supervisão" }, { name: "description", content: "Centro exclusivo do proprietário para supervisão e registros reais da Nexora." }, { property: "og:title", content: "Nexora Owner Core — Supervisão" }, { property: "og:description", content: "Supervisão dos módulos e execuções Nexora." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
});

type ViewKey =
  | "brain" | "brain.sub" | "brain.neural" | "brain.config"
  | "apis" | "chatbot" | "messages"
  | "crm" | "crm.templates"
  | "projects" | "creatives"
  | "db.backend"
  | "app.download"
  | "rules.global" | "rules.area"
  | "analytics"
  | "logs.performance" | "talk.monitor" | "talk.office"
  | "security.backups" | "security.global";


type NavChild = { key: ViewKey; label: string; icon: typeof Brain };
type NavNode = { key: ViewKey; label: string; icon: typeof Brain; children?: NavChild[] };

const NAV: NavNode[] = [
  { key: "brain", label: "Cérebro Principal", icon: Brain, children: [
    { key: "brain.sub", label: "Subcérebros", icon: Network },
    { key: "brain.config", label: "Configurações de Cérebros", icon: Settings2 },
    { key: "brain.neural", label: "Conexão Neural", icon: Sparkles },
  ]},
  { key: "apis", label: "APIs", icon: Plug },
  { key: "chatbot", label: "Configuração do Chatbot", icon: Bot },
  { key: "messages", label: "Mensagens", icon: MessageSquare },
  { key: "crm", label: "CRM", icon: Contact, children: [
    { key: "crm.templates", label: "Templates", icon: BookOpen },
  ]},
  { key: "projects", label: "Criador de Projetos", icon: Hammer },
  { key: "creatives", label: "Criador de Criativos", icon: Palette },
  { key: "db.backend", label: "Banco de Dados", icon: Database, children: [
    { key: "db.backend", label: "Back-end", icon: Server },
  ]},
  { key: "rules.global", label: "Regras", icon: BookOpen, children: [
    { key: "rules.global", label: "Regras Globais", icon: ShieldCheck },
    { key: "rules.area", label: "Regras por Área", icon: ScrollText },
  ]},
  { key: "app.download", label: "Baixar App Nexora", icon: HardDriveDownload },

  { key: "analytics", label: "Analytics", icon: BarChart3 },
  { key: "logs.performance", label: "Logs", icon: ScrollText, children: [
    { key: "logs.performance", label: "Performance", icon: TrendingUp },
  ]},
  { key: "talk.office", label: "Nexora Talk · Proprietário", icon: Bot },
  { key: "talk.monitor", label: "Supervisão Talk Core", icon: Activity },
  { key: "security.global", label: "Segurança", icon: Lock, children: [
    { key: "security.backups", label: "Backups", icon: HardDriveDownload },
    { key: "security.global", label: "Configurações Globais", icon: Settings2 },
  ]},
];

function OwnerCorePage() {
  const navigate = useNavigate();
  const { projectId } = Route.useSearch();
  const check = useQuery({ queryKey: ["owner-check"], queryFn: useServerFn(ownerCheck) });

  if (check.isLoading) {
    return (
      <div className="grid place-items-center min-h-dvh bg-[#05070d]">
        <Loader2 className="h-6 w-6 animate-spin text-cyan-400" />
      </div>
    );
  }
  if (!check.data?.isOwner) {
    if (typeof window !== "undefined") navigate({ to: "/dashboard", replace: true });
    return (
      <div className="grid place-items-center min-h-dvh bg-[#05070d] text-slate-200">
        <Card className="p-8 text-center max-w-sm bg-slate-900/80 border-white/5">
          <ShieldCheck className="mx-auto h-10 w-10 text-slate-500" />
          <h1 className="mt-4 font-semibold">Acesso restrito</h1>
          <p className="mt-1 text-sm text-slate-400">Nexora Owner Core é exclusivo do proprietário.</p>
        </Card>
      </div>
    );
  }
  return <OwnerCoreShell projectId={projectId} />;
}

function OwnerCoreShell({ projectId }: { projectId?: string }) {
  const [view, setView] = useState<ViewKey>("brain");
  // App instalado do escritório abre direto em ?view=talk.office.
  useEffect(() => { if (new URLSearchParams(window.location.search).get("view") === "talk.office") setView("talk.office"); }, []);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ brain: true });
  const [navOpen, setNavOpen] = useState(false);
  const navigate = useNavigate();

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const toggleGroup = (k: string) => setExpanded((s) => ({ ...s, [k]: !s[k] }));
  const pickView = (k: ViewKey) => { setView(k); setNavOpen(false); };

  return (
    <div className="min-h-dvh bg-black text-slate-100 relative">
      <div className="pointer-events-none fixed inset-0 opacity-40"
        style={{ backgroundImage: "radial-gradient(ellipse at top, rgba(34,211,238,0.08), transparent 55%), radial-gradient(ellipse at bottom right, rgba(168,85,247,0.06), transparent 55%)" }} />

      {navOpen && (
        <div className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm" onClick={() => setNavOpen(false)} />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-white/5 bg-black/95 backdrop-blur-xl flex flex-col transition-transform duration-200 ${
          navOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="px-4 py-4 border-b border-white/5 flex items-center gap-2.5">
          <div className="relative h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 grid place-items-center ring-1 ring-cyan-400/30">
            <Brain className="h-5 w-5 text-cyan-300" />
          </div>
          <div className="leading-tight flex-1">
            <div className="text-[11px] font-semibold tracking-[0.15em] text-slate-100">NEXORA</div>
            <div className="text-[9px] uppercase tracking-[0.25em] text-cyan-400/60">Owner Core</div>
          </div>
          <button onClick={() => setNavOpen(false)} className="text-slate-500 hover:text-slate-200 p-1 rounded-md hover:bg-white/5">
            <X className="h-4 w-4" />
          </button>
        </div>

        <ScrollArea className="flex-1">
          <nav className="p-2 space-y-0.5">
            {NAV.map((node) => {
              const Icon = node.icon;
              const hasChildren = !!node.children?.length;
              const isOpen = expanded[node.key];
              const active = view === node.key || node.children?.some((c) => c.key === view);
              return (
                <div key={node.key}>
                  <button
                    onClick={() => { if (hasChildren) toggleGroup(node.key); else pickView(node.key); if (hasChildren) setView(node.key); }}
                    className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition ${
                      active ? "bg-white/5 text-cyan-200 ring-1 ring-cyan-400/20" : "text-slate-400 hover:text-slate-100 hover:bg-white/[0.03]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate text-left flex-1">{node.label}</span>
                    {hasChildren && (isOpen ? <ChevronDown className="h-3 w-3 opacity-60" /> : <ChevronRight className="h-3 w-3 opacity-60" />)}
                  </button>
                  {hasChildren && isOpen && (
                    <div className="ml-4 mt-0.5 border-l border-white/5 pl-2 space-y-0.5">
                      {node.children!.map((c) => {
                        const CIcon = c.icon;
                        const cactive = view === c.key;
                        return (
                          <button
                            key={c.label}
                            onClick={() => pickView(c.key)}
                            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] transition ${
                              cactive ? "text-cyan-200 bg-white/5" : "text-slate-500 hover:text-slate-200 hover:bg-white/[0.03]"
                            }`}
                          >
                            <CIcon className="h-3 w-3 shrink-0" />
                            <span className="truncate text-left">{c.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </ScrollArea>

        <div className="p-2 border-t border-white/5 space-y-1">
          <Button 
            variant="ghost" 
            size="sm" 
            className="w-full justify-start text-slate-400 hover:text-slate-100 hover:bg-white/5"
            onClick={() => {
              if (projectId) {
                window.location.href = `/dashboard?projectId=${projectId}`;
              } else {
                window.location.href = "/dashboard";
              }
            }}
          >
            <ArrowLeft className="h-4 w-4 mr-2" /> Voltar ao SaaS
          </Button>
          <Button variant="ghost" size="sm" onClick={signOut} className="w-full justify-start text-slate-400 hover:text-slate-100 hover:bg-white/5">
            <LogOut className="h-4 w-4 mr-2" /> Sair
          </Button>
        </div>
      </aside>

      <div className="min-w-0 relative">
        <header className="sticky top-0 z-20 border-b border-white/5 bg-black/80 backdrop-blur-xl px-4 sm:px-6 py-3 flex items-center gap-3">
          <button
            onClick={() => setNavOpen((v) => !v)}
            className="h-9 w-9 grid place-items-center rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 ring-1 ring-white/10"
            aria-label={navOpen ? "Fechar menu" : "Abrir menu"}
          >
            {navOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          {/* Badge removido conforme solicitação do dono */}
          <div className="ml-auto text-[10px] uppercase tracking-[0.25em] text-slate-500">Centro de Comando</div>
        </header>

        <main className="relative px-4 sm:px-6 py-6 mx-auto max-w-6xl">

          {view === "brain" && <BrainTab />}
          {view === "brain.sub" && <SubBrainsTab />}
          {view === "brain.config" && <BrainConfigTab />}
          {view === "brain.neural" && <NeuralConnectionTab />}
          {view === "apis" && <ApisTab />}
          {view === "chatbot" && <ChatbotConfigPage />}
          {view === "messages" && <Mensagens />}
          {view === "crm" && <CrmTab />}
          {view === "crm.templates" && <CrmTemplatesTab />}
          {view === "projects" && <BuilderPage />}
          {view === "creatives" && <CriativosPage />}
          {view === "db.backend" && <OwnerDatabaseBrowser />}
          {view === "app.download" && <AppDownloadTab />}
          {view === "rules.global" && <KnowledgeTab scope="global" />}
          {view === "rules.area" && <KnowledgeTab scope="area" />}
          {view === "analytics" && <EvolutionTab />}
          {view === "logs.performance" && <LogsTab />}
          {view === "talk.monitor" && <TalkMonitor />}
          {view === "talk.office" && <TalkOffice onExit={() => setView("brain")} />}
          {view === "security.backups" && <BackupsTab />}
          {view === "security.global" && <MasterTab />}
        </main>
      </div>
    </div>
  );
}

function SoonTab({ title, icon: Icon }: { title: string; icon: typeof Brain }) {
  return (
    <Panel title={title} subtitle="Em breve" icon={Icon}>
      <Card className="p-8 bg-black/60 border-white/5 text-center">
        <Icon className="mx-auto h-8 w-8 text-slate-600" />
        <p className="mt-3 text-sm text-slate-400">Módulo em preparação neste centro de comando.</p>
      </Card>
    </Panel>
  );
}

function ExternalTab({ title, to, icon: Icon }: { title: string; to: string; icon: typeof Brain }) {
  return (
    <Panel title={title} icon={Icon}>
      <Card className="p-6 bg-black/60 border-white/5 flex items-center gap-4">
        <Icon className="h-6 w-6 text-cyan-400" />
        <div className="flex-1">
          <div className="text-sm font-medium text-slate-100">{title}</div>
          <div className="text-xs text-slate-500">Abrir ambiente completo do módulo.</div>
        </div>
        <Button asChild size="sm" className="bg-cyan-500 hover:bg-cyan-400 text-slate-950">
          <Link to={to as any}>Abrir</Link>
        </Button>
      </Card>
    </Panel>
  );
}

function SubBrainsTab() {
  const [selected, setSelected] = useState<string | null>(null);
  const live = useQuery({ queryKey: ["brain-live"], queryFn: useServerFn(brainLiveFlow), refetchInterval: 3000 });
  const sub = selected ? SUB_BRAINS.find((s) => s.id === selected) : null;

  if (sub) return <SubBrainDetail sub={sub} live={live.data} onBack={() => setSelected(null)} />;

  return (
    <Panel title="Subcérebros" subtitle="Núcleos ativos da orquestração" icon={Network}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SUB_BRAINS.map((s) => {
          const Icon = s.icon;
          const mod = (live.data?.modules ?? []).find((m: any) => m.name?.toLowerCase().includes(s.id)) as any;
          const ok = !mod || mod?.status === "ok" || mod?.status === "healthy";
          return (
            <button key={s.id} onClick={() => setSelected(s.id)} className="text-left">
              <Card className="p-4 bg-black/60 border-white/5 hover:border-cyan-400/30 transition h-full">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-cyan-400" />
                  <div className="text-sm font-medium text-slate-100 flex-1">{s.name}</div>
                  <span className={`h-2 w-2 rounded-full ${ok ? "bg-emerald-400" : "bg-rose-400"} animate-pulse`} />
                </div>
                <div className="mt-2 text-xs text-slate-400 line-clamp-2">{s.objective}</div>
                <div className="mt-3 flex flex-wrap gap-1">
                  {s.ai.slice(0, 2).map((a) => (
                    <Badge key={a} variant="outline" className="border-white/10 text-slate-400 text-[10px]">{a}</Badge>
                  ))}
                </div>
              </Card>
            </button>
          );
        })}
      </div>
    </Panel>
  );
}

function SubBrainDetail({ sub, live, onBack }: { sub: SubBrain; live: any; onBack: () => void }) {
  const Icon = sub.icon;
  const calls = (live?.calls ?? []) as any[];
  const efficiency = calls.length ? Math.round((calls.filter((c) => c.status === "success" || c.status === "ok").length / calls.length) * 100) : 100;
  return (
    <>
      <div className="mb-4 flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onBack} className="text-slate-400 hover:text-slate-100">
          <ArrowLeft className="h-4 w-4 mr-1" /> Subcérebros
        </Button>
      </div>
      <Panel title={sub.name} subtitle={sub.objective} icon={Icon}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mb-4">
          <Metric label="Eficiência" value={`${efficiency}%`} accent="text-cyan-300" />
          <Metric label="Fluxos ativos" value={sub.flows.length} />
          <Metric label="APIs" value={sub.apis.length} />
          <Metric label="Estado" value="ativo" accent="text-emerald-300" />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <DetailCard title="Responsabilidades" items={sub.responsibilities} />
          <DetailCard title="Fluxos ativos" items={sub.flows} />
          <DetailCard title="Serviços conectados" items={sub.services} />
          <DetailCard title="APIs utilizadas" items={sub.apis} />
          <DetailCard title="IA utilizada" items={sub.ai} />
          <DetailCard title="Módulos" items={sub.modules} />
        </div>
      </Panel>
    </>
  );
}

type BrainConfigOption = { id: string; name: string; objective: string; icon: typeof Brain };
const PRINCIPAL_BRAIN: BrainConfigOption = { id: "principal", name: "Cérebro Principal", objective: "Núcleo Nexora — orquestra subcérebros e aplica regras globais.", icon: Brain };
const ALL_CONFIG_BRAINS: BrainConfigOption[] = [PRINCIPAL_BRAIN, ...SUB_BRAINS.map((b) => ({ id: b.id, name: b.name, objective: b.objective, icon: b.icon }))];

function BrainConfigTab() {
  const qc = useQueryClient();
  const [brainId, setBrainId] = useState<string>("principal");
  const brain = ALL_CONFIG_BRAINS.find((b) => b.id === brainId) ?? PRINCIPAL_BRAIN;
  const category = `brain:${brainId}`;

  const list = useQuery({ queryKey: ["brain-rules"], queryFn: useServerFn(brainRulesList) });
  const createFn = useServerFn(brainRuleCreate);
  const toggleFn = useServerFn(brainRuleToggle);
  const delFn = useServerFn(brainRuleDelete);
  const create = useMutation({ mutationFn: (d: any) => createFn({ data: d }), onSuccess: () => qc.invalidateQueries({ queryKey: ["brain-rules"] }) });
  const toggle = useMutation({ mutationFn: (d: any) => toggleFn({ data: d }), onSuccess: () => qc.invalidateQueries({ queryKey: ["brain-rules"] }) });
  const del = useMutation({ mutationFn: (id: string) => delFn({ data: { id } }), onSuccess: () => qc.invalidateQueries({ queryKey: ["brain-rules"] }) });

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [priority, setPriority] = useState(0);
  const [enforcement, setEnforcement] = useState<"block" | "warn" | "log">("log");
  const [keywordsRaw, setKeywordsRaw] = useState("");
  const rules = (list.data ?? []).filter((r: any) => r.category === category);

  return (
    <Panel title="Configurações de Cérebros" subtitle="Adicione regras, referências e comportamentos aplicados em tempo real" icon={Settings2}>
      <Card className="p-4 bg-black/60 border-white/5 mb-4">
        <div className="flex items-center gap-3 flex-wrap">
          <select
            value={brainId}
            onChange={(e) => setBrainId(e.target.value)}
            className="h-9 rounded-md border border-white/10 bg-black/60 px-2 text-sm text-slate-100 w-full sm:w-auto sm:min-w-[220px]"
          >
            <option value="principal">🧠 Cérebro Principal</option>
            <optgroup label="Subcérebros">
              {SUB_BRAINS.map((b) => (<option key={b.id} value={b.id}>{b.name}</option>))}
            </optgroup>
          </select>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-slate-100 truncate">{brain.name}</div>
            <div className="text-xs text-slate-400 truncate">{brain.objective}</div>
          </div>
          <Badge variant="outline" className="border-cyan-400/30 text-cyan-300">{rules.length} regras</Badge>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Card className="p-4 bg-black/60 border-white/5 space-y-3 h-fit">
          <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-cyan-300" /><h2 className="font-medium text-slate-100">Nova regra para {brain.name}</h2></div>
          <div className="space-y-2">
            <Label className="text-slate-300">Título</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Nunca gerar vídeo sem legenda" className="bg-black border-white/10" />
          </div>
          <div className="space-y-2">
            <Label className="text-slate-300">Instrução / comportamento / referência</Label>
            <Textarea rows={7} value={content} onChange={(e) => setContent(e.target.value)}
              placeholder="Descreva como este cérebro deve se comportar, regras, exemplos, referências…"
              className="bg-black border-white/10" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-2">
              <Label className="text-slate-300">Prioridade</Label>
              <Input type="number" min={0} max={100} value={priority} onChange={(e) => setPriority(Number(e.target.value) || 0)} className="bg-black border-white/10" />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-300">Enforcement</Label>
              <select className="w-full h-9 rounded-md border border-white/10 bg-black px-2 text-sm text-slate-100" value={enforcement} onChange={(e) => setEnforcement(e.target.value as any)}>
                <option value="log">Log</option>
                <option value="warn">Warn</option>
                <option value="block">Bloquear</option>
              </select>
            </div>
          </div>
          <div className="space-y-2">
            <Label className="text-slate-300">Palavras-chave (opcional, separadas por vírgula)</Label>
            <Input value={keywordsRaw} onChange={(e) => setKeywordsRaw(e.target.value)} placeholder="ex: nudez, violência, spam" className="bg-black border-white/10" />
          </div>
          <Button
            className="w-full gap-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950"
            disabled={!title.trim() || !content.trim() || create.isPending}
            onClick={() => create.mutate({
              category, title, content, priority,
              scope: "area", enforcement,
              keywords: keywordsRaw.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 30),
            }, { onSuccess: () => { setTitle(""); setContent(""); setPriority(0); setKeywordsRaw(""); } })}
          >
            {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Salvar e aplicar
          </Button>
        </Card>

        <Card className="p-0 bg-black/60 border-white/5">
          <ScrollArea className="h-[560px]">
            <div className="divide-y divide-white/5">
              {list.isLoading && <div className="p-6"><Loader2 className="h-5 w-5 animate-spin text-cyan-400" /></div>}
              {!list.isLoading && rules.length === 0 && (
                <div className="p-6 text-sm text-slate-400">Nenhuma regra ainda para <strong className="text-slate-100">{brain.name}</strong>. Adicione a primeira ao lado — ela começa a ser aplicada imediatamente.</div>
              )}
              {rules.map((r: any) => (
                <div key={r.id} className="p-3 flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium truncate text-slate-100">{r.title}</span>
                      <Badge variant="outline" className="uppercase text-[10px] border-white/10 text-slate-300">{r.enforcement}</Badge>
                      <span className="text-xs text-slate-500">P{r.priority}</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-400 whitespace-pre-wrap">{r.content}</div>
                    {Array.isArray(r.keywords) && r.keywords.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {r.keywords.map((k: string) => <Badge key={k} variant="secondary" className="text-[10px] bg-white/5 text-slate-300 border-white/10">{k}</Badge>)}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch checked={r.active} onCheckedChange={(v) => toggle.mutate({ id: r.id, active: v })} />
                    <Button variant="ghost" size="icon" onClick={() => del.mutate(r.id)} className="text-slate-400 hover:text-rose-300"><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </Card>
      </div>
    </Panel>
  );
}

function DetailCard({ title, items }: { title: string; items: string[] }) {
  return (
    <Card className="p-4 bg-black/60 border-white/5">
      <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-2">{title}</div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((it) => (
          <Badge key={it} variant="outline" className="border-white/10 text-slate-300 text-[11px]">{it}</Badge>
        ))}
        {items.length === 0 && <span className="text-xs text-slate-600">—</span>}
      </div>
    </Card>
  );
}

function NeuralConnectionTab() {
  const live = useQuery({ queryKey: ["brain-live"], queryFn: useServerFn(brainLiveFlow), refetchInterval: 3000 });
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <Panel title="Conexão Neural" subtitle="Sinapses vivas entre cérebro principal e subcérebros" icon={Sparkles}>
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div>
          <RadialBrainMap live={live.data as any} selectedId={selected} onSelect={setSelected} variant="connections" />
          <NeuralFlowStrip live={live.data as any} />
        </div>
        <SubBrainSidePanel subId={selected} live={live.data as any} />
      </div>
    </Panel>
  );
}

function ConnRow({ label, items, tint }: { label: string; items: string[]; tint: string }) {
  return (
    <div className="flex items-start gap-2 text-[11px]">
      <span className={`shrink-0 w-14 ${tint} font-mono uppercase tracking-wider text-[9px] pt-0.5`}>{label}</span>
      <div className="flex flex-wrap gap-1">
        {items.map((it) => <span key={it} className="text-slate-400">· {it}</span>)}
        {items.length === 0 && <span className="text-slate-600">—</span>}
      </div>
    </div>
  );
}


function LogsTab() {
  const adminLog = useQuery({ queryKey: ["owner-admin-log"], queryFn: useServerFn(ownerAdminLog) });
  const overview = useQuery({ queryKey: ["brain-overview"], queryFn: useServerFn(brainOverview) });
  return (
    <>
      <Panel title="Performance" subtitle="Métricas do sistema" icon={TrendingUp}>
        {overview.isLoading ? <Loader2 className="h-5 w-5 animate-spin text-cyan-400" /> : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Latência" value={`${overview.data?.avgLatency ?? 0}ms`} />
            <Metric label="Saúde" value={`${overview.data?.health ?? 0}%`} accent="text-cyan-300" />
            <Metric label="Chamadas 24h" value={overview.data?.calls24h ?? 0} />
            <Metric label="Jobs ativos" value={overview.data?.jobsProcessing ?? 0} />
          </div>
        )}
      </Panel>
      <Panel title="Logs Administrativos" icon={ScrollText}>
        <Card className="p-0 bg-black/60 border-white/5">
          <ScrollArea className="h-[400px]">
            <div className="divide-y divide-white/5">
              {adminLog.isLoading && <div className="p-6"><Loader2 className="h-5 w-5 animate-spin text-cyan-400" /></div>}
              {adminLog.data?.length === 0 && <div className="p-6 text-sm text-slate-500">Sem ações registradas.</div>}
              {adminLog.data?.map((r: any) => (
                <div key={r.id} className="p-3 flex items-center gap-2">
                  <Badge variant="outline" className="border-white/10 text-slate-300">{r.action}</Badge>
                  <span className="text-xs text-slate-400">{r.reason ?? "—"}</span>
                  <span className="ml-auto text-xs text-slate-500">{new Date(r.created_at).toLocaleString("pt-BR")}</span>
                </div>
              ))}
            </div>
          </ScrollArea>
        </Card>
      </Panel>
    </>
  );
}

function Panel({ title, subtitle, children, icon: Icon, right }: { title: string; subtitle?: string; children: React.ReactNode; icon?: typeof Brain; right?: React.ReactNode }) {
  return (
    <section className="mb-6">
      <header className="mb-3 flex items-center gap-2">
        {Icon && <Icon className="h-4 w-4 text-cyan-400" />}
        <h2 className="text-sm font-semibold tracking-wide text-slate-100">{title}</h2>
        {subtitle && <span className="text-xs text-slate-500">— {subtitle}</span>}
        {right && <div className="ml-auto">{right}</div>}
      </header>
      {children}
    </section>
  );
}

function Metric({ label, value, hint, accent }: { label: string; value: string | number; hint?: string; accent?: string }) {
  return (
    <Card className="p-4 bg-black/60 border-white/5 backdrop-blur">
      <div className="text-[10px] uppercase tracking-widest text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${accent ?? "text-slate-100"}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </Card>
  );
}

function BrainTab() {
  const overview = useQuery({
    queryKey: ["brain-overview"], queryFn: useServerFn(brainOverview), refetchInterval: 5000,
  });
  const memory = useQuery({ queryKey: ["brain-memory"], queryFn: useServerFn(brainMemory) });
  const live = useQuery({
    queryKey: ["brain-live"], queryFn: useServerFn(brainLiveFlow), refetchInterval: 3000,
  });
  const [selected, setSelected] = useState<string | null>(null);

  const liveBadge = (
    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-emerald-400/80">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" /> tempo real
    </span>
  );

  return (
    <>
      <Panel title="Cérebro Principal da Nexora" subtitle="Orquestrando todos os subcérebros e sistemas" icon={Sparkles} right={liveBadge}>
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="min-h-[560px]">
            <RadialBrainMap live={live.data as any} selectedId={selected} onSelect={setSelected} />
            <NeuralFlowStrip live={live.data as any} />
          </div>
          <SubBrainSidePanel subId={selected} live={live.data as any} />
        </div>
      </Panel>

      <Panel title="Estado da Inteligência" subtitle="Visão em tempo real" icon={Brain} right={liveBadge}>
        {overview.isLoading ? (
          <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Saúde IA (24h)" value={`${overview.data?.health ?? 0}%`} hint={`${overview.data?.calls24h ?? 0} chamadas`} accent="text-cyan-300" />
            <Metric label="Aprendizados" value={overview.data?.learnings ?? 0} hint={`peso médio ${overview.data?.avgWeight ?? 0}`} />
            <Metric label="Regras ativas" value={`${overview.data?.activeRules ?? 0}/${overview.data?.totalRules ?? 0}`} />
            <Metric label="Latência média" value={`${overview.data?.avgLatency ?? 0}ms`} />
          </div>
        )}
      </Panel>

      <Panel title="Memória Acumulada" subtitle="Padrões aprendidos" icon={BookOpen}>
        <Card className="p-0 bg-black/60 border-white/5">
          <ScrollArea className="h-[180px]">
            <div className="divide-y divide-white/5">
              {memory.isLoading && <div className="p-4"><Loader2 className="h-4 w-4 animate-spin text-cyan-400" /></div>}
              {memory.data?.length === 0 && <div className="p-4 text-xs text-slate-500">Sem aprendizados ainda.</div>}
              {memory.data?.map((r: any) => (
                <div key={r.id} className="p-2 flex items-start gap-2">
                  <Badge variant="outline" className="mt-0.5 shrink-0 border-white/10 text-slate-300 text-[10px]">{r.category}</Badge>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium truncate text-slate-100">{r.pattern}</div>
                    <div className="mt-0.5 text-[10px] text-slate-500">
                      {r.kind ?? "—"} · ✓ {r.success_count} · ✗ {r.fail_count} · peso {Number(r.weight).toFixed(2)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </Card>
      </Panel>

    </>
  );
}


function SystemTab() {
  const overview = useQuery({ queryKey: ["brain-overview"], queryFn: useServerFn(brainOverview) });
  if (overview.isLoading) return <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />;
  const d = overview.data!;
  return (
    <Panel title="Sistema Central" subtitle="Infraestrutura e performance" icon={Server}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Módulos OK" value={`${d.modulesOk}/${d.modules}`} accent="text-emerald-300" />
        <Metric label="Jobs ativos" value={d.jobsProcessing} hint={`${d.jobs} no total`} />
        <Metric label="Chamadas 24h" value={d.calls24h} />
        <Metric label="Custo 24h" value={`${d.cost24h} créd.`} />
        <Metric label="Sucessos totais" value={d.totalSuccess} accent="text-emerald-300" />
        <Metric label="Falhas totais" value={d.totalFail} accent="text-rose-300" />
        <Metric label="Latência" value={`${d.avgLatency}ms`} />
        <Metric label="Saúde" value={`${d.health}%`} accent="text-cyan-300" />
      </div>
    </Panel>
  );
}

function AITab() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["brain-ai"], queryFn: useServerFn(brainAIMonitor) });
  const toggleFn = useServerFn(brainAIToggle);
  const toggle = useMutation({
    mutationFn: (d: any) => toggleFn({ data: d }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["brain-ai"] }),
  });
  if (q.isLoading) return <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />;
  const { toggles, stats } = q.data!;
  const statByProv: Record<string, any> = Object.fromEntries(stats.map((s: any) => [s.provider, s]));
  return (
    <Panel title="Inteligências Conectadas" subtitle="OpenAI, Anthropic e outros modelos" icon={Cpu}>
      <div className="grid gap-3 sm:grid-cols-2">
        {toggles.map((t: any) => {
          const s = statByProv[t.provider] ?? { calls: 0, fails: 0, avgLatency: 0, cost: 0 };
          return (
            <Card key={t.provider} className="p-4 bg-black/60 border-white/5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium capitalize text-slate-100">{t.provider}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {s.calls} chamadas · {s.fails} falhas · {s.avgLatency}ms · {s.cost} créd.
                  </div>
                </div>
                <Switch checked={t.enabled} onCheckedChange={(v) => toggle.mutate({ provider: t.provider, enabled: v })} />
              </div>
            </Card>
          );
        })}
        {toggles.length === 0 && <div className="text-sm text-slate-500">Nenhuma inteligência registrada.</div>}
      </div>
    </Panel>
  );
}

function SecretCell({ value }: { value: string | null | undefined }) {
  const [show, setShow] = useState(false);
  if (!value) return <span className="text-slate-600 text-xs">—</span>;
  const masked = value.length <= 8 ? "•".repeat(value.length) : value.slice(0, 3) + "•".repeat(Math.max(6, value.length - 7)) + value.slice(-4);
  return (
    <div className="flex items-center gap-2 min-w-0">
      <code className="text-xs text-cyan-200 font-mono truncate max-w-[60vw] sm:max-w-[420px]">{show ? value : masked}</code>
      <button onClick={() => setShow((s) => !s)} className="text-slate-400 hover:text-cyan-300 shrink-0" title={show ? "Ocultar" : "Mostrar"}>
        {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
      </button>
      <button onClick={() => { navigator.clipboard?.writeText(value); }} className="text-slate-400 hover:text-cyan-300 shrink-0" title="Copiar">
        <Copy className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function ApisTab() {
  const q = useQuery({ queryKey: ["owner-all-api-keys"], queryFn: useServerFn(ownerListAllApiKeys) });
  const [filter, setFilter] = useState("");
  if (q.isLoading) return <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />;
  if (q.error) return <div className="text-sm text-rose-400">Erro ao carregar chaves: {(q.error as Error).message}</div>;
  const { apiKeys, gateways } = q.data!;
  const f = filter.trim().toLowerCase();
  const keys = apiKeys.filter((k) => !f || k.provider.toLowerCase().includes(f) || (k.user_email ?? "").toLowerCase().includes(f) || (k.label ?? "").toLowerCase().includes(f));
  const gws = gateways.filter((g) => !f || g.provider.toLowerCase().includes(f) || (g.user_email ?? "").toLowerCase().includes(f));

  return (
    <div className="space-y-6">
      <Panel title="APIs & Chaves de Todos os Usuários" subtitle="Somente o dono vê os valores brutos (tokens, secrets)" icon={KeyRound}>
        <div className="flex items-center gap-2 mb-4">
          <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrar por provedor, email ou label…" className="bg-black border-white/5 max-w-md" />
          <Badge variant="outline" className="border-white/10">{keys.length} chaves · {gws.length} gateways</Badge>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-medium text-slate-200 flex items-center gap-2"><Plug className="h-4 w-4 text-cyan-400" /> Chaves de API (user_api_keys)</h3>
          {keys.length === 0 && <div className="text-xs text-slate-500">Nenhuma chave cadastrada.</div>}
          {keys.map((k) => (
            <Card key={k.id} className="p-3 bg-black/60 border-white/5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="font-medium capitalize text-slate-100">{k.provider}</span>
                  {k.label && <Badge variant="outline" className="border-white/10 text-[10px]">{k.label}</Badge>}
                  <Badge variant="outline" className={`border-white/10 text-[10px] ${k.status === "ok" ? "text-emerald-300" : k.status === "fail" ? "text-rose-300" : "text-slate-400"}`}>{k.status}</Badge>
                </div>
                <div className="text-[11px] text-slate-500">{k.user_email ?? k.user_id}</div>
              </div>
              <div className="grid gap-1.5">
                {Object.entries(k.fields).length === 0 && <span className="text-[11px] text-slate-600">sem campos</span>}
                {Object.entries(k.fields).map(([field, val]) => (
                  <div key={field} className="grid grid-cols-[140px_1fr] items-center gap-2">
                    <span className="text-[11px] uppercase tracking-wider text-slate-500">{field}</span>
                    <SecretCell value={String(val ?? "")} />
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>

        <div className="space-y-3 mt-6">
          <h3 className="text-sm font-medium text-slate-200 flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-cyan-400" /> Gateways de Pagamento</h3>
          {gws.length === 0 && <div className="text-xs text-slate-500">Nenhum gateway conectado.</div>}
          {gws.map((g) => (
            <Card key={g.id} className="p-3 bg-black/60 border-white/5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="font-medium capitalize text-slate-100">{g.provider}</span>
                  <Badge variant="outline" className="border-white/10 text-[10px]">{g.environment}</Badge>
                  <Badge variant="outline" className={`border-white/10 text-[10px] ${g.status === "connected" ? "text-emerald-300" : "text-slate-400"}`}>{g.status}</Badge>
                </div>
                <div className="text-[11px] text-slate-500">{g.user_email ?? g.user_id}</div>
              </div>
              <div className="grid gap-1.5">
                <div className="grid grid-cols-[140px_1fr] items-center gap-2"><span className="text-[11px] uppercase tracking-wider text-slate-500">access_token</span><SecretCell value={g.access_token} /></div>
                <div className="grid grid-cols-[140px_1fr] items-center gap-2"><span className="text-[11px] uppercase tracking-wider text-slate-500">public_key</span><SecretCell value={g.public_key} /></div>
                <div className="grid grid-cols-[140px_1fr] items-center gap-2"><span className="text-[11px] uppercase tracking-wider text-slate-500">webhook_secret</span><SecretCell value={g.webhook_secret} /></div>
                <div className="grid grid-cols-[140px_1fr] items-center gap-2"><span className="text-[11px] uppercase tracking-wider text-slate-500">webhook_url</span><SecretCell value={g.webhook_url} /></div>
              </div>
            </Card>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function KnowledgeTab({ scope }: { scope: "global" | "area" }) {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["brain-rules"], queryFn: useServerFn(brainRulesList) });
  const createFn = useServerFn(brainRuleCreate);
  const toggleFn = useServerFn(brainRuleToggle);
  const delFn = useServerFn(brainRuleDelete);
  const create = useMutation({ mutationFn: (d: any) => createFn({ data: d }), onSuccess: () => qc.invalidateQueries({ queryKey: ["brain-rules"] }) });
  const toggle = useMutation({ mutationFn: (d: any) => toggleFn({ data: d }), onSuccess: () => qc.invalidateQueries({ queryKey: ["brain-rules"] }) });
  const del = useMutation({ mutationFn: (id: string) => delFn({ data: { id } }), onSuccess: () => qc.invalidateQueries({ queryKey: ["brain-rules"] }) });

  const [category, setCategory] = useState(scope === "global" ? "geral" : "landing");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [priority, setPriority] = useState(0);
  const [enforcement, setEnforcement] = useState<"block" | "warn" | "log">("block");
  const [keywordsRaw, setKeywordsRaw] = useState("");

  const rows = (list.data ?? []).filter((r: any) =>
    scope === "global" ? r.scope === "global" : r.scope && r.scope !== "global"
  );

  const panelTitle = scope === "global" ? "Regras Globais" : "Regras por Área";
  const panelSubtitle = scope === "global"
    ? "Aplicadas a toda a plataforma — bloqueiam ações em qualquer módulo"
    : "Aplicadas apenas à categoria informada (landing, sales, chatbot, criativos…)";

  return (
    <Panel title={panelTitle} subtitle={panelSubtitle} icon={scope === "global" ? ShieldCheck : ScrollText}>
      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Card className="p-4 space-y-3 h-fit bg-black/60 border-white/5">
          <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-cyan-400" /><h3 className="font-medium text-slate-100">Nova diretriz</h3></div>
          <div className="space-y-2"><Label className="text-slate-300">{scope === "global" ? "Categoria (rótulo)" : "Área / Categoria"}</Label>
            <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder={scope === "global" ? "geral, marca, compliance…" : "landing, sales, chatbot, criativos…"} className="bg-black border-white/5" /></div>
          <div className="space-y-2"><Label className="text-slate-300">Título</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} className="bg-black border-white/5" /></div>
          <div className="space-y-2"><Label className="text-slate-300">Regra</Label>
            <Textarea rows={4} value={content} onChange={(e) => setContent(e.target.value)} className="bg-black border-white/5" /></div>
          <div className="space-y-2">
            <Label className="text-slate-300">Palavras-chave bloqueadas (separadas por vírgula)</Label>
            <Input value={keywordsRaw} onChange={(e) => setKeywordsRaw(e.target.value)} placeholder="ex: cassino, apostas, nudez" className="bg-black border-white/5" />
            <p className="text-[10px] text-slate-500">A regra é acionada quando qualquer palavra aparecer no input da IA/subcérebro.</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-2"><Label className="text-slate-300">Prioridade</Label>
              <Input type="number" min={0} max={100} value={priority} onChange={(e) => setPriority(Number(e.target.value) || 0)} className="bg-black border-white/5" /></div>
            <div className="space-y-2"><Label className="text-slate-300">Enforcement</Label>
              <select value={enforcement} onChange={(e) => setEnforcement(e.target.value as any)} className="w-full bg-black border border-white/5 rounded-md h-9 px-2 text-sm text-slate-100">
                <option value="block">Bloquear</option>
                <option value="warn">Avisar</option>
                <option value="log">Registrar</option>
              </select>
            </div>
          </div>
          <Button
            className="w-full gap-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950"
            disabled={!title.trim() || !content.trim() || create.isPending}
            onClick={() => {
              const kws = keywordsRaw.split(",").map((s) => s.trim()).filter(Boolean);
              create.mutate(
                { category, title, content, priority, scope, enforcement, keywords: kws },
                { onSuccess: () => { setTitle(""); setContent(""); setPriority(0); setKeywordsRaw(""); } }
              );
            }}
          >
            {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Adicionar regra
          </Button>
        </Card>

        <Card className="p-0 bg-black/60 border-white/5">
          <ScrollArea className="h-[520px]">
            <div className="divide-y divide-white/5">
              {list.isLoading && <div className="p-6"><Loader2 className="h-5 w-5 animate-spin text-cyan-400" /></div>}
              {!list.isLoading && rows.length === 0 && <div className="p-6 text-sm text-slate-500">Nenhuma regra cadastrada nesta visão.</div>}
              {rows.map((r: any) => (
                <div key={r.id} className="p-3 flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="border-white/10 text-slate-300">{r.category}</Badge>
                      <Badge variant="outline" className={
                        r.enforcement === "block" ? "border-red-500/40 text-red-300"
                          : r.enforcement === "warn" ? "border-amber-500/40 text-amber-300"
                          : "border-slate-500/40 text-slate-400"
                      }>{r.enforcement ?? "block"}</Badge>
                      <span className="text-sm font-medium truncate text-slate-100">{r.title}</span>
                      <span className="text-xs text-slate-500">P{r.priority}</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-400 whitespace-pre-wrap">{r.content}</div>
                    {Array.isArray(r.keywords) && r.keywords.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {r.keywords.map((k: string) => (
                          <span key={k} className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-slate-400 border border-white/5">{k}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch checked={r.active} onCheckedChange={(v) => toggle.mutate({ id: r.id, active: v })} />
                    <Button variant="ghost" size="icon" onClick={() => del.mutate(r.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </Card>
      </div>
    </Panel>
  );
}


function EvolutionTab() {
  const metrics = useQuery({ queryKey: ["owner-metrics"], queryFn: useServerFn(ownerMetrics) });
  const history = useQuery({ queryKey: ["brain-history"], queryFn: useServerFn(brainHistory) });

  return (
    <>
      <Panel title="Crescimento da Plataforma" subtitle="Usuários, projetos e receita" icon={TrendingUp}>
        {metrics.isLoading ? (
          <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Usuários totais" value={metrics.data?.total ?? 0} accent="text-cyan-300" />
            <Metric label="Ativos hoje" value={metrics.data?.activeToday ?? 0} />
            <Metric label="Novos hoje" value={metrics.data?.newToday ?? 0} accent="text-emerald-300" />
            <Metric label="Novos (7d)" value={metrics.data?.newWeek ?? 0} />
            <Metric label="Novos (30d)" value={metrics.data?.newMonth ?? 0} />
            <Metric label="Plano Pro" value={metrics.data?.pro ?? 0} accent="text-violet-300" />
            <Metric label="Plano Free" value={metrics.data?.free ?? 0} />
            <Metric label="Receita 30d" value={`R$ ${(metrics.data?.monthlyRevenue ?? 0).toFixed(2)}`} accent="text-emerald-300" />
          </div>
        )}
      </Panel>

      <Panel title="Linha do Tempo da Nexora" subtitle="O que a IA aprendeu e mudou" icon={Sparkles}>
        <Card className="p-0 bg-black/60 border-white/5">
          <ScrollArea className="h-[420px]">
            <div className="divide-y divide-white/5">
              {history.isLoading && <div className="p-6"><Loader2 className="h-5 w-5 animate-spin text-cyan-400" /></div>}
              {history.data?.length === 0 && <div className="p-6 text-sm text-slate-500">Sem eventos registrados.</div>}
              {history.data?.map((r: any) => (
                <div key={r.id} className="p-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="border-white/10 text-slate-300">{r.event}</Badge>
                    <span className="text-sm font-medium text-slate-100">{r.title}</span>
                    <span className="ml-auto text-xs text-slate-500">{new Date(r.created_at).toLocaleString("pt-BR")}</span>
                  </div>
                  {r.description && <div className="mt-1 text-xs text-slate-400 whitespace-pre-wrap">{r.description}</div>}
                </div>
              ))}
            </div>
          </ScrollArea>
        </Card>
      </Panel>
    </>
  );
}

function MasterTab() {
  const security = useQuery({ queryKey: ["owner-security"], queryFn: useServerFn(ownerSecurityEvents) });
  const adminLog = useQuery({ queryKey: ["owner-admin-log"], queryFn: useServerFn(ownerAdminLog) });

  return (
    <>
      <Panel title="Controle Master" subtitle="Gestão exclusiva do dono" icon={ShieldCheck}>
        <div className="grid gap-3 sm:grid-cols-3">
          <Card className="p-4 bg-black/60 border-white/5">
            <Users className="h-5 w-5 text-cyan-400 mb-2" />
            <div className="text-sm font-medium text-slate-100">Usuários & Permissões</div>
            <p className="mt-1 text-xs text-slate-500">Gerencie planos, roles e créditos.</p>
            <Button asChild size="sm" className="mt-3 w-full bg-cyan-500 hover:bg-cyan-400 text-slate-950">
              <Link to="/owner" search={{}}>Abrir painel</Link>
            </Button>
          </Card>
          <Card className="p-4 bg-black/60 border-white/5">
            <Activity className="h-5 w-5 text-emerald-400 mb-2" />
            <div className="text-sm font-medium text-slate-100">Saúde da Nexora</div>
            <p className="mt-1 text-xs text-slate-500">Monitoramento profundo do sistema.</p>
            <Button asChild size="sm" variant="outline" className="mt-3 w-full border-white/10 text-slate-200">
              <Link to="/saude-nexora">Abrir diagnóstico</Link>
            </Button>
          </Card>
          <Card className="p-4 bg-black/60 border-white/5">
            <ShieldCheck className="h-5 w-5 text-amber-400 mb-2" />
            <div className="text-sm font-medium text-slate-100">Logs de Segurança</div>
            <p className="mt-1 text-xs text-slate-500">{security.data?.length ?? 0} eventos recentes.</p>
          </Card>
        </div>
      </Panel>

      <Panel title="Ações Administrativas" subtitle="Últimas operações">
        <Card className="p-0 bg-black/60 border-white/5">
          <ScrollArea className="h-[300px]">
            <div className="divide-y divide-white/5">
              {adminLog.isLoading && <div className="p-6"><Loader2 className="h-5 w-5 animate-spin text-cyan-400" /></div>}
              {adminLog.data?.length === 0 && <div className="p-6 text-sm text-slate-500">Sem ações registradas.</div>}
              {adminLog.data?.map((r: any) => (
                <div key={r.id} className="p-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="border-white/10 text-slate-300">{r.action}</Badge>
                    <span className="text-xs text-slate-400">{r.reason ?? "—"}</span>
                    <span className="ml-auto text-xs text-slate-500">{new Date(r.created_at).toLocaleString("pt-BR")}</span>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </Card>
      </Panel>

      <Panel title="Eventos de Segurança" subtitle="Auditoria crítica">
        <Card className="p-0 bg-black/60 border-white/5">
          <ScrollArea className="h-[300px]">
            <div className="divide-y divide-white/5">
              {security.isLoading && <div className="p-6"><Loader2 className="h-5 w-5 animate-spin text-cyan-400" /></div>}
              {security.data?.length === 0 && <div className="p-6 text-sm text-slate-500">Nenhum evento.</div>}
              {security.data?.map((r: any) => (
                <div key={r.id} className="p-3">
                  <div className="flex items-center gap-2">
                    <Badge className={`${r.severity === "critical" ? "bg-rose-500/15 text-rose-300 border-rose-500/30" : r.severity === "warn" ? "bg-amber-500/15 text-amber-300 border-amber-500/30" : "bg-slate-500/15 text-slate-300 border-slate-500/30"}`}>{r.severity}</Badge>
                    <span className="text-sm font-medium text-slate-100">{r.event}</span>
                    <span className="ml-auto text-xs text-slate-500">{new Date(r.created_at).toLocaleString("pt-BR")}</span>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </Card>
      </Panel>
    </>
  );
}

function ChatbotTab() {
  const q = useQuery({ queryKey: ["owner-chatbot"], queryFn: useServerFn(ownerChatbotData), refetchInterval: 10000 });
  if (q.isLoading || !q.data) return <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />;
  const d = q.data;
  return (
    <>
      <Panel title="Configuração do Chatbot" subtitle="WhatsApp e provedores conectados" icon={Bot}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric label="Configurações" value={`${d.activeConfigs}/${d.totalConfigs}`} accent="text-cyan-300" />
          <Metric label="Templates ativos" value={`${d.activeTemplates}/${d.templates.length}`} />
          <Metric label="Fila pendente" value={d.queuePending} hint={`${d.queueTotal} totais`} />
          <Metric label="Mensagens 7d" value={d.messages7d} accent="text-emerald-300" />
          <Metric label="Enviadas" value={d.msgSent} />
          <Metric label="Recebidas" value={d.msgReceived} />
          <Metric label="Falhas" value={d.msgFailed} accent="text-rose-300" />
          <Metric label="Provedores" value={Object.keys(d.providers).length} />
        </div>
      </Panel>
      <Panel title="Provedores conectados" icon={Plug}>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(d.providers).map(([p, n]) => (
            <Card key={p} className="p-3 bg-black/60 border-white/5 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-sm capitalize text-slate-100 flex-1">{p}</span>
              <Badge variant="outline" className="border-white/10 text-slate-300">{n as number}</Badge>
            </Card>
          ))}
          {Object.keys(d.providers).length === 0 && <div className="text-sm text-slate-500">Nenhum provedor.</div>}
        </div>
      </Panel>
      {d.lastErrors.length > 0 && (
        <Panel title="Erros recentes" icon={ScrollText}>
          <Card className="p-0 bg-black/60 border-white/5">
            <div className="divide-y divide-white/5">
              {d.lastErrors.map((e: any, i: number) => (
                <div key={i} className="p-3 text-xs">
                  <div className="flex items-center gap-2">
                    <Badge className="bg-rose-500/15 text-rose-300 border-rose-500/30">{e.provider}</Badge>
                    <span className="ml-auto text-slate-500">{new Date(e.at).toLocaleString("pt-BR")}</span>
                  </div>
                  <div className="mt-1 text-slate-400">{e.error}</div>
                </div>
              ))}
            </div>
          </Card>
        </Panel>
      )}
    </>
  );
}

function MessagesTab() {
  const q = useQuery({ queryKey: ["owner-messages"], queryFn: useServerFn(ownerMessagesData), refetchInterval: 5000 });
  if (q.isLoading || !q.data) return <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />;
  const d = q.data;
  return (
    <>
      <Panel title="Mensagens" subtitle="Conversas nx e suporte" icon={MessageSquare}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric label="Conversas" value={d.totalConversations} accent="text-cyan-300" />
          <Metric label="Abertas" value={d.open} />
          <Metric label="Em andamento" value={d.inProgress} />
          <Metric label="Resolvidas" value={d.resolved} accent="text-emerald-300" />
          <Metric label="Não lidas (admin)" value={d.unreadAdmin} accent="text-amber-300" />
          <Metric label="Com IA ativa" value={d.aiEnabled} accent="text-violet-300" />
        </div>
      </Panel>
      <Panel title="Conversas recentes" icon={MessageSquare}>
        <Card className="p-0 bg-black/60 border-white/5">
          <ScrollArea className="h-[360px]">
            <div className="divide-y divide-white/5">
              {d.conversations.length === 0 && <div className="p-6 text-sm text-slate-500">Sem conversas.</div>}
              {d.conversations.map((c: any) => (
                <div key={c.id} className="p-3 flex items-start gap-2">
                  <Badge variant="outline" className="border-white/10 text-slate-300 shrink-0">{c.status}</Badge>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-slate-300 truncate">{c.last_message_preview ?? "—"}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {new Date(c.last_message_at).toLocaleString("pt-BR")} · admin: {c.unread_for_admin} · user: {c.unread_for_user}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </Card>
      </Panel>
      <Panel title="Últimas mensagens" icon={ScrollText}>
        <Card className="p-0 bg-black/60 border-white/5">
          <ScrollArea className="h-[280px]">
            <div className="divide-y divide-white/5">
              {d.recentMessages.length === 0 && <div className="p-6 text-sm text-slate-500">Sem mensagens.</div>}
              {d.recentMessages.map((m: any) => (
                <div key={m.id} className="p-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="border-white/10 text-slate-300">{m.sender_role}</Badge>
                    <span className="text-xs text-slate-300 truncate flex-1">{m.body ?? m.attachment_name ?? "[anexo]"}</span>
                    <span className="text-[10px] text-slate-500">{new Date(m.created_at).toLocaleTimeString("pt-BR")}</span>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </Card>
      </Panel>
    </>
  );
}

function CrmTab() {
  const q = useQuery({ queryKey: ["owner-crm"], queryFn: useServerFn(ownerCrmData), refetchInterval: 10000 });
  if (q.isLoading || !q.data) return <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />;
  const d = q.data;
  return (
    <>
      <Panel title="CRM" subtitle="Clientes, projetos e pagamentos" icon={Contact}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric label="Clientes" value={d.totalClients} accent="text-cyan-300" />
          <Metric label="Leads" value={d.leads} />
          <Metric label="Ativos" value={d.active} accent="text-emerald-300" />
          <Metric label="Projetos" value={d.totalProjects} />
          <Metric label="Projetos abertos" value={d.projectsOpen} accent="text-amber-300" />
          <Metric label="Pagamentos" value={d.totalPayments} />
          <Metric label="Recebido" value={`R$ ${d.paidTotal.toFixed(2)}`} accent="text-emerald-300" />
          <Metric label="A receber" value={`R$ ${(d.dueTotal - d.paidTotal).toFixed(2)}`} accent="text-violet-300" />
        </div>
      </Panel>
      <Panel title="Clientes recentes" icon={Users}>
        <Card className="p-0 bg-black/60 border-white/5">
          <div className="divide-y divide-white/5">
            {d.recentClients.length === 0 && <div className="p-6 text-sm text-slate-500">Sem clientes.</div>}
            {d.recentClients.map((c: any) => (
              <div key={c.id} className="p-3 flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-slate-100 truncate">{c.full_name}</div>
                  <div className="text-xs text-slate-500">{c.company ?? "—"}</div>
                </div>
                <Badge variant="outline" className="border-white/10 text-slate-300">{c.status}</Badge>
                <span className="text-[10px] text-slate-500">{new Date(c.last_activity_at).toLocaleDateString("pt-BR")}</span>
              </div>
            ))}
          </div>
        </Card>
      </Panel>
      <Panel title="Atividades recentes" icon={Activity}>
        <Card className="p-0 bg-black/60 border-white/5">
          <ScrollArea className="h-[280px]">
            <div className="divide-y divide-white/5">
              {d.recentActivities.length === 0 && <div className="p-6 text-sm text-slate-500">Sem atividades.</div>}
              {d.recentActivities.map((a: any) => (
                <div key={a.id} className="p-3 flex items-center gap-2">
                  <Badge variant="outline" className="border-white/10 text-slate-300">{a.type}</Badge>
                  <span className="text-xs text-slate-300 flex-1 truncate">{a.title}</span>
                  <span className="text-[10px] text-slate-500">{new Date(a.created_at).toLocaleString("pt-BR")}</span>
                </div>
              ))}
            </div>
          </ScrollArea>
        </Card>
      </Panel>
    </>
  );
}

function CrmTemplatesTab() {
  const q = useQuery({ queryKey: ["owner-chatbot"], queryFn: useServerFn(ownerChatbotData) });
  if (q.isLoading || !q.data) return <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />;
  return (
    <Panel title="CRM · Templates" subtitle="Templates de WhatsApp da base" icon={BookOpen}>
      <Card className="p-0 bg-black/60 border-white/5">
        <ScrollArea className="h-[520px]">
          <div className="divide-y divide-white/5">
            {q.data.templates.length === 0 && <div className="p-6 text-sm text-slate-500">Nenhum template.</div>}
            {q.data.templates.map((t: any) => (
              <div key={t.id} className="p-3 flex items-center gap-2">
                <Badge variant="outline" className="border-white/10 text-slate-300">{t.category}</Badge>
                <span className="text-sm text-slate-100 flex-1 truncate">{t.name}</span>
                <span className={`h-1.5 w-1.5 rounded-full ${t.is_active ? "bg-emerald-400" : "bg-slate-600"}`} />
                <span className="text-[10px] text-slate-500">{new Date(t.updated_at).toLocaleDateString("pt-BR")}</span>
              </div>
            ))}
          </div>
        </ScrollArea>
      </Card>
    </Panel>
  );
}

function BackupsTab() {
  const q = useQuery({ queryKey: ["owner-backups"], queryFn: useServerFn(ownerBackupsData), refetchInterval: 15000 });
  if (q.isLoading || !q.data) return <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />;
  const d = q.data;
  return (
    <>
      <Panel title="Backups" subtitle="Snapshots automáticos e manuais" icon={HardDriveDownload}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric label="Total" value={d.total} accent="text-cyan-300" />
          <Metric label="Restaurados" value={d.restored} accent="text-emerald-300" />
          <Metric label="Manuais" value={d.manual} />
          <Metric label="Automáticos" value={d.auto} />
        </div>
      </Panel>
      <Panel title="Histórico" icon={ScrollText}>
        <Card className="p-0 bg-black/60 border-white/5">
          <ScrollArea className="h-[520px]">
            <div className="divide-y divide-white/5">
              {d.list.length === 0 && <div className="p-6 text-sm text-slate-500">Sem backups.</div>}
              {d.list.map((b: any) => (
                <div key={b.id} className="p-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="border-white/10 text-slate-300">{b.scope}</Badge>
                    {b.restored_at && <Badge className="bg-emerald-500/15 text-emerald-300 border-emerald-500/30">restaurado</Badge>}
                    <span className="ml-auto text-[10px] text-slate-500">{new Date(b.created_at).toLocaleString("pt-BR")}</span>
                  </div>
                  {b.note && <div className="mt-1 text-xs text-slate-400">{b.note}</div>}
                </div>
              ))}
            </div>
          </ScrollArea>
        </Card>
      </Panel>
    </>
  );
}

function AppDownloadTab() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const installUrl = typeof window !== "undefined" ? `${window.location.origin}/install` : "";
  
  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    } else {
      // Fallback para iOS ou navegadores sem suporte direto a prompt
      window.location.href = '/install';
    }
  };
  
  return (
    <Panel title="Backend Nexora" subtitle="Instalação Direta do Aplicativo" icon={HardDriveDownload}>
      <Card className="p-8 bg-black/60 border-white/5 text-center flex flex-col items-center gap-6">
        <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 grid place-items-center ring-1 ring-cyan-400/30">
          <Brain className="h-8 w-8 text-cyan-300" />
        </div>
        <div className="max-w-md">
          <h3 className="text-xl font-semibold text-slate-100 mb-2">Backend Nexora Mobile</h3>
          <p className="text-sm text-slate-400">
            Instale o centro de comando diretamente na sua tela inicial para acesso instantâneo.
          </p>
        </div>
        <div className="flex flex-col gap-4 w-full max-w-sm">
          <Button 
            variant="default" 
            className="gap-2 bg-gradient-to-r from-cyan-600 to-violet-600 hover:from-cyan-500 hover:to-violet-500 text-white font-bold py-6 shadow-lg shadow-cyan-500/20 w-full" 
            onClick={handleInstall}
          >
            <Rocket className="h-5 w-5" />
            INSTALAR AGORA
          </Button>

          <div className="p-4 bg-white/5 rounded-xl border border-white/10 flex flex-col items-center gap-3">
            <div className="text-[10px] uppercase tracking-widest text-cyan-400/60 font-bold">Link Direto</div>
            <div className="text-sm font-mono text-slate-300 break-all select-all p-2 bg-black/40 rounded border border-white/5 w-full">
              {installUrl}
            </div>
            <Button 
              variant="ghost"
              size="sm"
              className="w-full gap-2 text-slate-400 hover:text-white hover:bg-white/5" 
              onClick={() => navigator.clipboard.writeText(installUrl)}
            >
              <Copy className="h-3.5 w-3.5" />
              Copiar Link
            </Button>
          </div>
        </div>
        <div className="text-[10px] uppercase tracking-widest text-slate-600">
          Tecnologia PWA • Domínio mynexora.org
        </div>
      </Card>
    </Panel>
  );
}
