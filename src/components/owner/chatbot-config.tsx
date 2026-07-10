import { useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { localBrainReply, needsAiFallback } from "@/lib/nexora-local-brain";
import { nxChatbotSmartReply } from "@/lib/chatbot-brain.functions";
import { useServerFn } from "@tanstack/react-start";
import { NEXORA_KB, NEXORA_DEFAULT_TRIGGERS } from "@/lib/nexora-knowledge";
import {
  Bot, Palette, Sparkles, Brain, Layers, ShieldCheck, Languages,
  BookOpen, Headphones, FlaskConical, Plus, Trash2, Save, Edit3,
  FileText, Image as ImageIcon, Mic, MessageSquare, ScrollText, Send, Loader2,
} from "lucide-react";
import { toast } from "sonner";


const STORAGE_KEY = "nexora_owner_chatbot_config_v1";

type Rule = { id: string; name: string; priority: "alta" | "media" | "baixa"; active: boolean; content?: string };
type KBItem = { id: string; type: string; title: string; content?: string; keywords?: string };
type Trigger = {
  id: string;
  match: string;
  mode: "contains" | "exact" | "starts" | "regex";
  response: string;
  active: boolean;
  priority: "alta" | "media" | "baixa";
};


type Config = {
  // 1
  name: string;
  description: string;
  status: "ativo" | "pausado" | "desativado";
  // 2
  avatarUrl: string;
  displayName: string;
  colorPrimary: string;
  colorSecondary: string;
  greeting: string;
  welcome: string;
  // 3
  personality: string;
  tone: string;
  goal: string;
  commStyle: string;
  // 4
  creativity: number;
  precision: number;
  contextLevel: number;
  memory: number;
  historyActive: boolean;
  continuousLearning: boolean;
  // 5
  modal: Record<string, boolean>;
  // 6
  rules: Rule[];
  // 7
  language: string;
  bannedWords: string;
  requiredWords: string;
  emojisAllowed: boolean;
  slangAllowed: boolean;
  maxLength: number;
  // 8
  kb: KBItem[];
  // 8b — Respostas personalizadas (gatilhos)
  triggers: Trigger[];
  // 9
  transferHuman: boolean;
  hours: string;
  awayMessage: string;

  firstMessage: string;
  lastMessage: string;
};

const DEFAULT_CONFIG: Config = {
  name: "Assistente Nexora",
  description: "Assistente virtual da Nexora para tirar dúvidas, agendar reuniões e apresentar soluções.",
  status: "ativo",
  avatarUrl: "",
  displayName: "Assistente Nexora",
  colorPrimary: "#6C5CE7",
  colorSecondary: "#8B5CF6",
  greeting: "Olá! 👋 Como posso ajudar você hoje?",
  welcome: "Bem-vindo à Nexora. Estou aqui para ajudar em tudo que precisar.",
  personality: "Profissional",
  tone: "Profissional e amigável",
  goal: "Qualificar leads e apresentar soluções",
  commStyle: "Educado",
  creativity: 60,
  precision: 80,
  contextLevel: 70,
  memory: 75,
  historyActive: true,
  continuousLearning: true,
  modal: { texto: true, audio: true, imagens: true, pdfs: true, documentos: true, links: true, planilhas: true, arquivos: true },
  rules: [
    { id: "r1", name: "Nunca prometer preço sem consulta", priority: "alta", active: true },
    { id: "r2", name: "Sempre oferecer agendamento", priority: "media", active: true },
  ],
  language: "pt-BR",
  bannedWords: "",
  requiredWords: "Nexora",
  emojisAllowed: true,
  slangAllowed: false,
  maxLength: 500,
  kb: [
    { id: "k1", type: "FAQ", title: "Perguntas frequentes", content: "", keywords: "faq, dúvidas, perguntas" },
    { id: "k2", type: "Produtos", title: "Catálogo Nexora", content: "", keywords: "produto, catálogo, soluções" },
  ],
  triggers: [
    { id: "t1", match: "quero falar com humano", mode: "contains", response: "Claro, {nome}! Vou te transferir para um atendente agora mesmo.", active: true, priority: "alta" },
    { id: "t2", match: "quanto custa", mode: "contains", response: "Nossos planos começam a partir de R$ 97/mês. Posso te enviar a proposta completa?", active: true, priority: "alta" },
  ],

  transferHuman: true,
  hours: "Seg-Sex 09:00-18:00",
  awayMessage: "No momento estamos fora do horário. Retornaremos em breve.",
  firstMessage: "Olá! 👋 Como posso ajudar você hoje?",
  lastMessage: "Foi um prazer atender. Volte sempre! ✨",
};

const PERSONAS = ["Profissional", "Educado", "Técnico", "Comercial", "Criativo", "Personalizado"];
const MODALS: { key: string; label: string; icon: typeof Bot }[] = [
  { key: "texto", label: "Texto", icon: FileText },
  { key: "audio", label: "Áudio", icon: Mic },
  { key: "imagens", label: "Imagens", icon: ImageIcon },
  { key: "pdfs", label: "PDFs", icon: FileText },
  { key: "documentos", label: "Documentos", icon: FileText },
  { key: "links", label: "Links", icon: FileText },
  { key: "planilhas", label: "Planilhas", icon: FileText },
  { key: "arquivos", label: "Arquivos", icon: FileText },
];

function Section({ n, title, icon: Icon, children, right }: { n: number; title: string; icon: typeof Bot; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <Card className="p-5 bg-black/60 border-white/5 backdrop-blur">
      <div className="mb-4 flex items-center gap-2">
        <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-cyan-500/20 to-violet-500/20 grid place-items-center">
          <Icon className="h-3.5 w-3.5 text-cyan-300" />
        </div>
        <div className="text-[11px] uppercase tracking-widest text-slate-500">{String(n).padStart(2, "0")}</div>
        <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
        {right && <div className="ml-auto">{right}</div>}
      </div>
      {children}
    </Card>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-slate-400">{label}</Label>
      {children}
    </div>
  );
}

function SliderRow({ label, value, onChange, hint }: { label: string; value: number; onChange: (v: number) => void; hint?: string }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <Label className="text-xs text-slate-400">{label}</Label>
        <span className="text-xs text-cyan-300 font-mono">{value}%</span>
      </div>
      <Slider value={[value]} onValueChange={([v]) => onChange(v)} min={0} max={100} step={1} />
      {hint && <div className="mt-1 text-[10px] text-slate-500">{hint}</div>}
    </div>
  );
}

