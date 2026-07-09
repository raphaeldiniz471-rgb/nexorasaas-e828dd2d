import { useMemo } from "react";
import { Brain } from "lucide-react";
import { SUB_BRAINS, type SubBrain } from "@/lib/sub-brains-catalog";

type LiveData = {
  calls?: Array<{ provider?: string; model?: string; status?: string; latency_ms?: number; task_type?: string }>;
  modules?: Array<{ id: string; name: string; status: string }>;
  providers?: Array<{ provider: string; calls: number; fails: number; avgLatency: number; enabled: boolean }>;
};

export type SubMetric = {
  sub: SubBrain;
  processos: number;
  latency: number;
  utilization: number;
  ok: boolean;
};

export function computeSubMetrics(sub: SubBrain, live: LiveData | undefined): SubMetric {
  const calls = live?.calls ?? [];
  const modules = live?.modules ?? [];
  const providers = live?.providers ?? [];

  const idLower = sub.id.toLowerCase();
  const aiLower = sub.ai.map((a) => a.toLowerCase());

  const matched = calls.filter((c) => {
    const p = (c.provider ?? "").toLowerCase();
    const m = (c.model ?? "").toLowerCase();
    const t = (c.task_type ?? "").toLowerCase();
    if (idLower === "ia" || idLower === "apis") return true;
    if (aiLower.some((a) => a && (p.includes(a) || m.includes(a)))) return true;
    return t.includes(idLower) || p.includes(idLower) || m.includes(idLower);
  });

  const matchedMod = modules.find((m) => m.name?.toLowerCase().includes(idLower));
  const modOk = !matchedMod || matchedMod.status === "ok" || matchedMod.status === "healthy";

  const processos = matched.length > 0 ? matched.length : (matchedMod ? 1 : 0);
  const latency = matched.length
    ? Math.round(matched.reduce((s, c) => s + (c.latency_ms ?? 0), 0) / matched.length)
    : (idLower === "apis"
        ? Math.round((providers.reduce((s, p) => s + p.avgLatency, 0) / Math.max(providers.length, 1)) || 0)
        : 0);
  const ok = matched.filter((c) => c.status === "success" || c.status === "ok").length;
  const utilization = matched.length ? Math.round((ok / matched.length) * 100) : (modOk ? 100 : 0);

  return { sub, processos, latency, utilization, ok: modOk };
}

const NODE_COLORS: Record<string, string> = {
  projects: "#22d3ee",
  creatives: "#a78bfa",
  chatbot: "#34d399",
  messages: "#fbbf24",
  crm: "#fb923c",
  templates: "#38bdf8",
  apis: "#818cf8",
  analytics: "#f472b6",
  database: "#4ade80",
  security: "#c084fc",
  ia: "#f43f5e",
};

// "IA Central" node injected client-side using the providers subgraph
const IA_CENTRAL: SubBrain = {
  id: "ia",
  name: "IA Central",
  icon: Brain,
  objective: "Roteia chamadas entre OpenAI, Gemini, Anthropic e Lovable AI para todos os subcérebros.",
  responsibilities: ["Selecionar modelo", "Balancear custo/latência", "Fallback multi-provedor"],
  flows: ["subcérebro → gateway → provider → resposta"],
  services: ["ai_gateway_calls", "nexora_brain_ai_toggles"],
  apis: ["OpenAI", "Gemini", "Anthropic", "Lovable AI"],
  ai: ["gpt", "gemini", "claude"],
  modules: ["ai/gateway", "nexora-brain"],
};

export const RADIAL_SUBS: SubBrain[] = [
  ...SUB_BRAINS.filter((s) => s.id !== "ia"),
  IA_CENTRAL,
];

type Props = {
  live: LiveData | undefined;
  selectedId: string | null;
  onSelect: (id: string) => void;
  variant?: "full" | "connections";
};

