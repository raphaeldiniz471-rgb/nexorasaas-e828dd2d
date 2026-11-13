/** Fase 3 — Síntese de mostradores (puro). A IA só passa números; o núcleo valida e desenha SVG fechado. */
export type Meter = { label: string; min: number; max: number; unit: string; step: number };
const txt = (v: unknown, m: number) => (typeof v === "string" ? v.replace(/[<>"'`{}\\]/g, "").trim().slice(0, m) : "");
const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);

/** Aceita só escala coerente: rótulo real, min<max, limites finitos e no máximo 400 passos. */
export function normalizeMeter(raw: unknown): Meter | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const label = txt(r.label, 32), min = num(r.min), max = num(r.max);
  if (!label || !Number.isFinite(min) || !Number.isFinite(max) || min >= max || Math.abs(min) > 1e6 || Math.abs(max) > 1e6) return null;
  let step = num(r.step);
  if (!Number.isFinite(step) || step <= 0) step = (max - min) / 100 >= 1 ? 1 : (max - min) / 100;
  if ((max - min) / step > 400) step = (max - min) / 400;
  return { label, min, max, unit: txt(r.unit, 8), step: Number(step.toPrecision(4)) };
}
/** Arco de 0..1 sobre 270° (início -225°) — mesma conta usada no navegador. */
export function arcPath(cx: number, cy: number, r: number, frac: number): string {
  const f = Math.max(0, Math.min(1, frac)), a0 = (-225 * Math.PI) / 180, a1 = a0 + f * 1.5 * Math.PI;
  const p = (a: number) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  return `M ${p(a0)} A ${r} ${r} 0 ${f > 2 / 3 ? 1 : 0} 1 ${p(a1)}`;
}
export const clampStep = (m: Meter, v: number) => Math.min(m.max, Math.max(m.min, Math.round((v - m.min) / m.step) * m.step + m.min));
