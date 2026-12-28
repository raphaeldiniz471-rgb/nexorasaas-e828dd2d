import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Loader2, Pause, Play, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { configureAutomationWebhook, inspectAutomationWebhook, processAutomationWebhook, setAutomationWebhookStatus } from "@/lib/assistant/webhook.functions";
import type { WebhookBinding } from "@/lib/assistant/inbound-webhook";

type Automation = { id: string; name: string; status: string; updated_at: string; workflow_def: unknown };
const STATES: Record<string, string> = { pending: "Na fila", running: "Em execução ou aguardando confirmação", success: "Concluído", error: "Confira a execução antes de reativar", rejected: "Configuração alterada ou evento expirado" };
const format = (value: string) => new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

function fields(body: unknown, prefix = ""): string[] {
  if (!body || typeof body !== "object" || Array.isArray(body)) return [];
  return Object.entries(body).flatMap(([key, value]) => {
    const p = prefix ? `${prefix}.${key}` : key;
    return value && typeof value === "object" ? fields(value, p) : [p];
  });
}

export function WebhookSettings({ automation, onClose }: { automation: Automation; onClose: () => void }) {
  const qc = useQueryClient();
  const inspect = useServerFn(inspectAutomationWebhook);
  const configure = useServerFn(configureAutomationWebhook);
  const setStatus = useServerFn(setAutomationWebhookStatus);
  const process = useServerFn(processAutomationWebhook);
  const query = useQuery({ queryKey: ["automation-webhook", automation.id], queryFn: () => inspect({ data: { automationId: automation.id } }), retry: false });
  const [secret, setSecret] = useState("");
  const [consent, setConsent] = useState(false);
  const [bindings, setBindings] = useState<WebhookBinding[]>([]);
  const [origin, setOrigin] = useState("");
  useEffect(() => { setOrigin(window.location.origin); }, []);
  useEffect(() => {
    const saved = query.data?.endpoint?.bindings;
    if (Array.isArray(saved)) setBindings(saved as WebhookBinding[]);
  }, [query.data?.endpoint?.revision]);
  const endpoint = query.data?.endpoint;
  const url = endpoint && origin ? `${origin}/api/public/automations/webhook/${endpoint.id}` : "";
  const steps = ((automation.workflow_def as { steps?: { id: string; kind: string; http?: { body?: unknown } }[] } | null)?.steps ?? []).filter((s) => s.kind === "http_request" && fields(s.http?.body).length);
  const refresh = async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: ["automation-webhook", automation.id] }), qc.invalidateQueries({ queryKey: ["assistant-automations"] }), qc.invalidateQueries({ queryKey: ["assistant-runs"] })]);
  };
  const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível confirmar.");
  const save = useMutation({ mutationFn: () => configure({ data: { automationId: automation.id, updatedAt: automation.updated_at, secret, bindings, confirmed: true } }),
    onSuccess: async () => { setSecret(""); setConsent(false); await refresh(); toast.success("Entrada salva pausada. A chave está protegida."); }, onError: fail });
  const toggle = useMutation({ mutationFn: () => {
    if (!endpoint) throw new Error("Salve primeiro.");
    return setStatus({ data: { automationId: automation.id, revision: endpoint.revision, status: endpoint.status === "active" ? "paused" : "active", confirmed: true } });
  }, onSuccess: refresh, onError: fail });
  const drain = useMutation({ mutationFn: () => process({ data: { automationId: automation.id, confirmed: true } }), onSuccess: async (r) => {
    await refresh(); toast[r.failed ? "error" : "success"](`${r.succeeded} concluído(s), ${r.failed} com falha. Eventos já iniciados não são repetidos.`);
  }, onError: fail });
  const busy = save.isPending || toggle.isPending || drain.isPending;

  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
      <DialogHeader className="pr-8"><DialogTitle className="break-words">Eventos externos · {automation.name}</DialogTitle></DialogHeader>
      {query.isPending ? <Loader2 aria-label="Carregando eventos" className="h-5 w-5 animate-spin" /> : query.isError ?
        <div className="space-y-2"><p className="text-sm text-destructive">Não foi possível consultar os eventos.</p><Button variant="outline" onClick={() => void query.refetch()}>Tentar novamente</Button></div> : <div className="min-w-0 space-y-4">
        {endpoint && <div className="space-y-2">
          <div className="flex items-center justify-between gap-2"><span className="text-sm font-medium">Entrada {endpoint.status === "active" ? "ativa" : "pausada"}</span>
            <Button variant="outline" size="sm" disabled={busy || (endpoint.status !== "active" && automation.status !== "active")}
              onClick={() => { if (endpoint.status === "active" || window.confirm("Ativar permite que eventos assinados executem chamadas e ações reais. Confirmar?")) toggle.mutate(); }}>
              {toggle.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : endpoint.status === "active" ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {endpoint.status === "active" ? "Pausar entrada" : "Ativar entrada"}</Button></div>
          <div className="flex min-w-0 gap-2"><Input aria-label="Endereço de recebimento" readOnly value={url} className="min-w-0 font-mono text-xs" /><Button variant="outline" size="icon" aria-label="Copiar endereço" title="Copiar endereço" onClick={() => void navigator.clipboard.writeText(url).then(() => toast.success("Endereço copiado.")).catch(() => toast.error("Selecione e copie o endereço."))}><Copy className="h-4 w-4" /></Button></div>
          {automation.status !== "active" && <p className="text-xs text-muted-foreground">A automação está pausada. Revise e ative seu fluxo antes de aceitar eventos.</p>}
        </div>}
        <div className="space-y-1.5"><Label htmlFor="webhook-secret">{endpoint ? "Nova chave de assinatura" : "Chave de assinatura"}</Label><Input id="webhook-secret" type="password" autoComplete="new-password" value={secret} maxLength={256} onChange={(e) => setSecret(e.target.value)} /><p className="text-xs text-muted-foreground">Chave compartilhada com o emissor, de 32 a 256 caracteres. Nunca cole na conversa.</p></div>
        {steps.length > 0 && <div className="space-y-2">
          <div className="flex items-center justify-between gap-2"><Label>Campos do evento → corpo da chamada</Label><Button variant="ghost" size="icon" disabled={bindings.length >= 20 || busy} aria-label="Adicionar campo" title="Adicionar campo" onClick={() => { const step = steps[0]; const target = fields(step?.http?.body)[0]; if (step && target) setBindings([...bindings, { stepId: step.id, targetPath: target, eventPath: "" }]); }}><Plus className="h-4 w-4" /></Button></div>
          {bindings.map((b, index) => <div key={index} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2">
            <Input aria-label={`Campo do evento ${index + 1}`} placeholder="cliente.nome" value={b.eventPath} onChange={(e) => setBindings(bindings.map((x, i) => i === index ? { ...x, eventPath: e.target.value } : x))} />
            <select aria-label={`Destino do campo ${index + 1}`} className="min-w-0 rounded-md border border-input bg-background px-2 text-xs" value={`${b.stepId}:${b.targetPath}`} onChange={(e) => { const [stepId, targetPath] = e.target.value.split(":"); if (stepId && targetPath) setBindings(bindings.map((x, i) => i === index ? { ...x, stepId, targetPath } : x)); }}>{steps.flatMap((s) => fields(s.http?.body).map((p) => <option key={`${s.id}:${p}`} value={`${s.id}:${p}`}>{s.id} · {p}</option>))}</select>
            <Button variant="ghost" size="icon" aria-label={`Remover campo ${index + 1}`} title="Remover campo" onClick={() => setBindings(bindings.filter((_, i) => i !== index))}><Trash2 className="h-4 w-4" /></Button>
          </div>)}
        </div>}
        <label className="flex items-start gap-2 text-xs text-muted-foreground"><Checkbox checked={consent} onCheckedChange={(v) => setConsent(v === true)} />Revisei os campos e autorizo guardar a entrada pausada. Eventos executam até 3 etapas sem repetição; chamadas têm limite de 5 segundos. Trocar a chave invalida eventos ainda na fila.</label>
        <Button disabled={!consent || secret.length < 32 || busy || bindings.some((b) => !b.eventPath)} onClick={() => save.mutate()}>{save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {endpoint ? "Salvar nova configuração" : "Salvar entrada"}</Button>
        <details className="border-t border-border pt-3"><summary className="cursor-pointer text-sm">Contrato de envio · HMAC SHA-256</summary><div className="mt-2 space-y-2 text-xs text-muted-foreground"><p>POST com JSON e cabeçalhos x-nexora-timestamp (Unix em segundos), x-nexora-event-id (único por evento) e x-nexora-signature.</p><p>Assinatura: sha256= + HMAC-SHA256 hexadecimal de timestamp + "." + event-id + "." + corpo bruto, usando sua chave. Validade: 5 minutos. Tamanho: 64 KB. Limite: 30 eventos por minuto e 100 na fila.</p><p>Serviços com assinatura própria precisam de um adaptador; apenas cadastrar o endereço não conecta Stripe, WhatsApp ou outros automaticamente.</p></div></details>
        {endpoint && <div className="space-y-3 border-t border-border pt-3"><div className="flex items-center justify-between gap-2"><h4 className="text-sm font-medium">Eventos recebidos</h4><Button variant="outline" size="sm" disabled={busy} onClick={() => void query.refetch()}>Atualizar</Button></div>
          {!query.data?.events.length ? <p className="text-xs text-muted-foreground">Nenhum evento recebido.</p> : <ol className="space-y-2">{query.data.events.slice(0, 10).map((e) => <li key={e.id} className="flex flex-wrap justify-between gap-2 border-b border-border pb-2 text-xs"><time>{format(e.received_at)}</time><span className={e.status === "error" ? "text-destructive" : "text-muted-foreground"}>{STATES[e.status] ?? e.status}</span></li>)}</ol>}
          {query.data?.events.some((e) => e.status === "pending") && <Button variant="outline" disabled={busy || endpoint.status !== "active" || automation.status !== "active"} onClick={() => { if (window.confirm("Processar eventos pendentes fará ações reais. Eventos iniciados não serão repetidos. Continuar?")) drain.mutate(); }}>{drain.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} Processar pendentes</Button>}
        </div>}
      </div>}
    </DialogContent>
  </Dialog>;
}