export function ChatbotConfigPage() {
  const [cfg, setCfg] = useState<Config>(DEFAULT_CONFIG);
  const [loaded, setLoaded] = useState(false);
  const [simOpen, setSimOpen] = useState(false);
  const [simMsgs, setSimMsgs] = useState<{ role: "user" | "assistant"; content: string }[]>([]);
  const simInputRef = useRef<HTMLInputElement>(null);
  const [simLoading, setSimLoading] = useState(false);
  const simScrollRef = useRef<HTMLDivElement>(null);

  const openSim = () => {
    setSimMsgs(cfg.greeting ? [{ role: "assistant", content: cfg.greeting }] : []);
    if (simInputRef.current) simInputRef.current.value = "";
    setSimOpen(true);
  };


  const smartReplyFn = useServerFn(nxChatbotSmartReply);

  const sendSim = async () => {
    const text = (simInputRef.current?.value ?? "").trim();
    if (!text || simLoading) return;
    const next = [...simMsgs, { role: "user" as const, content: text }];
    setSimMsgs(next);
    if (simInputRef.current) simInputRef.current.value = "";
    setSimLoading(true);

    try {
      const brainCfg = {
        displayName: cfg.displayName,
        personality: cfg.personality,
        tone: cfg.tone,
        goal: cfg.goal,
        commStyle: cfg.commStyle,
        greeting: cfg.greeting,
        welcome: cfg.welcome,
        language: cfg.language,
        bannedWords: cfg.bannedWords,
        requiredWords: cfg.requiredWords,
        emojisAllowed: cfg.emojisAllowed,
        slangAllowed: cfg.slangAllowed,
        maxLength: cfg.maxLength,
        creativity: cfg.creativity,
        precision: cfg.precision,
        transferHuman: cfg.transferHuman,
        hours: cfg.hours,
        awayMessage: cfg.awayMessage,
        firstMessage: cfg.firstMessage,
        lastMessage: cfg.lastMessage,
        rules: cfg.rules.map((r) => ({ name: r.name, active: r.active, priority: r.priority, content: r.content })),
        kb: cfg.kb.map((k) => ({ title: k.title, type: k.type, content: k.content, keywords: k.keywords })),
        triggers: cfg.triggers.map((t) => ({ match: t.match, mode: t.mode, response: t.response, active: t.active, priority: t.priority })),
      };

      let reply: string;
      if (needsAiFallback(text, brainCfg)) {
        // Sem resposta programada → cérebro busca resposta profissional com IA
        const res = await smartReplyFn({
          data: {
            message: text,
            history: simMsgs.slice(-10).map((m) => ({ role: m.role, content: m.content })),
            cfg: {
              displayName: cfg.displayName,
              personality: cfg.personality,
              tone: cfg.tone,
              goal: cfg.goal,
              commStyle: cfg.commStyle,
              language: cfg.language,
              emojisAllowed: cfg.emojisAllowed,
              slangAllowed: cfg.slangAllowed,
              maxLength: cfg.maxLength,
              transferHuman: cfg.transferHuman,
              hours: cfg.hours,
              kb: cfg.kb.map((k) => ({ title: k.title, type: k.type, content: k.content, keywords: k.keywords })),
            },
          },
        });
        reply = res.text;
      } else {
        reply = localBrainReply(text, simMsgs.slice(-10), brainCfg);
        await new Promise((r) => setTimeout(r, 200));
      }
      setSimMsgs([...next, { role: "assistant", content: reply }]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha na simulação");
      setSimMsgs(next);
    } finally {
      setSimLoading(false);
      setTimeout(() => simScrollRef.current?.scrollTo({ top: 9e6, behavior: "smooth" }), 50);
    }
  };




  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setCfg({ ...DEFAULT_CONFIG, ...JSON.parse(raw) });
    } catch { /* noop */ }
    setLoaded(true);
  }, []);

  // Autosave: persiste toda alteração no localStorage após a carga inicial
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    } catch { /* quota / modo privado */ }
  }, [cfg, loaded]);

  const patch = (p: Partial<Config>) => setCfg((c) => ({ ...c, ...p }));

  const save = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
      toast.success("Configuração do chatbot salva");
    } catch {
      toast.error("Não foi possível salvar. Verifique o armazenamento do navegador.");
    }
  };

  const addRule = () => {
    const id = `r${Date.now()}`;
    patch({ rules: [...cfg.rules, { id, name: "Nova regra", priority: "media", active: true }] });
  };
  const removeRule = (id: string) => patch({ rules: cfg.rules.filter((r) => r.id !== id) });
  const updateRule = (id: string, u: Partial<Rule>) =>
    patch({ rules: cfg.rules.map((r) => (r.id === id ? { ...r, ...u } : r)) });

  const addKB = () => {
    const id = `k${Date.now()}`;
    patch({ kb: [...cfg.kb, { id, type: "Documento", title: "Novo conteúdo", content: "", keywords: "" }] });
  };
  const removeKB = (id: string) => patch({ kb: cfg.kb.filter((k) => k.id !== id) });
  const updateKB = (id: string, u: Partial<KBItem>) =>
    patch({ kb: cfg.kb.map((k) => (k.id === id ? { ...k, ...u } : k)) });

  const loadOfficialKB = () => {
    const existingTitles = new Set(cfg.kb.map((k) => k.title.trim().toLowerCase()));
    const toAdd = NEXORA_KB
      .filter((e) => !existingTitles.has(e.title.trim().toLowerCase()))
      .map((e, i) => ({
        id: `k${Date.now()}_${i}`,
        type: "FAQ",
        title: e.title,
        content: e.content,
        keywords: e.keywords,
      }));
    if (toAdd.length === 0) {
      toast.info("A biblioteca oficial já está carregada.");
      return;
    }
    patch({ kb: [...cfg.kb, ...toAdd] });
    toast.success(`${toAdd.length} itens da biblioteca oficial Nexora adicionados.`);
  };

  const addTrigger = () => {
    const id = `t${Date.now()}`;
    patch({ triggers: [...cfg.triggers, { id, match: "", mode: "contains", response: "", active: true, priority: "media" }] });
  };
  const removeTrigger = (id: string) => patch({ triggers: cfg.triggers.filter((t) => t.id !== id) });
  const updateTrigger = (id: string, u: Partial<Trigger>) =>
    patch({ triggers: cfg.triggers.map((t) => (t.id === id ? { ...t, ...u } : t)) });

  const loadOfficialTriggers = () => {
    const existing = new Set(cfg.triggers.map((t) => `${t.mode}::${t.match.trim().toLowerCase()}`));
    const toAdd = NEXORA_DEFAULT_TRIGGERS
      .filter((t) => !existing.has(`${t.mode}::${t.match.trim().toLowerCase()}`))
      .map((t, i) => ({
        id: `t${Date.now()}_${i}`,
        match: t.match,
        mode: t.mode,
        response: t.response,
        active: t.active,
        priority: t.priority,
      }));
    if (toAdd.length === 0) {
      toast.info("Todos os gatilhos oficiais já estão carregados.");
      return;
    }
    patch({ triggers: [...cfg.triggers, ...toAdd] });
    toast.success(`${toAdd.length} gatilhos oficiais Nexora adicionados.`);
  };


  const statusColor = useMemo(() => {
    if (cfg.status === "ativo") return "bg-emerald-500";
    if (cfg.status === "pausado") return "bg-amber-500";
    return "bg-slate-500";
  }, [cfg.status]);

  if (!loaded) return null;

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_420px] items-start">
      {/* LEFT: Config */}
      <div className="space-y-5 min-w-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-slate-100">Configuração do Chatbot</h1>
            <p className="text-xs text-slate-500">Personalize a aparência, comportamento e integrações do seu assistente.</p>
          </div>
          <Button onClick={save} className="bg-gradient-to-r from-violet-600 to-cyan-500 text-white">
            <Save className="h-4 w-4 mr-2" /> Salvar alterações
          </Button>
        </div>

        <Section n={1} title="Informações Básicas" icon={Bot}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nome do assistente">
              <Input value={cfg.name} onChange={(e) => patch({ name: e.target.value })} className="bg-black/40 border-white/10" />
            </Field>
            <Field label="Status">
              <Select value={cfg.status} onValueChange={(v: any) => patch({ status: v })}>
                <SelectTrigger className="bg-black/40 border-white/10"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ativo">● Ativo</SelectItem>
                  <SelectItem value="pausado">● Pausado</SelectItem>
                  <SelectItem value="desativado">● Desativado</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Descrição">
                <Textarea value={cfg.description} onChange={(e) => patch({ description: e.target.value })} className="bg-black/40 border-white/10 min-h-[80px]" />
              </Field>
            </div>
          </div>
        </Section>

        <Section n={2} title="Aparência" icon={Palette}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="URL do avatar">
              <Input value={cfg.avatarUrl} onChange={(e) => patch({ avatarUrl: e.target.value })} placeholder="https://…" className="bg-black/40 border-white/10" />
            </Field>
            <Field label="Nome exibido">
              <Input value={cfg.displayName} onChange={(e) => patch({ displayName: e.target.value })} className="bg-black/40 border-white/10" />
            </Field>
            <Field label="Cor principal">
              <div className="flex items-center gap-2">
                <input type="color" value={cfg.colorPrimary} onChange={(e) => patch({ colorPrimary: e.target.value })} className="h-9 w-12 rounded border border-white/10 bg-transparent" />
                <Input value={cfg.colorPrimary} onChange={(e) => patch({ colorPrimary: e.target.value })} className="bg-black/40 border-white/10 font-mono" />
              </div>
            </Field>
            <Field label="Cor secundária">
              <div className="flex items-center gap-2">
                <input type="color" value={cfg.colorSecondary} onChange={(e) => patch({ colorSecondary: e.target.value })} className="h-9 w-12 rounded border border-white/10 bg-transparent" />
                <Input value={cfg.colorSecondary} onChange={(e) => patch({ colorSecondary: e.target.value })} className="bg-black/40 border-white/10 font-mono" />
              </div>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Saudação inicial">
                <Input value={cfg.greeting} onChange={(e) => patch({ greeting: e.target.value })} className="bg-black/40 border-white/10" />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Mensagem de boas-vindas">
                <Textarea value={cfg.welcome} onChange={(e) => patch({ welcome: e.target.value })} className="bg-black/40 border-white/10" />
              </Field>
            </div>
          </div>
        </Section>

        <Section n={3} title="Personalidade" icon={Sparkles}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Personalidade">
              <Select value={cfg.personality} onValueChange={(v) => patch({ personality: v })}>
                <SelectTrigger className="bg-black/40 border-white/10"><SelectValue /></SelectTrigger>
                <SelectContent>{PERSONAS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Tom de voz">
              <Input value={cfg.tone} onChange={(e) => patch({ tone: e.target.value })} className="bg-black/40 border-white/10" />
            </Field>
            <Field label="Objetivo principal">
              <Input value={cfg.goal} onChange={(e) => patch({ goal: e.target.value })} className="bg-black/40 border-white/10" />
            </Field>
            <Field label="Estilo de comunicação">
              <Select value={cfg.commStyle} onValueChange={(v) => patch({ commStyle: v })}>
                <SelectTrigger className="bg-black/40 border-white/10"><SelectValue /></SelectTrigger>
                <SelectContent>{PERSONAS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
          </div>
        </Section>

        <Section n={4} title="Inteligência Nexora" icon={Brain}>
          <div className="grid gap-5 sm:grid-cols-2">
            <SliderRow label="Criatividade" value={cfg.creativity} onChange={(v) => patch({ creativity: v })} hint="Quão livre a IA é para inventar" />
            <SliderRow label="Precisão" value={cfg.precision} onChange={(v) => patch({ precision: v })} hint="Quão fiel aos dados a IA precisa ser" />
            <SliderRow label="Nível de contexto" value={cfg.contextLevel} onChange={(v) => patch({ contextLevel: v })} />
            <SliderRow label="Memória da conversa" value={cfg.memory} onChange={(v) => patch({ memory: v })} />
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="flex items-center gap-3 p-3 rounded-lg bg-black/40 border border-white/5">
              <Switch checked={cfg.historyActive} onCheckedChange={(v) => patch({ historyActive: v })} />
              <div>
                <div className="text-sm text-slate-100">Histórico ativo</div>
                <div className="text-[10px] text-slate-500">Retomar conversas anteriores</div>
              </div>
            </label>
            <label className="flex items-center gap-3 p-3 rounded-lg bg-black/40 border border-white/5">
              <Switch checked={cfg.continuousLearning} onCheckedChange={(v) => patch({ continuousLearning: v })} />
              <div>
                <div className="text-sm text-slate-100">Aprendizado contínuo</div>
                <div className="text-[10px] text-slate-500">Ajustar respostas com base no uso</div>
              </div>
            </label>
          </div>
        </Section>

        <Section n={5} title="Compreensão Multimodal" icon={Layers}>
          <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {MODALS.map((m) => (
              <label key={m.key} className="flex items-center gap-2 p-3 rounded-lg bg-black/40 border border-white/5 cursor-pointer hover:border-cyan-500/30 transition">
                <Checkbox checked={cfg.modal[m.key]} onCheckedChange={(v) => patch({ modal: { ...cfg.modal, [m.key]: Boolean(v) } })} />
                <m.icon className="h-3.5 w-3.5 text-slate-400" />
                <span className="text-sm text-slate-200">{m.label}</span>
              </label>
            ))}
          </div>
        </Section>

        <Section n={6} title="Regras do Assistente" icon={ShieldCheck} right={
          <Button size="sm" variant="outline" onClick={addRule} className="border-white/10 bg-black/40">
            <Plus className="h-3.5 w-3.5 mr-1" /> Nova regra
          </Button>
        }>
          <div className="rounded-lg border border-white/5 overflow-hidden">
            <div className="grid grid-cols-[1fr_120px_100px_80px] gap-2 px-3 py-2 bg-white/[0.02] text-[10px] uppercase tracking-widest text-slate-500">
              <div>Nome</div><div>Prioridade</div><div>Status</div><div className="text-right">Ações</div>
            </div>
            <div className="divide-y divide-white/5">
              {cfg.rules.length === 0 && <div className="p-4 text-sm text-slate-500">Nenhuma regra.</div>}
              {cfg.rules.map((r) => (
                <div key={r.id} className="grid grid-cols-[1fr_120px_100px_80px] gap-2 px-3 py-2 items-center">
                  <Input value={r.name} onChange={(e) => updateRule(r.id, { name: e.target.value })} className="h-8 bg-black/40 border-white/10 text-sm" />
                  <Select value={r.priority} onValueChange={(v: any) => updateRule(r.id, { priority: v })}>
                    <SelectTrigger className="h-8 bg-black/40 border-white/10 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="alta">Alta</SelectItem>
                      <SelectItem value="media">Média</SelectItem>
                      <SelectItem value="baixa">Baixa</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="flex items-center gap-2">
                    <Switch checked={r.active} onCheckedChange={(v) => updateRule(r.id, { active: v })} />
                    <span className="text-xs text-slate-400">{r.active ? "Ativa" : "Off"}</span>
                  </div>
                  <div className="flex items-center justify-end gap-1">
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => toast("Edição avançada em breve")}><Edit3 className="h-3.5 w-3.5" /></Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-rose-400" onClick={() => removeRule(r.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Section>

        <Section n={7} title="Linguagem" icon={Languages}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Idioma padrão">
              <Select value={cfg.language} onValueChange={(v) => patch({ language: v })}>
                <SelectTrigger className="bg-black/40 border-white/10"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pt-BR">Português (BR)</SelectItem>
                  <SelectItem value="en-US">English (US)</SelectItem>
                  <SelectItem value="es-ES">Español</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Tamanho máximo da resposta (chars)">
              <Input type="number" value={cfg.maxLength} onChange={(e) => patch({ maxLength: Number(e.target.value) })} className="bg-black/40 border-white/10" />
            </Field>
            <Field label="Palavras proibidas (separadas por vírgula)">
              <Textarea value={cfg.bannedWords} onChange={(e) => patch({ bannedWords: e.target.value })} className="bg-black/40 border-white/10 min-h-[70px]" />
            </Field>
            <Field label="Palavras obrigatórias">
              <Textarea value={cfg.requiredWords} onChange={(e) => patch({ requiredWords: e.target.value })} className="bg-black/40 border-white/10 min-h-[70px]" />
            </Field>
            <label className="flex items-center gap-3 p-3 rounded-lg bg-black/40 border border-white/5">
              <Switch checked={cfg.emojisAllowed} onCheckedChange={(v) => patch({ emojisAllowed: v })} />
              <span className="text-sm text-slate-100">Emojis permitidos</span>
            </label>
            <label className="flex items-center gap-3 p-3 rounded-lg bg-black/40 border border-white/5">
              <Switch checked={cfg.slangAllowed} onCheckedChange={(v) => patch({ slangAllowed: v })} />
              <span className="text-sm text-slate-100">Gírias permitidas</span>
            </label>
          </div>
        </Section>

        <Section n={8} title="Base de Conhecimento" icon={BookOpen} right={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={loadOfficialKB} className="border-cyan-500/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20">
              <Sparkles className="h-3.5 w-3.5 mr-1" /> Carregar biblioteca Nexora
            </Button>
            <Button size="sm" variant="outline" onClick={addKB} className="border-white/10 bg-black/40">
              <Plus className="h-3.5 w-3.5 mr-1" /> Adicionar
            </Button>
          </div>
        }>
          <div className="mb-3 text-[11px] text-slate-500">
            Cadastre o repertório do chatbot. Ele usa <span className="text-cyan-300">palavras‑chave</span> para decidir quando responder com o <span className="text-cyan-300">conteúdo</span> de cada item.
          </div>
          <div className="space-y-3">
            {cfg.kb.length === 0 && <div className="p-4 text-sm text-slate-500">Nenhum conteúdo.</div>}
            {cfg.kb.map((k) => (
              <Card key={k.id} className="p-3 bg-black/40 border-white/5">
                <div className="grid gap-2 sm:grid-cols-[140px_1fr_auto] items-start">
                  <Select value={k.type} onValueChange={(v) => updateKB(k.id, { type: v })}>
                    <SelectTrigger className="h-8 bg-black/40 border-white/10 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {["FAQ", "Produtos", "Serviços", "Preços", "Políticas", "Documento", "Script", "Outro"].map((t) => (
                        <SelectItem key={t} value={t}>{t}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    value={k.title}
                    onChange={(e) => updateKB(k.id, { title: e.target.value })}
                    placeholder="Título do item"
                    className="h-8 bg-black/40 border-white/10 text-sm"
                  />
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-rose-400" onClick={() => removeKB(k.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
                <div className="mt-2 grid gap-2">
                  <Input
                    value={k.keywords || ""}
                    onChange={(e) => updateKB(k.id, { keywords: e.target.value })}
                    placeholder="Palavras‑chave (separadas por vírgula) — ex: preço, plano, valor"
                    className="h-8 bg-black/40 border-white/10 text-xs"
                  />
                  <Textarea
                    value={k.content || ""}
                    onChange={(e) => updateKB(k.id, { content: e.target.value })}
                    placeholder="Resposta / conteúdo que o chatbot deve usar quando esse item for acionado"
                    className="bg-black/40 border-white/10 text-sm min-h-[80px]"
                  />
                </div>
              </Card>
            ))}
          </div>
        </Section>

        <Section n={9} title="Respostas Personalizadas (Gatilhos)" icon={MessageSquare} right={
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={loadOfficialTriggers} className="border-cyan-500/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20">
              <Sparkles className="h-3.5 w-3.5 mr-1" /> Carregar gatilhos Nexora
            </Button>
            <Button size="sm" variant="outline" onClick={addTrigger} className="border-white/10 bg-black/40">
              <Plus className="h-3.5 w-3.5 mr-1" /> Novo gatilho
            </Button>
          </div>
        }>

          <div className="mb-3 text-[11px] text-slate-500">
            Defina exatamente o que responder quando o cliente disser algo específico. Use <span className="text-cyan-300">{'{nome}'}</span> e <span className="text-cyan-300">{'{assistente}'}</span> como variáveis. Gatilhos têm prioridade máxima sobre a base de conhecimento.
          </div>
          <div className="space-y-3">
            {cfg.triggers.length === 0 && <div className="p-4 text-sm text-slate-500">Nenhum gatilho.</div>}
            {cfg.triggers.map((t) => (
              <Card key={t.id} className="p-3 bg-black/40 border-white/5">
                <div className="grid gap-2 sm:grid-cols-[1fr_140px_120px_80px_auto] items-start">
                  <Input
                    value={t.match}
                    onChange={(e) => updateTrigger(t.id, { match: e.target.value })}
                    placeholder='Se o cliente disser… (ex: "quero cancelar")'
                    className="h-8 bg-black/40 border-white/10 text-sm"
                  />
                  <Select value={t.mode} onValueChange={(v: any) => updateTrigger(t.id, { mode: v })}>
                    <SelectTrigger className="h-8 bg-black/40 border-white/10 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="contains">Contém</SelectItem>
                      <SelectItem value="exact">Exato</SelectItem>
                      <SelectItem value="starts">Inicia com</SelectItem>
                      <SelectItem value="regex">Regex</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={t.priority} onValueChange={(v: any) => updateTrigger(t.id, { priority: v })}>
                    <SelectTrigger className="h-8 bg-black/40 border-white/10 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="alta">Alta</SelectItem>
                      <SelectItem value="media">Média</SelectItem>
                      <SelectItem value="baixa">Baixa</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="flex items-center gap-1.5">
                    <Switch checked={t.active} onCheckedChange={(v) => updateTrigger(t.id, { active: v })} />
                    <span className="text-[10px] text-slate-400">{t.active ? "On" : "Off"}</span>
                  </div>
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-rose-400" onClick={() => removeTrigger(t.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
                <Textarea
                  value={t.response}
                  onChange={(e) => updateTrigger(t.id, { response: e.target.value })}
                  placeholder="Responder exatamente com… (aceita {nome} e {assistente})"
                  className="mt-2 bg-black/40 border-white/10 text-sm min-h-[70px]"
                />
              </Card>
            ))}
          </div>
        </Section>



        <Section n={9} title="Atendimento" icon={Headphones}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex items-center gap-3 p-3 rounded-lg bg-black/40 border border-white/5 sm:col-span-2">
              <Switch checked={cfg.transferHuman} onCheckedChange={(v) => patch({ transferHuman: v })} />
              <div>
                <div className="text-sm text-slate-100">Transferir para humano</div>
                <div className="text-[10px] text-slate-500">Permitir handoff quando necessário</div>
              </div>
            </label>
            <Field label="Horário de atendimento">
              <Input value={cfg.hours} onChange={(e) => patch({ hours: e.target.value })} className="bg-black/40 border-white/10" />
            </Field>
            <Field label="Mensagem de ausência">
              <Input value={cfg.awayMessage} onChange={(e) => patch({ awayMessage: e.target.value })} className="bg-black/40 border-white/10" />
            </Field>
            <Field label="Mensagem inicial">
              <Input value={cfg.firstMessage} onChange={(e) => patch({ firstMessage: e.target.value })} className="bg-black/40 border-white/10" />
            </Field>
            <Field label="Mensagem final">
              <Input value={cfg.lastMessage} onChange={(e) => patch({ lastMessage: e.target.value })} className="bg-black/40 border-white/10" />
            </Field>
          </div>
        </Section>

        <Section n={10} title="Testes" icon={FlaskConical}>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: "Testar Assistente", icon: Bot, action: openSim },
              { label: "Simular Conversa", icon: MessageSquare, action: openSim },
              { label: "Testar Documento", icon: FileText, action: () => toast("Testar Documento — em breve") },
              { label: "Testar Imagem", icon: ImageIcon, action: () => toast("Testar Imagem — em breve") },
              { label: "Testar Áudio", icon: Mic, action: () => toast("Testar Áudio — em breve") },
              { label: "Visualizar Logs", icon: ScrollText, action: () => toast("Visualizar Logs — em breve") },
            ].map((t) => (
              <Button key={t.label} variant="outline" className="justify-start border-white/10 bg-black/40 hover:bg-cyan-500/5" onClick={t.action}>
                <t.icon className="h-4 w-4 mr-2 text-cyan-300" /> {t.label}
              </Button>
            ))}
          </div>
        </Section>

      </div>

      {/* RIGHT: Preview */}
      <div className="lg:sticky lg:top-4">
        <Card className="p-4 bg-black/60 border-white/5 backdrop-blur">
          <div className="mb-3 text-[11px] uppercase tracking-widest text-slate-500">Prévia do chatbot</div>
          <div className="rounded-2xl overflow-hidden border border-white/10 bg-white">
            {/* Header */}
            <div className="p-4 flex items-center gap-3" style={{ background: `linear-gradient(135deg, ${cfg.colorPrimary}, ${cfg.colorSecondary})` }}>
              <div className="relative">
                <div className="h-10 w-10 rounded-full bg-white/20 grid place-items-center text-white font-semibold">
                  {cfg.avatarUrl ? <img src={cfg.avatarUrl} alt="" className="h-full w-full rounded-full object-cover" /> : "N"}
                </div>
                <span className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white ${statusColor}`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-white font-semibold text-sm truncate">{cfg.displayName}</div>
                <div className="text-white/80 text-[11px]">● {cfg.status === "ativo" ? "Online agora" : cfg.status === "pausado" ? "Pausado" : "Offline"}</div>
              </div>
            </div>

            {/* Body */}
            <ScrollArea className="h-[300px] bg-slate-50">
              <div className="p-4 space-y-3">
                <div className="flex justify-center">
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">Hoje</span>
                </div>
                <div className="max-w-[85%] rounded-2xl rounded-tl-sm px-3 py-2 bg-white border border-slate-200 shadow-sm">
                  <div className="text-sm text-slate-800">{cfg.greeting}</div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {["Falar com especialista", "Agendar reunião", "Conhecer soluções", "Tirar dúvidas"].map((q) => (
                    <button key={q} className="rounded-xl border px-3 py-2 text-xs text-left hover:bg-slate-50" style={{ borderColor: cfg.colorPrimary + "40", color: cfg.colorPrimary }}>
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </ScrollArea>

            {/* Input */}
            <div className="p-3 border-t border-slate-200 bg-white flex items-center gap-2">
              <div className="flex-1 text-xs text-slate-400 px-3 py-2 rounded-full bg-slate-100">Digite sua mensagem…</div>
              <button className="h-8 w-8 rounded-full grid place-items-center text-white" style={{ background: cfg.colorPrimary }}>
                <MessageSquare className="h-4 w-4" />
              </button>
            </div>

            <div className="text-center py-2 text-[10px] text-slate-500 bg-white border-t border-slate-100">
              ⚡ Tecnologia Nexora • Seus dados protegidos
            </div>
          </div>
          <div className="mt-3 text-center text-[10px] text-slate-500">A prévia atualiza em tempo real conforme você altera as configurações.</div>
        </Card>
      </div>

      <Dialog open={simOpen} onOpenChange={setSimOpen}>
        <DialogContent className="max-w-lg p-0 gap-0 bg-black/95 border-white/10 overflow-hidden">
          <DialogHeader className="p-0">
            <div className="p-4 flex items-center gap-3" style={{ background: `linear-gradient(135deg, ${cfg.colorPrimary}, ${cfg.colorSecondary})` }}>
              <div className="h-10 w-10 rounded-full bg-white/20 grid place-items-center text-white font-semibold">
                {cfg.avatarUrl ? <img src={cfg.avatarUrl} alt="" className="h-full w-full rounded-full object-cover" /> : "N"}
              </div>
              <div className="flex-1 min-w-0 text-left">
                <DialogTitle className="text-white text-sm truncate">{cfg.displayName}</DialogTitle>
                <div className="text-white/80 text-[11px]">Simulação ao vivo · {cfg.personality}</div>
              </div>
            </div>
          </DialogHeader>
          <div ref={simScrollRef} className="h-[400px] overflow-y-auto bg-slate-50 p-4 space-y-3">
            {simMsgs.length === 0 && (
              <div className="text-center text-xs text-slate-500 pt-16">Envie uma mensagem para testar seu chatbot com as configurações atuais.</div>
            )}
            {simMsgs.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm shadow-sm ${m.role === "user" ? "text-white rounded-tr-sm" : "bg-white border border-slate-200 text-slate-800 rounded-tl-sm"}`}
                  style={m.role === "user" ? { background: cfg.colorPrimary } : undefined}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {simLoading && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-3 py-2 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin inline mr-2" />digitando…
                </div>
              </div>
            )}
          </div>
          <div className="p-3 border-t border-white/10 bg-black/60 flex items-center gap-2">
            <Input
              value={simInput}
              onChange={(e) => setSimInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendSim(); } }}
              placeholder="Digite sua mensagem…"
              className="bg-black/40 border-white/10"
              disabled={simLoading}
            />
            <Button onClick={sendSim} disabled={simLoading || !simInput.trim()} size="icon" style={{ background: cfg.colorPrimary }}>
              {simLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );

}
