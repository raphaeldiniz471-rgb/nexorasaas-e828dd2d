import { useEffect, useRef, type ReactNode } from "react";

type Pane = 1 | 2;

interface Props {
  pane: Pane;
  onChange: (p: Pane) => void;
  chat: ReactNode;
  preview: ReactNode;
}

// Curva premium (ease-out expo-like) para o snap final.
const SNAP_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
const SNAP_MS = 320;
// Ativa o gesto só depois de um arrasto claro, evitando trocas acidentais.
const START_THRESHOLD = 16;
// Exige > ~1/3 da largura para trocar de painel.
const COMMIT_RATIO = 0.34;
// Velocidade mínima (px/ms) para trocar com flick rápido.
const COMMIT_VELOCITY = 0.65;
// Resistência nas bordas (quando arrasta além do primeiro/último).
const OVERSCROLL_RESIST = 0.28;
// Só assume horizontal quando dx supera dy por essa razão (reduz falso-positivo).
const HORIZONTAL_BIAS = 1.4;
const EDGE_SWIPE_WIDTH = 28;

export function MobileSwipePanes({ pane, onChange, chat, preview }: Props) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const paneRef = useRef<Pane>(pane);

  const startX = useRef(0);
  const startY = useRef(0);
  const lastX = useRef(0);
  const lastT = useRef(0);
  const velocity = useRef(0);
  const dragging = useRef(false);
  const decided = useRef<"h" | "v" | null>(null);
  const widthRef = useRef(0);
  const pointerId = useRef<number | null>(null);

  useEffect(() => {
    paneRef.current = pane;
    applyTransform(offsetFor(pane), true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pane]);

  function offsetFor(p: Pane) {
    return p === 1 ? 0 : -widthRef.current;
  }

  function applyTransform(x: number, animate: boolean) {
    const el = trackRef.current;
    if (!el) return;
    el.style.transition = animate ? `transform ${SNAP_MS}ms ${SNAP_EASING}` : "none";
    el.style.transform = `translate3d(${x}px,0,0)`;
  }

  function currentBase() {
    return offsetFor(paneRef.current);
  }

  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const width = wrapRef.current?.clientWidth ?? window.innerWidth;
    // Gesto habilitado APENAS para retornar do Preview (pane 2) ao Chat (pane 1),
    // a partir da borda esquerda. Chat → Preview nunca é ativado por swipe —
    // a aba Preview só abre via botão "Visualizar".
    if (paneRef.current !== 2) return;
    if (e.clientX > EDGE_SWIPE_WIDTH) return;
    widthRef.current = width;
    pointerId.current = e.pointerId;
    startX.current = e.clientX;
    startY.current = e.clientY;
    lastX.current = e.clientX;
    lastT.current = performance.now();
    velocity.current = 0;
    dragging.current = true;
    decided.current = null;
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!dragging.current || pointerId.current !== e.pointerId) return;
    const dx = e.clientX - startX.current;
    const dy = e.clientY - startY.current;

    if (decided.current == null) {
      if (Math.abs(dx) < START_THRESHOLD && Math.abs(dy) < START_THRESHOLD) return;
      decided.current = Math.abs(dx) > Math.abs(dy) * HORIZONTAL_BIAS ? "h" : "v";
      if (decided.current === "h") {
        try {
          (e.target as Element).setPointerCapture?.(e.pointerId);
        } catch {}
      }
    }
    if (decided.current !== "h") return;

    e.preventDefault();

    const now = performance.now();
    const dt = Math.max(1, now - lastT.current);
    velocity.current = (e.clientX - lastX.current) / dt;
    lastX.current = e.clientX;
    lastT.current = now;

    const base = currentBase();
    let next = base + dx;
    const min = -widthRef.current;
    const max = 0;
    // Resistência elástica nas bordas.
    if (next > max) next = max + (next - max) * OVERSCROLL_RESIST;
    if (next < min) next = min + (next - min) * OVERSCROLL_RESIST;
    applyTransform(next, false);
  }

  function finish(e: React.PointerEvent) {
    if (!dragging.current || pointerId.current !== e.pointerId) return;
    dragging.current = false;
    pointerId.current = null;

    if (decided.current !== "h") {
      applyTransform(currentBase(), true);
      decided.current = null;
      return;
    }
    decided.current = null;

    const dx = e.clientX - startX.current;
    const w = widthRef.current || 1;
    const v = velocity.current; // px/ms — positivo → direita
    const cur = paneRef.current;

    let target: Pane = cur;
    const fastLeft = v < -COMMIT_VELOCITY;
    const fastRight = v > COMMIT_VELOCITY;
    const farLeft = dx < -w * COMMIT_RATIO;
    const farRight = dx > w * COMMIT_RATIO;

    if (cur === 1 && (fastLeft || farLeft)) target = 2;
    else if (cur === 2 && (fastRight || farRight)) target = 1;

    if (target !== cur) {
      paneRef.current = target;
      applyTransform(offsetFor(target), true);
      onChange(target);
    } else {
      applyTransform(offsetFor(cur), true);
    }
  }

  // Recalcula largura em resize/rotation.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      widthRef.current = el.clientWidth;
      applyTransform(offsetFor(paneRef.current), false);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={wrapRef}
      className="relative lg:hidden h-full min-h-0 overflow-hidden touch-pan-y select-none"
      style={{ touchAction: "pan-y" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
    >
      <div
        ref={trackRef}
        className="flex h-full w-[200%] will-change-transform"
        style={{ transform: "translate3d(0,0,0)" }}
      >
        <div className="h-full w-1/2 shrink-0 overflow-hidden">{chat}</div>
        <div className="h-full w-1/2 shrink-0 overflow-hidden">{preview}</div>
      </div>
      {/* Edge-swipe zone: garante gesto de voltar quando o preview (iframe) intercepta toques */}
      {pane === 2 && (
        <div
          aria-hidden
          className="absolute inset-y-0 left-0 z-20"
          style={{ width: EDGE_SWIPE_WIDTH, touchAction: "pan-y" }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finish}
          onPointerCancel={finish}
        />
      )}
    </div>
  );
}
