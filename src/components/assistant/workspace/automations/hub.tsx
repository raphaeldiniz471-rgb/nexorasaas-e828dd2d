import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Activity, ArrowLeft, CalendarClock, Check, FileImage, History, Link2, ListChecks, Pause, Play, Plus, Settings2, ShieldAlert, Trash2, X } from "lucide-react";
import {
  addSocialAccount, confirmManualPublish, deleteSocialAutomation, listSocialAutomationEvents, listSocialOverview, listSocialRuns,
  removeSocialAccount, saveSocialAutomation, setSocialAutomationStatus, uploadSocialCreative,
} from "@/lib/social/social.functions";
import { completeSocialOAuth, startSocialOAuth } from "@/lib/social/oauth.functions";
import { PLATFORMS, PLATFORM_FIELDS, PLATFORM_LABEL, PLATFORM_MODE, type Frequency, type Platform } from "@/lib/social/social";
import socialPublishingCover from "@/assets/automations/publicacao-automatica-redes-sociais.png.asset.json";
import { AutomationsPanel } from "../panels";

/** Abre o popup oficial do TikTok/Instagram e conclui a conexão da conta. */
async function connectSocialAccount(
  platform: Platform,
  handle: string,
  fns: { add: (d: any) => Promise<any>; start: (d: any) => Promise<any>; complete: (d: any) => Promise<any> },
): Promise<any> {
  const acc = await fns.add({ data: { platform, handle } });
  if (platform === "kwai") return acc;
  const popup = window.open("", "nexora-social-oauth", "width=600,height=720");
  if (!popup) throw new Error("Popup bloqueado. Permita popups e tente de novo.");
  try {
    try { popup.document.title = "Conectando…"; popup.document.body.innerHTML = '<p style="font-family:sans-serif;padding:24px">Abrindo a página oficial de autorização…</p>'; } catch { /* ignore */ }
    const { authorizationUrl } = await fns.start({ data: { platform, accountId: acc.id } });
    const KEY = "nexora-social-oauth";
    const startedAt = Date.now();
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    popup.location.href = authorizationUrl;
    const result = await new Promise<{ handle: string | null }>((resolve, reject) => {
      let poll: number | undefined;
      let done = false;
      const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(KEY) : null;
      const cleanup = () => {
        done = true;
        window.removeEventListener("message", onMsg); window.removeEventListener("storage", onStorage);
        bc?.close(); if (poll !== undefined) window.clearInterval(poll);
      };
      const handle = (d: any) => {
        if (done || !d || (d.at && d.at < startedAt)) return;
        if (d.type === "socialOAuthConnected") { cleanup(); try { localStorage.removeItem(KEY); } catch { /* ignore */ } resolve({ handle: d.handle ?? null }); }
        else if (d.type === "socialOAuthFailed") { cleanup(); try { localStorage.removeItem(KEY); } catch { /* ignore */ } reject(new Error(d.error && d.error !== "incomplete" ? `A autorização não foi concluída: ${d.error}` : "A autorização não foi concluída.")); }
      };
      const readStored = () => { try { const v = localStorage.getItem(KEY); if (v) handle(JSON.parse(v)); } catch { /* ignore */ } };
      const onMsg = (e: MessageEvent) => { if (e.origin === window.location.origin) handle(e.data); };
      const onStorage = (e: StorageEvent) => { if (e.key === KEY) readStored(); };
      window.addEventListener("message", onMsg);
      window.addEventListener("storage", onStorage);
      if (bc) bc.onmessage = (e) => handle(e.data);
      // No celular o navegador informa "janela fechada" falsamente ao ir para o TikTok; não usamos isso para falhar.
      poll = window.setInterval(() => {
        readStored();
        if (!done && Date.now() - startedAt > 10 * 60 * 1000) { cleanup(); reject(new Error("Tempo esgotado. Tente conectar de novo.")); }
      }, 700);
    });
    try { popup.close(); } catch { /* ignore */ }
    return { ...acc, status: "connected", handle: result.handle ?? acc.handle };
  } catch (e) {
    popup.close();
    throw e;
  }
}

