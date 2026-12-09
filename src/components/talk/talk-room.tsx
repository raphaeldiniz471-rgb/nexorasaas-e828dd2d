// Peças visuais da sala do Nexora Talk. Só exibem dados reais da conta; sem dado, dizem que não há.
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bot, CheckCircle2, FileText, FlaskConical, Hammer, Loader2, Users, Wallet, Zap } from "lucide-react";
import { financeOverview } from "@/lib/finance/finance-ai.functions";
import { listSocialOverview } from "@/lib/social/social.functions";
import { listAdsConnections } from "@/lib/ads-connections.functions";
import { listAutomations } from "@/lib/assistant-workspace.functions";
import holo from "@/assets/nexora-talk-hologram.webp.asset.json";

export type TalkState = "idle" | "listening" | "processing" | "speaking" | "executing" | "done" | "error";
export type TalkTask = { kind: string; steps: string[]; step: number; done: boolean };

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const PANEL = "nx-talk-panel w-[min(76vw,280px)] shrink-0 snap-start p-3 md:w-full";
const LIVE = new Set(["connected", "active", "ok"]);

/** Figura holográfica: o reator no peito reage ao estado da conversa (ouvindo, pensando, falando). */
export function Hologram({ label, onTap }: { label: string; onTap: () => void }) {
  return (
    <div className="nx-talk-holo-wrap">
      <button type="button" onClick={onTap} aria-label={label} className="nx-talk-holo">
        <img src={holo.url} alt="" width={1104} height={1472} fetchPriority="high" decoding="async" draggable={false} className="nx-talk-figure h-full w-full" />
        <span aria-hidden className="nx-talk-reactor"><i /><i /><i /></span>
      </button>
    </div>
  );
}

function Head({ title, to, action }: { title: string; to?: "/financas" | "/assistente" | "/configuracoes"; action?: string }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <h2 className="nx-talk-kicker">{title}</h2>
      {to && <Link to={to} className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">{action}</Link>}
    </div>
  );
}
const Note = ({ children }: { children: React.ReactNode }) => <p className="text-xs leading-relaxed text-muted-foreground">{children}</p>;

function Finance({ enabled }: { enabled: boolean }) {
  const fn = useServerFn(financeOverview);
  const q = useQuery({ queryKey: ["talk-hud", "finance"], queryFn: () => fn(), enabled, retry: false, staleTime: 60_000 });
  const o = q.data?.overview;
  return (
    <section className={PANEL}>
      <Head title="Finanças · mês atual" to="/financas" action="Abrir" />
      {q.isLoading ? <Note>Lendo suas finanças…</Note>
        : q.isError || !o ? <Note>Não consegui ler suas finanças agora.</Note>
        : o.txCount === 0 && o.balance == null ? <Note>Nenhuma movimentação neste mês. Conecte uma conta em Finanças para eu acompanhar.</Note>
        : (
          <dl className="grid grid-cols-3 gap-2">
            {([["Entradas", o.income, "text-success"], ["Saídas", o.expense, "text-foreground"], ["Resultado", o.saved, o.saved < 0 ? "text-destructive" : "text-foreground"]] as const).map(([k, v, cls]) => (
              <div key={k} className="min-w-0">
                <dt className="text-[10px] text-muted-foreground">{k}</dt>
                <dd className={`nx-talk-value truncate text-[13px] font-semibold ${cls}`} title={brl.format(v)}>{brl.format(v)}</dd>
              </div>
            ))}
            <p className="col-span-3 text-[10px] text-muted-foreground">{o.txCount} lançamento{o.txCount === 1 ? "" : "s"}{o.balance != null ? ` · saldo ${brl.format(o.balance)}` : ""}</p>
          </dl>
        )}
    </section>
  );
}

