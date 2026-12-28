import { useSyncExternalStore } from "react";

// Player único do Nexora Talk: o estado vive fora das telas, por isso a música não para ao navegar.
export type Track = { id: string; title: string };
export type DuckMode = "none" | "idle" | "voice";
export type MediaCmd = { kind: "stop" | "pause" | "resume" } | { kind: "volume"; delta: number } | { kind: "play"; q: string };
export const DUCK_FADE_MS = 80;

// Volume efetivo: fala (dele ou do usuário) quase silencia; escuta em espera corta pela metade.
export function duckLevel(vol: number, mode: DuckMode): number {
  const v = Math.max(0, Math.min(100, vol));
  return mode === "voice" ? Math.round(v * 0.1) : mode === "idle" ? Math.round(v * 0.5) : v;
}

const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Comandos de mídia resolvidos no aparelho, sem IA (parar, pausar, retomar, volume, tocar).
export function resolveMedia(text: string): MediaCmd | null {
  const low = norm(text);
  if (/\b(para|pare|parar|desliga|tira|fecha)\w*\s+(a\s+|o\s+)?(musica|som|player)\b/.test(low)) return { kind: "stop" };
  if (/\bpaus[ae]\w*\b/.test(low) && (/\b(musica|som|video|player)\b/.test(low) || /^\s*paus[ae]r?\s*$/.test(low))) return { kind: "pause" };
  if (/\b(continua|retoma|despausa|volta)\w*\b.*\b(musica|som|tocar)\b/.test(low)) return { kind: "resume" };
  const sound = /\b(volume|som|musica)\b/.test(low);
  if ((sound && /\b(aument|sobe|suba|subir)\w*/.test(low)) || /\bmais alto\b/.test(low)) return { kind: "volume", delta: 20 };
  if ((sound && /\b(abaix|baix|diminu|reduz)\w*/.test(low)) || /\bmais baixo\b/.test(low)) return { kind: "volume", delta: -20 };
  const mm = text.match(/\b(?:toca|tocar|toque|coloca|bota|p[oõ]e)\s+(?:a\s+)?(?:m[uú]sica\s+)?(.{2,120})/i);
  if (mm?.[1] && /musica|toca|toque|tocar/.test(low)) return { kind: "play", q: mm[1].replace(/\s+no\s+youtube\b/i, "").trim() };
  return null;
}

type State = { track: Track | null; full: boolean; paused: boolean; vol: number; duck: DuckMode };
let state: State = { track: null, full: false, paused: false, vol: 70, duck: "none" };
const subs = new Set<() => void>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };

export const player = {
  get: () => state,
  subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
  play: (track: Track) => set({ track, paused: false }),
  stop: () => set({ track: null, full: false, paused: false }),
  full: (full: boolean) => set({ full }),
  pause: (paused: boolean) => set({ paused }),
  duck: (duck: DuckMode) => { if (duck !== state.duck) set({ duck }); },
  // Executa parar/pausar/retomar/volume e devolve a frase de confirmação.
  apply(cmd: Exclude<MediaCmd, { kind: "play" }>): string {
    if (!state.track) return "Não tem nada tocando agora. Quer que eu toque uma música?";
    if (cmd.kind === "volume") {
      const vol = Math.max(10, Math.min(100, state.vol + cmd.delta));
      set({ vol });
      return cmd.delta > 0 ? (vol === 100 ? "Volume no máximo." : "Aumentei o volume.") : vol === 10 ? "Volume no mínimo." : "Abaixei o volume.";
    }
    if (cmd.kind === "stop") { player.stop(); return "Música parada."; }
    set({ paused: cmd.kind === "pause" });
    return cmd.kind === "pause" ? "Pausei a música." : "Voltei a tocar.";
  },
};

export const usePlayer = () => useSyncExternalStore(player.subscribe, player.get, player.get);
