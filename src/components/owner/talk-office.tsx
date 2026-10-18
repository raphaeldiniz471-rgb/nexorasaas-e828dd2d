import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Activity, Bell, BellOff, Download, FileText, FlaskConical, Mic, MessageSquare, Phone, PhoneOff, Send, Settings, Shield, Zap, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { getTalkMonitor } from "@/lib/talk-core/monitor.functions";
import { answerOwner, buildOffice, newAlerts, platformStatus, poseOf, type Avatar } from "@/lib/talk-core/office";
import { runOfficeTest, TEST_AGENTS, type TestKind, type TestResult } from "@/lib/talk-core/office-tests";
import officeBg from "@/assets/owner-office-bg.jpg";
import avatarAsset from "@/assets/nexora-avatar-reference.png.asset.json";

type Tab = "escritorio" | "agentes" | "tarefas" | "testes" | "relatorios" | "config";
const TABS: { key: Tab; label: string }[] = [
  { key: "escritorio", label: "Escritório IA" }, { key: "agentes", label: "Agentes" }, { key: "tarefas", label: "Tarefas" },
  { key: "testes", label: "Testes" }, { key: "relatorios", label: "Relatórios" }, { key: "config", label: "Configurações" },
];
const STATE_LABEL: Record<Avatar["state"], string> = { trabalhando: "Trabalhando", investigando: "Investigando falhas", vigilante: "Em descanso, vigilante", indisponível: "Fonte indisponível", planejado: "Planejado" };
const POSE_LABEL = { testando: "Em pé, testando", trabalhando: "Sentado, trabalhando", alerta: "Em pé, em alerta", descansando: "Descansando", ausente: "Fora do posto" } as const;
/** Posição de cada posto no cenário (% da largura/altura) e tom do avatar. */
const SEATS: Record<string, { x: number; y: number; hue: number }> = {
  nexus: { x: 50, y: 30, hue: 0 }, forge: { x: 17, y: 30, hue: 120 }, atlas: { x: 34, y: 41, hue: 270 }, canvas: { x: 30, y: 55, hue: 300 },
  sentinel: { x: 84, y: 30, hue: 330 }, beacon: { x: 66, y: 41, hue: 40 }, flux: { x: 18, y: 72, hue: 150 }, aegis: { x: 82, y: 72, hue: 200 },
};
type Settings = { notify: boolean; calls: boolean; voice: boolean; refresh: number };
const DEFAULTS: Settings = { notify: true, calls: true, voice: true, refresh: 15 };
type Msg = { who: string; text: string; at: number };