function Connections({ enabled }: { enabled: boolean }) {
  const socialFn = useServerFn(listSocialOverview), adsFn = useServerFn(listAdsConnections);
  const social = useQuery({ queryKey: ["talk-hud", "social"], queryFn: () => socialFn(), enabled, retry: false, staleTime: 60_000 });
  const ads = useQuery({ queryKey: ["talk-hud", "ads"], queryFn: () => adsFn(), enabled, retry: false, staleTime: 60_000 });
  const has = (list: { status: string }[] | undefined) => (list?.length ? (list.some((r) => LIVE.has(r.status)) ? "on" : "wait") : "off");
  const acc = social.data?.accounts ?? [], items = ads.data?.items ?? [];
  const rows = [
    ["Instagram", has(acc.filter((a) => a.platform === "instagram"))],
    ["TikTok", has(acc.filter((a) => a.platform === "tiktok"))],
    ["Kwai", has(acc.filter((a) => a.platform === "kwai"))],
    ["Google Ads", has(items.filter((a) => a.provider === "google"))],
    ["Meta Ads", has(items.filter((a) => a.provider === "meta"))],
  ] as const;
  const loading = social.isLoading || ads.isLoading;
  return (
    <section className={PANEL}>
      <Head title="Redes e anúncios" to="/assistente" action="Conectar" />
      {loading ? <Note>Conferindo conexões…</Note> : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 md:grid-cols-1">
          {rows.map(([name, s]) => (
            <li key={name} className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate">{name}</span>
              <span className={`flex shrink-0 items-center gap-1.5 text-[10px] ${s === "on" ? "text-success" : s === "wait" ? "text-warning" : "text-muted-foreground"}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${s === "on" ? "bg-success" : s === "wait" ? "bg-warning" : "bg-muted-foreground/50"}`} />
                <span className="sr-only md:not-sr-only">{s === "on" ? "Conectada" : s === "wait" ? "Pendente" : "Não conectada"}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Actions({ enabled, task }: { enabled: boolean; task: TalkTask | null }) {
  const fn = useServerFn(listAutomations);
  const q = useQuery({ queryKey: ["talk-hud", "automations"], queryFn: () => fn(), enabled, retry: false, staleTime: 60_000 });
  const active = (q.data ?? []).filter((a) => a.status === "active").slice(0, 3);
  const pct = task ? Math.round((Math.min(task.step, task.steps.length) / task.steps.length) * 100) : 0;
  return (
    <section className={PANEL}>
      <Head title="Ações em andamento" />
      {task && (
        <div className="mb-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex min-w-0 items-center gap-1.5">{task.done ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" /> : <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" />}<span className="truncate">{task.done ? `${task.kind} pronto` : task.steps[Math.min(task.step, task.steps.length - 1)]}</span></span>
            <span className="nx-talk-value shrink-0 text-[11px] text-muted-foreground">{task.done ? "100%" : `${pct}%`}</span>
          </div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-border"><div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${task.done ? 100 : pct}%` }} /></div>
        </div>
      )}
      {q.isLoading ? <Note>Conferindo rotinas…</Note> : active.length ? (
        <ul className="space-y-1.5">
          {active.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate">{a.name}</span>
              <span className="shrink-0 text-[10px] text-muted-foreground">{a.next_run_at ? new Date(a.next_run_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "sem data"}</span>
            </li>
          ))}
        </ul>
      ) : !task && <Note>Nada em execução. Peça uma tarefa ou crie uma rotina no Assistente.</Note>}
    </section>
  );
}

const TOOLS = [
  { to: "/ai-builder", label: "Criar projeto", Icon: Hammer },
  { to: "/documentos", label: "Documentos", Icon: FileText },
  { to: "/financas", label: "Finanças", Icon: Wallet },
  { to: "/crm", label: "CRM", Icon: Users },
  { to: "/assistente", label: "Assistente", Icon: Bot },
  { to: "/jarvis/testes", label: "Testes", Icon: FlaskConical },
] as const;

function Tools() {
  return (
    <section className={PANEL}>
      <Head title="Ferramentas" />
      <ul className="grid grid-cols-6 gap-1.5 md:grid-cols-3">
        {TOOLS.map(({ to, label, Icon }) => (
          <li key={to}>
            <Link to={to} title={label} className="flex flex-col items-center gap-1 rounded-lg border border-border px-1 py-2.5 text-center text-[10px] text-muted-foreground transition-colors hover:border-primary hover:text-foreground md:py-2">
              <Icon className="h-4 w-4 text-primary" />
              <span className="sr-only w-full truncate md:not-sr-only">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Painéis da sala: fileira deslizante no celular, coluna no tablet, duas colunas laterais no computador. */
export function TalkPanels({ enabled, task, stateLabel, voice }: { enabled: boolean; task: TalkTask | null; stateLabel: string; voice: boolean }) {
  const online = typeof navigator === "undefined" ? true : navigator.onLine;
  const side = "contents lg:flex lg:min-h-0 lg:flex-col lg:gap-3 lg:overflow-y-auto";
  return (
    <div className="nx-talk-scroll order-2 flex min-h-0 snap-x gap-2.5 overflow-x-auto px-3 md:flex-col md:gap-3 md:overflow-x-hidden md:overflow-y-auto md:px-0 lg:contents">
      <div className={`${side} lg:order-1`}>
        <div className="hidden lg:block lg:pb-1">
          <p className="nx-talk-kicker">Sala de comando</p>
          <p className="mt-2 font-display text-2xl font-semibold leading-tight">Mais que uma IA, <span className="nx-hud-accent">uma presença.</span></p>
          <p className="mt-2 text-xs text-muted-foreground">Pensa · Planeja · Executa · Aprende · Evolui</p>
        </div>
        <Finance enabled={enabled} />
        <Connections enabled={enabled} />
      </div>
      <div className={`${side} lg:order-3`}>
        <section className={`${PANEL} hidden lg:block`}>
          <Head title="Nexora Talk" />
          <ul className="space-y-1.5 text-xs">
            <li className="flex items-center gap-2"><span className={`h-1.5 w-1.5 rounded-full ${online ? "bg-success" : "bg-destructive"}`} />{online ? "Online" : "Sem internet"}</li>
            <li className="flex items-center gap-2"><span className={`h-1.5 w-1.5 rounded-full ${voice ? "bg-success" : "bg-warning"}`} />{voice ? "Voz disponível neste navegador" : "Sem reconhecimento de voz; use o texto"}</li>
            <li className="flex items-center gap-2"><Zap className="h-3 w-3 text-primary" />{stateLabel}</li>
          </ul>
        </section>
        <Actions enabled={enabled} task={task} />
        <Tools />
      </div>
    </div>
  );
}
