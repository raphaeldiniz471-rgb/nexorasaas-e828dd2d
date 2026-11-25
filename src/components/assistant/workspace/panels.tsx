import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Trash2, Plus, Play, Pencil, CheckCircle2, AlertTriangle, Clock, Webhook } from "lucide-react";
import { toast } from "sonner";
import {
  listMemories, saveMemory, deleteMemory, clearMemories,
  listAutomations, saveAutomation, toggleAutomation, deleteAutomation, runAutomationNow, listAutomationRuns,
  listActivity,
} from "@/lib/assistant-workspace.functions";
import { getTasks, updateTask, deleteTask } from "@/lib/tasks.functions";
import { MemoryConfigPanel } from "./memory-config-panel";
import { CONFIG_KEY } from "@/lib/assistant/memory-config";
import { hasHttpSteps } from "@/lib/assistant/http-request";
import { WebhookSettings } from "./webhook-settings";

const fmt = (s?: string | null) => (s ? new Date(s).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—");
const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const ACTION_LABELS: Record<string, string> = {
  daily_organization: "Organização diária",
  weekly_review: "Revisão semanal",
  reminder: "Lembrete",
  task_followup: "Acompanhamento de tarefas",
  planning: "Planejamento",
  custom_prompt: "Pedido personalizado",
};

function Section({ title, description, action, children }: any) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <div className="mb-5 flex items-start gap-3">
        <div className="flex-1">
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

// ------------------------------------------------------------------ memória

export function MemoryPanel() {
  const qc = useQueryClient();
  const list = useQuery<any[]>({ queryKey: ["assistant-memories"], queryFn: useServerFn(listMemories) as any });
  const saveFn = useServerFn(saveMemory);
  const delFn = useServerFn(deleteMemory);
  const clearFn = useServerFn(clearMemories);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<any>(null);
  const [key, setKey] = useState("");
  const [value, setValue] = useState("");

  const refresh = () => qc.invalidateQueries({ queryKey: ["assistant-memories"] });
  const items = (list.data ?? []).filter((m: any) => m.key !== CONFIG_KEY);
  const save = useMutation({
    mutationFn: () => saveFn({ data: { id: edit?.id, key, value, category: "geral", pinned: false } }),
    onSuccess: () => { refresh(); setOpen(false); setKey(""); setValue(""); setEdit(null); toast.success("Memória salva"); },
    onError: (e: any) => toast.error("Não consegui salvar essa memória.", { description: e?.message }),
  });

  return (
    <Section
      title="Lembranças salvas"
      description="Fatos que o assistente guardou sobre você. Tudo é editável e removível."
      action={
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEdit(null); setKey(""); setValue(""); } }}>
          <DialogTrigger asChild><Button size="sm" className="gap-1"><Plus className="h-4 w-4" /> Nova</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{edit ? "Editar memória" : "Nova memória"}</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Título</Label><Input value={key} onChange={(e) => setKey(e.target.value)} placeholder="Ex.: rotina de trabalho" /></div>
              <div><Label>Conteúdo</Label><Textarea value={value} onChange={(e) => setValue(e.target.value)} rows={4} /></div>
            </div>
            <DialogFooter>
              <Button disabled={!key.trim() || !value.trim() || save.isPending} onClick={() => save.mutate()}>Salvar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      }
    >
      <MemoryConfigPanel row={list.data?.find((m: any) => m.key === CONFIG_KEY)} />
      {!items.length ? (
        <Empty text="Nenhuma memória ainda. Peça ao assistente para lembrar algo importante." />
      ) : (
        <div className="space-y-2">
          {items.map((m: any) => (
            <div key={m.id} className="flex items-start gap-3 rounded-xl border border-border/60 bg-card/40 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium">{m.key}</div>
                <div className="mt-0.5 text-sm text-muted-foreground">{m.value}</div>
                <div className="mt-1 text-[11px] text-muted-foreground">Atualizado em {fmt(m.updated_at)}</div>
              </div>
              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setEdit(m); setKey(m.key); setValue(m.value); setOpen(true); }}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button size="icon" variant="ghost" className="h-8 w-8"
                onClick={() => delFn({ data: { id: m.id } }).then(() => { refresh(); toast.success("Memória removida"); })}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
          <Button variant="ghost" size="sm" className="text-destructive"
            onClick={() => { if (confirm("Limpar toda a memória?")) clearFn().then(() => { refresh(); toast.success("Memória limpa"); }); }}>
            Limpar toda a memória
          </Button>
        </div>
      )}
    </Section>
  );
}

// --------------------------------------------------------------- automações

const EMPTY_AUTOMATION = {
  id: undefined as string | undefined,
  name: "",
  description: "",
  schedule_kind: "daily",
  weekday: 0,
  run_time: "08:00",
  action_kind: "daily_organization",
};

