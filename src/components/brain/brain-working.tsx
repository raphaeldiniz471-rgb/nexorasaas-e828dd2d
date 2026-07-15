import { useEffect, useState } from "react";
import { Brain, Palette, TrendingUp, Code2, CheckCircle2, Loader2 } from "lucide-react";

const STAGES = [
  { key: "plan", icon: Brain, label: "Project Creator", desc: "Analisando arquitetura..." },
  { key: "design", icon: Palette, label: "Creative Brain", desc: "Criando identidade visual..." },
  { key: "market", icon: TrendingUp, label: "Marketing Brain", desc: "Otimizando conversão..." },
  { key: "build", icon: Code2, label: "Site Builder", desc: "Montando experiência..." },
] as const;

/**
 * Premium minimal indicator inspired by Apple/Linear/Stripe.
 * Controlled via `progress` (0-1) or auto-cycles when `auto` is true.
 */
export function BrainWorking({ progress, auto = true, compact = false }: { progress?: number; auto?: boolean; compact?: boolean }) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!auto || progress != null) return;
    const id = setInterval(() => setTick((t) => t + 1), 1400);
    return () => clearInterval(id);
  }, [auto, progress]);

  const currentIndex =
    progress != null
      ? Math.min(STAGES.length - 1, Math.floor(progress * STAGES.length))
      : tick % STAGES.length;

  return (
    <div className={`rounded-2xl border border-violet-500/20 bg-gradient-to-br from-violet-950/30 to-background/40 backdrop-blur ${compact ? "p-3" : "p-5"}`}>
      <div className="flex items-center gap-2 mb-3">
        <div className="relative h-6 w-6 rounded-lg grid place-items-center bg-gradient-to-br from-violet-500 to-sky-400">
          <Brain className="h-3.5 w-3.5 text-black" />
          <span className="absolute inset-0 rounded-lg bg-violet-400/30 animate-ping" />
        </div>
        <div className="text-xs font-semibold tracking-wide uppercase text-violet-200">Nexora Brain</div>
        <div className="ml-auto text-[10px] text-muted-foreground flex items-center gap-1">
          <Loader2 className="h-3 w-3 animate-spin" /> trabalhando
        </div>
      </div>

      <ul className="space-y-2">
        {STAGES.map((s, i) => {
          const done = i < currentIndex;
          const active = i === currentIndex;
          const Icon = s.icon;
          return (
            <li
              key={s.key}
              className={`flex items-center gap-3 rounded-lg px-2.5 py-2 transition-all duration-500 ${
                active ? "bg-violet-500/10 border border-violet-500/30" : "border border-transparent"
              }`}
            >
              <div
                className={`h-7 w-7 rounded-md grid place-items-center transition-colors ${
                  done ? "bg-emerald-500/15 text-emerald-300" : active ? "bg-violet-500/20 text-violet-200" : "bg-muted/30 text-muted-foreground"
                }`}
              >
                {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Icon className={`h-3.5 w-3.5 ${active ? "animate-pulse" : ""}`} />}
              </div>
              <div className="flex-1 min-w-0">
                <div className={`text-sm font-medium ${active ? "text-foreground" : "text-muted-foreground"}`}>{s.label}</div>
                {!compact && <div className="text-[11px] text-muted-foreground">{active ? s.desc : done ? "Concluído" : "Aguardando"}</div>}
              </div>
              {active && (
                <div className="flex gap-0.5">
                  <span className="h-1 w-1 rounded-full bg-violet-300 animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="h-1 w-1 rounded-full bg-violet-300 animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="h-1 w-1 rounded-full bg-violet-300 animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
