/**
 * Datas financeiras são date-only (YYYY-MM-DD).
 * Nenhuma função aqui constrói `new Date(...)` a partir da string —
 * assim o dia jamais é deslocado por timezone.
 */
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function dateParts(iso: string): { year: number; month: number; day: number } | null {
  const m = (iso ?? "").match(ISO_DATE);
  if (!m) return null;
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

export function isDateOnly(iso: string): boolean {
  const p = dateParts(iso);
  return !!p && p.month >= 1 && p.month <= 12 && p.day >= 1 && p.day <= 31;
}

export function formatDateBR(iso: string): string {
  const p = dateParts(iso);
  if (!p) return iso;
  return `${String(p.day).padStart(2, "0")}/${String(p.month).padStart(2, "0")}/${p.year}`;
}

export function monthKey(iso: string): string {
  return (iso ?? "").slice(0, 7);
}

/** Dias entre duas datas date-only via calendário UTC puro. */
export function daysBetween(a: string, b: string): number {
  const pa = dateParts(a);
  const pb = dateParts(b);
  if (!pa || !pb) return 0;
  return Math.round((Date.UTC(pb.year, pb.month - 1, pb.day) - Date.UTC(pa.year, pa.month - 1, pa.day)) / 86400000);
}
