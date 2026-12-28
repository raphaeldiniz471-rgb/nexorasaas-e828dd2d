import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, KeyRound, Loader2, Play, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { activateProtocolAutomation, inspectProtocolAutomation, saveProtocolAutomation, testProtocolAutomation } from "@/lib/assistant/protocol.functions";
import { Checkbox } from "@/components/ui/checkbox";
import { runAutomationNow } from "@/lib/assistant-workspace.functions";
import { protocolInputs, type ProtocolDraft } from "@/lib/assistant/protocol-synth";

const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const authLabel = (a: ProtocolDraft["steps"][number]["auth"]) => a.type === "bearer" ? "Token" : a.type === "basic" ? "Usuário e senha" : a.type === "header" ? `Chave em ${a.name}` : "Sem credencial";

export function ProtocolCard({ messageId, draft }: { messageId: string; draft: ProtocolDraft }) {
  const qc = useQueryClient();
  const save = useServerFn(saveProtocolAutomation);
  const run = useServerFn(runAutomationNow);
  const inspect = useServerFn(inspectProtocolAutomation);
  const activate = useServerFn(activateProtocolAutomation);
  const test = useServerFn(testProtocolAutomation);
  const existing = useQuery({ queryKey: ["protocol-automation", messageId], queryFn: () => inspect({ data: { id: messageId } }), staleTime: 10_000 });
  const inputs = protocolInputs(draft);
  const [name, setName] = useState(draft.name);
  const [credentials, setCredentials] = useState(draft.steps.map(() => ({ username: "", secret: "" })));
  const [values, setValues] = useState<Record<string, string>>({});
  const [kind, setKind] = useState<"manual" | "daily" | "weekly">("manual");
  const [time, setTime] = useState("08:00");
  const [weekday, setWeekday] = useState(1);
  const [confirmed, setConfirmed] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const automationId = saved ?? existing.data?.id ?? null;
  const [activateConsent, setActivateConsent] = useState(false);
  const complete = !!name.trim() && confirmed && inputs.every((k) => values[k]?.trim()) && draft.steps.every((s, i) =>
    s.auth.type === "none" || (!!credentials[i]?.secret.trim() && (s.auth.type !== "basic" || !!credentials[i]?.username.trim())));

  const saveMutation = useMutation({
    mutationFn: () => save({ data: { messageId, name: name.trim(), credentials, inputs: values, confirmed: true,
      schedule: kind === "manual" ? { kind } : kind === "daily" ? { kind, time } : { kind, time, weekday } } }),
    onSuccess: async (r) => {
      setSaved(r.automationId); setCredentials(draft.steps.map(() => ({ username: "", secret: "" })));
      toast.success(r.alreadySaved ? "Essa integração já estava salva." : "Integração salva e protegida.");
      await qc.invalidateQueries({ queryKey: ["protocol-automation", messageId] });
      await qc.invalidateQueries({ queryKey: ["assistant-automations"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar."),
  });
  const runMutation = useMutation({
    mutationFn: () => { if (!automationId) throw new Error("Salve antes de executar."); return run({ data: { id: automationId } }); },
    onSuccess: (r) => { setResult(r.status === "success" ? "Execução concluída. Confira o resultado no serviço conectado." : r.error ?? "A execução falhou e a automação foi pausada."); void qc.invalidateQueries({ queryKey: ["assistant-automations"] }); void qc.invalidateQueries({ queryKey: ["protocol-automation", messageId] }); },
    onError: (e) => setResult(e instanceof Error ? e.message : "Não foi possível executar."),
  });
  const testMutation = useMutation({ mutationFn: (stepId: string) => {
    if (!automationId) throw new Error("Salve antes de testar.");
    return test({ data: { id: automationId, stepId, confirmedReadOnly: true } });
  }, onSuccess: (r) => setResult(`${r.httpStatus ? `HTTP ${r.httpStatus}: ` : ""}${r.message}`), onError: (e) => setResult(e instanceof Error ? e.message : "Teste indisponível.") });
  const activateMutation = useMutation({ mutationFn: () => {
    if (!existing.data || !activateConsent) throw new Error("Confirme antes de ativar.");
    return activate({ data: { id: existing.data.id, updatedAt: existing.data.updated_at, confirmed: true } });
  }, onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["protocol-automation", messageId] }); await qc.invalidateQueries({ queryKey: ["assistant-automations"] }); toast.success("Integração ativada."); }, onError: (e) => toast.error(e instanceof Error ? e.message : "Não foi possível ativar.") });

  return (
    <section className="space-y-4 rounded-lg border border-primary/25 bg-card/50 p-4">
      <div className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div className="min-w-0"><h3 className="text-sm font-semibold">Revisar integração</h3><p className="text-xs text-muted-foreground">Os endereços abaixo vieram do seu exemplo. Chaves ficam protegidas e não aparecem na conversa.</p></div>
      </div>
      <ol className="space-y-2">
        {draft.steps.map((s, i) => <li key={s.id} className="border-b border-border/60 py-3 text-xs"><div className="font-mono text-foreground"><span className="mr-2 text-primary">{s.request.method}</span><span className="break-all">{s.request.url}</span></div><div className="mt-2 flex items-center gap-1.5 text-muted-foreground"><KeyRound className="h-3.5 w-3.5" /> {authLabel(s.auth)}</div>
          {(s.request.body !== undefined || Object.keys(s.request.headers).length > 0) && <details className="mt-2"><summary className="cursor-pointer text-muted-foreground">Dados da requisição</summary><pre className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap break-all text-xs">{JSON.stringify({ headers: s.request.headers, ...(s.request.body !== undefined ? { body: s.request.body } : {}) }, null, 2)}</pre></details>}
          {!automationId && s.auth.type !== "none" && <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {s.auth.type === "basic" && <Input autoComplete="off" aria-label={`Usuário da etapa ${i + 1}`} placeholder="Usuário" value={credentials[i]?.username ?? ""} onChange={(e) => setCredentials((c) => c.map((x, j) => j === i ? { ...x, username: e.target.value } : x))} />}
            <Input type="password" autoComplete="new-password" aria-label={`Credencial da etapa ${i + 1}`} placeholder={s.auth.type === "basic" ? "Senha" : "Cole a chave aqui"} value={credentials[i]?.secret ?? ""} onChange={(e) => setCredentials((c) => c.map((x, j) => j === i ? { ...x, secret: e.target.value } : x))} />
          </div>}</li>)}
      </ol>
      {automationId ? <div className="space-y-3"><p className="flex items-center gap-2 text-sm text-primary"><CheckCircle2 className="h-4 w-4" /> Integração salva — {existing.data?.status === "active" ? "ativa" : "pausada"}.</p>
        {existing.data?.status !== "active" && <>
          {draft.steps.filter((s) => s.request.method === "GET" && !/\{\{|\}\}/.test(JSON.stringify(s.request))).map((s) => <Button key={s.id} type="button" variant="outline" disabled={testMutation.isPending} onClick={() => { if (window.confirm("Esse GET está documentado como consulta sem alterações? A chamada será real e pode ter custo no serviço.")) testMutation.mutate(s.id); }}>{testMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Testar leitura · {s.id}</Button>)}
          <p className="text-xs text-muted-foreground">Sem execução real confirmada, o resultado externo ainda não está comprovado. Escritas não são disparadas como teste.</p>
          <label className="flex items-start gap-2 text-xs text-muted-foreground"><Checkbox checked={activateConsent} onCheckedChange={(v) => setActivateConsent(v === true)} />Autorizo a ativação do fluxo, sabendo que as etapas não testadas ainda podem falhar.</label>
          <Button type="button" disabled={!activateConsent || !existing.data || activateMutation.isPending} onClick={() => activateMutation.mutate()}>{activateMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Ativar integração</Button>
        </>}
        {existing.data?.status === "active" && <Button type="button" variant="outline" disabled={runMutation.isPending} onClick={() => { if (window.confirm("Executar agora fará chamadas reais à API. Continuar?")) runMutation.mutate(); }}>{runMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} Executar agora</Button>}
        {result && <p className="text-xs text-muted-foreground">{result}</p>}</div> : <>
        <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1.5"><Label htmlFor={`name-${messageId}`}>Nome</Label><Input id={`name-${messageId}`} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></div>
          <div className="space-y-1.5"><Label htmlFor={`kind-${messageId}`}>Quando executar</Label><select id={`kind-${messageId}`} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}><option value="manual">Somente quando eu pedir</option><option value="daily">Todo dia</option><option value="weekly">Toda semana</option></select></div>
          {kind !== "manual" && <div className="space-y-1.5"><Label htmlFor={`time-${messageId}`}>Horário</Label><Input id={`time-${messageId}`} type="time" value={time} onChange={(e) => setTime(e.target.value)} /></div>}
          {kind === "weekly" && <div className="space-y-1.5"><Label htmlFor={`day-${messageId}`}>Dia</Label><select id={`day-${messageId}`} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></div>}
          {inputs.map((k) => <div key={k} className="space-y-1.5"><Label htmlFor={`${k}-${messageId}`}>{k}</Label><Input id={`${k}-${messageId}`} value={values[k] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))} /></div>)}
        </div>
        <label className="flex items-start gap-2 text-xs text-muted-foreground"><Checkbox checked={confirmed} onCheckedChange={(v) => setConfirmed(v === true)} />Revisei os destinos e autorizo guardar estas conexões. A integração será salva pausada; nenhuma chamada será disparada agora.</label>
        <Button type="button" disabled={!complete || saveMutation.isPending || existing.isLoading} onClick={() => saveMutation.mutate()}>{saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Salvar integração</Button>
      </>}
    </section>
  );
}