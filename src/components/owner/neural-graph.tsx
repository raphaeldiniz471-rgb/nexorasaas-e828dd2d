import { useEffect, useMemo, useRef, useState } from "react";

type Provider = { provider: string; calls: number; fails: number; avgLatency: number; enabled: boolean };
type CallRow = { id: string; provider: string; status: string; created_at: string };

type Props = {
  providers: Provider[];
  calls: CallRow[];
  modules: { id: string; name: string; status: string }[];
};

/**
 * Rede neural viva: núcleo = Cérebro Nexora, orbita externa = provedores de IA,
 * orbita interna = módulos do sistema. Pulsos animam do provider → núcleo a cada chamada real.
 */
export function NeuralGraph({ providers, calls, modules }: Props) {
  const W = 720, H = 420, CX = W / 2, CY = H / 2;
  const outerR = 170, innerR = 90;

  const providerNodes = useMemo(() => {
    const n = Math.max(providers.length, 1);
    return providers.map((p, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      return { ...p, x: CX + Math.cos(a) * outerR, y: CY + Math.sin(a) * outerR };
    });
  }, [providers]);

  const moduleNodes = useMemo(() => {
    const mods = modules.slice(0, 6);
    const n = Math.max(mods.length, 1);
    return mods.map((m, i) => {
      const a = (i / n) * Math.PI * 2 + Math.PI / 4;
      return { ...m, x: CX + Math.cos(a) * innerR, y: CY + Math.sin(a) * innerR };
    });
  }, [modules]);

  // Pulsos: mapear últimas chamadas a animações provider → núcleo
  const [pulseKey, setPulseKey] = useState(0);
  const lastCallId = useRef<string | null>(null);
  useEffect(() => {
    if (!calls.length) return;
    if (calls[0].id !== lastCallId.current) {
      lastCallId.current = calls[0].id;
      setPulseKey((k) => k + 1);
    }
  }, [calls]);

  const recent = calls.slice(0, 6);

  return (
    <div className="relative rounded-2xl border border-white/5 bg-black overflow-hidden">
      <div className="absolute inset-0 pointer-events-none opacity-[0.15]"
        style={{ backgroundImage: "radial-gradient(circle at 50% 50%, rgba(34,211,238,0.5), transparent 60%)" }} />
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block relative">
        <defs>
          <radialGradient id="core" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.9" />
            <stop offset="60%" stopColor="#0891b2" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#000" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="edge" x1="0" x2="1">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.05" />
            <stop offset="100%" stopColor="#a78bfa" stopOpacity="0.35" />
          </linearGradient>
        </defs>

        {/* halo do núcleo */}
        <circle cx={CX} cy={CY} r={80} fill="url(#core)">
          <animate attributeName="r" values="70;92;70" dur="4s" repeatCount="indefinite" />
        </circle>

        {/* arestas núcleo ↔ módulos */}
        {moduleNodes.map((m) => (
          <line key={`mod-${m.id}`} x1={CX} y1={CY} x2={m.x} y2={m.y}
            stroke="rgba(167,139,250,0.25)" strokeWidth={1} strokeDasharray="3 4" />
        ))}

        {/* arestas núcleo ↔ providers + pulso */}
        {providerNodes.map((p) => (
          <g key={`pv-${p.provider}`}>
            <line x1={CX} y1={CY} x2={p.x} y2={p.y} stroke="url(#edge)" strokeWidth={1.4} />
            {p.enabled && p.calls > 0 && (
              <circle r="3" fill="#22d3ee">
                <animate attributeName="cx" from={p.x} to={CX} dur="1.6s" begin={`${pulseKey}s`} repeatCount="indefinite" />
                <animate attributeName="cy" from={p.y} to={CY} dur="1.6s" begin={`${pulseKey}s`} repeatCount="indefinite" />
                <animate attributeName="opacity" values="0;1;0" dur="1.6s" repeatCount="indefinite" />
              </circle>
            )}
          </g>
        ))}

        {/* módulos internos */}
        {moduleNodes.map((m) => {
          const ok = m.status === "ok" || m.status === "healthy";
          return (
            <g key={`m-${m.id}`}>
              <circle cx={m.x} cy={m.y} r={9} fill="rgba(255,255,255,0.03)" stroke={ok ? "#34d399" : "#f43f5e"} strokeWidth={1} />
              <text x={m.x} y={m.y + 22} textAnchor="middle" fontSize="9" fill="#64748b">{m.name?.slice(0, 12)}</text>
            </g>
          );
        })}

        {/* núcleo */}
        <circle cx={CX} cy={CY} r={26} fill="#000" stroke="#22d3ee" strokeWidth={1.5} />
        <circle cx={CX} cy={CY} r={26} fill="none" stroke="rgba(34,211,238,0.35)" strokeWidth={1}>
          <animate attributeName="r" values="26;36;26" dur="3s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.9;0;0.9" dur="3s" repeatCount="indefinite" />
        </circle>
        <text x={CX} y={CY + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#e2e8f0" letterSpacing="2">NEXORA</text>

        {/* providers */}
        {providerNodes.map((p) => {
          const active = p.enabled && p.calls > 0;
          const color = !p.enabled ? "#475569" : p.fails > 0 ? "#fb7185" : "#22d3ee";
          return (
            <g key={`p-${p.provider}`}>
              <circle cx={p.x} cy={p.y} r={14} fill="#000" stroke={color} strokeWidth={1.5} />
              {active && (
                <circle cx={p.x} cy={p.y} r={14} fill="none" stroke={color} strokeOpacity="0.5">
                  <animate attributeName="r" values="14;22;14" dur="2.4s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.6;0;0.6" dur="2.4s" repeatCount="indefinite" />
                </circle>
              )}
              <text x={p.x} y={p.y - 20} textAnchor="middle" fontSize="10" fontWeight="600" fill="#e2e8f0" className="capitalize">{p.provider}</text>
              <text x={p.x} y={p.y + 30} textAnchor="middle" fontSize="9" fill="#64748b">{p.calls} · {p.avgLatency}ms</text>
            </g>
          );
        })}
      </svg>

      {/* rolagem de chamadas em tempo real */}
      <div className="border-t border-white/5 bg-black/60 backdrop-blur px-4 py-2 text-[11px] font-mono">
        <div className="flex items-center gap-2 text-cyan-400/70 mb-1">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
          LIVE · últimas conexões
        </div>
        <div className="grid gap-0.5 max-h-28 overflow-hidden">
          {recent.length === 0 && <div className="text-slate-600">Aguardando atividade neural…</div>}
          {recent.map((c) => {
            const ok = c.status === "success" || c.status === "ok";
            return (
              <div key={c.id} className="flex items-center gap-2 text-slate-400">
                <span className={ok ? "text-emerald-400" : "text-rose-400"}>{ok ? "✓" : "✗"}</span>
                <span className="text-cyan-300 capitalize w-20 truncate">{c.provider}</span>
                <span className="text-slate-500 flex-1 truncate">{new Date(c.created_at).toLocaleTimeString("pt-BR")}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