export function AutomationsPanel() {
  const qc = useQueryClient();
  const list = useQuery<any[]>({ queryKey: ["assistant-automations"], queryFn: useServerFn(listAutomations) as any });
  const runsFn = useServerFn(listAutomationRuns);
  const runs = useQuery({ queryKey: ["assistant-runs"], queryFn: () => runsFn({ data: {} }) });
  const saveFn = useServerFn(saveAutomation);
  const toggleFn = useServerFn(toggleAutomation);
  const delFn = useServerFn(deleteAutomation);
  const runFn = useServerFn(runAutomationNow);
  const [form, setForm] = useState({ ...EMPTY_AUTOMATION });
  const [open, setOpen] = useState(false);
  const [webhookId, setWebhookId] = useState<string | null>(null);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["assistant-automations"] });
    qc.invalidateQueries({ queryKey: ["assistant-runs"] });
    qc.invalidateQueries({ queryKey: ["assistant-activity"] });
  };

  const save = useMutation({
    mutationFn: () => saveFn({
      data: {
        id: form.id,
        name: form.name,
        description: form.description || undefined,
        schedule_kind: form.schedule_kind as any,
        weekday: form.schedule_kind === "weekly" ? Number(form.weekday) : null,
        run_time: form.run_time,
        action_kind: form.action_kind as any,
        action_payload: {},
      },
    }),
    onSuccess: () => { refresh(); setOpen(false); setForm({ ...EMPTY_AUTOMATION }); toast.success("Automação salva"); },
    onError: (e: any) => toast.error("Não consegui salvar a automação.", { description: e?.message }),
  });

  return (
    <Section
      title="Automações"
      description="Quando acontecer X, o assistente faz Y — de verdade, com histórico de execução."
      action={
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setForm({ ...EMPTY_AUTOMATION }); }}>
          <DialogTrigger asChild><Button size="sm" className="gap-1"><Plus className="h-4 w-4" /> Nova</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{form.id ? "Editar automação" : "Nova automação"}</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Nome</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Revisão semanal" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Quando</Label>
                  <Select value={form.schedule_kind} onValueChange={(v) => setForm({ ...form, schedule_kind: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="manual">Por pedido ou evento externo</SelectItem>
                      <SelectItem value="daily">Todos os dias</SelectItem>
                      <SelectItem value="weekly">Toda semana</SelectItem>
                      <SelectItem value="manual">Somente manual</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Horário</Label>
                  <Input type="time" value={form.run_time} onChange={(e) => setForm({ ...form, run_time: e.target.value })} />
                </div>
              </div>
              {form.schedule_kind === "weekly" && (
                <div>
                  <Label>Dia da semana</Label>
                  <Select value={String(form.weekday)} onValueChange={(v) => setForm({ ...form, weekday: Number(v) })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{WEEKDAYS.map((w, i) => <SelectItem key={w} value={String(i)}>{w}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              )}
              <div>
                <Label>Faça</Label>
                <Select value={form.action_kind} onValueChange={(v) => setForm({ ...form, action_kind: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(ACTION_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Detalhe (opcional)</Label><Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            </div>
            <DialogFooter>
              <Button disabled={!form.name.trim() || save.isPending} onClick={() => save.mutate()}>Salvar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      }
    >
      {webhookId && list.data?.find((a) => a.id === webhookId) && <WebhookSettings automation={list.data.find((a) => a.id === webhookId)} onClose={() => setWebhookId(null)} />}
      {!list.data?.length ? (
        <Empty text='Nenhuma automação. Peça no chat: "todo domingo à noite me mostre minhas prioridades".' />
      ) : (
        <div className="space-y-2">
          {list.data.map((a: any) => (
            <div key={a.id} className="rounded-xl border border-border/60 bg-card/40 px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{a.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {a.schedule_kind === "weekly" ? `Toda ${WEEKDAYS[a.weekday ?? 0].toLowerCase()}` : a.schedule_kind === "daily" ? "Todo dia" : "Manual"}
                    {a.schedule_kind !== "manual" ? ` às ${String(a.run_time).slice(0, 5)}` : ""} · {ACTION_LABELS[a.action_kind] ?? a.action_kind}
                  </div>
                </div>
                <Switch checked={a.status === "active"} onCheckedChange={(v) =>
                  { if (v && hasHttpSteps(a.workflow_def) && !window.confirm("Ativar fará chamadas reais aos destinos salvos, inclusive operações ainda não testadas. Conferiu o resultado anterior no serviço antes de reativar?")) return;
                  void toggleFn({ data: { id: a.id, status: v ? "active" : "paused", ...(v && hasHttpSteps(a.workflow_def) ? { confirmedExternal: true, updatedAt: a.updated_at } : {}) } }).then(refresh).catch((e) => toast.error(e instanceof Error ? e.message : "Não foi possível alterar a automação.")); }} />
                <Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`Eventos externos de ${a.name}`} title={a.schedule_kind === "manual" ? "Eventos externos" : "Eventos exigem uma automação manual"} disabled={a.schedule_kind !== "manual"} onClick={() => setWebhookId(a.id)}><Webhook className="h-3.5 w-3.5" /></Button>
                <Button size="icon" variant="ghost" className="h-8 w-8" title="Executar agora"
                  disabled={hasHttpSteps(a.workflow_def) && a.status !== "active"}
                  onClick={() => { if (hasHttpSteps(a.workflow_def) && !window.confirm("Executar agora fará chamadas reais à API. Continuar?")) return; void runFn({ data: { id: a.id } }).then((r: any) => {
                    refresh();
                    r.status === "success" ? toast.success("Automação executada") : toast.error("Não consegui concluir essa ação.", { description: r.error });
                  }).catch(() => toast.error("Não foi possível executar.")); }}>
                  <Play className="h-3.5 w-3.5" />
                </Button>
                {!hasHttpSteps(a.workflow_def) && <Button size="icon" variant="ghost" className="h-8 w-8" title="Editar automação"
                  onClick={() => { setForm({ id: a.id, name: a.name, description: a.description ?? "", schedule_kind: a.schedule_kind, weekday: a.weekday ?? 0, run_time: String(a.run_time).slice(0, 5), action_kind: a.action_kind }); setOpen(true); }}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>}
                <Button size="icon" variant="ghost" className="h-8 w-8"
                  onClick={() => delFn({ data: { id: a.id } }).then(() => { refresh(); toast.success("Automação excluída"); })}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> Próxima: {fmt(a.next_run_at)}</span>
                <span>Última: {fmt(a.last_run_at)}</span>
                {a.last_run_status && (
                  <span className={a.last_run_status === "error" ? "text-destructive" : "text-emerald-400"}>
                    {a.last_run_status === "error" ? `Erro: ${a.last_error}` : "Última execução com sucesso"}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {!!runs.data?.length && (
        <div className="mt-8">
          <h3 className="mb-2 text-sm font-semibold">Execuções recentes</h3>
          <div className="space-y-2">
            {runs.data.slice(0, 8).map((r: any) => (
              <div key={r.id} className="rounded-lg border border-border/50 bg-card/30 px-3 py-2 text-xs">
                <div className="flex items-center gap-2">
                  {r.status === "success" ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> : <AlertTriangle className="h-3.5 w-3.5 text-destructive" />}
                  <span className="text-muted-foreground">{fmt(r.created_at)} · {r.trigger_source === "webhook" ? "evento externo" : r.trigger_source === "manual" ? "manual" : "agendada"}</span>
                </div>
                {r.output && <pre className="mt-1 whitespace-pre-wrap font-sans text-foreground/90">{r.output}</pre>}
                {r.error && <div className="mt-1 text-destructive">{r.error}</div>}
              </div>
            ))}
          </div>
        </div>
      )}
    </Section>
  );
}

// ---------------------------------------------------------------- atividade

export function ActivityPanel() {
  const list = useQuery<any[]>({ queryKey: ["assistant-activity"], queryFn: useServerFn(listActivity) as any });
  return (
    <Section title="Atividade" description="Tudo o que o assistente executou na sua conta.">
      {!list.data?.length ? <Empty text="Nenhuma ação executada ainda." /> : (
        <div className="space-y-1.5">
          {list.data.map((a: any) => (
            <div key={a.id} className="flex items-center gap-3 rounded-lg border border-border/50 bg-card/30 px-3 py-2 text-sm">
              {a.result === "ok" ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" /> : <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />}
              <span className="min-w-0 flex-1 truncate">{a.summary}</span>
              <span className="shrink-0 text-[11px] text-muted-foreground">{fmt(a.created_at)}</span>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

// ------------------------------------------------------------------ tarefas

export function TasksPanel() {
  const qc = useQueryClient();
  const getFn = useServerFn(getTasks);
  const updFn = useServerFn(updateTask);
  const delFn = useServerFn(deleteTask);
  const list = useQuery({ queryKey: ["tasks"], queryFn: () => getFn({ data: {} }) });
  const refresh = () => qc.invalidateQueries({ queryKey: ["tasks"] });

  return (
    <Section title="Tarefas" description="Tarefas da sua conta — criadas por você ou pelo assistente.">
      {!list.data?.length ? <Empty text='Sem tarefas. Peça no chat: "preciso terminar o projeto amanhã".' /> : (
        <div className="space-y-2">
          {list.data.map((t: any) => (
            <div key={t.id} className="flex items-center gap-3 rounded-xl border border-border/60 bg-card/40 px-4 py-3">
              <button
                onClick={() => updFn({ data: { id: t.id, status: t.status === "completed" ? "pending" : "completed" } }).then(refresh)}
                className={`h-4 w-4 shrink-0 rounded-full border ${t.status === "completed" ? "border-emerald-400 bg-emerald-400" : "border-muted-foreground"}`}
              />
              <div className="min-w-0 flex-1">
                <div className={`truncate text-sm ${t.status === "completed" ? "text-muted-foreground line-through" : ""}`}>{t.title}</div>
                <div className="text-[11px] text-muted-foreground">
                  {t.priority} {t.due_date ? `· prazo ${new Date(t.due_date).toLocaleDateString("pt-BR")}` : ""}
                </div>
              </div>
              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => delFn({ data: { id: t.id } }).then(refresh)}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="rounded-xl border border-dashed border-border/70 px-4 py-10 text-center text-sm text-muted-foreground">{text}</div>;
}
