import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Mic, MicOff, Send, Square, Settings2, Plug } from "lucide-react";
import { sendAssistantMessage } from "@/lib/assistant-workspace.functions";
import { jarvisIsAdmin } from "@/lib/jarvis/jarvis.functions";
import { jarvisSpeak, jarvisTranscribe } from "@/lib/jarvis/voice.functions";

export const Route = createFileRoute("/_authenticated/jarvis")({
  component: Jarvis,
  head: () => ({ meta: [
    { title: "Modo JARVIS — Nexora" },
    { name: "description", content: "Assistente pessoal por voz e texto com o cérebro central da Nexora." },
    { property: "og:title", content: "Modo JARVIS — Nexora" },
    { property: "og:description", content: "Converse por voz, planeje e execute ações reais." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
});

type St = "idle" | "listening" | "processing" | "speaking" | "executing" | "done" | "error";
const LABEL: Record<St, string> = { idle: "Em espera", listening: "Ouvindo", processing: "Processando", speaking: "Falando", executing: "Executando", done: "Concluído", error: "Erro" };
type Msg = { role: "user" | "jarvis"; text: string };

function Jarvis() {
  const send = useServerFn(sendAssistantMessage);
  const isAdmin = useQuery({ queryKey: ["jarvis-admin"], queryFn: useServerFn(jarvisIsAdmin) as any, staleTime: 300_000 });
  const [st, setSt] = useState<St>("idle");
  const [conv, setConv] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [voiceOn, setVoiceOn] = useState(true);
  const recRef = useRef<any>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const tts = useServerFn(jarvisSpeak);
  const stt = useServerFn(jarvisTranscribe);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), [msgs]);

  const speakNative = (t: string) => {
    if (!("speechSynthesis" in window)) return setSt("done");
    const u = new SpeechSynthesisUtterance(t);
    u.lang = "pt-BR"; u.onend = () => setSt("done"); u.onerror = () => setSt("done");
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  };
  const speak = async (raw: string) => {
    if (!voiceOn) return setSt("done");
    const t = raw.replace(/[#*_`>]/g, "").slice(0, 1200);
    setSt("speaking");
    try {
      const r: any = await tts({ data: { text: t } });
      if (!r?.audio) return speakNative(t);
      const ctx = new AudioContext(); ctxRef.current = ctx;
      const buf = await ctx.decodeAudioData(Uint8Array.from(atob(r.audio), (c) => c.charCodeAt(0)).buffer);
      // Efeito robótico: modulação em anel leve + passa-banda + eco metálico curto
      const src = ctx.createBufferSource(); src.buffer = buf;
      const ring = ctx.createGain(); ring.gain.value = 0.7;
      const osc = ctx.createOscillator(); osc.frequency.value = 50; const og = ctx.createGain(); og.gain.value = 0.3;
      osc.connect(og).connect(ring.gain);
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1600; bp.Q.value = 0.6;
      const dl = ctx.createDelay(); dl.delayTime.value = 0.012; const fb = ctx.createGain(); fb.gain.value = 0.35;
      src.connect(ring).connect(bp); bp.connect(ctx.destination); bp.connect(dl).connect(fb).connect(dl); fb.connect(ctx.destination);
      src.onended = () => { setSt("done"); ctx.close(); };
      osc.start(); src.start();
    } catch { speakNative(t); }
  };
  const ask = async (text: string) => {
    if (!text.trim()) return;
    setMsgs((m) => [...m, { role: "user", text }]); setInput(""); setSt("processing");
    const t = setTimeout(() => setSt("executing"), 2500);
    try {
      const r: any = await send({ data: { conversationId: conv, message: text } });
      setConv(r.conversationId);
      const reply = String(r.message?.content ?? r.message?.text ?? "Pronto.");
      setMsgs((m) => [...m, { role: "jarvis", text: reply }]);
      speak(reply);
    } catch { setSt("error"); setMsgs((m) => [...m, { role: "jarvis", text: "Não consegui concluir. Tente novamente." }]); }
    finally { clearTimeout(t); }
  };
  const listen = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream); const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((k) => k.stop());
        if (!chunks.length) return setSt("idle");
        setSt("processing");
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        const bytes = new Uint8Array(await blob.arrayBuffer()); let s = "";
        for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        const r: any = await stt({ data: { audio: btoa(s), mime: blob.type } }).catch(() => null);
        if (r?.text) ask(r.text);
        else { setSt("error"); setMsgs((m) => [...m, { role: "jarvis", text: r?.error ?? "Não ouvi nada. Tente de novo." }]); }
      };
      recRef.current = rec; setSt("listening"); rec.start();
    } catch { setSt("error"); setMsgs((m) => [...m, { role: "jarvis", text: "Permita o uso do microfone para falar com o JARVIS." }]); }
  };
  const stop = () => {
    if (recRef.current?.state === "recording") return recRef.current.stop();
    ctxRef.current?.close().catch(() => {}); if ("speechSynthesis" in window) window.speechSynthesis.cancel(); setSt("idle");
  };
  const active = st === "listening" || st === "speaking" || st === "processing" || st === "executing";

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_30%,hsl(190_90%_45%/0.18),transparent_60%)]" />
      <header className="relative z-10 flex items-center justify-between px-4 pt-4">
        <Link to="/assistente" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Assistente</Link>
        <span className="text-sm font-semibold tracking-[0.35em] text-primary">JARVIS</span>
        <div className="flex gap-2">
          <button onClick={() => setVoiceOn((v) => !v)} title="Voz das respostas" className="rounded-lg border border-border p-2"><Settings2 className="h-4 w-4" /></button>
          {(isAdmin.data as any)?.admin && <Link to="/jarvis/integracoes" title="APIs e Integrações" className="rounded-lg border border-border p-2"><Plug className="h-4 w-4" /></Link>}
        </div>
      </header>

      <div className="relative z-10 flex flex-col items-center pt-6">
        <div className="relative h-36 w-36 sm:h-44 sm:w-44">
          <div className={`absolute inset-0 rounded-full border-2 border-primary/40 ${active ? "animate-ping" : ""}`} />
          <div className="absolute inset-3 rounded-full border border-primary/60 animate-[spin_8s_linear_infinite] border-dashed" />
          <div className={`absolute inset-8 rounded-full bg-primary/30 blur-md ${st === "error" ? "bg-destructive/50" : ""} ${active ? "animate-pulse" : ""}`} />
          <div className="absolute inset-12 rounded-full bg-primary shadow-[0_0_40px_hsl(var(--primary))]" />
        </div>
        <p className="mt-3 text-xs uppercase tracking-widest text-muted-foreground" aria-live="polite">{LABEL[st]}{!voiceOn && " · voz desligada"}</p>
      </div>

      <div className="relative z-10 mx-auto mt-4 w-full max-w-2xl flex-1 space-y-3 overflow-y-auto px-4">
        {msgs.length === 0 && <p className="text-center text-sm text-muted-foreground">Toque no microfone ou digite um comando. O JARVIS usa o mesmo cérebro, memórias e tarefas do Assistente.</p>}
        {msgs.map((m, i) => (
          <div key={i} className={`rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap ${m.role === "user" ? "ml-auto max-w-[85%] bg-primary text-primary-foreground" : "max-w-[92%] border border-primary/20 bg-card/60 backdrop-blur"}`}>{m.text}</div>
        ))}
        <div ref={endRef} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask(input); }} className="relative z-10 mx-auto flex w-full max-w-2xl items-center gap-2 p-4">
        <button type="button" onClick={active ? stop : listen} aria-label={active ? "Interromper" : "Falar"} className={`rounded-full p-3 ${active ? "bg-destructive text-destructive-foreground" : "bg-primary text-primary-foreground"}`}>
          {st === "listening" ? <MicOff className="h-5 w-5" /> : active ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Comando para o JARVIS…" className="flex-1 rounded-full border border-border bg-card/70 px-4 py-3 text-sm outline-none focus:border-primary" />
        <button type="submit" disabled={!input.trim() || st === "processing"} className="rounded-full bg-primary p-3 text-primary-foreground disabled:opacity-40"><Send className="h-5 w-5" /></button>
      </form>
    </div>
  );
}
