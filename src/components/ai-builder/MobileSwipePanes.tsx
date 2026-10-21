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

// Preview fica à esquerda do Chat: arrastar o dedo para a direita revela o Preview.
export function MobileSwipePanes({ pane, onChange, chat, preview, canOpenPreview = true }: Props) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const paneRef = useRef<Pane>(pane);
  const s = useRef({ x: 0, y: 0, lx: 0, lt: 0, v: 0, on: false, axis: null as "h" | "v" | null, id: -1 as number, w: 0 });

  const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const offsetFor = (p: Pane) => (p === 2 ? 0 : -(s.current.w || wrapRef.current?.clientWidth || 0));
  function apply(x: number, animate: boolean) {
    const el = trackRef.current;
    if (!el) return;
    el.style.transition = animate && !reduced() ? `transform ${C.durationMs}ms ${C.easing}` : "none";
    el.style.transform = `translate3d(${x}px,0,0)`;
  }

  useEffect(() => { paneRef.current = pane; apply(offsetFor(pane), true); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [pane]);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => { s.current.w = el.clientWidth; apply(offsetFor(paneRef.current), false); });
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function down(e: React.PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as Element).closest?.(INTERACTIVE)) return;
    if (paneRef.current === 1 && !canOpenPreview) return;
    const st = s.current;
    st.w = wrapRef.current?.clientWidth ?? window.innerWidth;
    Object.assign(st, { x: e.clientX, y: e.clientY, lx: e.clientX, lt: performance.now(), v: 0, on: true, axis: null, id: e.pointerId });
  }
  function move(e: React.PointerEvent) {
    const st = s.current;
    if (!st.on || st.id !== e.pointerId) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (st.axis == null) {
      st.axis = decideAxis(dx, dy);
      if (st.axis == null) return;
      if (st.axis === "v") { st.on = false; return; }
      try { (e.currentTarget as Element).setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
    }
    const now = performance.now();
    st.v = (e.clientX - st.lx) / Math.max(1, now - st.lt);
    st.lx = e.clientX; st.lt = now;
    let next = offsetFor(paneRef.current) + dx;
    const min = -st.w, max = 0;
    if (next > max) next = max + (next - max) * C.resistance;
    if (next < min) next = min + (next - min) * C.resistance;
    apply(next, false);
  }
  function up(e: React.PointerEvent) {
    const st = s.current;
    if (st.id !== e.pointerId) return;
    const wasH = st.on && st.axis === "h";
    st.on = false; st.axis = null; st.id = -1;
    if (!wasH) return;
    const cur = paneRef.current;
    let target = resolveSwipe(cur, e.clientX - st.x, st.v);
    if (target === 2 && !canOpenPreview) target = cur;
    apply(offsetFor(target), true);
    if (target !== cur) { paneRef.current = target; onChange(target); }
  }

  const handlers = { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up };
  return (
    <div ref={wrapRef} className="relative h-full min-h-0 overflow-hidden" style={{ touchAction: "pan-y" }} {...handlers}>
      <div ref={trackRef} className="flex h-full w-[200%] will-change-transform" style={{ transform: "translate3d(-50%,0,0)" }}>
        <div className="h-full w-1/2 shrink-0 min-h-0 overflow-y-auto" aria-hidden={pane !== 2}>{preview}</div>
        <div className="h-full w-1/2 shrink-0 min-h-0" aria-hidden={pane !== 1}>{chat}</div>
      </div>
      {/* No Preview o iframe captura toques: faixa na borda direita garante o retorno ao Chat. */}
      {pane === 2 && <div aria-hidden className="absolute inset-y-0 right-0 z-20" style={{ width: EDGE, touchAction: "pan-y" }} {...handlers} />}
    </div>
  );
}