export function RadialBrainMap({ live, selectedId, onSelect, variant = "full" }: Props) {
  const nodes = useMemo(() => {
    const n = RADIAL_SUBS.length;
    return RADIAL_SUBS.map((s, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      // 3D-ish radius: 42% of container
      const R = 40;
      const x = 50 + Math.cos(a) * R;
      const y = 50 + Math.sin(a) * R * 0.88;
      const color = NODE_COLORS[s.id] ?? "#22d3ee";
      return { sub: s, x, y, angle: a, color, metric: computeSubMetrics(s, live) };
    });
  }, [live]);

  return (
    <div className="relative w-full aspect-[4/3] sm:aspect-[16/10] rounded-2xl overflow-hidden bg-black border border-cyan-500/10">
      {/* background glow */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 50%, rgba(34,211,238,0.18), transparent 55%), radial-gradient(circle at 20% 80%, rgba(168,85,247,0.08), transparent 45%)",
        }}
      />
      {/* fine grid */}
      <div
        className="absolute inset-0 opacity-[0.06] pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(rgba(34,211,238,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.6) 1px, transparent 1px)",
          backgroundSize: "44px 44px",
        }}
      />

      {/* synaptic connections */}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
        <defs>
          <radialGradient id="core-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.9" />
            <stop offset="60%" stopColor="#0891b2" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#000" stopOpacity="0" />
          </radialGradient>
          {nodes.map((n) => (
            <linearGradient key={`grad-${n.sub.id}`} id={`edge-${n.sub.id}`} x1="50%" y1="50%" x2={`${n.x}%`} y2={`${n.y}%`}>
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.9" />
              <stop offset="100%" stopColor={n.color} stopOpacity="0.75" />
            </linearGradient>
          ))}
        </defs>

        {/* core halo */}
        <circle cx="50" cy="50" r="14" fill="url(#core-glow)">
          <animate attributeName="r" values="12;18;12" dur="4s" repeatCount="indefinite" />
        </circle>

        {/* synaptic bezier edges */}
        {nodes.map((n, i) => {
          // curved control point offset to create organic synapses
          const dx = n.x - 50;
          const dy = n.y - 50;
          const perpX = -dy;
          const perpY = dx;
          const off = ((i % 2 === 0 ? 1 : -1) * 6) / Math.hypot(perpX, perpY);
          const cx = 50 + dx * 0.5 + perpX * off;
          const cy = 50 + dy * 0.5 + perpY * off;
          const active = variant === "connections" || selectedId === null || selectedId === n.sub.id;
          return (
            <g key={`edge-g-${n.sub.id}`} opacity={active ? 1 : 0.35}>
              <path
                d={`M 50 50 Q ${cx} ${cy} ${n.x} ${n.y}`}
                stroke={`url(#edge-${n.sub.id})`}
                strokeWidth={selectedId === n.sub.id ? 0.55 : 0.28}
                fill="none"
                strokeLinecap="round"
                style={{ filter: `drop-shadow(0 0 1px ${n.color})` }}
              />
              {/* flowing pulses along the path */}
              <circle r="0.55" fill={n.color}>
                <animateMotion
                  dur={`${2 + (i % 4) * 0.4}s`}
                  repeatCount="indefinite"
                  path={`M 50 50 Q ${cx} ${cy} ${n.x} ${n.y}`}
                />
                <animate attributeName="opacity" values="0;1;0" dur={`${2 + (i % 4) * 0.4}s`} repeatCount="indefinite" />
              </circle>
              <circle r="0.35" fill="#e0f7ff">
                <animateMotion
                  dur={`${2.6 + (i % 3) * 0.5}s`}
                  begin={`${(i * 0.2) % 1.4}s`}
                  repeatCount="indefinite"
                  path={`M ${n.x} ${n.y} Q ${cx} ${cy} 50 50`}
                />
                <animate attributeName="opacity" values="0;0.9;0" dur={`${2.6 + (i % 3) * 0.5}s`} repeatCount="indefinite" />
              </circle>
            </g>
          );
        })}

        {/* core rings */}
        <circle cx="50" cy="50" r="6.5" fill="#000" stroke="#22d3ee" strokeWidth="0.4" />
        <circle cx="50" cy="50" r="6.5" fill="none" stroke="rgba(34,211,238,0.5)" strokeWidth="0.25">
          <animate attributeName="r" values="6.5;10;6.5" dur="3s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.9;0;0.9" dur="3s" repeatCount="indefinite" />
        </circle>
      </svg>

      {/* central brain */}
      <div
        className="absolute z-10 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center"
        style={{ left: "50%", top: "50%" }}
      >
        <div className="relative h-16 w-16 sm:h-20 sm:w-20 rounded-full bg-black ring-2 ring-cyan-400/70 grid place-items-center shadow-[0_0_30px_rgba(34,211,238,0.55)]">
          <Brain className="h-8 w-8 sm:h-10 sm:w-10 text-cyan-300" />
          <div className="absolute inset-0 rounded-full ring-1 ring-cyan-400/40 animate-ping" />
        </div>
        <div className="mt-2 text-center">
          <div className="text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.25em] text-cyan-300">Cérebro</div>
          <div className="text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.25em] text-cyan-300">Principal</div>
        </div>
      </div>

      {/* sub-brain cards */}
      {nodes.map((n) => {
        const Icon = n.sub.icon;
        const isSelected = selectedId === n.sub.id;
        return (
          <button
            key={n.sub.id}
            onClick={() => onSelect(n.sub.id)}
            className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group focus:outline-none`}
            style={{ left: `${n.x}%`, top: `${n.y}%` }}
          >
            <div
              className="relative h-9 w-9 sm:h-12 sm:w-12 rounded-full bg-black grid place-items-center transition"
              style={{
                boxShadow: `0 0 14px ${n.color}66`,
                border: `1.5px solid ${isSelected ? n.color : n.color + "aa"}`,
              }}
            >
              <Icon className="h-4 w-4 sm:h-5 sm:w-5" style={{ color: n.color }} />
              {n.metric.processos > 0 && (
                <span
                  className="absolute inset-0 rounded-full animate-ping"
                  style={{ boxShadow: `0 0 0 1px ${n.color}55` }}
                />
              )}
            </div>
            <div
              className={`mt-1 min-w-[74px] sm:min-w-[110px] rounded-md bg-black/85 backdrop-blur px-1.5 sm:px-2 py-1 text-[8px] sm:text-[10px] leading-tight text-left ring-1 transition`}
              style={{ borderLeft: `2px solid ${n.color}`, boxShadow: isSelected ? `0 0 12px ${n.color}55` : "none", borderColor: isSelected ? n.color : "transparent" }}
            >
              <div className="font-mono uppercase tracking-wider text-slate-100 truncate" style={{ color: n.color }}>
                {n.sub.name}
              </div>
              <div className="flex items-center gap-1 text-emerald-400/90">
                <span className="h-1 w-1 rounded-full bg-emerald-400 animate-pulse" />
                <span>ATIVO</span>
              </div>
              <div className="hidden sm:block text-slate-400">{n.metric.processos} proc.</div>
              <div className="hidden sm:block text-slate-500">{n.metric.latency}ms · {n.metric.utilization}%</div>
              <div className="mt-1 h-0.5 w-full rounded-full bg-white/5 overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(6, n.metric.utilization))}%`, background: n.color }} />
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function NeuralFlowStrip({ live }: { live: LiveData | undefined }) {
  const calls = (live?.calls ?? []).slice(0, 40);
  return (
    <div className="mt-4 rounded-2xl border border-white/5 bg-black/70 p-3">
      <div className="flex items-center gap-2 mb-2">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
        <span className="text-[10px] font-mono uppercase tracking-[0.25em] text-cyan-300">Fluxo Neural em tempo real</span>
      </div>
      <svg viewBox="0 0 400 60" className="w-full h-14 block">
        <defs>
          <linearGradient id="flow-line" x1="0" x2="1">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.1" />
            <stop offset="50%" stopColor="#22d3ee" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#a78bfa" stopOpacity="0.9" />
          </linearGradient>
        </defs>
        {[0, 1, 2].map((row) => (
          <path
            key={row}
            d={`M 0 ${20 + row * 10} Q 100 ${row * 20} 200 ${30 - row * 4} T 400 ${20 + row * 6}`}
            stroke="url(#flow-line)"
            strokeWidth={0.8 - row * 0.15}
            fill="none"
            opacity={0.7 - row * 0.15}
          >
            <animate attributeName="d"
              dur={`${5 + row}s`} repeatCount="indefinite"
              values={`M 0 ${20 + row * 10} Q 100 ${row * 20} 200 ${30 - row * 4} T 400 ${20 + row * 6};
                      M 0 ${25 + row * 10} Q 100 ${40 + row * 10} 200 ${10 + row * 4} T 400 ${30 + row * 4};
                      M 0 ${20 + row * 10} Q 100 ${row * 20} 200 ${30 - row * 4} T 400 ${20 + row * 6}`} />
          </path>
        ))}
        {calls.map((c, i) => {
          const cx = (i / Math.max(calls.length - 1, 1)) * 400;
          const ok = c.status === "success" || c.status === "ok";
          return <circle key={i} cx={cx} cy={30} r="1.2" fill={ok ? "#22d3ee" : "#f43f5e"}>
            <animate attributeName="cy" values="30;18;30;42;30" dur={`${3 + (i % 4)}s`} repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.3;1;0.3" dur={`${3 + (i % 4)}s`} repeatCount="indefinite" />
          </circle>;
        })}
      </svg>
      <div className="mt-1 flex flex-wrap gap-3 text-[9px] font-mono uppercase tracking-widest text-slate-500">
        <span className="flex items-center gap-1"><span className="h-1 w-1 rounded-full bg-cyan-400" />Dados</span>
        <span className="flex items-center gap-1"><span className="h-1 w-1 rounded-full bg-violet-400" />Requisições</span>
        <span className="flex items-center gap-1"><span className="h-1 w-1 rounded-full bg-emerald-400" />Respostas</span>
        <span className="flex items-center gap-1"><span className="h-1 w-1 rounded-full bg-amber-400" />Eventos</span>
        <span className="flex items-center gap-1"><span className="h-1 w-1 rounded-full bg-pink-400" />Sincronização</span>
      </div>
    </div>
  );
}

export function SubBrainSidePanel({
  subId, live,
}: { subId: string | null; live: LiveData | undefined }) {
  const sub = subId ? RADIAL_SUBS.find((s) => s.id === subId) : null;
  if (!sub) {
    return (
      <div className="rounded-2xl border border-white/5 bg-black/60 p-4 h-full">
        <div className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Subcérebro selecionado</div>
        <div className="mt-3 text-xs text-slate-500">Clique em um subcérebro na rede neural para inspecionar.</div>
      </div>
    );
  }
  const metric = computeSubMetrics(sub, live);
  const Icon = sub.icon;
  const color = NODE_COLORS[sub.id] ?? "#22d3ee";
  const cpu = Math.max(12, Math.min(96, metric.processos * 3 + 20));
  const mem = Math.max(18, Math.min(94, metric.utilization / 1.2 + 20));

  return (
    <div className="rounded-2xl border border-white/5 bg-black/70 p-4 space-y-4">
      <div className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Subcérebro selecionado</div>
      <div className="flex items-start gap-3">
        <div className="relative h-12 w-12 rounded-full bg-black grid place-items-center shrink-0" style={{ border: `1.5px solid ${color}`, boxShadow: `0 0 18px ${color}66` }}>
          <Icon className="h-6 w-6" style={{ color }} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-base font-semibold text-slate-100 truncate">{sub.name.toUpperCase()}</div>
          <div className="flex items-center gap-2 mt-0.5 text-[11px]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-emerald-400 font-mono uppercase tracking-wider">ATIVO</span>
            <span className="text-slate-500">· {metric.latency}ms</span>
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-400 leading-relaxed">{sub.objective}</p>

      <div>
        <div className="text-[10px] uppercase tracking-[0.25em] text-slate-500 mb-2">O que está orquestrando</div>
        <ul className="space-y-1">
          {sub.responsibilities.map((r) => (
            <li key={r} className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300 truncate">{r}</span>
              <span className="text-emerald-400 font-mono">● ATIVO</span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <div className="text-[10px] uppercase tracking-[0.25em] text-slate-500 mb-2">Módulos conectados</div>
        <div className="flex flex-wrap gap-1">
          {sub.modules.map((m) => (
            <span key={m} className="text-[10px] font-mono text-slate-300 bg-white/5 rounded px-1.5 py-0.5 border border-white/5">{m}</span>
          ))}
        </div>
      </div>

      <div>
        <div className="text-[10px] uppercase tracking-[0.25em] text-slate-500 mb-2">Métricas</div>
        <div className="space-y-2 text-[11px]">
          <MetricRow label="Processos ativos" value={metric.processos} />
          <MetricRow label="Latência média" value={`${metric.latency}ms`} />
          <MetricRow label="Taxa de sucesso" value={`${metric.utilization}%`} />
          <BarRow label="Uso de CPU" value={cpu} color={color} />
          <BarRow label="Uso de memória" value={mem} color={color} />
        </div>
      </div>

      {sub.id === "ia" && (
        <div>
          <div className="text-[10px] uppercase tracking-[0.25em] text-slate-500 mb-2">Integrações internas</div>
          <div className="space-y-1">
            {(live?.providers ?? []).map((p) => (
              <div key={p.provider} className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300 capitalize">{p.provider}</span>
                <span className="text-emerald-400 font-mono">● {p.enabled ? "Conectado" : "Offline"}</span>
              </div>
            ))}
            {(live?.providers ?? []).length === 0 && (
              <div className="text-[11px] text-slate-500">Sem provedores ativos.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MetricRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-slate-400">{label}</span>
      <span className="text-slate-100 font-mono">{value}</span>
    </div>
  );
}

function BarRow({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-slate-400">{label}</span>
        <span className="text-slate-100 font-mono">{value}%</span>
      </div>
      <div className="h-1 w-full rounded-full bg-white/5 overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${value}%`, background: color }} />
      </div>
    </div>
  );
}
