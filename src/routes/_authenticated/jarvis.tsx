import { endpointDelay } from "@/lib/jarvis/endpoint";
import { createFileRoute, Link, useHydrated } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Plug, Music2, X, FileText, CheckCircle2, Loader2, Maximize2, Minimize2, MonitorPlay } from "lucide-react";
import { sendAssistantMessage, listMemories } from "@/lib/assistant-workspace.functions";
import { jarvisIsAdmin } from "@/lib/jarvis/jarvis.functions";
import { getSoraVoice } from "@/lib/jarvis/voice-cache";
import { soraSpeak } from "@/lib/jarvis/tts.functions";
import { findMusic } from "@/lib/jarvis/music.functions";
import { preferredName } from "@/lib/assistant/memory-config";
import { splitCommands, closingLine, isRestCommand } from "@/lib/jarvis/multi-intent";
import { supabase } from "@/integrations/supabase/client";
import orb from "@/assets/sora-orb.png.asset.json";
import bgLandscape from "@/assets/sora-bg-landscape.png.asset.json";
import bgPortrait from "@/assets/sora-bg-portrait.jpg";

export const Route = createFileRoute("/_authenticated/jarvis")({
  ssr: false,
  component: Jarvis,
  errorComponent: TalkError,
  head: () => ({ meta: [
    { title: "Nexora Talk — Nexora" },
    { name: "description", content: "Converse por voz com o Nexora Talk, assistente da Nexora, com respostas faladas na hora." },
    { property: "og:title", content: "Nexora Talk — Nexora" },
    { property: "og:description", content: "Converse por voz com o Nexora Talk e execute ações reais." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
});

type St = "idle" | "listening" | "processing" | "speaking" | "executing" | "done" | "error";
const LABEL: Record<St, string> = { idle: "Em espera", listening: "Ouvindo", processing: "Processando", speaking: "Falando", executing: "Executando", done: "Concluído", error: "Erro" };
type Msg = { role: "user" | "jarvis"; text: string };

// Falha ao abrir (geralmente versão antiga em cache após atualização): recarrega sozinho 1x.
const RELOAD_KEY = "nx-talk-reload";
// Limpa caches do navegador e recarrega com versão única (evita arquivos antigos do celular).
const hardReload = async () => {
  try { sessionStorage.setItem(RELOAD_KEY, String(Date.now())); } catch {}
  try { if ("caches" in window) { const ks = await caches.keys(); await Promise.all(ks.map((k) => caches.delete(k))); } } catch {}
  try { const regs = await navigator.serviceWorker?.getRegistrations?.(); await Promise.all((regs ?? []).map((r) => r.update().catch(() => {}))); } catch {}
  const u = new URL(window.location.href); u.searchParams.set("v", String(Date.now()));
  window.location.replace(u.toString());
};
function TalkError({ error }: { error: unknown }) {
  useEffect(() => {
    console.error("[Nexora Talk]", error);
    let last = 0; try { last = Number(sessionStorage.getItem(RELOAD_KEY) || 0); } catch {}
    if (Date.now() - last > 30_000) void hardReload();
  }, [error]);
  const detail = error instanceof Error ? error.message : String(error ?? "");
  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-background p-6 text-center text-foreground">
      <p className="text-sm">Atualizando o Nexora Talk…</p>
      {detail && <p className="max-w-sm break-words text-xs text-muted-foreground">Motivo: {detail.slice(0, 160)}</p>}
      <div className="flex gap-2">
        <button onClick={hardReload} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">Abrir de novo</button>
        <Link to="/assistente" className="rounded-lg border border-border px-4 py-2 text-sm">Voltar</Link>
      </div>
    </div>
  );
}

function Jarvis() {
  const send = useServerFn(sendAssistantMessage);
  const tts = useServerFn(soraSpeak);
  const hydrated = useHydrated();
  const adminFn = useServerFn(jarvisIsAdmin);
  const isAdmin = useQuery({ queryKey: ["jarvis-admin"], queryFn: () => adminFn().catch(() => ({ admin: false })), enabled: hydrated, staleTime: 300_000, retry: false });
  const memFn = useServerFn(listMemories);
  const mems = useQuery<any[]>({ queryKey: ["assistant-memories"], queryFn: () => (memFn() as any).catch(() => []), enabled: hydrated, retry: false });
  const [st, setSt] = useState<St>("idle");
  const [conv, setConv] = useState<string | null>(null);
  // Etapa 3: ativa o mini-orbe nas outras telas e compartilha a conversa com ele.
  useEffect(() => { try { sessionStorage.setItem("nx-talk-bg", "1"); const c = sessionStorage.getItem("nx-talk-conv"); if (c) setConv(c); } catch {} }, []);
  useEffect(() => { try { if (conv) sessionStorage.setItem("nx-talk-conv", conv); } catch {} }, [conv]);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [voiceOn, setVoiceOn] = useState(true);
  const recRef = useRef<any>(null);
  // Etapa 2: janela de execução visível + player de música com ducking.
  const musicFn = useServerFn(findMusic);
  const [task, setTask] = useState<{ kind: string; steps: string[]; step: number; done: boolean } | null>(null);
  const [music, setMusic] = useState<{ id: string; title: string } | null>(null);
  const ytRef = useRef<HTMLIFrameElement>(null);
  // Fase 2: player em tela cheia e espaço de demonstração do que o Jarvis criou.
  const [full, setFull] = useState(false);
  const [demo, setDemo] = useState<{ title: string; url: string; big: boolean } | null>(null);
  const lastDemo = useRef<{ title: string; url: string } | null>(null);
  const ytVol = (v: number) => { try { ytRef.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func: "setVolume", args: [v] }), "*"); } catch {} };
  const ytCmd = (func: string) => { try { ytRef.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*"); } catch {} };
  useEffect(() => { try { if ("speechSynthesis" in window) window.speechSynthesis.getVoices(); } catch {} }, []);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { try { endRef.current?.scrollIntoView({ behavior: "smooth" }); } catch {} }, [msgs]);

  // Voz SORA: melhor voz feminina pt-BR do aparelho, tom suave; fala frase a frase (começa na hora).
  const soraVoice = getSoraVoice;
  // Voz 100% autônoma e gratuita (sintetizador nativo). Qualquer falha só silencia; nunca derruba a tela.
  const speakNative = (t: string) => {
    try {
      if (!("speechSynthesis" in window)) return setSt("done");
      window.speechSynthesis.cancel();
      // Fala contínua: um único bloco, sem pausas entre frases, começa na hora.
      const v = getSoraVoice();
      const u = new SpeechSynthesisUtterance(t.replace(/\s*\n+\s*/g, " "));
      u.lang = "pt-BR"; if (v) u.voice = v; u.pitch = 1; u.rate = 1.05;
      u.onend = () => setSt("done"); u.onerror = () => setSt("done");
      window.speechSynthesis.speak(u);
    } catch { setSt("done"); }
  };
  // Voz principal: melhor voz neural nativa do aparelho (instantânea, grátis, sem download).
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const runRef = useRef(0);
  // Toca o MP3 enquanto a Microsoft ainda gera (MediaSource). Falhou → false (cai na voz do aparelho).
  const playStream = async (text: string, run: number): Promise<boolean> => {
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch("/api/talk-tts", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` }, body: JSON.stringify({ text }) });
      if (!res.ok || !res.body || run !== runRef.current) return false;
      const ms = new MediaSource(); const a = new Audio(URL.createObjectURL(ms)); audioRef.current = a;
      const ended = new Promise<boolean>((r) => { a.onended = () => r(true); a.onerror = () => r(false); });
      await new Promise((r) => ms.addEventListener("sourceopen", r, { once: true }));
      const sb = ms.addSourceBuffer("audio/mpeg"); const reader = res.body.getReader();
      let started = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (run !== runRef.current) { try { reader.cancel(); } catch {} return true; }
        sb.appendBuffer(value); await new Promise((r) => sb.addEventListener("updateend", r, { once: true }));
        if (!started) { started = true; a.play().catch(() => {}); }
      }
      if (!started) return false;
      try { ms.endOfStream(); } catch {}
      return await ended;
    } catch { return false; }
  };
  // Voz principal: Microsoft Antonio Neural gerada no servidor (MP3); falhou → voz do aparelho.
  // Esteira: divide em blocos de frases completas, gera todos em paralelo e toca em fila sem cortar nada.
  const speakCloud = async (t: string) => {
    const run = ++runRef.current;
    const full = t.replace(/\s*\n+\s*/g, " ").trim();
    const parts: string[] = [];
    for (const s of full.match(/[^.!?…]+[.!?…]+["')\]]*\s*|[^.!?…]+$/g) ?? [full]) {
      const last = parts[parts.length - 1];
      // 1º bloco curto (até ~60 caracteres, começa rápido); demais agrupados até ~220 caracteres.
      if (last && (parts.length > 1 ? (last + s).length < 600 : (last + s).length <= 180)) parts[parts.length - 1] = last + s;
      else parts.push(s);
    }
    const canStream = typeof MediaSource !== "undefined" && MediaSource.isTypeSupported?.("audio/mpeg");
    const jobs = parts.map((p, i) => (i === 0 && canStream ? Promise.resolve(null) : tts({ data: { text: p.trim() } }).then((r) => r.audio || null).catch(() => null)));
    for (let i = 0; i < parts.length; i++) {
      const rest = parts.slice(i).join(" ");
      let ok: boolean;
      if (i === 0 && canStream) {
        ok = await playStream(parts[0].trim(), run);
      } else {
        const audio = await jobs[i];
        if (run !== runRef.current) return;
        if (!audio) return speakNative(rest);
        ok = await new Promise<boolean>((res) => {
          const a = new Audio(`data:audio/mpeg;base64,${audio}`);
          audioRef.current = a; a.onended = () => res(true); a.onerror = () => res(false);
          a.play().catch(() => res(false));
        });
      }
      if (run !== runRef.current) return;
      if (!ok) return speakNative(rest);
    }
    setSt("done");
  };
  const speak = (raw: string) => {
    if (!voiceOn) return setSt("done");
    setSt("speaking");
    try { audioRef.current?.pause(); } catch {}
    void speakCloud(raw.replace(/^\s*(?:[-•]|\d+[.)])\s+/gm, "").replace(/[#*_`>|]/g, "").replace(/https?:\/\/\S+/g, "").slice(0, 1500));
  };
  const nameRef = useRef<string>("");
  // Fase 1: divide pedidos seguidos, executa em ordem e fecha oferecendo mais ajuda pelo nome.
  const ask = async (text: string) => {
    if (!text.trim()) return;
    if (isRestCommand(text)) { autoListen.current = false; setMsgs((m) => [...m, { role: "user", text }]); return speak(`Certo${nameRef.current ? `, ${nameRef.current}` : ""}. Quando precisar, é só tocar no orbe.`); }
    const parts = splitCommands(text);
    setMsgs((m) => [...m, { role: "user", text }]); setInput(""); setSt("processing");
    const replies: string[] = [];
    for (const [i, p] of parts.entries()) {
      const out = await runOne(p);
      replies.push(parts.length > 1 ? `${i + 1}: ${out}` : out);
    }
    const reply = replies.join(" ");
    const close = closingLine(nameRef.current, reply);
    autoListen.current = true;
    speak(close ? `${reply} ${close}` : reply);
  };
  const runOne = async (text: string): Promise<string> => {
    const low = text.toLowerCase();
    if (/\b(para|pausa|desliga|tira) (a )?m[uú]sica\b/.test(low)) { setMusic(null); setFull(false); return "Música parada."; }
    if (/\b(sai|sair|fecha|tira|minimiza)\w*\b.*\btela cheia\b|\bminimiza\w*\b/.test(low)) { setFull(false); setDemo((d) => d && { ...d, big: false }); return "Saí da tela cheia."; }
    if (/\btela cheia\b|\b(amplia|expande|aumenta)\w*\b.*\b(v[ií]deo|player|m[uú]sica|tela)\b/.test(low)) {
      if (music) { setFull(true); return "Coloquei em tela cheia. Continuo ouvindo você."; }
      if (demo) { setDemo({ ...demo, big: true }); return "Coloquei a demonstração em tela cheia."; }
      return "Não tem nada tocando agora. Quer que eu toque uma música ou um vídeo?";
    }
    if (/\b(mostra|abre|exibe|demonstra)\w*\b.*\b(projeto|aplicativo|app|pdf|documento|demonstra[cç][aã]o)\b/.test(low) && !/\b(cria|crie|criar|gera|faz|monta)/.test(low)) {
      if (lastDemo.current) { setDemo({ ...lastDemo.current, big: false }); return `Abri ${lastDemo.current.title} no espaço de demonstração.`; }
    }
    const mm = text.match(/\b(?:toca|tocar|toque|coloca|bota|p[oõ]e)\s+(?:a\s+)?(?:m[uú]sica\s+)?(.{2,120})/i);
    if (mm && /m[uú]sica|toca|toque|tocar/i.test(low)) {
      const q = mm[1].replace(/\s+no\s+youtube\b/i, "").trim();
      const r = await musicFn({ data: { q } }).catch(() => ({ id: null, title: q }));
      if (r.id) { setMusic({ id: r.id, title: r.title }); return `Tocando ${r.title}.`; }
      return "Não achei essa música. Quer tentar com o nome do artista ou outro título?";
    }
    const kind = /\bpdf\b/.test(low) ? "PDF" : /\b(aplicativo|app|projeto|saas|site)\b/.test(low) && /\b(cria|crie|criar|gera|faz|monta)/.test(low) ? "Projeto" : /\b(documento|relat[oó]rio|slides?|apresenta[cç][aã]o)\b/.test(low) ? "Documento" : null;
    let tick: any = null;
    if (kind) {
      const steps = kind === "Projeto" ? ["Entendendo o pedido", "Criando o projeto", "Montando a estrutura", "Salvando em Meus projetos"] : ["Entendendo o pedido", "Pesquisando o conteúdo", `Montando o ${kind}`, "Salvando no histórico do Assistente"];
      setTask({ kind, steps, step: 0, done: false });
      tick = setInterval(() => setTask((t) => t && !t.done ? { ...t, step: Math.min(t.step + 1, t.steps.length - 1) } : t), 2200);
    }
    setSt("processing");
    const t = setTimeout(() => setSt("executing"), 2500);
    try {
      const r: any = await send({ data: { conversationId: conv, message: text, voiceMode: true } });
      setConv(r.conversationId);
      const reply = String(r.message?.content ?? r.message?.text ?? "Pronto.");
      setMsgs((m) => [...m, { role: "jarvis", text: reply }]);
      if (kind) setTask((t) => t ? { ...t, step: t.steps.length, done: true } : t);
      const ex: any[] = r.message?.actions?.executed ?? [];
      const hit = ex.find((a) => a?.ok && (a.type === "create_app" || a.type === "create_pdf"));
      if (hit) {
        const d = hit.type === "create_app" && hit.entityId ? { title: "o projeto", url: `/ai-builder?project=${hit.entityId}` } : { title: "o documento", url: "/assistente" };
        lastDemo.current = d; setDemo({ ...d, big: false });
      }
      return reply;
    } catch {
      // Não trava: explica e segue para o próximo pedido; a escuta continua depois.
      const fail = "Essa parte não deu certo. Posso tentar de novo ou você explica de outro jeito.";
      setMsgs((m) => [...m, { role: "jarvis", text: fail }]);
      if (kind) setTask(null);
      return fail;
    }
    finally { clearTimeout(t); clearInterval(tick); }
  };
  // Escuta contínua nativa: transcreve enquanto fala e envia após 900ms de silêncio.
  const listenNative = (SR: any) => {
    const r = new SR(); r.lang = "pt-BR"; r.continuous = true; r.interimResults = true;
    let finalTxt = "", interim = "", timer: any = null, sent = false;
    // Anti-duplicação (Chrome Android repete trechos): só acrescenta o que for realmente novo.
    const appendFinal = (tx: string) => {
      const t = tx.trim(); if (!t) return;
      const cur = finalTxt.trim();
      if (cur && (cur === t || cur.endsWith(t) || t.startsWith(cur))) { if (t.length > cur.length) finalTxt = t; return; }
      finalTxt = (cur ? cur + " " : "") + t;
    };
    const fire = () => { if (sent) return; sent = true; try { r.stop(); } catch {} const q = (finalTxt + " " + interim).trim(); setInput(""); if (q) return void ask(q); if (autoListen.current) { setSt("done"); } else setSt("idle"); };
    r.onresult = (e: any) => {
      interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const tx = e.results[i][0].transcript;
        if (e.results[i].isFinal) appendFinal(tx); else interim = tx;
      }
      setInput((finalTxt + " " + interim).trim());
      clearTimeout(timer); timer = setTimeout(fire, endpointDelay(finalTxt + " " + interim, !!interim));
    };
    r.onerror = (e: any) => {
      // Pausas/ruído ("no-speech", "aborted", "audio-capture") não são erro: deixa o onend continuar.
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { sent = true; setSt("error"); setMsgs((m) => [...m, { role: "jarvis", text: "Permita o uso do microfone para falar com o Nexora Talk." }]); }
    };
    r.onend = () => { if (!sent) fire(); };
    recRef.current = { stop: fire, state: "recording", native: r };
    setSt("listening"); r.start();
  };
  const listen = async () => {
    try { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); } catch {}
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SR) { try { return listenNative(SR); } catch {} }
    setSt("idle"); setMsgs((m) => [...m, { role: "jarvis", text: "Este navegador não tem reconhecimento de voz. Digite sua mensagem para o Nexora Talk." }]);
  };
  const stop = () => {
    if (recRef.current?.state === "recording") { const r = recRef.current; recRef.current = null; return r.stop(); }
    runRef.current++; try { audioRef.current?.pause(); if ("speechSynthesis" in window) window.speechSynthesis.cancel(); } catch {} setSt("idle");
  };
  const testVoice = () => { setSt("speaking"); speakCloud("Olá, eu sou o Nexora Talk. Estou pronta para conversar com você."); };
  const active = st === "listening" || st === "speaking" || st === "processing" || st === "executing";

  // Interrupção por voz: enquanto ela fala, mic com cancelamento de eco; voz forte ~250ms → cala e escuta.
  useEffect(() => {
    if (st !== "speaking") return;
    let off = false, raf = 0, ctx: AudioContext | null = null, ms: MediaStream | null = null;
    (async () => {
      try {
        ms = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        if (off) return ms.getTracks().forEach((t) => t.stop());
        ctx = new AudioContext(); const an = ctx.createAnalyser(); an.fftSize = 512;
        ctx.createMediaStreamSource(ms).connect(an);
        const buf = new Float32Array(an.fftSize); const t0 = performance.now(); let loud = 0, last = t0;
        const tick = () => {
          if (off) return;
          an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v;
          const rms = Math.sqrt(s / buf.length), now = performance.now();
          loud = rms > 0.06 && now - t0 > 500 ? loud + (now - last) : Math.max(0, loud - (now - last));
          last = now;
          if (loud > 250) { autoListen.current = true; stop(); void listen(); return; }
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch {}
    })();
    return () => { off = true; cancelAnimationFrame(raf); ms?.getTracks().forEach((t) => t.stop()); void ctx?.close().catch(() => {}); };
  }, [st]);

  // Saudação ao entrar e escuta contínua após cada fala da Sora.
  const greeted = useRef(false);
  const [greetTick, setGreetTick] = useState(0);
  const autoListen = useRef(false);
  useEffect(() => {
    if (!hydrated || greeted.current) return;
    // Não espera memórias além de 600ms: saudação sai na hora.
    if (mems.isLoading) { const t = setTimeout(() => setGreetTick((n) => n + 1), 600); if (greetTick === 0) return () => clearTimeout(t); }
    greeted.current = true;
    (async () => {
      let nome = preferredName(Array.isArray(mems.data) ? mems.data : []);
      // Sessão local (sem rede) em vez de getUser(), que consultava o servidor.
      if (!nome) { try { const { data } = await supabase.auth.getSession(); const m: any = data.session?.user?.user_metadata ?? {}; nome = String(m.full_name || m.name || "").trim().split(/\s+/)[0]; } catch {} }
      const h = Number(new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hour12: false, timeZone: "America/Sao_Paulo" }).format(new Date()));
      nameRef.current = nome || "";
      const s = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
      autoListen.current = true;
      speak(`${s}${nome ? `, ${nome}` : ""}! Pode falar.`);
    })();
  }, [hydrated, mems.isLoading, greetTick]);
  useEffect(() => { if (st === "done" && autoListen.current) void listen(); }, [st]);
  // Ducking: música abaixa quando ele ouve ou fala.
  useEffect(() => { if (music) ytVol(st === "listening" || st === "speaking" ? 15 : 70); }, [st, music]);
  const tapOrb = () => { if (active && st !== "listening") { autoListen.current = false; return stop(); } autoListen.current = true; active ? stop() : listen(); };

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <img src={bgPortrait} alt="" aria-hidden className="pointer-events-none absolute inset-0 hidden h-full w-full object-cover object-center portrait:block" />
      <img src={bgLandscape.url} alt="" aria-hidden className="pointer-events-none absolute inset-0 hidden h-full w-full object-cover object-center landscape:block" />
      <header className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 pt-4">
        <Link to="/assistente" className="flex items-center gap-1.5 rounded-full border border-border bg-background/45 px-3 py-1.5 text-sm text-muted-foreground backdrop-blur-md hover:text-foreground justify-self-start"><ArrowLeft className="h-4 w-4" /> Assistente</Link>
        <span className="text-gradient-brand whitespace-nowrap font-display text-xs font-semibold tracking-[0.18em]">NEXORA TALK</span>
        {(isAdmin.data as any)?.admin ? <Link to="/jarvis/integracoes" title="APIs e Integrações" className="justify-self-end rounded-full border border-border bg-background/45 p-2 backdrop-blur-md hover:text-primary"><Plug className="h-4 w-4" /></Link> : <span />}
      </header>

      {/* Orbe no centro do portal do fundo (49% em pé, 42% deitado). */}
      <div className="absolute left-1/2 z-10 -translate-x-1/2 -translate-y-1/2 portrait:top-[49.5%] landscape:top-[42%]">
        <button type="button" onClick={tapOrb} aria-label={st === "listening" ? "Ouvindo — toque para enviar" : active ? "Interromper" : "Falar com o Nexora Talk"} className={`relative block aspect-square rounded-full transition-transform portrait:w-[min(62vw,34vh)] landscape:w-[min(30vw,38vh)] ${active ? "animate-pulse scale-105" : ""}`}>
          <img src={orb.url} alt="Nexora Talk" className={`h-full w-full rounded-full object-cover ${st === "error" ? "opacity-60" : ""}`} />
        </button>
        {/* HUD: anéis por estado (ouvindo / processando / falando). */}
        <span aria-hidden className={`pointer-events-none absolute -inset-3 rounded-full border-2 transition-all duration-500 ${st === "listening" ? "border-primary animate-ping opacity-60" : st === "processing" || st === "executing" ? "border-dashed border-accent animate-spin [animation-duration:3s] opacity-80" : st === "speaking" ? "border-primary/70 animate-pulse" : st === "error" ? "border-destructive opacity-70" : "border-transparent"}`} />
        {st === "speaking" && <span aria-hidden className="pointer-events-none absolute -inset-7 rounded-full border border-primary/40 animate-ping [animation-duration:1.6s]" />}
      </div>

      {/* Status e transcrição ao vivo. */}
      <div className="absolute inset-x-0 z-10 flex flex-col items-center gap-2 px-6 portrait:top-[72%] landscape:top-[70%]">
        <span aria-live="polite" className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold tracking-[0.12em] backdrop-blur ${st === "error" ? "border-destructive/50 bg-destructive/15 text-destructive" : "border-primary/40 bg-background/55 text-primary shadow-[var(--shadow-surface)]"}`}>
          <span className={`h-2 w-2 rounded-full ${st === "listening" ? "bg-primary animate-pulse" : st === "processing" || st === "executing" ? "bg-accent animate-bounce" : st === "speaking" ? "bg-primary animate-ping" : st === "error" ? "bg-destructive" : "bg-muted-foreground"}`} />
          {st === "listening" ? "OUVINDO…" : st === "processing" ? "PENSANDO…" : st === "executing" ? "EXECUTANDO…" : st === "speaking" ? "FALANDO…" : LABEL[st].toUpperCase()}
        </span>
        {st === "idle" && <p className="rounded-full bg-background/60 px-3 py-1 text-xs text-muted-foreground backdrop-blur-md">Toque no orbe para falar</p>}
        {st === "listening" && input && <p className="max-w-md text-center text-sm text-foreground/90 drop-shadow">“{input}”</p>}
      </div>

      {task && (
        <div className="absolute right-3 top-16 z-20 w-[min(88vw,300px)] glass-panel rounded-2xl p-3 text-sm">
          <div className="mb-2 flex items-center justify-between"><span className="flex items-center gap-2 font-semibold"><FileText className="h-4 w-4 text-primary" />Gerando {task.kind}</span><button onClick={() => setTask(null)} aria-label="Fechar"><X className="h-4 w-4 text-muted-foreground" /></button></div>
          <ul className="space-y-1.5">
            {task.steps.map((s, i) => <li key={s} className={`flex items-center gap-2 ${i > task.step ? "text-muted-foreground/60" : ""}`}>{i < task.step || task.done ? <CheckCircle2 className="h-4 w-4 text-primary" /> : i === task.step ? <Loader2 className="h-4 w-4 animate-spin text-accent" /> : <span className="h-4 w-4 rounded-full border border-border" />}{s}</li>)}
          </ul>
          {task.done && <Link to={task.kind === "Projeto" ? "/meus-sites" : "/assistente"} className="mt-3 block rounded-lg bg-primary px-3 py-1.5 text-center text-xs font-semibold text-primary-foreground">Abrir {task.kind === "Projeto" ? "Meus projetos" : "no Assistente"}</Link>}
        </div>
      )}

      {demo && (
        <div className={`glass-panel z-30 flex flex-col overflow-hidden transition-all ${demo.big ? "fixed inset-0" : "absolute bottom-24 left-3 h-[min(55vh,440px)] w-[min(92vw,420px)] rounded-xl"}`}>
          <div className="flex items-center gap-2 border-b border-border px-3 py-2 text-sm">
            <MonitorPlay className="h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0 flex-1 truncate font-semibold">Demonstração: {demo.title}</span>
            <button onClick={() => setDemo({ ...demo, big: !demo.big })} aria-label={demo.big ? "Sair da tela cheia" : "Tela cheia"}>{demo.big ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}</button>
            <button onClick={() => setDemo(null)} aria-label="Fechar demonstração"><X className="h-4 w-4 text-muted-foreground" /></button>
          </div>
          <iframe title="Demonstração" src={demo.url} className="w-full flex-1 bg-background" />
        </div>
      )}

      {music && (
        <div className={`z-40 flex border border-primary/30 backdrop-blur transition-all ${full ? "fixed inset-0 flex-col bg-black/95 p-3" : "absolute inset-x-3 bottom-4 mx-auto max-w-md items-center gap-3 glass-panel rounded-2xl p-2"}`}>
          {full && <div className="mb-2 flex items-center gap-2 text-sm text-white"><Music2 className="h-4 w-4 text-primary" /><span className="min-w-0 flex-1 truncate">{music.title}</span><span className={`h-2 w-2 rounded-full ${st === "listening" ? "bg-primary animate-pulse" : "bg-white/40"}`} /><span className="text-xs text-white/70">{st === "listening" ? "Ouvindo" : "Pronto"}</span></div>}
          <iframe ref={ytRef} title="Player" className={full ? "w-full flex-1 rounded-lg" : "h-12 w-20 shrink-0 rounded"} src={`https://www.youtube.com/embed/${music.id}?autoplay=1&enablejsapi=1&playsinline=1`} allow="autoplay; encrypted-media; fullscreen" onLoad={() => ytVol(70)} />
          <div className={full ? "mt-2 flex items-center justify-center gap-6 text-white" : "contents"}>
            {!full && <Music2 className="h-4 w-4 shrink-0 text-primary" />}
            {!full && <span className="min-w-0 flex-1 truncate text-sm">{music.title}</span>}
            <button onClick={() => ytCmd("pauseVideo")} className="text-xs opacity-80">Pausar</button>
            <button onClick={() => ytCmd("playVideo")} className="text-xs opacity-80">Tocar</button>
            <button onClick={() => setFull(!full)} aria-label={full ? "Sair da tela cheia" : "Tela cheia"}>{full ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}</button>
            <button onClick={() => { setMusic(null); setFull(false); }} aria-label="Fechar player"><X className="h-4 w-4 opacity-80" /></button>
          </div>
        </div>
      )}

      {/* Mensagens invisíveis: conversa fica só gravada no histórico; tela limpa. */}
      <div ref={endRef} className="sr-only" aria-live="polite">{msgs[msgs.length - 1]?.text ?? ""}</div>
    </div>
  );
}