async function speak(text: string, ref: React.MutableRefObject<HTMLAudioElement | null>) {
  try {
    const { data } = await supabase.auth.getSession();
    const res = await fetch("/api/talk-tts", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` }, body: JSON.stringify({ text }) });
    if (!res.ok) throw new Error();
    ref.current?.pause();
    const a = new Audio(URL.createObjectURL(await res.blob())); ref.current = a; await a.play();
  } catch { try { speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(text), { lang: "pt-BR" })); } catch { /* só texto */ } }
}
function ring(on: boolean, ctxRef: React.MutableRefObject<{ ctx: AudioContext; t: number } | null>) {
  if (!on) { if (ctxRef.current) { clearInterval(ctxRef.current.t); void ctxRef.current.ctx.close(); ctxRef.current = null; } return; }
  try {
    const ctx = new AudioContext();
    const beep = () => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; g.gain.value = 0.08; o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.4); };
    beep(); ctxRef.current = { ctx, t: window.setInterval(beep, 1200) };
  } catch { /* sem áudio */ }
}

/** Posto no cenário: os agentes já estão desenhados na sala; aqui só a luz do chão e a placa do posto mudam com o estado real. */
function Agent({ a, testing, onClick }: { a: Avatar; testing: boolean; onClick: () => void }) {
  const seat = SEATS[a.id] ?? { x: 50, y: 70, hue: 0 };
  const pose = poseOf(a, testing);
  const alert = pose === "alerta";
  return <button onClick={onClick} style={{ left: `${seat.x}%`, top: `${seat.y}%` }} aria-label={`${a.area}: ${POSE_LABEL[pose]}`}
    className="group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center focus:outline-none">
    <span aria-hidden className={`pointer-events-none absolute left-1/2 top-[110%] h-6 w-40 -translate-x-1/2 rounded-[50%] blur-md ${alert ? "bg-destructive/60 ow-ring" : pose === "testando" ? "bg-primary/70 ow-ring" : pose === "ausente" ? "bg-muted/20" : "bg-primary/30"}`} />
    <span className={`whitespace-nowrap rounded-md border bg-background/40 px-2 py-0.5 text-[11px] font-semibold tracking-wide backdrop-blur-sm transition group-hover:bg-background/70 ${alert ? "border-destructive text-destructive" : "border-primary/40 text-foreground"}`}>{a.area}</span>
    <span className="mt-0.5 text-[10px] text-muted-foreground">{POSE_LABEL[pose]}</span>
  </button>;
}

export function TalkOffice({ onExit }: { onExit?: () => void }) {
  const [cfg, setCfg] = useState<Settings>(DEFAULTS);
  useEffect(() => { try { setCfg({ ...DEFAULTS, ...JSON.parse(localStorage.getItem("nx-office-cfg") || "{}") }); } catch { /* padrão */ } }, []);
  const saveCfg = (p: Partial<Settings>) => setCfg((c) => { const n = { ...c, ...p }; localStorage.setItem("nx-office-cfg", JSON.stringify(n)); return n; });

  const query = useQuery({ queryKey: ["owner-talk-office"], queryFn: useServerFn(getTalkMonitor), refetchInterval: cfg.refresh * 1000 });
  const avatars = useMemo(() => query.data ? buildOffice(query.data.modules, query.data.executions) : [], [query.data]);
  const [tab, setTab] = useState<Tab>("escritorio");
  const [sel, setSel] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [log, setLog] = useState<Msg[]>([]);
  const [inbox, setInbox] = useState<Msg[]>([]);
  const [listening, setListening] = useState(false);
  const [testing, setTesting] = useState<TestKind | null>(null);
  const [results, setResults] = useState<TestResult[]>([]);
  const [custom, setCustom] = useState({ units: 1000, failRate: 0.02, concurrency: 16 });
  const [call, setCall] = useState<{ from: string; text: string } | null>(null);
  const [installEvt, setInstallEvt] = useState<any>(null);
  const [installed, setInstalled] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const ringRef = useRef<{ ctx: AudioContext; t: number } | null>(null);
  const prev = useRef<Avatar[] | null>(null);
  const status = platformStatus(avatars);
  const selected = avatars.find((a) => a.id === sel);
  const testingIds = testing ? TEST_AGENTS[testing] : [];
  const execs = query.data?.executions ?? [];
  const failures = avatars.reduce((s, a) => s + a.failures, 0);
  const running = avatars.reduce((s, a) => s + a.running, 0);
  const avgMs = execs.length ? Math.round(execs.reduce((s, e) => s + e.ms, 0) / execs.length) : null;
  const active = avatars.filter((a) => a.state === "trabalhando" || a.state === "investigando").length;

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setInstallEvt(e); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", () => setInstalled(true));
    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);
  useEffect(() => () => ring(false, ringRef), []);

  // Mensagens, notificações e chamadas nascem só de falhas novas reais.
  useEffect(() => {
    if (!avatars.length) return;
    if (prev.current) {
      const { list, urgent } = newAlerts(prev.current, avatars);
      for (const x of list) {
        const msg = { who: `${x.name} · ${x.area}`, text: `Registrei ${x.added} falha(s) nova(s) agora. Abra o escritório para ver os detalhes.`, at: Date.now() };
        setInbox((i) => [msg, ...i].slice(0, 50));
        if (cfg.notify && "Notification" in window && Notification.permission === "granted") new Notification(`Nexora · ${x.area}`, { body: msg.text, icon: "/icon-512.png", tag: `nx-${x.id}` });
      }
      if (urgent && cfg.calls && list.length) { const x = list[0]; setCall({ from: `${x.name} · ${x.area}`, text: `Urgente: ${x.added} falha(s) nova(s) em ${x.area}.` }); ring(true, ringRef); }
    }
    prev.current = avatars;
  }, [avatars, cfg.notify, cfg.calls]);

  const say = (who: string, t: string) => { setLog((l) => [...l, { who, text: t, at: Date.now() }]); if (cfg.voice && who !== "Você") void speak(t, audio); };
  const ask = (q: string) => {
    if (!q.trim()) return;
    setLog((l) => [...l, { who: "Você", text: q, at: Date.now() }]); setText("");
    say("Nexora Talk", avatars.length ? answerOwner(q, avatars) : "Ainda estou lendo os registros. Tente em alguns segundos.");
  };
  const listen = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { say("Nexora Talk", "Reconhecimento de voz indisponível neste navegador. Digite sua pergunta."); return; }
    const r = new SR(); r.lang = "pt-BR"; r.interimResults = false;
    r.onresult = (e: any) => ask(e.results[0][0].transcript);
    r.onend = () => setListening(false); setListening(true); r.start();
  };
  const startTest = async (kind: TestKind) => {
    if (testing) return;
    setTesting(kind); setTab((t) => (t === "testes" || t === "escritorio" ? t : "testes"));
    try {
      const r = await runOfficeTest(kind, custom);
      setResults((x) => [r, ...x].slice(0, 30));
      const label = kind === "anti-ataque" ? `Teste anti-ataque ${r.passed ? "aprovado" : "reprovado"}: bloqueei ${r.blocked.ciclo} ciclos, ${r.blocked.orçamento} excessos de tarefas e ${r.blocked.aprovação} ação perigosa sem aprovação.`
        : `Teste de ${kind} ${r.passed ? "aprovado" : "reprovado"}: ${r.units} tarefas em ${r.ms} milissegundos, ${r.failed} falhas, pico de ${r.peak} ao mesmo tempo.`;
      say(kind === "anti-ataque" ? "Sentinel · Segurança" : "Nexus · Cérebro Principal", label);
    } finally { setTimeout(() => setTesting(null), 1500); }
  };
  const install = async () => {
    if (installEvt) { installEvt.prompt(); const c = await installEvt.userChoice; if (c.outcome === "accepted") setInstalled(true); setInstallEvt(null); return; }
    say("Nexora Talk", /iphone|ipad/i.test(navigator.userAgent) ? "No iPhone: toque em Compartilhar e depois em Adicionar à Tela de Início." : "Abra este painel no endereço publicado da Nexora pelo Chrome e use o menu ⋮ > Instalar aplicativo.");
  };
  const askNotify = async () => {
    if (!("Notification" in window)) return say("Nexora Talk", "Este navegador não permite notificações.");
    const p = await Notification.requestPermission(); saveCfg({ notify: p === "granted" });
    say("Nexora Talk", p === "granted" ? "Notificações ativadas. Os agentes avisam aqui quando surgir falha nova." : "Notificações bloqueadas pelo navegador.");
  };
  const exportCsv = () => {
    const rows = [["agente", "area", "estado", "registros_24h", "falhas", "em_andamento", "media_ms"], ...avatars.map((a) => [a.name, a.area, a.state, a.total, a.failures, a.running, a.avgMs ?? ""])];
    const url = URL.createObjectURL(new Blob([rows.map((r) => r.join(";")).join("\n")], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: `relatorio-nexora-${new Date().toISOString().slice(0, 10)}.csv` }).click();
  };
  const endCall = (answer: boolean) => { ring(false, ringRef); if (answer && call) say(call.from, call.text); setCall(null); };

  const quick = [
    { label: "Ver status dos agentes", icon: Activity, run: () => setTab("agentes") },
    { label: "Iniciar teste de estresse", icon: Zap, run: () => startTest("estresse") },
    { label: "Iniciar teste de ataque", icon: Shield, run: () => startTest("anti-ataque") },
    { label: "Fazer uma pergunta", icon: MessageSquare, run: () => ask("Há algum problema agora?") },
    { label: "Ver relatórios", icon: FileText, run: () => setTab("relatorios") },
    { label: "Configurações", icon: Settings, run: () => setTab("config") },
  ];
  const card = "rounded-2xl border border-primary/30 bg-background/75 p-4 backdrop-blur-md";

  return <section className="dark relative -m-4 min-h-screen bg-background text-foreground sm:-m-6" aria-label="Escritório IA do Proprietário">
    <img src={officeBg} alt="" width={1920} height={1088} className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-40" />
    <div className="relative space-y-4 p-3 sm:p-5">
      <header className={`${card} flex flex-wrap items-center gap-3 py-2`}>
        <div className="flex items-center gap-2">
          <span className={`size-2.5 rounded-full ${status === "operacional" ? "bg-primary" : "bg-destructive"}`} />
          <div><p className="text-sm font-semibold">Sistema {query.data ? status : "carregando"}</p>
            <p className="text-[11px] text-muted-foreground">{query.data ? `${active} de ${avatars.length} agentes em atividade · ${new Date(query.data.updatedAt).toLocaleTimeString("pt-BR")}` : "lendo registros reais"}</p></div>
        </div>
        <nav className="order-3 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto sm:flex-1 sm:justify-center">
          {TABS.map((t) => <button key={t.key} onClick={() => setTab(t.key)} className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${tab === t.key ? "bg-primary/20 font-semibold text-primary" : "text-muted-foreground hover:text-foreground"}`}>{t.label}</button>)}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <Button size="sm" variant="outline" onClick={install} disabled={installed}><Download className="mr-1 size-4" />{installed ? "App instalado" : "Baixar app"}</Button>
          <Button size="icon" variant="ghost" aria-label="Mensagens dos agentes" onClick={() => setTab("config")} className="relative"><Bell className="size-4" />{!!inbox.length && <span className="absolute right-1 top-1 size-2 rounded-full bg-destructive" />}</Button>
          {onExit && <Button size="sm" variant="ghost" onClick={onExit}>Sair</Button>}
        </div>
      </header>
      {query.isError && <p role="alert" className={`${card} text-destructive`}>Não foi possível ler os registros. Nada é mostrado como sucesso.</p>}

      {tab === "escritorio" && <>
        <div className="relative overflow-hidden rounded-2xl border border-primary/30" style={{ aspectRatio: "16/9" }}>
          <img src={officeBg} alt="Escritório digital da Nexora" width={1920} height={1088} className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute left-1/2 top-[18%] flex -translate-x-1/2 flex-col items-center">
            <img src={avatarAsset.url} alt="Avatar da Nexora" className="h-24 w-auto opacity-90 sm:h-48 ow-pose-trabalhando" style={{ filter: "drop-shadow(0 0 18px var(--primary))", mixBlendMode: "screen" }} />
            <span className="rounded-md border border-primary/50 bg-background/80 px-2 text-[10px] font-semibold sm:text-xs">Nexora Talk · {execs.length} execuções (24h)</span>
          </div>
          {avatars.map((a) => <Agent key={a.id} a={a} testing={testingIds.includes(a.id)} onClick={() => setSel(a.id)} />)}
          <div className="absolute right-2 top-2 hidden w-48 space-y-1 rounded-xl border border-primary/30 bg-background/80 p-3 text-xs backdrop-blur sm:block">
            <p>Agentes ativos <b className="float-right text-primary">{active}/{avatars.length}</b></p>
            <p>Tarefas em andamento <b className="float-right">{running}</b></p>
            <p>Falhas 24h <b className={`float-right ${failures ? "text-destructive" : ""}`}>{failures}</b></p>
            <p>Tempo médio <b className="float-right">{avgMs !== null ? `${avgMs} ms` : "—"}</b></p>
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <div className={`${card} lg:col-span-1`}>
            <div className="mb-2 flex items-center gap-3">
              <img src={avatarAsset.url} alt="" className="size-14 rounded-full border border-primary/50 object-cover object-top" />
              <div><p className="font-semibold">NEXORA TALK</p><p className="text-xs text-primary">● Online</p></div>
            </div>
            <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-border bg-background/50 p-2 text-sm" aria-live="polite">
              {!log.length && <p className="text-muted-foreground">Bem-vindo. Converse com os agentes, acompanhe o trabalho e inicie testes. Respostas vêm só dos registros reais.</p>}
              {log.map((m, i) => <p key={i}><b>{m.who}:</b> {m.text}</p>)}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5">{quick.map((b) => <button key={b.label} onClick={b.run} disabled={!!testing && b.icon !== Activity} className="flex items-center gap-1.5 rounded-lg border border-border bg-background/50 px-2 py-1.5 text-left text-xs hover:border-primary disabled:opacity-50"><b.icon className="size-3.5 shrink-0 text-primary" />{b.label}</button>)}</div>
            <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
              <Button type="button" variant={listening ? "default" : "outline"} size="icon" aria-label="Falar" onClick={listen}><Mic className="size-4" /></Button>
              <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Digite sua mensagem ou fale…" aria-label="Pergunta" />
              <Button type="submit" size="icon" aria-label="Enviar"><Send className="size-4" /></Button>
            </form>
          </div>
          <TestsPanel card={card} testing={testing} onRun={startTest} custom={custom} setCustom={setCustom} />
          <div className={card}>
            <h3 className="mb-2 font-semibold">Atividade em tempo real</h3>
            <ul className="max-h-72 space-y-2 overflow-y-auto text-sm">
              {[...inbox, ...avatars.flatMap((a) => a.recent.slice(0, 2).map((r) => ({ who: `${a.name} · ${a.area}`, text: `Registro ${r.status}${r.ms !== null ? ` em ${r.ms} ms` : ""}`, at: r.at ? Date.parse(r.at) : 0 })))]
                .sort((x, y) => y.at - x.at).slice(0, 12).map((m, i) => <li key={i} className="border-b border-border pb-1"><b className="text-primary">{m.who}</b><br />{m.text}<span className="float-right text-[10px] text-muted-foreground">{m.at ? new Date(m.at).toLocaleTimeString("pt-BR") : ""}</span></li>)}
              {!avatars.some((a) => a.recent.length) && !inbox.length && <li className="text-muted-foreground">Sem atividade registrada nas últimas 24h.</li>}
            </ul>
          </div>
        </div>
      </>}

      {tab === "agentes" && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{avatars.map((a) => { const pose = poseOf(a, testingIds.includes(a.id)); return <button key={a.id} onClick={() => setSel(a.id)} className={`${card} text-left hover:border-primary`}>
        <img src={avatarAsset.url} alt="" style={{ filter: `hue-rotate(${SEATS[a.id]?.hue ?? 0}deg)` }} className={`mx-auto h-24 w-auto ow-pose-${pose} ${pose === "ausente" ? "opacity-30 grayscale" : ""}`} />
        <p className="mt-2 font-semibold">{a.area}</p><p className="text-xs text-muted-foreground">{a.name} · {a.role}</p>
        <p className={`mt-1 text-xs ${a.state === "investigando" ? "text-destructive" : "text-primary"}`}>{STATE_LABEL[a.state]} · {POSE_LABEL[pose]}</p>
        <p className="mt-1 text-xs">{a.state === "planejado" ? "Sem telemetria conectada" : `${a.total} registros · ${a.failures} falhas · ${a.running} em andamento`}</p>
      </button>; })}</div>}

      {tab === "tarefas" && <div className={card}>
        <h3 className="mb-2 font-semibold">Execuções supervisionadas (24h)</h3>
        {!execs.length ? <p className="text-sm text-muted-foreground">Nenhuma execução registrada no período.</p> :
          <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-muted-foreground"><tr><th className="p-1">Quando</th><th>Agente</th><th>Tipo</th><th>Unidades</th><th>Verificadas</th><th>Falhas</th><th>Tempo</th></tr></thead>
            <tbody>{execs.map((e) => <tr key={e.id} className="border-t border-border"><td className="p-1">{new Date(e.at).toLocaleTimeString("pt-BR")}</td><td>{e.guardian}</td><td>{e.kind}</td><td>{e.units}</td><td>{e.verified}</td><td className={e.failed ? "text-destructive" : ""}>{e.failed}</td><td>{e.ms} ms</td></tr>)}</tbody></table></div>}
        <h3 className="mb-2 mt-4 font-semibold">Em andamento por agente</h3>
        <ul className="text-sm">{avatars.filter((a) => a.running).map((a) => <li key={a.id}>{a.area}: {a.running}</li>)}{!running && <li className="text-muted-foreground">Nada em andamento agora.</li>}</ul>
      </div>}

      {tab === "testes" && <div className="grid gap-4 lg:grid-cols-2">
        <TestsPanel card={card} testing={testing} onRun={startTest} custom={custom} setCustom={setCustom} />
        <div className={card}><h3 className="mb-2 font-semibold">Histórico desta sessão</h3>
          {!results.length && <p className="text-sm text-muted-foreground">Nenhum teste executado ainda.</p>}
          <ul className="space-y-2 text-sm">{results.map((r, i) => <li key={i} className="border-b border-border pb-1"><b className={r.passed ? "text-primary" : "text-destructive"}>{r.passed ? "Aprovado" : "Reprovado"}</b> · {r.kind} · {new Date(r.at).toLocaleTimeString("pt-BR")}<br />
            {r.units} tarefas · {r.ok} ok · {r.failed} falhas · pico {r.peak} · {r.ms} ms{r.kind === "anti-ataque" && ` · bloqueios: ${r.blocked.ciclo} ciclo, ${r.blocked.orçamento} excesso, ${r.blocked.aprovação} sem aprovação`}</li>)}</ul>
          <p className="mt-2 text-[11px] text-muted-foreground">Os testes usam o coordenador real com tarefas simuladas no seu aparelho; não alteram dados nem atacam a plataforma.</p></div>
      </div>}

      {tab === "relatorios" && <div className={card}>
        <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">Relatório das últimas 24h</h3><Button size="sm" onClick={exportCsv} disabled={!avatars.length}><Download className="mr-1 size-4" />Baixar planilha</Button></div>
        <div className="mb-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          {[["Estado", status], ["Falhas", failures], ["Execuções", execs.length], ["Tempo médio", avgMs !== null ? `${avgMs} ms` : "—"]].map(([k, v]) => <div key={k as string} className="rounded-lg border border-border p-2"><p className="text-xs text-muted-foreground">{k}</p><p className="font-semibold">{v}</p></div>)}
        </div>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-muted-foreground"><tr><th className="p-1">Área</th><th>Estado</th><th>Registros</th><th>Falhas</th><th>Média</th></tr></thead>
          <tbody>{avatars.map((a) => <tr key={a.id} className="border-t border-border"><td className="p-1">{a.area}</td><td>{STATE_LABEL[a.state]}</td><td>{a.state === "planejado" ? "—" : a.total}</td><td>{a.failures}</td><td>{a.avgMs !== null ? `${a.avgMs} ms` : "—"}</td></tr>)}</tbody></table></div>
      </div>}

      {tab === "config" && <div className="grid gap-4 lg:grid-cols-2">
        <div className={`${card} space-y-3 text-sm`}>
          <h3 className="font-semibold">Configurações</h3>
          <Toggle label="Notificações no aparelho" on={cfg.notify} onChange={(v) => v ? void askNotify() : saveCfg({ notify: false })} />
          <Toggle label="Chamada para alertas urgentes" on={cfg.calls} onChange={(v) => saveCfg({ calls: v })} />
          <Toggle label="Agentes respondem por voz" on={cfg.voice} onChange={(v) => saveCfg({ voice: v })} />
          <label className="flex items-center justify-between">Atualizar a cada
            <select value={cfg.refresh} onChange={(e) => saveCfg({ refresh: Number(e.target.value) })} className="rounded-md border border-border bg-background px-2 py-1">{[5, 15, 30, 60].map((s) => <option key={s} value={s}>{s} s</option>)}</select></label>
          <Button size="sm" variant="outline" onClick={install} disabled={installed}><Download className="mr-1 size-4" />{installed ? "App já instalado" : "Instalar app do escritório"}</Button>
          <p className="text-[11px] text-muted-foreground">Avisos e chamadas funcionam com o app ou a aba aberta. Com o app totalmente fechado o aparelho ainda não recebe alertas.</p>
        </div>
        <div className={card}><h3 className="mb-2 flex items-center gap-2 font-semibold">{cfg.notify ? <Bell className="size-4" /> : <BellOff className="size-4" />}Mensagens dos agentes</h3>
          {!inbox.length && <p className="text-sm text-muted-foreground">Nenhuma mensagem. Os agentes escrevem aqui quando surge falha nova.</p>}
          <ul className="space-y-2 text-sm">{inbox.map((m, i) => <li key={i} className="border-b border-border pb-1"><b className="text-primary">{m.who}</b> <span className="text-[10px] text-muted-foreground">{new Date(m.at).toLocaleTimeString("pt-BR")}</span><br />{m.text}</li>)}</ul>
          {!!inbox.length && <Button size="sm" variant="ghost" className="mt-2" onClick={() => setInbox([])}>Limpar</Button>}</div>
      </div>}

      {selected && <aside className={`${card} fixed inset-x-3 bottom-3 z-40 max-h-[60vh] overflow-y-auto sm:left-auto sm:w-96`} aria-label={`Detalhes de ${selected.area}`}>
        <div className="flex items-start justify-between"><div><h3 className="font-semibold">{selected.area}</h3><p className="text-xs text-muted-foreground">{selected.name} · {selected.role} · {POSE_LABEL[poseOf(selected, testingIds.includes(selected.id))]}</p></div>
          <Button size="icon" variant="ghost" aria-label="Fechar" onClick={() => setSel(null)}><X className="size-4" /></Button></div>
        <p className="mt-2 text-sm">{selected.state === "planejado" ? "Função planejada: sem atividade real para mostrar." : `${selected.total} registros, ${selected.failures} falhas, ${selected.running} em andamento nas últimas 24h.`}</p>
        <ul className="mt-2 space-y-1 text-xs">{selected.recent.map((r) => <li key={r.id} className="flex justify-between border-t border-border pt-1"><span>{r.status}</span><span>{r.ms !== null ? `${r.ms} ms` : "—"}</span><time>{r.at ? new Date(r.at).toLocaleString("pt-BR") : "—"}</time></li>)}</ul>
        <Button size="sm" className="mt-2" onClick={() => ask(`O que ${selected.name} está fazendo?`)}>Perguntar ao agente</Button>
      </aside>}

      {call && <div role="alertdialog" aria-label="Chamada urgente" className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur">
        <div className={`${card} w-full max-w-sm text-center`}>
          <img src={avatarAsset.url} alt="" className="ow-ring mx-auto size-28 rounded-full border-2 border-destructive object-cover object-top" />
          <p className="mt-3 text-xs uppercase tracking-widest text-destructive">Chamada urgente</p>
          <p className="text-lg font-semibold">{call.from}</p><p className="text-sm text-muted-foreground">{call.text}</p>
          <div className="mt-4 flex justify-center gap-6">
            <Button size="icon" variant="destructive" aria-label="Recusar" onClick={() => endCall(false)} className="size-14 rounded-full"><PhoneOff /></Button>
            <Button size="icon" aria-label="Atender" onClick={() => endCall(true)} className="size-14 rounded-full"><Phone /></Button>
          </div>
        </div>
      </div>}
    </div>
  </section>;
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return <label className="flex items-center justify-between">{label}
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className={`h-6 w-11 rounded-full p-0.5 transition ${on ? "bg-primary" : "bg-muted"}`}><span className={`block size-5 rounded-full bg-background transition ${on ? "translate-x-5" : ""}`} /></button></label>;
}

