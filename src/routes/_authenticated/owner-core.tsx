import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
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
} from "lucide-react";
import { ownerCheck } from "@/lib/owner.functions";
import {
  brainOverview, brainMemory, brainRulesList, brainRuleCreate,
  brainRuleToggle, brainRuleDelete, brainAIMonitor, brainAIToggle, brainHistory, brainLiveFlow,
} from "@/lib/nexora-brain.functions";
import { ownerMetrics, ownerSecurityEvents, ownerAdminLog } from "@/lib/owner.functions";
import { supabase } from "@/integrations/supabase/client";
import { NeuralGraph } from "@/components/owner/neural-graph";

export const Route = createFileRoute("/_authenticated/owner-core")({
  component: OwnerCorePage,
  head: () => ({ meta: [{ title: "Nexora Owner Core" }, { name: "robots", content: "noindex" }] }),
});

type TabKey = "brain" | "system" | "ai" | "knowledge" | "evolution" | "master";

const TABS: { key: TabKey; label: string; icon: typeof Brain; hint: string }[] = [
  { key: "brain", label: "Cérebro Nexora", icon: Brain, hint: "Inteligência viva" },
  { key: "system", label: "Sistema Central", icon: Server, hint: "Infraestrutura" },
  { key: "ai", label: "Inteligências", icon: Cpu, hint: "IAs conectadas" },
  { key: "knowledge", label: "Base de Conhecimento", icon: BookOpen, hint: "Regras e diretrizes" },
  { key: "evolution", label: "Evolução", icon: TrendingUp, hint: "Crescimento" },
  { key: "master", label: "Controle Master", icon: ShieldCheck, hint: "Segurança e usuários" },
];

function OwnerCorePage() {
  const navigate = useNavigate();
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
        <Card className="p-8 text-center max-w-sm bg-slate-900/80 border-slate-800">
          <ShieldCheck className="mx-auto h-10 w-10 text-slate-500" />
          <h1 className="mt-4 font-semibold">Acesso restrito</h1>
          <p className="mt-1 text-sm text-slate-400">Nexora Owner Core é exclusivo do proprietário.</p>
        </Card>
      </div>
    );
  }
  return <OwnerCoreShell />;
}