const fmt = (s?: string | null) => (s ? new Date(s).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—");
const WD = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const FREQ: Record<Frequency, string> = { now: "Publicar agora", once: "Uma vez", daily: "Todos os dias", weekly: "Semanalmente", days: "Dias específicos" };
const RUN_STATUS: Record<string, string> = { published: "Publicado", failed: "Falhou", pending_manual: "Aguardando publicação manual", pending: "Pendente" };

type View = { k: "overview" } | { k: "mine" } | { k: "wizard"; edit?: any } | { k: "detail"; id: string };

export function AutomationsHub() {
  const [view, setView] = useState<View>({ k: "mine" });
  const overviewFn = useServerFn(listSocialOverview);
  const qcHub = useQueryClient();
  const q = useQuery({ queryKey: ["social-overview"], queryFn: () => overviewFn() });

  // Ouvinte global: a autorização pode terminar em outra aba (celular congela a aba de origem).
  useEffect(() => {
    const KEY = "nexora-social-oauth";
    const refresh = () => qcHub.invalidateQueries({ queryKey: ["social-overview"] });
    const handle = (d: any) => {
      if (!d || !d.type) return;
      if (d.type === "socialOAuthConnected") { refresh(); toast.success("Conta conectada!"); }
      else if (d.type === "socialOAuthFailed" && d.error && d.error !== "incomplete") { refresh(); toast.error("Não consegui conectar.", { description: String(d.error) }); }
    };
    const readStored = () => { try { const v = localStorage.getItem(KEY); if (v) handle(JSON.parse(v)); } catch { /* ignore */ } };
    const onMsg = (e: MessageEvent) => { if (e.origin === window.location.origin) handle(e.data); };
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) readStored(); };
    const onVisible = () => { if (document.visibilityState === "visible") { readStored(); refresh(); } };
    const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(KEY) : null;
    if (bc) bc.onmessage = (e) => handle(e.data);
    window.addEventListener("message", onMsg);
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      bc?.close();
      window.removeEventListener("message", onMsg);
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [qcHub]);
  const tabs: { k: View["k"]; label: string }[] = [
    { k: "overview", label: "Visão geral" }, { k: "mine", label: "Minhas automações" },
  ];
  const top = view.k === "wizard" || view.k === "detail" ? null : view.k;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Automações</h2>
          <p className="text-sm text-muted-foreground">Automatize tarefas que a Nexora pode executar para você.</p>
        </div>
        <Button size="sm" className="gap-1" onClick={() => setView({ k: "wizard" })}><Plus className="h-4 w-4" /> Nova instância</Button>
      </div>
      {top && (
        <div className="flex gap-1 overflow-x-auto border-b border-border/60">
          {tabs.map((t) => (
            <button key={t.k} onClick={() => setView({ k: t.k } as View)}
              className={`whitespace-nowrap px-3 py-2 text-sm ${top === t.k ? "border-b-2 border-primary font-medium" : "text-muted-foreground"}`}>{t.label}</button>
          ))}
        </div>
      )}
      {view.k === "overview" && <Overview data={q.data} open={(id) => setView({ k: "detail", id })} />}
      {view.k === "mine" && (
        <><AutomationsPanel /><AutomationCatalog data={q.data} open={(id) => setView({ k: "detail", id })} create={() => setView({ k: "wizard" })} /></>
      )}
      {view.k === "wizard" && q.data && <Wizard data={q.data} edit={view.edit} onDone={(id) => setView(id ? { k: "detail", id } : { k: "mine" })} />}
      {view.k === "detail" && q.data && <Detail data={q.data} id={view.id} back={() => setView({ k: "mine" })} edit={(a) => setView({ k: "wizard", edit: a })} />}
    </div>
  );
}

function automationState(a: any, runs: any[] = []) {
  if (runs[0]?.status === "failed") return { label: "Com erro", tone: "destructive" as const };
  if (a.status === "draft") return { label: "Configurando", tone: "secondary" as const };
  if (a.status === "paused") return { label: "Pausada", tone: "outline" as const };
  if (a.frequency === "once" && a.last_run_at && !a.next_run_at) return { label: "Concluída", tone: "secondary" as const };
  return { label: "Ativa", tone: "default" as const };
}

function StatusDot({ automation, runs = [] }: { automation: any; runs?: any[] }) {
  const state = automationState(automation, runs);
  return <Badge variant={state.tone}>{state.label}</Badge>;
}

function platformsOf(a: any, accounts: any[]) {
  return [...new Set(accounts.filter((x) => a.account_ids?.includes(x.id)).map((x) => PLATFORM_LABEL[x.platform as Platform]))];
}

