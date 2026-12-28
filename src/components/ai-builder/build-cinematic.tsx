/**
 * NEXORA — Experiência cinematográfica de criação de projeto.
 *
 * Camada 100% de apresentação: NÃO executa, não altera e não infere nada do
 * pipeline. Recebe apenas o estágio real (`step`) emitido pelo fluxo de
 * geração e reflete visualmente esse estado.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Loader2, X } from "lucide-react";

export const BUILD_STEPS = [
  "Entrevista concluída",
  "Categoria definida",
  "Construindo projeto",
  "Gerando componentes",
  "Criando identidade",
  "Configurando funcionalidades",
  "Finalizando",
] as const;

const MODULES = [
  { icon: "🧠", label: "Análise do negócio", step: 2 },
  { icon: "🎨", label: "Identidade visual", step: 4 },
  { icon: "📄", label: "Estrutura das páginas", step: 3 },
  { icon: "⚙️", label: "Funcionalidades", step: 5 },
  { icon: "🗄️", label: "Banco de dados", step: 5 },
  { icon: "🔒", label: "Segurança", step: 5 },
  { icon: "📱", label: "Responsividade", step: 6 },
  { icon: "⚡", label: "Performance", step: 6 },
  { icon: "🌐", label: "SEO", step: 6 },
  { icon: "🤖", label: "IA de conteúdo", step: 4 },
];

const MESSAGES = [
  "Analisando seu segmento...",
  "Criando identidade visual...",
  "Projetando experiência do usuário...",
  "Organizando arquitetura do projeto...",
  "Configurando funcionalidades...",
  "Preparando banco de dados...",
  "Otimizando desempenho...",
  "Aplicando boas práticas de SEO...",
  "Preparando versão responsiva...",
  "Finalizando seu projeto...",
];

/** Núcleo neural — canvas GPU-friendly, pausa quando aba oculta. */
function BrainCanvas({ intensity, complete }: { intensity: number; complete: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const state = useRef({ intensity, complete });
  state.current = { intensity, complete };

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    let raf = 0;
    let w = 0;
    let h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = r.width;
      h = r.height;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const N = 22;
    const nodes = Array.from({ length: N }, (_, i) => {
      const a = (i / N) * Math.PI * 2;
      const r = 0.34 + ((i * 37) % 100) / 420;
      return { a, r, p: (i * 0.37) % 1 };
    });
    const links: Array<[number, number]> = [];
    for (let i = 0; i < N; i++) {
      links.push([i, (i + 3) % N]);
      if (i % 2 === 0) links.push([i, (i + 7) % N]);
    }

    const draw = (t: number) => {
      const { intensity: I, complete: C } = state.current;
      const cx = w / 2;
      const cy = h / 2;
      const R = Math.min(w, h) / 2;
      ctx.clearRect(0, 0, w, h);
      const pos = nodes.map((n) => {
        const wob = reduce ? 0 : Math.sin(t / 900 + n.p * 9) * 0.02;
        return [cx + Math.cos(n.a + t / 12000) * R * (n.r + wob), cy + Math.sin(n.a + t / 12000) * R * (n.r + wob)] as const;
      });

      // conexões
      links.forEach(([a, b], i) => {
        const live = C || i / links.length <= I;
        ctx.strokeStyle = live ? "rgba(96,165,250,0.38)" : "rgba(148,163,184,0.10)";
        ctx.lineWidth = live ? 1.1 : 0.7;
        ctx.beginPath();
        ctx.moveTo(pos[a][0], pos[a][1]);
        ctx.lineTo(pos[b][0], pos[b][1]);
        ctx.stroke();
        if (!live || reduce) return;
        // partícula fluindo
        const k = ((t / 2200 + i * 0.13) % 1);
        const px = pos[a][0] + (pos[b][0] - pos[a][0]) * k;
        const py = pos[a][1] + (pos[b][1] - pos[a][1]) * k;
        ctx.fillStyle = "rgba(147,197,253,0.9)";
        ctx.beginPath();
        ctx.arc(px, py, 1.6, 0, Math.PI * 2);
        ctx.fill();
      });

      // nós
      pos.forEach((p, i) => {
        const live = C || i / N <= I;
        const pulse = reduce ? 0 : Math.sin(t / 700 + i) * 0.6;
        ctx.fillStyle = live ? "rgba(147,197,253,0.95)" : "rgba(148,163,184,0.35)";
        ctx.beginPath();
        ctx.arc(p[0], p[1], 2.2 + (live ? 1 + pulse : 0), 0, Math.PI * 2);
        ctx.fill();
      });

      // núcleo
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * (C ? 0.85 : 0.55));
      g.addColorStop(0, `rgba(59,130,246,${0.35 + I * 0.35})`);
      g.addColorStop(1, "rgba(59,130,246,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(draw);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVis);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={ref} className="h-full w-full" aria-hidden="true" />;
}

export function BuildCinematic({
  open,
  step,
  error,
  onExit,
}: {
  open: boolean;
  /** Estágio REAL emitido pelo pipeline (índice em BUILD_STEPS). */
  step: number;
  error?: string | null;
  onExit?: () => void;
}) {
  const total = BUILD_STEPS.length;
  const done = step >= total;
  const [msg, setMsg] = useState(0);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (!open || done) return;
    const id = window.setInterval(() => setMsg((m) => (m + 1) % MESSAGES.length), 3200);
    return () => window.clearInterval(id);
  }, [open, done]);

  useEffect(() => {
    if (!open || !done || !onExit) return;
    setExiting(false);
    const id = window.setTimeout(() => {
      setExiting(true);
      window.setTimeout(onExit, 650);
    }, 1900);
    return () => window.clearTimeout(id);
  }, [open, done, onExit]);

  const intensity = useMemo(() => Math.min(1, Math.max(0.08, step / total)), [step, total]);
  if (!open) return null;

  const current = Math.min(step, total - 1);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Construindo seu projeto"
      className={`fixed inset-0 z-[95] overflow-y-auto bg-background transition-opacity duration-500 ${exiting ? "opacity-0" : "opacity-100 animate-fade-in"}`}
    >
      {/* fundo cinematográfico */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(1200px_600px_at_50%_-10%,rgba(37,99,235,0.28),transparent_70%),radial-gradient(800px_500px_at_10%_110%,rgba(14,165,233,0.16),transparent_70%)]" />
        <div className="absolute inset-0 opacity-[0.09] [background-image:linear-gradient(rgba(148,163,184,.6)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,.6)_1px,transparent_1px)] [background-size:56px_56px]" />
        <div className={`absolute inset-0 bg-[radial-gradient(600px_400px_at_50%_50%,rgba(96,165,250,0.22),transparent_70%)] transition-opacity duration-700 ${done ? "opacity-100" : "opacity-0"}`} />
      </div>

      <div className="relative mx-auto flex min-h-full w-full max-w-6xl flex-col gap-8 px-5 py-10 sm:px-8 lg:py-14">
        <header className="flex flex-col items-center text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-4 py-1.5 text-[11px] tracking-[0.22em] text-muted-foreground">
            <span className={`h-1.5 w-1.5 rounded-full bg-sky-400 ${done ? "" : "animate-pulse"}`} />
            NEXORA
          </div>
          <h1 className="text-balance text-2xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {done ? "Projeto criado com sucesso." : "Estamos construindo seu projeto"}
          </h1>
          <p className="mt-3 max-w-xl text-sm text-muted-foreground">
            Nossa IA está transformando suas respostas em um projeto profissional.
          </p>
        </header>

        <div className="grid gap-8 lg:grid-cols-[1fr_280px]">
          <section className="flex flex-col items-center">
            <div className="relative aspect-square w-full max-w-[420px]">
              <BrainCanvas intensity={intensity} complete={done} />
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                <div className={`grid h-16 w-16 place-items-center rounded-2xl border border-border bg-muted/40 backdrop-blur-sm transition-transform duration-700 ${done ? "scale-110" : ""}`}>
                  <span className="text-xl">{error ? "⚠️" : done ? "✓" : "◆"}</span>
                </div>
              </div>
            </div>

            <p key={done ? "done" : msg} className="animate-fade-in mt-2 min-h-6 text-sm text-muted-foreground">
              {error ? error : done ? "Abrindo o editor do seu projeto…" : MESSAGES[msg]}
            </p>

            <div className="mt-5 w-full max-w-md">
              <div className="mb-2 flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{done ? "Concluído" : `Etapa ${current + 1} de ${total}`}</span>
                <span>{BUILD_STEPS[current]}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/40">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-blue-600 transition-[width] duration-700 ease-out"
                  style={{ width: `${((done ? total : current) / total) * 100}%` }}
                />
              </div>
            </div>

            <div className="mt-8 grid w-full grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              {MODULES.map((m) => {
                const state = error && m.step === current ? "error" : done || step > m.step ? "done" : step >= m.step ? "run" : "wait";
                return (
                  <div
                    key={m.label}
                    className={`rounded-xl border p-3 text-left transition-all duration-500 ${
                      state === "done"
                        ? "border-emerald-400/25 bg-emerald-400/[0.07] shadow-[0_0_24px_-12px_rgba(16,185,129,0.7)]"
                        : state === "run"
                          ? "border-sky-400/30 bg-sky-400/[0.07]"
                          : state === "error"
                            ? "border-red-400/30 bg-red-400/[0.07]"
                            : "border-border bg-muted/40"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-base">{m.icon}</span>
                      {state === "done" ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : state === "run" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-300" />
                      ) : state === "error" ? (
                        <X className="h-3.5 w-3.5 text-red-400" />
                      ) : (
                        <span className="h-1.5 w-1.5 rounded-full bg-muted/40" />
                      )}
                    </div>
                    <div className="mt-2 text-[11px] leading-tight text-muted-foreground">{m.label}</div>
                  </div>
                );
              })}
            </div>
          </section>

          <aside className="rounded-2xl border border-border bg-muted/40 p-5">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Progresso</div>
            <ol className="mt-4 space-y-3.5">
              {BUILD_STEPS.map((label, i) => {
                const st = done || i < step ? "done" : i === step ? "run" : "wait";
                return (
                  <li key={label} className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border text-[9px] ${
                        st === "done"
                          ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-300"
                          : st === "run"
                            ? "border-sky-400/50 bg-sky-400/20 text-sky-200"
                            : "border-border text-transparent"
                      }`}
                    >
                      {st === "done" ? "✓" : st === "run" ? "●" : "○"}
                    </span>
                    <span className={`text-xs leading-tight ${st === "wait" ? "text-muted-foreground" : "text-muted-foreground"}`}>{label}</span>
                  </li>
                );
              })}
            </ol>

            <div className="mt-6 overflow-hidden rounded-lg border border-border bg-black/40 p-3">
              <div className="space-y-1.5">
                {[68, 92, 44, 80, 56].map((wd, i) => (
                  <div
                    key={wd}
                    className="h-1.5 rounded-full bg-gradient-to-r from-sky-400/50 to-transparent"
                    style={{ width: `${wd}%`, animation: `pulse 2.${i}s ease-in-out ${i * 0.18}s infinite` }}
                  />
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