function OwnerCoreShell() {
  const [tab, setTab] = useState<TabKey>("brain");
  const navigate = useNavigate();

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-dvh bg-black text-slate-100">
      <div className="pointer-events-none fixed inset-0 opacity-40"
        style={{ backgroundImage: "radial-gradient(ellipse at top, rgba(34,211,238,0.08), transparent 55%), radial-gradient(ellipse at bottom right, rgba(168,85,247,0.06), transparent 55%)" }} />
      <header className="sticky top-0 z-30 border-b border-white/5 bg-black/90 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div className="relative h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 grid place-items-center ring-1 ring-cyan-400/30">
              <Brain className="h-5 w-5 text-cyan-300" />
              <span className="absolute inset-0 rounded-xl animate-pulse ring-1 ring-cyan-400/20" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-semibold tracking-[0.15em] text-slate-100">NEXORA OWNER CORE</div>
              <div className="text-[10px] uppercase tracking-[0.25em] text-cyan-400/60">Centro de Comando</div>
            </div>
          </div>
          <Badge className="ml-2 bg-cyan-500/10 text-cyan-300 border-cyan-500/30 gap-1">
            <ShieldCheck className="h-3 w-3" /> OWNER_ROOT
          </Badge>
          <span className="ml-3 hidden sm:inline-flex items-center gap-1.5 text-[10px] text-emerald-400/80 font-mono uppercase tracking-widest">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" /> live
          </span>
          <div className="ml-auto flex items-center gap-1.5">
            <Button variant="ghost" size="sm" asChild className="text-slate-400 hover:text-slate-100 hover:bg-white/5">
              <Link to="/dashboard"><ArrowLeft className="h-4 w-4 mr-1" /> SaaS</Link>
            </Button>
            <Button variant="ghost" size="sm" onClick={signOut} className="text-slate-400 hover:text-slate-100 hover:bg-white/5">
              <LogOut className="h-4 w-4 mr-1" /> Sair
            </Button>
          </div>
        </div>
        <nav className="mx-auto max-w-7xl px-4 pb-2 flex gap-1 overflow-x-auto">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                  active
                    ? "bg-white/5 text-cyan-200 ring-1 ring-cyan-400/30"
                    : "text-slate-500 hover:text-slate-200 hover:bg-white/[0.03]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {t.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="relative mx-auto max-w-7xl px-4 py-6">
        {tab === "brain" && <BrainTab />}
        {tab === "system" && <SystemTab />}
        {tab === "ai" && <AITab />}
        {tab === "knowledge" && <KnowledgeTab />}
        {tab === "evolution" && <EvolutionTab />}
        {tab === "master" && <MasterTab />}
      </main>
    </div>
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

  const liveBadge = (
    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-emerald-400/80">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" /> tempo real
    </span>
  );

  return (
    <>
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

      <Panel title="Rede Neural" subtitle="Fluxo vivo — provedores, módulos e chamadas" icon={Sparkles} right={liveBadge}>
        {live.isLoading || !live.data ? (
          <div className="h-[420px] grid place-items-center bg-black rounded-2xl border border-white/5">
            <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />
          </div>
        ) : (
          <NeuralGraph
            providers={live.data.providers as any}
            calls={live.data.calls as any}
            modules={live.data.modules as any}
          />
        )}
      </Panel>

      <Panel title="Memória Acumulada" subtitle="Padrões aprendidos" icon={BookOpen}>
        <Card className="p-0 bg-black/60 border-white/5">
          <ScrollArea className="h-[380px]">
            <div className="divide-y divide-white/5">
              {memory.isLoading && <div className="p-6"><Loader2 className="h-5 w-5 animate-spin text-cyan-400" /></div>}
              {memory.data?.length === 0 && <div className="p-6 text-sm text-slate-500">Sem aprendizados ainda.</div>}
              {memory.data?.map((r: any) => (
                <div key={r.id} className="p-3 flex items-start gap-3">
                  <Badge variant="outline" className="mt-0.5 shrink-0 border-white/10 text-slate-300">{r.category}</Badge>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate text-slate-100">{r.pattern}</div>
                    <div className="mt-0.5 text-xs text-slate-500">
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
    <Panel title="Inteligências Conectadas" subtitle="OpenAI, Gemini e outros modelos" icon={Cpu}>
      <div className="grid gap-3 sm:grid-cols-2">
        {toggles.map((t: any) => {
          const s = statByProv[t.provider] ?? { calls: 0, fails: 0, avgLatency: 0, cost: 0 };
          return (
            <Card key={t.provider} className="p-4 bg-slate-900/60 border-slate-800">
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

function KnowledgeTab() {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["brain-rules"], queryFn: useServerFn(brainRulesList) });
  const createFn = useServerFn(brainRuleCreate);
  const toggleFn = useServerFn(brainRuleToggle);
  const delFn = useServerFn(brainRuleDelete);
  const create = useMutation({ mutationFn: (d: any) => createFn({ data: d }), onSuccess: () => qc.invalidateQueries({ queryKey: ["brain-rules"] }) });
  const toggle = useMutation({ mutationFn: (d: any) => toggleFn({ data: d }), onSuccess: () => qc.invalidateQueries({ queryKey: ["brain-rules"] }) });
  const del = useMutation({ mutationFn: (id: string) => delFn({ data: { id } }), onSuccess: () => qc.invalidateQueries({ queryKey: ["brain-rules"] }) });

  const [category, setCategory] = useState("landing");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [priority, setPriority] = useState(0);

  return (
    <Panel title="Base de Conhecimento" subtitle="Regras, diretrizes e estratégias" icon={BookOpen}>
      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Card className="p-4 space-y-3 h-fit bg-slate-900/60 border-slate-800">
          <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-cyan-400" /><h3 className="font-medium text-slate-100">Nova diretriz</h3></div>
          <div className="space-y-2"><Label className="text-slate-300">Categoria</Label>
            <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="landing, sales, saas…" className="bg-slate-950 border-slate-800" /></div>
          <div className="space-y-2"><Label className="text-slate-300">Título</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} className="bg-slate-950 border-slate-800" /></div>
          <div className="space-y-2"><Label className="text-slate-300">Regra</Label>
            <Textarea rows={5} value={content} onChange={(e) => setContent(e.target.value)} className="bg-slate-950 border-slate-800" /></div>
          <div className="space-y-2"><Label className="text-slate-300">Prioridade (0-100)</Label>
            <Input type="number" min={0} max={100} value={priority} onChange={(e) => setPriority(Number(e.target.value) || 0)} className="bg-slate-950 border-slate-800" /></div>
          <Button
            className="w-full gap-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950"
            disabled={!title.trim() || !content.trim() || create.isPending}
            onClick={() => create.mutate({ category, title, content, priority }, { onSuccess: () => { setTitle(""); setContent(""); setPriority(0); } })}
          >
            {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Adicionar regra
          </Button>
        </Card>

        <Card className="p-0 bg-slate-900/60 border-slate-800">
          <ScrollArea className="h-[520px]">
            <div className="divide-y divide-slate-800">
              {list.isLoading && <div className="p-6"><Loader2 className="h-5 w-5 animate-spin text-cyan-400" /></div>}
              {list.data?.length === 0 && <div className="p-6 text-sm text-slate-500">Nenhuma regra cadastrada.</div>}
              {list.data?.map((r: any) => (
                <div key={r.id} className="p-3 flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="border-slate-700 text-slate-300">{r.category}</Badge>
                      <span className="text-sm font-medium truncate text-slate-100">{r.title}</span>
                      <span className="text-xs text-slate-500">P{r.priority}</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-400 whitespace-pre-wrap">{r.content}</div>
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
        <Card className="p-0 bg-slate-900/60 border-slate-800">
          <ScrollArea className="h-[420px]">
            <div className="divide-y divide-slate-800">
              {history.isLoading && <div className="p-6"><Loader2 className="h-5 w-5 animate-spin text-cyan-400" /></div>}
              {history.data?.length === 0 && <div className="p-6 text-sm text-slate-500">Sem eventos registrados.</div>}
              {history.data?.map((r: any) => (
                <div key={r.id} className="p-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="border-slate-700 text-slate-300">{r.event}</Badge>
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
          <Card className="p-4 bg-slate-900/60 border-slate-800">
            <Users className="h-5 w-5 text-cyan-400 mb-2" />
            <div className="text-sm font-medium text-slate-100">Usuários & Permissões</div>
            <p className="mt-1 text-xs text-slate-500">Gerencie planos, roles e créditos.</p>
            <Button asChild size="sm" className="mt-3 w-full bg-cyan-500 hover:bg-cyan-400 text-slate-950">
              <Link to="/owner">Abrir painel</Link>
            </Button>
          </Card>
          <Card className="p-4 bg-slate-900/60 border-slate-800">
            <Activity className="h-5 w-5 text-emerald-400 mb-2" />
            <div className="text-sm font-medium text-slate-100">Saúde da Nexora</div>
            <p className="mt-1 text-xs text-slate-500">Monitoramento profundo do sistema.</p>
            <Button asChild size="sm" variant="outline" className="mt-3 w-full border-slate-700 text-slate-200">
              <Link to="/saude-nexora">Abrir diagnóstico</Link>
            </Button>
          </Card>
          <Card className="p-4 bg-slate-900/60 border-slate-800">
            <ShieldCheck className="h-5 w-5 text-amber-400 mb-2" />
            <div className="text-sm font-medium text-slate-100">Logs de Segurança</div>
            <p className="mt-1 text-xs text-slate-500">{security.data?.length ?? 0} eventos recentes.</p>
          </Card>
        </div>
      </Panel>

      <Panel title="Ações Administrativas" subtitle="Últimas operações">
        <Card className="p-0 bg-slate-900/60 border-slate-800">
          <ScrollArea className="h-[300px]">
            <div className="divide-y divide-slate-800">
              {adminLog.isLoading && <div className="p-6"><Loader2 className="h-5 w-5 animate-spin text-cyan-400" /></div>}
              {adminLog.data?.length === 0 && <div className="p-6 text-sm text-slate-500">Sem ações registradas.</div>}
              {adminLog.data?.map((r: any) => (
                <div key={r.id} className="p-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="border-slate-700 text-slate-300">{r.action}</Badge>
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
        <Card className="p-0 bg-slate-900/60 border-slate-800">
          <ScrollArea className="h-[300px]">
            <div className="divide-y divide-slate-800">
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