function Overview({ data, open }: { data: any; open: (id: string) => void }) {
  const autos = data?.automations ?? [];
  const active = autos.filter((a: any) => a.status === "active");
  const next = active.filter((a: any) => a.next_run_at).sort((a: any, b: any) => a.next_run_at.localeCompare(b.next_run_at))[0];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {[["Ativas", active.length], ["Pausadas", autos.filter((a: any) => a.status === "paused").length], ["Contas", data?.accounts?.length ?? 0]].map(([l, v]) => (
          <div key={l as string} className="rounded-xl border border-border/60 bg-card/40 p-3"><div className="text-2xl font-semibold">{v}</div><div className="text-xs text-muted-foreground">{l}</div></div>
        ))}
      </div>
      {next ? (
        <button onClick={() => open(next.id)} className="w-full rounded-xl border border-border/60 bg-card/40 p-4 text-left">
          <div className="text-xs text-muted-foreground">Próxima execução</div>
          <div className="font-medium">{next.name} · {fmt(next.next_run_at)}</div>
        </button>
      ) : <p className="text-sm text-muted-foreground">Nenhuma execução agendada.</p>}
    </div>
  );
}

function AutomationCatalog({ data, open, create }: { data: any; open: (id: string) => void; create: () => void }) {
  const autos = data?.automations ?? [];
  const current = autos[0];
  const connected = (data?.accounts ?? []).filter((a: any) => a.status === "connected" || a.status === "manual").length;
  return (
    <section aria-labelledby="automation-catalog-title" className="space-y-4">
      <div>
        <p className="text-xs font-medium uppercase text-primary">Biblioteca Nexora</p>
        <h3 id="automation-catalog-title" className="text-lg font-semibold">Minhas Automações</h3>
      </div>
      <article className="group overflow-hidden rounded-lg border border-border/60 bg-card shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg">
        <div className="aspect-video overflow-hidden bg-muted">
          <img src={socialPublishingCover.url} alt="Publicação automática nas redes sociais" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.025]" />
        </div>
        <div className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end sm:p-5">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-base font-semibold sm:text-lg">Publicação automática nas redes sociais</h4>
              {current ? <StatusDot automation={current} /> : <Badge variant="secondary">Configurando</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">Publica criativos automaticamente com as integrações oficiais disponíveis.</p>
            <p className="text-xs text-muted-foreground">TikTok · Instagram · Kwai · {connected} conta(s) pronta(s) · {autos.length} instância(s)</p>
          </div>
          <Button className="w-full sm:w-auto" onClick={() => current ? open(current.id) : create()}>{current ? "ABRIR AUTOMAÇÃO" : "CONFIGURAR AUTOMAÇÃO"}</Button>
        </div>
      </article>
    </section>
  );
}

const STEPS = ["Contas", "Conteúdo", "Configuração", "Agendamento", "Revisão", "Ativação"];

