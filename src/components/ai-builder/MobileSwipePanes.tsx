import { useEffect, useRef, type ReactNode } from "react";
import { SWIPE_CONFIG as C, decideAxis, resolveSwipe, type Pane } from "./swipe-gesture";

interface Props {
  pane: Pane;
  onChange: (p: Pane) => void;
  chat: ReactNode;
  preview: ReactNode;
  canOpenPreview?: boolean;
}

const EDGE = 28;
const INTERACTIVE = "input,textarea,select,button,a,[contenteditable='true'],[role='slider'],[data-no-swipe]";

type Pt = { x: number; y: number; id: number; target: EventTarget | null };

// Preview fica à esquerda do Chat: arrastar o dedo para a direita revela o Preview.
// Toque usa eventos nativos (passive:false) para que o navegador não cancele o gesto ao rolar.
export function MobileSwipePanes({ pane, onChange, chat, preview, canOpenPreview = true }: Props) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const paneRef = useRef<Pane>(pane);
  const canRef = useRef(canOpenPreview);
  canRef.current = canOpenPreview;
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  const s = useRef({ x: 0, y: 0, lx: 0, lt: 0, v: 0, on: false, axis: null as "h" | "v" | null, id: -1 as number, w: 0 });

  const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const offsetFor = (p: Pane) => (p === 2 ? 0 : -(s.current.w || wrapRef.current?.clientWidth || 0));
  function apply(x: number, animate: boolean) {
    const el = trackRef.current;
    if (!el) return;
    el.style.transition = animate && !reduced() ? `transform ${C.durationMs}ms ${C.easing}` : "none";
    el.style.transform = `translate3d(${x}px,0,0)`;
  }

  function down(p: Pt) {
    if ((p.target as Element | null)?.closest?.(INTERACTIVE)) return false;
    if (paneRef.current === 1 && !canRef.current) return false;
    const st = s.current;
    st.w = wrapRef.current?.clientWidth ?? window.innerWidth;
    Object.assign(st, { x: p.x, y: p.y, lx: p.x, lt: performance.now(), v: 0, on: true, axis: null, id: p.id });
    return true;
  }
  /** Retorna true quando o gesto é horizontal (chamador deve impedir a rolagem). */
  function move(p: Pt) {
    const st = s.current;
    if (!st.on || st.id !== p.id) return false;
    const dx = p.x - st.x, dy = p.y - st.y;
    if (st.axis == null) {
      st.axis = decideAxis(dx, dy);
      if (st.axis == null) return false;
      if (st.axis === "v") { st.on = false; return false; }
    }
    const now = performance.now();
    st.v = (p.x - st.lx) / Math.max(1, now - st.lt);
    st.lx = p.x; st.lt = now;
    let next = offsetFor(paneRef.current) + dx;
    const min = -st.w, max = 0;
    if (next > max) next = max + (next - max) * C.resistance;
    if (next < min) next = min + (next - min) * C.resistance;
    apply(next, false);
    return true;
  }
  function up(p: Pt) {
    const st = s.current;
    if (st.id !== p.id) return;
    const wasH = st.on && st.axis === "h";
    st.on = false; st.axis = null; st.id = -1;
    if (!wasH) return;
    const cur = paneRef.current;
    let target = resolveSwipe(cur, p.x - st.x, st.v);
    if (target === 2 && !canRef.current) target = cur;
    apply(offsetFor(target), true);
    if (target !== cur) { paneRef.current = target; changeRef.current(target); }
  }

  useEffect(() => { paneRef.current = pane; apply(offsetFor(pane), true); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [pane]);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => { s.current.w = el.clientWidth; apply(offsetFor(paneRef.current), false); });
    ro.observe(el);
    const pt = (t: Touch, target: EventTarget | null): Pt => ({ x: t.clientX, y: t.clientY, id: t.identifier, target });
    const ts = (e: TouchEvent) => { if (e.touches.length === 1) down(pt(e.touches[0], e.target)); };
    const tm = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (t && move(pt(t, e.target)) && e.cancelable) e.preventDefault();
    };
    const te = (e: TouchEvent) => { const t = e.changedTouches[0]; if (t) up(pt(t, e.target)); };
    el.addEventListener("touchstart", ts, { passive: true });
    el.addEventListener("touchmove", tm, { passive: false });
    el.addEventListener("touchend", te);
    el.addEventListener("touchcancel", te);
    return () => {
      ro.disconnect();
      el.removeEventListener("touchstart", ts);
      el.removeEventListener("touchmove", tm);
      el.removeEventListener("touchend", te);
      el.removeEventListener("touchcancel", te);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mouse/caneta continuam via pointer events; toque é tratado acima.
  const mp = (e: React.PointerEvent): Pt => ({ x: e.clientX, y: e.clientY, id: 10_000 + e.pointerId, target: e.target });
  const handlers = {
    onPointerDown: (e: React.PointerEvent) => { if (e.pointerType !== "touch" && e.button === 0) down(mp(e)); },
    onPointerMove: (e: React.PointerEvent) => { if (e.pointerType !== "touch") move(mp(e)); },
    onPointerUp: (e: React.PointerEvent) => { if (e.pointerType !== "touch") up(mp(e)); },
    onPointerCancel: (e: React.PointerEvent) => { if (e.pointerType !== "touch") up(mp(e)); },
  };

  return (
    <div ref={wrapRef} className="relative h-full min-h-0 overflow-hidden" style={{ touchAction: "pan-y" }} {...handlers}>
      <div ref={trackRef} className="flex h-full w-[200%] will-change-transform" style={{ transform: "translate3d(-50%,0,0)" }}>
        <div className="h-full w-1/2 shrink-0 min-h-0 overflow-y-auto" aria-hidden={pane !== 2}>{preview}</div>
        <div className="h-full w-1/2 shrink-0 min-h-0" aria-hidden={pane !== 1}>{chat}</div>
      </div>
      {/* No Preview o iframe captura toques: faixa na borda direita garante o retorno ao Chat. */}
      {pane === 2 && <div aria-hidden className="absolute inset-y-0 right-0 z-20" style={{ width: EDGE, touchAction: "pan-y" }} />}
      {/* Abas diretas Chat ⇄ Projeto: alternância por toque, sem depender do gesto. */}
      <div data-no-swipe className="absolute left-1/2 top-2 z-30 flex -translate-x-1/2 rounded-full border border-border bg-background/90 p-0.5 text-xs shadow-sm backdrop-blur">
        <button type="button" onClick={() => onChange(1)} aria-pressed={pane === 1}
          className={`rounded-full px-3 py-1 ${pane === 1 ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>Chat</button>
        <button type="button" onClick={() => canOpenPreview && onChange(2)} disabled={!canOpenPreview} aria-pressed={pane === 2}
          className={`rounded-full px-3 py-1 disabled:opacity-40 ${pane === 2 ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>Ver projeto</button>
      </div>
    </div>
  );
}
