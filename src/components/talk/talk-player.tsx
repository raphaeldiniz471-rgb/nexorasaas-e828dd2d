import { useEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Maximize2, Minimize2, Music2, Pause, Play, X } from "lucide-react";
import { DUCK_FADE_MS, duckLevel, player, usePlayer } from "@/lib/jarvis/player";

// Player global: fica fora das telas, então a música continua ao navegar; o volume abaixa quando há fala.
export function TalkPlayer() {
  const p = usePlayer();
  const inRoom = useRouterState({ select: (r) => r.location.pathname === "/jarvis" });
  const frame = useRef<HTMLIFrameElement>(null);
  const cur = useRef(p.vol);
  const post = (func: string, args: unknown[] = []) => { try { frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*"); } catch {} };
  const id = p.track?.id;
  const target = duckLevel(p.vol, p.duck);
  useEffect(() => {
    if (!id) return;
    const from = cur.current, t0 = performance.now(); let raf = 0;
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / DUCK_FADE_MS);
      cur.current = Math.round(from + (target - from) * k); post("setVolume", [cur.current]);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    step();
    return () => cancelAnimationFrame(raf);
  }, [target, id]);
  useEffect(() => { if (id) post(p.paused ? "pauseVideo" : "playVideo"); }, [p.paused, id]);
  if (!p.track) return null;
  const pos = p.full ? "inset-0 flex-col bg-black/95 p-3" : `items-center gap-2 glass-panel rounded-2xl p-2 ${inRoom ? "bottom-[7.5rem] left-1/2 w-[min(92vw,24rem)] -translate-x-1/2 md:bottom-32" : "bottom-4 left-3 right-24 md:left-1/2 md:right-auto md:w-88 md:-translate-x-1/2"}`;
  return (
    <div data-testid="talk-player" data-vol={target} className={`fixed z-40 flex border border-primary/30 backdrop-blur ${pos}`}>
      {p.full && <div className="mb-2 flex items-center gap-2 text-sm text-white"><Music2 className="h-4 w-4 text-primary" /><span className="min-w-0 flex-1 truncate">{p.track.title}</span></div>}
      <iframe ref={frame} title="Player de música" className={p.full ? "w-full flex-1 rounded-lg" : "h-10 w-16 shrink-0 rounded"} src={`https://www.youtube.com/embed/${p.track.id}?autoplay=1&enablejsapi=1&playsinline=1`} allow="autoplay; encrypted-media; fullscreen" onLoad={() => post("setVolume", [cur.current])} />
      <div className={p.full ? "mt-2 flex items-center justify-center gap-6 text-white" : "contents"}>
        {!p.full && <span className="min-w-0 flex-1 truncate text-sm">{p.track.title}</span>}
        <button type="button" onClick={() => player.pause(!p.paused)} aria-label={p.paused ? "Tocar" : "Pausar"} className="shrink-0 p-1">{p.paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}</button>
        <button type="button" onClick={() => player.full(!p.full)} aria-label={p.full ? "Sair da tela cheia" : "Tela cheia"} className="shrink-0 p-1">{p.full ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}</button>
        <button type="button" onClick={() => player.stop()} aria-label="Fechar player" className="shrink-0 p-1"><X className="h-4 w-4 opacity-80" /></button>
      </div>
    </div>
  );
}