function Wizard({ data, edit, onDone }: { data: any; edit?: any; onDone: (id?: string) => void }) {
  const qc = useQueryClient();
  const addFn = useServerFn(addSocialAccount);
  const rmFn = useServerFn(removeSocialAccount);
  const saveFn = useServerFn(saveSocialAutomation);
  const startFn = useServerFn(startSocialOAuth);
  const completeFn = useServerFn(completeSocialOAuth);
  const uploadFn = useServerFn(uploadSocialCreative);
  const [uploading, setUploading] = useState(false);
  const pickFromGallery = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      for (const f of Array.from(files)) {
        if (f.size > 20 * 1024 * 1024) { toast.error(`${f.name} passa de 20 MB.`); continue; }
        const b64 = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] ?? ""); r.onerror = no; r.readAsDataURL(f); });
        const row: any = await uploadFn({ data: { filename: f.name, mime_type: f.type || "video/mp4", content_base64: b64 } });
        setCreativeIds((x) => [...x, row.id]);
      }
      refresh();
      toast.success("Adicionado da galeria");
    } catch (e: any) { toast.error("Não consegui enviar.", { description: e?.message }); }
    finally { setUploading(false); }
  };
  const [connecting, setConnecting] = useState<Platform | null>(null);
  const [step, setStep] = useState(0);
  const [name, setName] = useState(edit?.name ?? "Conteúdo diário");
  const [accountIds, setAccountIds] = useState<string[]>(edit?.account_ids ?? []);
  const [creativeIds, setCreativeIds] = useState<string[]>(edit?.creative_ids ?? []);
  const [same, setSame] = useState<boolean>(edit?.same_config ?? true);
  const [config, setConfig] = useState<Record<string, Record<string, string>>>(edit?.config ?? { shared: {} });
  const [frequency, setFrequency] = useState<Frequency>(edit?.frequency ?? "daily");
  const [weekdays, setWeekdays] = useState<number[]>(edit?.weekdays ?? []);
  const [times, setTimes] = useState<string[]>(edit?.times ?? ["19:30"]);
  const [runAt, setRunAt] = useState<string>(edit?.run_at ? new Date(new Date(edit.run_at).getTime() - new Date(edit.run_at).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
  const [handles, setHandles] = useState<Record<Platform, string>>({ tiktok: "", instagram: "", kwai: "" });
  const [filter, setFilter] = useState("all");
  const refresh = () => qc.invalidateQueries({ queryKey: ["social-overview"] });

  const chosen = data.accounts.filter((a: any) => accountIds.includes(a.id));
  const chosenPlatforms = [...new Set(chosen.map((a: any) => a.platform))] as Platform[];
  const groups = useMemo(() => [...new Set(data.creatives.map((c: any) => c.conversation_id).filter(Boolean))] as string[], [data.creatives]);
  const creatives = data.creatives.filter((c: any) => filter === "all" || (filter === "video" ? c.mime_type?.startsWith("video/") : c.conversation_id === filter));
  const toggle = (arr: any[], v: any, set: (x: any[]) => void) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const can = [accountIds.length > 0, creativeIds.length > 0, true,
    times.length > 0 && (frequency !== "days" && frequency !== "weekly" || weekdays.length > 0) && (frequency !== "once" || !!runAt), !!name.trim(), true][step];

  const save = useMutation({
    mutationFn: (activate: boolean) => saveFn({ data: {
      id: edit?.id, name, account_ids: accountIds, creative_ids: creativeIds, same_config: same, config, frequency,
      weekdays, times, run_at: frequency === "once" && runAt ? new Date(runAt).toISOString() : null, timezone: "America/Sao_Paulo", activate,
    } }),
    onSuccess: (r: any) => { refresh(); toast.success(r.status === "active" ? "Automação ativada" : "Rascunho salvo"); onDone(r.id); },
    onError: (e: any) => toast.error("Não consegui salvar.", { description: e?.message }),
  });

  const fieldBlock = (key: string, fields: { key: string; label: string; max: number }[]) => (
    <div className="space-y-2">
      {fields.map((f) => (
        <div key={f.key}>
          <Label className="text-xs">{f.label}</Label>
          {f.key === "title" || f.key === "hashtags"
            ? <Input maxLength={f.max} value={config[key]?.[f.key] ?? ""} placeholder={f.key === "hashtags" ? "#nexora #conteudo" : ""} onChange={(e) => setConfig({ ...config, [key]: { ...config[key], [f.key]: e.target.value } })} />
            : <Textarea rows={3} maxLength={f.max} value={config[key]?.[f.key] ?? ""} onChange={(e) => setConfig({ ...config, [key]: { ...config[key], [f.key]: e.target.value } })} />}
        </div>
      ))}
    </div>
  );
  const sharedFields = PLATFORM_FIELDS.tiktok.filter((f) => chosenPlatforms.length === 0 || chosenPlatforms.some((p) => PLATFORM_FIELDS[p].some((x) => x.key === f.key)))
    .concat(chosenPlatforms.includes("instagram") ? [PLATFORM_FIELDS.instagram[0]] : []);

  return (
    <div className="space-y-4">
      <button className="inline-flex items-center gap-1 text-sm text-muted-foreground" onClick={() => onDone(edit?.id)}><ArrowLeft className="h-4 w-4" /> Automações</button>
      <div>
        <h3 className="text-lg font-semibold">Automação de redes sociais</h3>
        <p className="text-sm text-muted-foreground">Publique seus criativos automaticamente nas suas contas conectadas.</p>
      </div>
      <ol className="flex gap-1 overflow-x-auto text-xs">
        {STEPS.map((s, i) => (
          <li key={s} className={`whitespace-nowrap rounded-full px-3 py-1 ${i === step ? "bg-primary text-primary-foreground" : i < step ? "bg-secondary" : "text-muted-foreground"}`}>{i + 1}. {s}</li>
        ))}
      </ol>

      <div className="rounded-2xl border border-border/60 bg-card/40 p-4">
        {step === 0 && (
          <div className="space-y-4">
            <h4 className="font-medium">Contas sociais</h4>
            {PLATFORMS.map((p) => {
              const accs = data.accounts.filter((a: any) => a.platform === p);
              return (
                <div key={p} className="rounded-xl border border-border/50 p-3">
                  <div className="font-medium">{PLATFORM_LABEL[p]}</div>
                  <p className="text-xs text-muted-foreground">{PLATFORM_MODE[p].note}</p>
                  <div className="mt-2 space-y-1">
                    {accs.map((a: any) => (
                      <label key={a.id} className="flex items-center gap-2 text-sm">
                        <Checkbox checked={accountIds.includes(a.id)} onCheckedChange={() => toggle(accountIds, a.id, setAccountIds)} />
                        <span>{a.handle}</span>
                        <span className="text-xs text-muted-foreground">{a.status === "connected" ? "✓ Conectado" : a.status === "manual" ? "Publicação assistida" : "Aguardando autorização"}</span>
                        {a.status === "pending_auth" && p !== "kwai" && (
                          <button className="text-xs text-primary underline" disabled={connecting === p} onClick={(e) => {
                            e.preventDefault();
                            setConnecting(p);
                            connectSocialAccount(p, a.handle, { add: addFn, start: startFn, complete: completeFn })
                              .then(() => { refresh(); toast.success(`${PLATFORM_LABEL[p]} conectado!`); })
                              .catch((err: any) => toast.error("Não consegui conectar.", { description: err?.message }))
                              .finally(() => setConnecting(null));
                          }}>Autorizar</button>
                        )}
                        <button className="ml-auto text-muted-foreground" title="Remover" onClick={(e) => { e.preventDefault(); rmFn({ data: { id: a.id } }).then(refresh); }}><X className="h-3.5 w-3.5" /></button>
                      </label>
                    ))}
                  </div>
                  <div className="mt-2 flex gap-2">
                    <Input placeholder="@usuario (opcional)" value={handles[p]} onChange={(e) => setHandles({ ...handles, [p]: e.target.value })} />
                    <Button size="sm" variant="secondary" disabled={connecting === p} onClick={() => {
                      setConnecting(p);
                      connectSocialAccount(p, handles[p], { add: addFn, start: startFn, complete: completeFn })
                        .then((r: any) => {
                          setHandles({ ...handles, [p]: "" });
                          setAccountIds((x) => (x.includes(r.id) ? x : [...x, r.id]));
                          refresh();
                          toast.success(p === "kwai" ? "Conta adicionada." : `${PLATFORM_LABEL[p]} conectado de verdade!`);
                        })
                        .catch((e: any) => toast.error("Não consegui conectar.", { description: e?.message }))
                        .finally(() => setConnecting(null));
                    }}><Plus className="h-4 w-4" /> {connecting === p ? "Conectando…" : "Conectar"}</Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-3">
            <h4 className="font-medium">Quais criativos serão publicados?</h4>
            <label className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-primary/60 px-3 py-4 text-sm text-primary ${uploading ? "opacity-60" : ""}`}>
              <Plus className="h-4 w-4" /> {uploading ? "Enviando…" : "Adicionar da galeria"}
              <input type="file" accept="video/*,image/*" multiple className="hidden" disabled={uploading} onChange={(e) => { pickFromGallery(e.target.files); e.target.value = ""; }} />
            </label>
            <div className="flex flex-wrap gap-2 text-xs">
              {[["all", "Todos"], ["video", "Somente vídeos"], ...groups.slice(0, 6).map((g, i) => [g, `Projeto ${i + 1}`])].map(([k, l]) => (
                <button key={k} onClick={() => setFilter(k)} className={`rounded-full border px-3 py-1 ${filter === k ? "border-primary text-primary" : "border-border/60"}`}>{l}</button>
              ))}
              <span className="rounded-full border border-dashed border-border/60 px-3 py-1 text-muted-foreground">Criativos futuros — em breve</span>
            </div>
            {!creatives.length ? <p className="text-sm text-muted-foreground">Nenhum arquivo encontrado. Gere ou envie seus criativos pelo Assistente.</p> : (
              <>
                <Button size="sm" variant="ghost" onClick={() => setCreativeIds([...new Set([...creativeIds, ...creatives.map((c: any) => c.id)])])}>Selecionar todos</Button>
                <div className="max-h-72 space-y-1 overflow-y-auto">
                  {creatives.map((c: any) => (
                    <label key={c.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-secondary/50">
                      <Checkbox checked={creativeIds.includes(c.id)} onCheckedChange={() => toggle(creativeIds, c.id, setCreativeIds)} />
                      <span className="min-w-0 flex-1 truncate">{c.title || c.filename}</span>
                      <span className="text-xs text-muted-foreground">{c.mime_type?.split("/")[0]}</span>
                    </label>
                  ))}
                </div>
              </>
            )}
            <p className="text-xs text-muted-foreground">{creativeIds.length} selecionado(s). A cada execução, o próximo criativo da lista é publicado.</p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h4 className="font-medium">Configurar publicação</h4>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={same} onCheckedChange={(v) => setSame(!!v)} /> Usar a mesma configuração</label>
            {same ? fieldBlock("shared", sharedFields) : chosenPlatforms.map((p) => (
              <div key={p} className="rounded-xl border border-border/50 p-3"><div className="mb-2 font-medium">{PLATFORM_LABEL[p]}</div>{fieldBlock(p, PLATFORM_FIELDS[p])}</div>
            ))}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h4 className="font-medium">Quando publicar?</h4>
            <div className="grid gap-2 sm:grid-cols-3">
              {(Object.keys(FREQ) as Frequency[]).map((f) => (
                <button key={f} onClick={() => setFrequency(f)} className={`rounded-xl border px-3 py-2 text-left text-sm ${frequency === f ? "border-primary" : "border-border/60"}`}>{frequency === f ? "●" : "○"} {FREQ[f]}</button>
              ))}
            </div>
            {(frequency === "weekly" || frequency === "days") && (
              <div className="flex flex-wrap gap-1">{WD.map((d, i) => (
                <button key={d} onClick={() => frequency === "weekly" ? setWeekdays([i]) : toggle(weekdays, i, setWeekdays)}
                  className={`rounded-lg border px-3 py-1.5 text-sm ${weekdays.includes(i) ? "border-primary text-primary" : "border-border/60"}`}>{d}</button>
              ))}</div>
            )}
            {frequency === "once" && <div><Label>Data e hora</Label><Input type="datetime-local" value={runAt} onChange={(e) => setRunAt(e.target.value)} /></div>}
            {frequency !== "now" && frequency !== "once" && (
              <div className="space-y-2">
                <Label>Horários</Label>
                {times.map((t, i) => (
                  <div key={i} className="flex gap-2">
                    <Input type="time" value={t} onChange={(e) => setTimes(times.map((x, j) => (j === i ? e.target.value : x)))} />
                    {times.length > 1 && <Button size="icon" variant="ghost" onClick={() => setTimes(times.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>}
                  </div>
                ))}
                <Button size="sm" variant="ghost" onClick={() => setTimes([...times, "12:00"])}><Plus className="h-4 w-4" /> Horário</Button>
              </div>
            )}
            <p className="text-xs text-muted-foreground">Fuso horário: America/Sao_Paulo</p>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3 text-sm">
            <h4 className="font-medium">Revisar automação</h4>
            <div><Label>Nome</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><span className="text-muted-foreground">Contas:</span>{chosen.map((a: any) => <div key={a.id}>✓ {PLATFORM_LABEL[a.platform as Platform]} — {a.handle}</div>)}</div>
            <div><span className="text-muted-foreground">Criativos:</span> {creativeIds.length} selecionados</div>
            <div><span className="text-muted-foreground">Frequência:</span> {FREQ[frequency]}{weekdays.length && (frequency === "weekly" || frequency === "days") ? ` (${weekdays.map((d) => WD[d]).join(", ")})` : ""}</div>
            {frequency !== "now" && <div><span className="text-muted-foreground">Horário:</span> {frequency === "once" ? fmt(runAt) : times.join(", ")}</div>}
            <Button size="sm" variant="ghost" onClick={() => setStep(0)}>Editar</Button>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-3 text-sm">
            <h4 className="font-medium">Ativação</h4>
            <p className="text-muted-foreground">Ao ativar, a Nexora executa nos horários definidos. TikTok e Instagram publicam sozinhos nas contas conectadas; o Kwai fica pronto para você publicar e confirmar no histórico.</p>
            <div className="flex flex-wrap gap-2">
              <Button disabled={save.isPending} onClick={() => save.mutate(true)}>Ativar automação</Button>
              <Button variant="ghost" disabled={save.isPending} onClick={() => save.mutate(false)}>Salvar rascunho</Button>
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-between">
        <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Voltar</Button>
        {step < 5 && <Button disabled={!can} onClick={() => setStep(step + 1)}>Continuar</Button>}
      </div>
    </div>
  );
}

function Detail({ data, id, back, edit }: { data: any; id: string; back: () => void; edit: (a: any) => void }) {
  const qc = useQueryClient();
  const a = data.automations.find((x: any) => x.id === id);
  const runsFn = useServerFn(listSocialRuns);
  const eventsFn = useServerFn(listSocialAutomationEvents);
  const setFn = useServerFn(setSocialAutomationStatus);
  const delFn = useServerFn(deleteSocialAutomation);
  const confirmFn = useServerFn(confirmManualPublish);
  const runs = useQuery({ queryKey: ["social-runs", id], queryFn: () => runsFn({ data: { automationId: id } }) });
  const events = useQuery({ queryKey: ["social-events", id], queryFn: () => eventsFn({ data: { automationId: id } }) });
  if (!a) return <Button variant="ghost" onClick={back}>Voltar</Button>;
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["social-overview"] });
    qc.invalidateQueries({ queryKey: ["social-runs", id] });
    qc.invalidateQueries({ queryKey: ["social-events", id] });
  };
  const byTime = (runs.data ?? []).reduce((m: Record<string, any[]>, r: any) => ((m[r.scheduled_for] ??= []).push(r), m), {});
  const selectedAccounts = data.accounts.filter((account: any) => a.account_ids?.includes(account.id));
  const selectedCreatives = data.creatives.filter((creative: any) => a.creative_ids?.includes(creative.id));
  const published = (runs.data ?? []).filter((run: any) => run.status === "published").length;
  const failures = (runs.data ?? []).filter((run: any) => run.status === "failed");
  const tabItems = [
    ["overview", "Visão geral", Activity], ["config", "Configuração", Settings2], ["accounts", "Contas", Link2],
    ["content", "Conteúdo", FileImage], ["schedule", "Agendamento", CalendarClock], ["runs", "Execuções", ListChecks],
    ["history", "Histórico", History], ["logs", "Logs e erros", ShieldAlert],
  ] as const;

  return (
    <div className="min-w-0 space-y-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-border/60 pb-4">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2"><StatusDot automation={a} runs={runs.data} /><span className="text-xs text-muted-foreground">Publicação automática nas redes sociais</span></div>
          <h3 className="truncate text-xl font-semibold">{a.name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">Ambiente independente para configurar, executar e acompanhar suas publicações.</p>
        </div>
        <Button size="icon" variant="ghost" aria-label="Fechar automação" title="Fechar automação" onClick={back}><X className="h-5 w-5" /></Button>
      </div>
      <Tabs defaultValue="overview" className="min-w-0">
        <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto bg-muted/60 p-1">
          {tabItems.map(([value, label, Icon]) => <TabsTrigger key={value} value={value} className="shrink-0 gap-1.5"><Icon className="h-3.5 w-3.5" />{label}</TabsTrigger>)}
        </TabsList>

        <TabsContent value="overview" className="space-y-5">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[["Próxima execução", fmt(a.next_run_at)], ["Última execução", fmt(a.last_run_at)], ["Publicações", published], ["Contas", selectedAccounts.length]].map(([label, value]) => (
              <div key={label as string} className="border-b border-border/60 p-3"><div className="text-xs text-muted-foreground">{label}</div><div className="mt-1 font-semibold">{value}</div></div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => edit(a)}><Settings2 className="h-4 w-4" /> Configurar</Button>
            {a.status === "active"
              ? <Button size="sm" variant="secondary" onClick={() => setFn({ data: { id, status: "paused" } }).then(refresh)}><Pause className="h-4 w-4" /> Pausar</Button>
              : <Button size="sm" onClick={() => setFn({ data: { id, status: "active" } }).then(refresh)}><Play className="h-4 w-4" /> {a.status === "draft" ? "Ativar" : "Reativar"}</Button>}
          </div>
          <ExecutionGroups groups={Object.entries(byTime).slice(0, 3)} confirm={(runId) => confirmFn({ data: { id: runId } }).then(refresh)} empty="Ainda não houve execuções." />
        </TabsContent>

        <TabsContent value="config" className="space-y-4">
          <SectionHeading title="Configuração" description="Título, legenda, hashtags e ajustes específicos por plataforma." action={<Button size="sm" onClick={() => edit(a)}>Editar configuração</Button>} />
          <div className="space-y-3">{Object.entries((a.config as Record<string, Record<string, string>>) ?? {}).map(([scope, fields]) => <div key={scope} className="border-b border-border/60 pb-3"><div className="text-xs font-medium text-muted-foreground">{scope === "shared" ? "Configuração compartilhada" : PLATFORM_LABEL[scope as Platform]}</div>{Object.entries(fields).filter(([, value]) => value).map(([key, value]) => <p key={key} className="mt-1 text-sm"><span className="text-muted-foreground">{key}:</span> {value}</p>)}</div>)}</div>
        </TabsContent>

        <TabsContent value="accounts" className="space-y-4">
          <SectionHeading title="Contas e integrações" description="Cada rede usa seu próprio fluxo oficial de conexão." action={<Button size="sm" onClick={() => edit(a)}>Gerenciar contas</Button>} />
          <div className="divide-y divide-border/60">{selectedAccounts.map((account: any) => <div key={account.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3"><div className="min-w-0"><div className="font-medium">{PLATFORM_LABEL[account.platform as Platform]}</div><div className="truncate text-sm text-muted-foreground">{account.handle}</div></div><Badge variant={account.status === "connected" ? "default" : "secondary"}>{account.status === "connected" ? "Conectada" : "Assistida"}</Badge></div>)}</div>
        </TabsContent>

        <TabsContent value="content" className="space-y-4">
          <SectionHeading title="Conteúdo" description="Criativos selecionados para esta instância." action={<Button size="sm" onClick={() => edit(a)}>Selecionar criativos</Button>} />
          <div className="divide-y divide-border/60">{selectedCreatives.map((creative: any) => <div key={creative.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3"><FileImage className="h-4 w-4 text-primary" /><span className="truncate text-sm">{creative.title || creative.filename}</span><span className="text-xs text-muted-foreground">{creative.mime_type?.split("/")[0]}</span></div>)}</div>
        </TabsContent>

        <TabsContent value="schedule" className="space-y-4">
          <SectionHeading title="Agendamento" description="Horários interpretados no fuso de São Paulo." action={<Button size="sm" onClick={() => edit(a)}>Editar agenda</Button>} />
          <dl className="grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-muted-foreground">Frequência</dt><dd>{FREQ[a.frequency as Frequency]}</dd></div><div><dt className="text-muted-foreground">Horários</dt><dd>{a.frequency === "once" ? fmt(a.run_at) : a.times?.join(", ") || "—"}</dd></div><div><dt className="text-muted-foreground">Dias</dt><dd>{a.weekdays?.length ? a.weekdays.map((day: number) => WD[day]).join(", ") : "Todos os dias"}</dd></div><div><dt className="text-muted-foreground">Fuso horário</dt><dd>{a.timezone}</dd></div></dl>
        </TabsContent>

        <TabsContent value="runs"><ExecutionGroups groups={Object.entries(byTime)} confirm={(runId) => confirmFn({ data: { id: runId } }).then(refresh)} empty="Ainda não houve execuções." /></TabsContent>

        <TabsContent value="history" className="space-y-3">
          <SectionHeading title="Histórico" description="Alterações, ativações, pausas e resultados desta instância." />
          {events.data?.length ? events.data.map((event: any) => <div key={event.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 border-b border-border/60 py-3"><Activity className="mt-0.5 h-4 w-4 text-primary" /><div><p className="text-sm font-medium">{event.summary}</p><p className="text-xs text-muted-foreground">{fmt(event.created_at)}{event.platform ? ` · ${PLATFORM_LABEL[event.platform as Platform]}` : ""}</p></div></div>) : <p className="text-sm text-muted-foreground">O histórico começa na próxima alteração desta automação.</p>}
        </TabsContent>

        <TabsContent value="logs" className="space-y-3">
          <SectionHeading title="Logs e erros" description="Diagnóstico das falhas por conta, plataforma e horário." />
          {failures.length ? failures.map((run: any) => <div key={run.id} className="border-l-2 border-destructive py-2 pl-3"><div className="flex flex-wrap items-center gap-2 text-sm font-medium"><span>{PLATFORM_LABEL[run.platform as Platform]}</span><span className="text-destructive">Falhou</span></div><p className="mt-1 text-sm text-muted-foreground">{run.error}</p><p className="mt-1 text-xs text-muted-foreground">{run.handle} · {fmt(run.scheduled_for)}</p></div>) : <p className="text-sm text-muted-foreground">Nenhum erro registrado.</p>}
          <div className="border-t border-border/60 pt-4"><Button size="sm" variant="destructive" onClick={() => delFn({ data: { id } }).then(() => { refresh(); back(); })}><Trash2 className="h-4 w-4" /> Excluir instância</Button></div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function SectionHeading({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3"><div className="min-w-0"><h4 className="font-semibold">{title}</h4><p className="text-sm text-muted-foreground">{description}</p></div>{action}</div>;
}

function ExecutionGroups({ groups, confirm, empty }: { groups: [string, unknown][]; confirm: (id: string) => void; empty: string }) {
  if (!groups.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return <div className="space-y-3">{groups.map(([time, rows]) => <section key={time} className="border-b border-border/60 pb-3"><div className="mb-2 text-sm font-medium">{fmt(time)}</div><div className="space-y-2">{(rows as any[]).map((run) => <div key={run.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm"><div className="min-w-0"><span className="font-medium">{PLATFORM_LABEL[run.platform as Platform]}</span><span className="ml-2 truncate text-xs text-muted-foreground">{run.handle}</span>{run.error && <p className="truncate text-xs text-muted-foreground">{run.error}</p>}</div><div className="flex items-center gap-2"><Badge variant={run.status === "published" ? "default" : run.status === "failed" ? "destructive" : "secondary"}>{RUN_STATUS[run.status]}</Badge>{run.status === "pending_manual" && <Button size="sm" variant="ghost" onClick={() => confirm(run.id)}><Check className="h-3.5 w-3.5" /> Confirmar</Button>}</div></div>)}</div></section>)}</div>;
}
