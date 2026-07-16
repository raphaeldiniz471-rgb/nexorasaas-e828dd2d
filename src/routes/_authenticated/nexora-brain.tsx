import { createFileRoute, useNavigate } from "@tanstack/react-router";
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
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Brain, Activity, BookOpen, Sparkles, Cpu, History, ShieldCheck, Loader2, Trash2, Plus, Network, ChevronDown, Library } from "lucide-react";
import { ownerCheck } from "@/lib/owner.functions";
import {
  brainOverview, brainMemory, brainRulesList, brainRuleCreate,
  brainRuleToggle, brainRuleDelete, brainAIMonitor, brainAIToggle, brainHistory,
  nicheLibraryList,
} from "@/lib/nexora-brain.functions";
import { SUB_BRAINS } from "@/lib/sub-brains-catalog";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";

export const Route = createFileRoute("/_authenticated/nexora-brain")({
  component: BrainPage,
  head: () => ({ meta: [{ title: "Nexora Brain — Owner" }, { name: "robots", content: "noindex" }] }),
});

function BrainPage() {
  const navigate = useNavigate();
  const check = useQuery({ queryKey: ["owner-check"], queryFn: useServerFn(ownerCheck) });

  if (check.isLoading) return <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (!check.data?.isOwner) {
    if (typeof window !== "undefined") navigate({ to: "/dashboard", replace: true });
    return (
      <div className="grid place-items-center py-24">
        <Card className="p-8 text-center max-w-sm">
          <ShieldCheck className="mx-auto h-10 w-10 text-muted-foreground" />
          <h1 className="mt-4 font-semibold">Área restrita</h1>
          <p className="mt-1 text-sm text-muted-foreground">Nexora Brain é exclusivo do proprietário.</p>
        </Card>
      </div>
    );
  }
  return <BrainContent />;
}

function BrainContent() {
  return (
    <div className="mx-auto max-w-6xl p-4 md:p-6 space-y-6">
      <header className="flex items-center gap-3">
        <div className="rounded-xl bg-primary/10 p-2.5"><Brain className="h-6 w-6 text-primary" /></div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Nexora Brain</h1>
          <p className="text-sm text-muted-foreground">Camada de inteligência proprietária — apenas o dono.</p>
        </div>
        <Badge variant="secondary" className="ml-auto gap-1"><ShieldCheck className="h-3 w-3" /> OWNER_ROOT</Badge>
      </header>

      <Tabs defaultValue="overview">
        <TabsList className="flex flex-wrap gap-1 h-auto">
          <TabsTrigger value="overview" className="gap-1.5"><Activity className="h-3.5 w-3.5" /> Visão</TabsTrigger>
          <TabsTrigger value="memory" className="gap-1.5"><BookOpen className="h-3.5 w-3.5" /> Memória</TabsTrigger>
          <TabsTrigger value="training" className="gap-1.5"><Sparkles className="h-3.5 w-3.5" /> Treinamento</TabsTrigger>
          <TabsTrigger value="subbrains" className="gap-1.5"><Network className="h-3.5 w-3.5" /> Subcérebros</TabsTrigger>
          <TabsTrigger value="ai" className="gap-1.5"><Cpu className="h-3.5 w-3.5" /> IAs</TabsTrigger>
          <TabsTrigger value="library" className="gap-1.5"><Library className="h-3.5 w-3.5" /> Biblioteca de Nichos</TabsTrigger>
          <TabsTrigger value="history" className="gap-1.5"><History className="h-3.5 w-3.5" /> Evolução</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="mt-4"><OverviewTab /></TabsContent>
        <TabsContent value="memory" className="mt-4"><MemoryTab /></TabsContent>
        <TabsContent value="training" className="mt-4"><TrainingTab /></TabsContent>
        <TabsContent value="subbrains" className="mt-4"><SubBrainsTab /></TabsContent>
        <TabsContent value="ai" className="mt-4"><AITab /></TabsContent>
        <TabsContent value="library" className="mt-4"><NicheLibraryTab /></TabsContent>
        <TabsContent value="history" className="mt-4"><HistoryTab /></TabsContent>
      </Tabs>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Card className="p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tracking-tight">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </Card>
  );
}

