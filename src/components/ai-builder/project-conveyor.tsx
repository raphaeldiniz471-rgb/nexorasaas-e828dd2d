import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { shouldMoveProjectGallery } from "@/lib/project-gallery";

export function ProjectConveyor({ pages, onPageChange }: { pages: ReactNode[]; onPageChange?: (index: number) => void }) {
  const viewport = useRef<HTMLDivElement>(null);
  const lastActivity = useRef(0);
  const interaction = useRef(false);
  const [paused, setPaused] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const onPageChangeRef = useRef(onPageChange);
  onPageChangeRef.current = onPageChange;
  useEffect(() => { onPageChangeRef.current?.(pageIndex); }, [pageIndex]);
  const activity = () => { lastActivity.current = performance.now(); };
  useEffect(() => {
    const node = viewport.current;
    if (!node) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let animation = 0, before = performance.now(), direction = 1, position = node.scrollLeft;
    lastActivity.current = before;
    const release = () => { interaction.current = false; activity(); };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    const tick = (now: number) => {
      const delta = Math.min(now - before, 50);
      before = now;
      const overflow = node.scrollWidth - node.clientWidth;
      const keyboardFocused = node.matches(":focus-visible") || Boolean(node.querySelector(":focus-visible"));
      if (shouldMoveProjectGallery({ idleMs: now - lastActivity.current, paused: paused || interaction.current || keyboardFocused, reducedMotion: motion.matches, hidden: document.hidden, overflow })) {
        if (node.scrollLeft >= overflow - 1) direction = -1;
        if (node.scrollLeft <= 1) direction = 1;
        position = Math.min(overflow, Math.max(0, position + direction * delta * 0.022));
        node.scrollLeft = position;
      } else position = node.scrollLeft;
      animation = requestAnimationFrame(tick);
    };
    animation = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animation);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
    };
  }, [paused, pages.length]);
  const move = (direction: number) => {
    const node = viewport.current;
    if (!node) return;
    activity();
    node.scrollBy({ left: direction * node.clientWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  return (
    <section className="min-w-0" aria-label="Projetos da sua conta">
      <div ref={viewport} className="project-conveyor" tabIndex={0} aria-label="Galeria de projetos"
        onPointerDown={() => { interaction.current = true; activity(); }} onPointerMove={activity}
        onWheel={activity} onFocusCapture={activity} onBlurCapture={activity}
        onScroll={() => { const node = viewport.current; if (node) setPageIndex(Math.round(node.scrollLeft / node.clientWidth)); }}
        onKeyDown={(event) => {
          activity();
          if (event.key === "ArrowRight" || event.key === "ArrowLeft") { event.preventDefault(); move(event.key === "ArrowRight" ? 1 : -1); }
        }}>
        {pages.map((page, index) => <div key={index} className="project-gallery" aria-label={`Página ${index + 1}`}>{Math.abs(index - pageIndex) <= 1 ? page : null}</div>)}
      </div>
      {pages.length > 1 && <div className="mt-2 flex items-center justify-center gap-3 text-muted-foreground">
        <Button variant="ghost" size="icon-sm" aria-label="Projetos anteriores" title="Projetos anteriores" disabled={pageIndex === 0} onClick={() => move(-1)}><ChevronLeft /></Button>
        <span className="text-[10px] tabular-nums">{pageIndex + 1} / {pages.length}</span>
        <Button variant="ghost" size="icon-sm" aria-label={paused ? "Retomar esteira" : "Pausar esteira"} title={paused ? "Retomar esteira" : "Pausar esteira"} onClick={() => { activity(); setPaused((value) => !value); }}>{paused ? <Play /> : <Pause />}</Button>
        <Button variant="ghost" size="icon-sm" aria-label="Próximos projetos" title="Próximos projetos" disabled={pageIndex >= pages.length - 1} onClick={() => move(1)}><ChevronRight /></Button>
      </div>}
    </section>
  );
}