function TestsPanel({ card, testing, onRun, custom, setCustom }: { card: string; testing: TestKind | null; onRun: (k: TestKind) => void; custom: { units: number; failRate: number; concurrency: number }; setCustom: (c: { units: number; failRate: number; concurrency: number }) => void }) {
  const [open, setOpen] = useState(false);
  const items: { k: TestKind; title: string; desc: string; tone: string }[] = [
    { k: "estresse", title: "Teste de Estresse", desc: "2.000 tarefas simultâneas no coordenador real para medir velocidade e limite.", tone: "border-destructive/60 text-destructive" },
    { k: "anti-ataque", title: "Teste Anti-Ataque", desc: "Tenta ciclo infinito, tempestade de tarefas e ação perigosa sem aprovação.", tone: "border-primary/60 text-primary" },
    { k: "personalizado", title: "Teste Personalizado", desc: "Você escolhe tarefas, taxa de falha e simultaneidade.", tone: "border-accent text-accent-foreground" },
  ];
  return <div className={card}>
    <h3 className="font-semibold">Testes disponíveis</h3><p className="mb-2 text-xs text-muted-foreground">Os agentes envolvidos levantam e se movem durante o teste.</p>
    <div className="grid gap-2">{items.map((t) => <div key={t.k} className={`rounded-xl border bg-background/50 p-3 ${t.tone}`}>
      <FlaskConical className="mb-1 size-5" /><p className="font-semibold">{t.title}</p><p className="text-xs text-muted-foreground">{t.desc}</p>
      <Button size="sm" variant="outline" className="mt-2 w-full" disabled={!!testing} onClick={() => t.k === "personalizado" && !open ? setOpen(true) : onRun(t.k)}>{testing === t.k ? "Executando…" : t.k === "personalizado" && !open ? "Configurar" : "Iniciar teste"}</Button>
    </div>)}</div>
    {open && <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
      <label>Tarefas<Input type="number" min={10} max={5000} value={custom.units} onChange={(e) => setCustom({ ...custom, units: Number(e.target.value) })} /></label>
      <label>Falhas %<Input type="number" min={0} max={50} value={Math.round(custom.failRate * 100)} onChange={(e) => setCustom({ ...custom, failRate: Number(e.target.value) / 100 })} /></label>
      <label>Simultâneas<Input type="number" min={1} max={64} value={custom.concurrency} onChange={(e) => setCustom({ ...custom, concurrency: Number(e.target.value) })} /></label>
    </div>}
  </div>;
}