function OverviewTab() {
  const q = useQuery({ queryKey: ["brain-overview"], queryFn: useServerFn(brainOverview) });
  if (q.isLoading) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />;
  const d = q.data!;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Stat label="Saúde da IA (24h)" value={`${d.health}%`} hint={`${d.calls24h} chamadas`} />
      <Stat label="Aprendizados" value={d.learnings} hint={`peso médio ${d.avgWeight}`} />
      <Stat label="Regras ativas" value={`${d.activeRules}/${d.totalRules}`} />
      <Stat label="Latência média" value={`${d.avgLatency}ms`} />
      <Stat label="Sucessos totais" value={d.totalSuccess} />
      <Stat label="Falhas totais" value={d.totalFail} />
      <Stat label="Módulos OK" value={`${d.modulesOk}/${d.modules}`} />
      <Stat label="Jobs ativos" value={d.jobsProcessing} hint={`${d.jobs} no total`} />
    </div>
  );
}

function MemoryTab() {
  const q = useQuery({ queryKey: ["brain-memory"], queryFn: useServerFn(brainMemory) });
  if (q.isLoading) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />;
  const rows = q.data ?? [];
  return (
    <Card className="p-0">
      <ScrollArea className="h-[520px]">
        <div className="divide-y">
          {rows.length === 0 && <div className="p-6 text-sm text-muted-foreground">Sem aprendizados ainda.</div>}
          {rows.map((r: any) => (
            <div key={r.id} className="p-3 flex items-start gap-3">
              <Badge variant="outline" className="mt-0.5 shrink-0">{r.category}</Badge>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium truncate">{r.pattern}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {r.kind ?? "—"} · ✓ {r.success_count} · ✗ {r.fail_count} · peso {Number(r.weight).toFixed(2)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
    </Card>
  );
}

function TrainingTab() {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["brain-rules"], queryFn: useServerFn(brainRulesList) });
  const createFn = useServerFn(brainRuleCreate);
  const toggleFn = useServerFn(brainRuleToggle);
  const delFn = useServerFn(brainRuleDelete);
  const create = useMutation({
    mutationFn: (d: any) => createFn({ data: d }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["brain-rules"] }),
  });
  const toggle = useMutation({
    mutationFn: (d: any) => toggleFn({ data: d }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["brain-rules"] }),
  });
  const del = useMutation({
    mutationFn: (id: string) => delFn({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["brain-rules"] }),
  });

  const [category, setCategory] = useState<string>(`brain:${SUB_BRAINS[0].id}`);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [priority, setPriority] = useState(0);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
      <Card className="p-4 space-y-3 h-fit">
        <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /><h2 className="font-medium">Nova diretriz</h2></div>
        <div className="space-y-2">
          <Label>Subcérebro</Label>
          <select className="w-full h-9 rounded-md border bg-background px-2 text-sm" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="global">Global (todos os subcérebros)</option>
            {SUB_BRAINS.map((b) => (
              <option key={b.id} value={`brain:${b.id}`}>{b.name}</option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <Label>Título</Label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Landing precisa de prova social" />
        </div>
        <div className="space-y-2">
          <Label>Regra</Label>
          <Textarea rows={5} value={content} onChange={(e) => setContent(e.target.value)}
            placeholder="Toda landing de alta conversão deve ter prova social, benefícios claros, CTA estratégico e carregamento rápido." />
        </div>
        <div className="space-y-2">
          <Label>Prioridade (0-100)</Label>
          <Input type="number" min={0} max={100} value={priority} onChange={(e) => setPriority(Number(e.target.value) || 0)} />
        </div>
        <Button
          className="w-full gap-2"
          disabled={!title.trim() || !content.trim() || create.isPending}
          onClick={() => create.mutate({ category, title, content, priority }, {
            onSuccess: () => { setTitle(""); setContent(""); setPriority(0); },
          })}
        >
          {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Adicionar regra
        </Button>
      </Card>

      <Card className="p-0">
        <ScrollArea className="h-[520px]">
          <div className="divide-y">
            {list.isLoading && <div className="p-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>}
            {list.data?.length === 0 && <div className="p-6 text-sm text-muted-foreground">Nenhuma regra cadastrada.</div>}
            {list.data?.map((r: any) => (
              <div key={r.id} className="p-3 flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline">{r.category}</Badge>
                    <span className="text-sm font-medium truncate">{r.title}</span>
                    <span className="text-xs text-muted-foreground">P{r.priority}</span>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground whitespace-pre-wrap">{r.content}</div>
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
  if (q.isLoading) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />;
  const { toggles, stats } = q.data!;
  const statByProv: Record<string, any> = Object.fromEntries(stats.map((s: any) => [s.provider, s]));

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {toggles.map((t: any) => {
          const s = statByProv[t.provider] ?? { calls: 0, fails: 0, avgLatency: 0, cost: 0 };
          return (
            <Card key={t.provider} className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium capitalize">{t.provider}</div>
                  <div className="text-xs text-muted-foreground">
                    {s.calls} chamadas · {s.fails} falhas · {s.avgLatency}ms · {s.cost} créd.
                  </div>
                </div>
                <Switch checked={t.enabled} onCheckedChange={(v) => toggle.mutate({ provider: t.provider, enabled: v })} />
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function HistoryTab() {
  const q = useQuery({ queryKey: ["brain-history"], queryFn: useServerFn(brainHistory) });
  if (q.isLoading) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />;
  const rows = q.data ?? [];
  return (
    <Card className="p-0">
      <ScrollArea className="h-[520px]">
        <div className="divide-y">
          {rows.length === 0 && <div className="p-6 text-sm text-muted-foreground">Sem eventos registrados.</div>}
          {rows.map((r: any) => (
            <div key={r.id} className="p-3">
              <div className="flex items-center gap-2">
                <Badge variant="outline">{r.event}</Badge>
                <span className="text-sm font-medium">{r.title}</span>
                <span className="ml-auto text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("pt-BR")}</span>
              </div>
              {r.description && <div className="mt-1 text-xs text-muted-foreground whitespace-pre-wrap">{r.description}</div>}
            </div>
          ))}
        </div>
      </ScrollArea>
    </Card>
  );
}

/* ============================ SUBCÉREBROS ============================ */
type BrainOption = { id: string; name: string; objective: string; responsibilities?: string[]; services?: string[]; apis?: string[]; ai?: string[]; modules?: string[] };

const PRINCIPAL: BrainOption = {
  id: "principal",
  name: "Cérebro Principal",
  objective: "Núcleo Nexora — orquestra todos os subcérebros, aplica regras globais e políticas.",
  responsibilities: ["Roteamento global", "Aplicar regras", "Consolidar aprendizado", "Segurança"],
};

const ALL_BRAINS: BrainOption[] = [PRINCIPAL, ...SUB_BRAINS.map((b) => ({
  id: b.id, name: b.name, objective: b.objective,
  responsibilities: b.responsibilities, services: b.services, apis: b.apis, ai: b.ai, modules: b.modules,
}))];

function categoryFor(brainId: string) { return `brain:${brainId}`; }

function SubBrainsTab() {
  const qc = useQueryClient();
  const [brainId, setBrainId] = useState<string>("principal");
  const brain = ALL_BRAINS.find((b) => b.id === brainId) ?? PRINCIPAL;

  const list = useQuery({ queryKey: ["brain-rules"], queryFn: useServerFn(brainRulesList) });
  const createFn = useServerFn(brainRuleCreate);
  const toggleFn = useServerFn(brainRuleToggle);
  const delFn = useServerFn(brainRuleDelete);
  const create = useMutation({
    mutationFn: (d: any) => createFn({ data: d }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["brain-rules"] }),
  });
  const toggle = useMutation({
    mutationFn: (d: any) => toggleFn({ data: d }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["brain-rules"] }),
  });
  const del = useMutation({
    mutationFn: (id: string) => delFn({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["brain-rules"] }),
  });

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [priority, setPriority] = useState(0);
  const [enforcement, setEnforcement] = useState<"block" | "warn" | "log">("log");
  const [keywordsRaw, setKeywordsRaw] = useState("");

  const category = categoryFor(brainId);
  const rules = (list.data ?? []).filter((r: any) => r.category === category);

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex items-center gap-3 flex-wrap">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-2">
                <Network className="h-4 w-4" /> {brain.name}
                <ChevronDown className="h-4 w-4 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-72">
              <DropdownMenuLabel>Cérebro principal</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setBrainId("principal")}>
                <Brain className="h-4 w-4 mr-2" /> Cérebro Principal
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Subcérebros</DropdownMenuLabel>
              {SUB_BRAINS.map((b) => (
                <DropdownMenuItem key={b.id} onClick={() => setBrainId(b.id)}>
                  <b.icon className="h-4 w-4 mr-2" /> {b.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium truncate">{brain.name}</div>
            <div className="text-xs text-muted-foreground truncate">{brain.objective}</div>
          </div>
          <Badge variant="secondary">{rules.length} regras</Badge>
        </div>
        {(brain.responsibilities?.length || brain.modules?.length) && (
          <div className="mt-3 grid gap-2 sm:grid-cols-2 text-xs text-muted-foreground">
            {brain.responsibilities?.length ? <div><span className="font-medium text-foreground">Responsabilidades:</span> {brain.responsibilities.join(" · ")}</div> : null}
            {brain.modules?.length ? <div><span className="font-medium text-foreground">Módulos:</span> {brain.modules.join(" · ")}</div> : null}
            {brain.services?.length ? <div><span className="font-medium text-foreground">Serviços:</span> {brain.services.join(" · ")}</div> : null}
            {brain.apis?.length ? <div><span className="font-medium text-foreground">APIs:</span> {brain.apis.join(" · ")}</div> : null}
          </div>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Card className="p-4 space-y-3 h-fit">
          <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /><h2 className="font-medium">Nova regra para {brain.name}</h2></div>
          <div className="space-y-2">
            <Label>Título</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Sempre usar 4K nativo" />
          </div>
          <div className="space-y-2">
            <Label>Instrução / comportamento</Label>
            <Textarea rows={6} value={content} onChange={(e) => setContent(e.target.value)}
              placeholder="Descreva como este cérebro deve se comportar. Ex.: nunca gerar vídeo sem legenda; sempre buscar mídia real; respeitar duração pedida…" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-2">
              <Label>Prioridade</Label>
              <Input type="number" min={0} max={100} value={priority} onChange={(e) => setPriority(Number(e.target.value) || 0)} />
            </div>
            <div className="space-y-2">
              <Label>Enforcement</Label>
              <select className="w-full h-9 rounded-md border bg-background px-2 text-sm" value={enforcement} onChange={(e) => setEnforcement(e.target.value as "block" | "warn" | "log")}>
                <option value="log">Log</option>
                <option value="warn">Warn</option>
                <option value="block">Bloquear</option>
              </select>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Palavras-chave (opcional, separadas por vírgula)</Label>
            <Input value={keywordsRaw} onChange={(e) => setKeywordsRaw(e.target.value)} placeholder="ex: nudez, violência, spam" />
          </div>
          <Button
            className="w-full gap-2"
            disabled={!title.trim() || !content.trim() || create.isPending}
            onClick={() => create.mutate({
              category, title, content, priority,
              scope: "area", enforcement,
              keywords: keywordsRaw.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 30),
            }, { onSuccess: () => { setTitle(""); setContent(""); setPriority(0); setKeywordsRaw(""); } })}
          >
            {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Adicionar regra
          </Button>
        </Card>

        <Card className="p-0">
          <ScrollArea className="h-[520px]">
            <div className="divide-y">
              {list.isLoading && <div className="p-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>}
              {!list.isLoading && rules.length === 0 && (
                <div className="p-6 text-sm text-muted-foreground">Nenhuma regra ainda para <strong>{brain.name}</strong>. Adicione a primeira ao lado.</div>
              )}
              {rules.map((r: any) => (
                <div key={r.id} className="p-3 flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium truncate">{r.title}</span>
                      <Badge variant="outline" className="uppercase text-[10px]">{r.enforcement}</Badge>
                      <span className="text-xs text-muted-foreground">P{r.priority}</span>
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground whitespace-pre-wrap">{r.content}</div>
                    {Array.isArray(r.keywords) && r.keywords.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {r.keywords.map((k: string) => <Badge key={k} variant="secondary" className="text-[10px]">{k}</Badge>)}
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
    </div>
  );
}

/* ============================ BIBLIOTECA DE NICHOS ============================ */
function NicheLibraryTab() {
  const q = useQuery({ queryKey: ["niche-library"], queryFn: useServerFn(nicheLibraryList) });
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  if (q.isLoading) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />;
  if (!q.data) return <div className="text-sm text-muted-foreground">Sem dados.</div>;

  const { categories, byCategory, niches, total, completeCount, audits } = q.data as any;
  const f = filter.toLowerCase();
  const selected = niches.find((n: any) => n.key === selectedKey) ?? niches[0];
  const selectedAudit = selected ? audits?.[selected.key] : null;

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <Card className="p-3 h-fit">
        <div className="flex items-center gap-2 mb-2">
          <Library className="h-4 w-4 text-primary" />
          <div className="font-medium text-sm">Nichos cadastrados</div>
          <Badge variant="secondary" className="ml-auto">{completeCount}/{total}</Badge>
        </div>
        <Input placeholder="Pesquisar nicho..." value={filter} onChange={(e) => setFilter(e.target.value)} className="mb-2 h-8" />
        <ScrollArea className="h-[540px] pr-2">
          {Object.entries(categories).map(([catKey, catLabel]) => {
            const items = (byCategory[catKey] ?? []).filter((n: any) =>
              !f || n.label.toLowerCase().includes(f) || n.key.toLowerCase().includes(f),
            );
            if (items.length === 0) return null;
            return (
              <div key={catKey} className="mb-3">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground px-1 mb-1">{catLabel as string}</div>
                <div className="space-y-0.5">
                  {items.map((n: any) => (
                    <button
                      key={n.key}
                      onClick={() => setSelectedKey(n.key)}
                      className={`w-full text-left text-sm rounded-md px-2 py-1.5 transition-colors flex items-center gap-2 ${
                        (selected?.key === n.key) ? "bg-primary/10 text-primary font-medium" : "hover:bg-muted"
                      }`}
                    >
                      <span className="flex-1 truncate">{n.label}</span>
                      <span className={`text-[10px] tabular-nums ${n.complete ? "text-emerald-600" : "text-amber-600"}`}>{n.score}%</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </ScrollArea>
      </Card>

      <Card className="p-4">
        {selected ? <NicheDetail niche={selected} categoryLabel={(categories as any)[selected.category ?? "outros"]} audit={selectedAudit} /> : (
          <div className="text-sm text-muted-foreground">Selecione um nicho.</div>
        )}
      </Card>
    </div>
  );
}

function NicheDetail({ niche, categoryLabel, audit }: { niche: any; categoryLabel: string; audit: any }) {
  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div className="mb-4">
      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">{title}</div>
      <div className="text-sm">{children}</div>
    </div>
  );
  const Chips = ({ items }: { items?: string[] }) => (
    <div className="flex flex-wrap gap-1">{(items ?? []).map((s, i) => <Badge key={i} variant="secondary" className="text-[10px] font-normal">{s}</Badge>)}</div>
  );

  return (
    <ScrollArea className="h-[560px] pr-2">
      <div className="flex items-start gap-3 mb-3">
        <div>
          <div className="text-lg font-semibold">{niche.label}</div>
          <div className="text-xs text-muted-foreground">/{niche.key} · {categoryLabel}</div>
        </div>
        <Badge variant={audit?.complete ? "default" : "outline"} className={`ml-auto ${audit?.complete ? "" : "border-amber-500 text-amber-700"}`}>
          {audit?.complete ? "COMPLETO" : "INCOMPLETO"}
        </Badge>
      </div>

      {audit && (
        <div className="mb-4 rounded-lg border p-3">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-semibold uppercase tracking-wider text-muted-foreground">Score de completude</span>
            <span className={`tabular-nums font-mono ${audit.complete ? "text-emerald-600" : "text-amber-600"}`}>{audit.score}/100</span>
          </div>
          <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
            <div
              className={`h-full transition-all ${audit.complete ? "bg-emerald-500" : "bg-amber-500"}`}
              style={{ width: `${audit.score}%` }}
            />
          </div>
          {!audit.complete && audit.missing?.length > 0 && (
            <div className="mt-2">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Campos faltando</div>
              <div className="flex flex-wrap gap-1">
                {audit.missing.map((m: string, i: number) => (
                  <Badge key={i} variant="outline" className="text-[10px] font-normal border-amber-500 text-amber-700">{m}</Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {niche.description && <Section title="Descrição">{niche.description}</Section>}
      {niche.audience && <Section title="Público-alvo">{niche.audience}</Section>}
      {niche.objective && <Section title="Objetivo do sistema">{niche.objective}</Section>}
      {niche.mainFlow && <Section title="Fluxo principal">{niche.mainFlow.join(" → ")}</Section>}

      {niche.landing && (
        <Section title="Landing Page">
          <div className="space-y-2">
            {niche.landing.hero && (
              <div className="rounded-md border p-2">
                <div className="font-medium">{niche.landing.hero.headline}</div>
                <div className="text-xs text-muted-foreground">{niche.landing.hero.subheadline}</div>
                <div className="mt-1 text-xs"><Badge variant="default" className="mr-1">{niche.landing.hero.ctaPrimary}</Badge>{niche.landing.hero.ctaSecondary && <Badge variant="outline">{niche.landing.hero.ctaSecondary}</Badge>}</div>
              </div>
            )}
            {niche.landing.benefits && <div><div className="text-xs font-medium">Benefícios</div><Chips items={niche.landing.benefits} /></div>}
            {niche.landing.howItWorks && <div><div className="text-xs font-medium">Como funciona</div><Chips items={niche.landing.howItWorks} /></div>}
            {niche.landing.plans && <div><div className="text-xs font-medium">Planos</div><Chips items={niche.landing.plans} /></div>}
            {niche.landing.faq && (
              <div><div className="text-xs font-medium mb-1">FAQ</div>
                {niche.landing.faq.map((f: any, i: number) => (
                  <div key={i} className="text-xs mb-1"><span className="font-medium">{f.q}</span> — {f.a}</div>
                ))}
              </div>
            )}
            {niche.landing.cta && <div className="text-xs italic">"{niche.landing.cta}"</div>}
          </div>
        </Section>
      )}

      {niche.auth && (
        <Section title="Autenticação">
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div><span className="font-medium">Login:</span> {niche.auth.loginFields.join(", ")}</div>
            <div><span className="font-medium">Cadastro:</span> {niche.auth.signupFields.join(", ")}</div>
          </div>
        </Section>
      )}

      <Section title="Dashboard — KPIs"><Chips items={niche.kpis} /></Section>
      <Section title="Módulos"><Chips items={niche.modules} /></Section>
      <Section title="Navegação"><Chips items={niche.navigation} /></Section>
      <Section title="Entidades (banco)"><Chips items={niche.entities} /></Section>

      {niche.userTypes && <Section title="Tipos de usuários"><Chips items={niche.userTypes} /></Section>}
      {niche.permissions && <Section title="Permissões"><Chips items={niche.permissions} /></Section>}
      {niche.businessRules && <Section title="Regras de negócio"><Chips items={niche.businessRules} /></Section>}

      <Section title="Páginas">
        <div className="space-y-1">
          {niche.pages.map((p: any, i: number) => (
            <div key={i} className="text-xs"><Badge variant="outline" className="mr-1">{p.type}</Badge><span className="font-mono">{p.slug}</span> · {p.sections.join(", ")}</div>
          ))}
        </div>
      </Section>

      <Section title="Integrações"><Chips items={niche.integrations} /></Section>
      <Section title="Estilo">mood: {niche.mood} · font: {niche.font} · density: {niche.density}</Section>
      {niche.imageStrategy && <Section title="Estratégia de imagens">{niche.imageStrategy}</Section>}
    </ScrollArea>
  );
}
