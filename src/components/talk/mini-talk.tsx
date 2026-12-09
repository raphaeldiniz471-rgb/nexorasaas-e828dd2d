import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Maximize2, X } from "lucide-react";
import { sendAssistantMessage } from "@/lib/assistant-workspace.functions";
import { endpointDelay } from "@/lib/jarvis/endpoint";
import { resolveNav } from "@/lib/jarvis/nav";
import { player, resolveMedia } from "@/lib/jarvis/player";
import { findMusic } from "@/lib/jarvis/music.functions";
import { jarvisIsAdmin, ownerPanorama } from "@/lib/jarvis/jarvis.functions";
import { isPanoramaAsk } from "@/lib/jarvis/panorama";
import { supabase } from "@/integrations/supabase/client";
import orb from "@/assets/sora-orb.png.asset.json";

type St = "off" | "listening" | "processing" | "speaking";
export const TALK_BG = "nx-talk-bg";
export const TALK_CONV = "nx-talk-conv";
// Fala deixada pela sala ao trocar de tela: o mini-orbe diz e segue ouvindo.
export const TALK_HANDOFF = "nx-talk-handoff";

// Mini-orbe flutuante: continua a conversa do Nexora Talk em qualquer tela da plataforma.
export function MiniTalk() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const send = useServerFn(sendAssistantMessage);
  const navigate = useNavigate();
  const musicFn = useServerFn(findMusic);
  const panoFn = useServerFn(ownerPanorama);
  const roleFn = useServerFn(jarvisIsAdmin);
  // Papel de dono confirmado pelo servidor na primeira ordem; libera só o atalho de voz para as áreas do dono.
  const owner = useRef<boolean | null>(null);
  const [on, setOn] = useState(false);
  const [st, setSt] = useState<St>("off");
  const [heard, setHeard] = useState("");
  const live = useRef(false);
  const rec = useRef<any>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => { try { setOn(sessionStorage.getItem(TALK_BG) === "1"); } catch {} }, [path]);
  // Só a sala principal tem voz própria; testes e integrações usam o mini-orbe.
  const onJarvis = path === "/jarvis";
  useEffect(() => { if (onJarvis) halt(); }, [onJarvis]);
  // Conversa contínua: ao sair da sala por comando, assume a fala e a escuta sem novo toque.
  useEffect(() => {
    if (onJarvis) return;
    let t: string | null = null; try { t = sessionStorage.getItem(TALK_HANDOFF); sessionStorage.removeItem(TALK_HANDOFF); } catch {}
    if (t) { live.current = true; void say(t); }
  }, [path]);
  const duck = st === "speaking" || (st === "listening" && !!heard) ? "voice" : st === "listening" ? "idle" : "none";
  useEffect(() => { if (!onJarvis) player.duck(duck); }, [duck, onJarvis]);
  useEffect(() => () => halt(), []);

  const halt = () => { player.duck("none"); live.current = false; try { rec.current?.abort?.(); } catch {} try { audio.current?.pause(); } catch {} setSt("off"); setHeard(""); };

  const say = async (text: string) => {
    setSt("speaking");
    try {
      const { data } = await supabase.auth.getSession();
      const r = await fetch("/api/talk-tts", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` }, body: JSON.stringify({ text: text.replace(/[#*_`>|]/g, "").slice(0, 1200) }) });
      if (!r.ok) throw 0;
      const a = new Audio(URL.createObjectURL(await r.blob())); audio.current = a;
      await new Promise<void>((res) => { a.onended = () => res(); a.onerror = () => res(); a.play().catch(() => res()); });
    } catch {}
    if (live.current) listen();
  };

  const ask = async (q: string) => {
    setSt("processing");
    if (owner.current === null) owner.current = await roleFn().then((r) => !!r.owner).catch(() => false);
    const nav = resolveNav(q, owner.current);
    if (nav) { void navigate({ to: nav.to }); if (live.current) await say(`Indo para ${nav.label}.`); return; }
    if (isPanoramaAsk(q)) { const r = await panoFn({ data: { text: q.slice(0, 200) } }).catch(() => null); return void (await say(r?.text ?? "Não consegui ler os números da Nexora agora.")); }
    const md = resolveMedia(q);
    if (md) {
      if (md.kind !== "play") return void (await say(player.apply(md)));
      const r = await musicFn({ data: { q: md.q } }).catch(() => ({ id: null, title: md.q }));
      if (r.id) player.play({ id: r.id, title: r.title });
      return void (await say(r.id ? `Tocando ${r.title}.` : "Não achei essa música. Quer tentar com o nome do artista?"));
    }
    try {
      let conv: string | null = null; try { conv = sessionStorage.getItem(TALK_CONV); } catch {}
      const r: any = await send({ data: { conversationId: conv, message: q, voiceMode: true } });
      try { sessionStorage.setItem(TALK_CONV, r.conversationId); } catch {}
      if (live.current) await say(String(r.message?.content ?? "Pronto."));
    } catch { if (live.current) await say("Não consegui concluir. Pode falar de novo."); }
  };

  const listen = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return halt();
    const r = new SR(); r.lang = "pt-BR"; r.continuous = true; r.interimResults = true; rec.current = r;
    let fin = "", interim = "", timer: any = null, sent = false;
    const fire = () => { if (sent) return; sent = true; try { r.stop(); } catch {} const q = (fin + " " + interim).trim(); setHeard(""); if (q) void ask(q); else if (live.current) listen(); };
    r.onresult = (e: any) => {
      interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin = (fin + " " + t).trim(); else interim = t; }
      setHeard((fin + " " + interim).trim());
      clearTimeout(timer); timer = setTimeout(fire, endpointDelay(fin + " " + interim, !!interim));
    };
    r.onerror = (e: any) => { if (e.error === "not-allowed") { sent = true; halt(); } };
    r.onend = () => { if (!sent && live.current) fire(); };
    setSt("listening"); try { r.start(); } catch { halt(); }
  };

  const toggle = () => { if (live.current) return halt(); live.current = true; listen(); };
  const close = () => { halt(); try { sessionStorage.removeItem(TALK_BG); } catch {} setOn(false); };

  if (!on || onJarvis) return null;
  const label = st === "listening" ? "Ouvindo…" : st === "processing" ? "Pensando…" : st === "speaking" ? "Falando…" : "Toque para falar";
  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-end gap-2">
      {st !== "off" && heard && <p className="mb-2 max-w-[60vw] rounded-lg border border-border bg-background/90 px-3 py-1.5 text-xs shadow backdrop-blur">“{heard}”</p>}
      <div className="flex flex-col items-center gap-1">
        <div className="flex gap-1">
          <Link to="/jarvis" aria-label="Abrir Nexora Talk" className="rounded-full border border-border bg-background/80 p-1 backdrop-blur"><Maximize2 className="h-3 w-3" /></Link>
          <button onClick={close} aria-label="Fechar mini Nexora Talk" className="rounded-full border border-border bg-background/80 p-1 backdrop-blur"><X className="h-3 w-3" /></button>
        </div>
        <button onClick={toggle} aria-label={label} title={label} className="relative h-16 w-16 rounded-full shadow-lg">
          <span aria-hidden className={`absolute -inset-1 rounded-full border-2 ${st === "listening" ? "border-primary animate-ping opacity-60" : st === "processing" ? "border-dashed border-accent animate-spin [animation-duration:3s]" : st === "speaking" ? "border-primary animate-pulse" : "border-border"}`} />
          <img src={orb.url} alt="" className={`h-full w-full rounded-full object-cover ${st === "off" ? "opacity-80" : ""}`} />
        </button>
        <span aria-live="polite" className="rounded-full bg-background/80 px-2 text-[10px] font-semibold text-primary backdrop-blur">{label}</span>
      </div>
    </div>
  );
}
