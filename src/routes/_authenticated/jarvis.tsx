import { createFileRoute, Link, useHydrated } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Mic, MicOff, Send, Square, Settings2, Plug, Volume2 } from "lucide-react";
import { sendAssistantMessage } from "@/lib/assistant-workspace.functions";
import { jarvisIsAdmin } from "@/lib/jarvis/jarvis.functions";
import { jarvisTranscribe, jarvisSpeak } from "@/lib/jarvis/voice.functions";
import { getSoraVoice } from "@/lib/jarvis/voice-cache";

export const Route = createFileRoute("/_authenticated/jarvis")({
  ssr: false,
  component: Jarvis,
  errorComponent: ({ error, reset }) => {
    // Versão antiga da página em cache no celular: recarrega sozinho (até 2x) com a versão nova.
    useEffect(() => {
      const n = Number(sessionStorage.getItem("nx-sora-reload") ?? 0);
      if (n < 2) { sessionStorage.setItem("nx-sora-reload", String(n + 1)); window.location.replace("/jarvis?v=" + Date.now()); }
    }, []);
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-background p-6 text-center text-foreground">
        <p className="text-sm">Atualizando a Sora…</p>
        <p className="max-w-xs break-words text-xs text-muted-foreground">{String((error as any)?.message ?? error).slice(0, 160)}</p>
        <div className="flex gap-2">
          <button onClick={() => { sessionStorage.removeItem("nx-sora-reload"); reset(); window.location.replace("/jarvis?v=" + Date.now()); }} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">Tentar de novo</button>
          <Link to="/assistente" className="rounded-lg border border-border px-4 py-2 text-sm">Voltar</Link>
        </div>
      </div>
    );
  },
  head: () => ({ meta: [
    { title: "Next Sora Talk — Nexora" },
    { name: "description", content: "Converse por voz com a Sora, assistente da Nexora, com respostas faladas na hora." },
    { property: "og:title", content: "Next Sora Talk — Nexora" },
    { property: "og:description", content: "Converse por voz com a Sora e execute ações reais." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
});

type St = "idle" | "listening" | "processing" | "speaking" | "executing" | "done" | "error";
const LABEL: Record<St, string> = { idle: "Em espera", listening: "Ouvindo", processing: "Processando", speaking: "Falando", executing: "Executando", done: "Concluído", error: "Erro" };
type Msg = { role: "user" | "jarvis"; text: string };

function Jarvis() {
  const send = useServerFn(sendAssistantMessage);
  const hydrated = useHydrated();
  const adminFn = useServerFn(jarvisIsAdmin);
  const isAdmin = useQuery({ queryKey: ["jarvis-admin"], queryFn: () => adminFn().catch(() => ({ admin: false })), enabled: hydrated, staleTime: 300_000, retry: false });
  const [st, setSt] = useState<St>("idle");
  const [conv, setConv] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [voiceOn, setVoiceOn] = useState(true);
  const recRef = useRef<any>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const stt = useServerFn(jarvisTranscribe);
  const tts = useServerFn(jarvisSpeak);
  useEffect(() => { try { sessionStorage.removeItem("nx-sora-reload"); if ("speechSynthesis" in window) window.speechSynthesis.getVoices(); } catch {} }, []);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), [msgs]);

  // Voz SORA: melhor voz feminina pt-BR do aparelho, tom suave; fala frase a frase (começa na hora).
  const soraVoice = getSoraVoice;
  const speakNative = (t: string) => {
    if (!("speechSynthesis" in window)) return setSt("done");
    window.speechSynthesis.cancel();
    const parts = t.match(/[^.!?\n]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [t];
    const v = soraVoice();
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p);
      u.lang = "pt-BR"; if (v) u.voice = v; u.pitch = 1.15; u.rate = 1.05;
      if (i === parts.length - 1) { u.onend = () => setSt("done"); u.onerror = () => setSt("done"); }
      window.speechSynthesis.speak(u);
    });
  };
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speakCloud = async (t: string) => {
    const r: any = await tts({ data: { text: t } }).catch(() => null);
    if (!r?.audio) return speakNative(t);
    audioRef.current?.pause();
    const a = new Audio(`data:audio/mpeg;base64,${r.audio}`); audioRef.current = a;
    a.onended = () => setSt("done"); a.onerror = () => speakNative(t);
    a.play().catch(() => speakNative(t));
  };
  const speak = (raw: string) => {
    if (!voiceOn) return setSt("done");
    setSt("speaking");
    speakCloud(raw.replace(/[#*_`>|]/g, "").replace(/https?:\/\/\S+/g, "").slice(0, 1500));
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
  // Escuta contínua nativa: transcreve enquanto fala e envia após 500ms de silêncio.
  const listenNative = (SR: any) => {
    const r = new SR(); r.lang = "pt-BR"; r.continuous = true; r.interimResults = true;
    let finalTxt = "", interim = "", timer: any = null, sent = false;
    const fire = () => { if (sent) return; sent = true; try { r.stop(); } catch {} const q = (finalTxt + " " + interim).trim(); setInput(""); q ? ask(q) : setSt("idle"); };
    r.onresult = (e: any) => {
      interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const tx = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalTxt += " " + tx; else interim += tx;
      }
      setInput((finalTxt + " " + interim).trim());
      clearTimeout(timer); timer = setTimeout(fire, 500);
    };
    r.onerror = (e: any) => { if (e.error === "not-allowed") { sent = true; setSt("error"); setMsgs((m) => [...m, { role: "jarvis", text: "Permita o uso do microfone para falar com a Sora." }]); } };
    r.onend = () => { if (!sent) fire(); };
    recRef.current = { stop: fire, state: "recording", native: r };
    setSt("listening"); r.start();
  };
  const listen = async () => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SR) { try { return listenNative(SR); } catch {} }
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
    } catch { setSt("error"); setMsgs((m) => [...m, { role: "jarvis", text: "Permita o uso do microfone para falar com a Sora." }]); }
  };
  const stop = () => {
    if (recRef.current?.state === "recording") { const r = recRef.current; recRef.current = null; return r.stop(); }
    audioRef.current?.pause(); ctxRef.current?.close().catch(() => {}); if ("speechSynthesis" in window) window.speechSynthesis.cancel(); setSt("idle");
  };
  const testVoice = () => { setSt("speaking"); speakCloud("Olá, eu sou a Sora. Estou pronta para conversar com você."); };
  const active = st === "listening" || st === "speaking" || st === "processing" || st === "executing";

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_30%,hsl(190_90%_45%/0.18),transparent_60%)]" />
      <header className="relative z-10 flex items-center justify-between px-4 pt-4">
        <Link to="/assistente" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Assistente</Link>
        <span className="whitespace-nowrap text-xs font-semibold tracking-[0.15em] text-primary">NEXT SORA TALK</span>
        <div className="flex gap-2">
          <button onClick={testVoice} title="Testar voz da Sora" aria-label="Testar voz da Sora" className="rounded-lg border border-border p-2"><Volume2 className="h-4 w-4" /></button>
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
        {msgs.length === 0 && <p className="text-center text-sm text-muted-foreground">Toque no microfone ou digite um comando. A Sora usa o mesmo cérebro, memórias e tarefas do Assistente.</p>}
        {msgs.map((m, i) => (
          <div key={i} className={`rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap ${m.role === "user" ? "ml-auto max-w-[85%] bg-primary text-primary-foreground" : "max-w-[92%] border border-primary/20 bg-card/60 backdrop-blur"}`}>{m.text.replace(/\*\*/g, "")}</div>
        ))}
        <div ref={endRef} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask(input); }} className="relative z-10 mx-auto flex w-full max-w-2xl items-center gap-2 p-4">
        <button type="button" onClick={active ? stop : listen} aria-label={active ? "Interromper" : "Falar"} className={`rounded-full p-3 ${active ? "bg-destructive text-destructive-foreground" : "bg-primary text-primary-foreground"}`}>
          {st === "listening" ? <MicOff className="h-5 w-5" /> : active ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Fale ou escreva para a Sora…" className="flex-1 rounded-full border border-border bg-card/70 px-4 py-3 text-sm outline-none focus:border-primary" />
        <button type="submit" disabled={!input.trim() || st === "processing"} className="rounded-full bg-primary p-3 text-primary-foreground disabled:opacity-40"><Send className="h-5 w-5" /></button>
      </form>
    </div>
  );
}
