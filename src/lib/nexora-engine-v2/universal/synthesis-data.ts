/** One numerical authority shared by tests and the browser. Stored money is integer cents. */
import type { FreeBinding } from "./synthesis";
export interface SynthesisRecord { id: string; at?: number; up?: number; v: Record<string, unknown> }
export interface SynthesisData { [entity: string]: SynthesisRecord[] }
export interface SynthesisRange { from: string; to: string; search: string }
export function computeSynthesis(binding: FreeBinding, data: SynthesisData, options: Record<string, string[]>, range: SynthesisRange) {
  let error = false, size = 0;
  const base = range;
  const day = (r: SynthesisRecord, field: string | null): string => {
    const v = field ? r.v[field] : null;
    return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "";
  };
  const rows = (q: FreeBinding["queries"][number], range = base) => (data[q.entity] ?? []).filter(r => {
    if (!r || !r.v || typeof r.v !== "object") return false;
    if (q.filter && String(r.v[q.filter.field] ?? "") !== q.filter.value) return false;
    if (range.search && !Object.values(r.v).some(v => String(v ?? "").toLowerCase().includes(range.search.toLowerCase()))) return false;
    const d = day(r, q.dateField);
    if (q.dateField && (range.from || range.to) && (!d || (range.from && d < range.from) || (range.to && d > range.to))) return false;
    return true;
  });
  const aggregate = (q: FreeBinding["queries"][number], rs: SynthesisRecord[]): number => {
    if (q.op === "count") return rs.length;
    let sum = 0;
    for (const r of rs) {
      const v = q.field ? r.v[q.field] : null;
      if (v == null || v === "") continue;
      if (typeof v !== "number" || !Number.isFinite(v) || (binding.format === "money" && !Number.isSafeInteger(v))) { error = true; continue; }
      sum += v;
      if (!Number.isFinite(sum) || Math.abs(sum) > Number.MAX_SAFE_INTEGER) error = true;
    }
    return sum;
  };
  let value: number | null = 0;
  const series: Array<{ label: string; points: Array<{ label: string; value: number }> }> = [];
  const dates = new Set<string>();
  for (const q of binding.queries) {
    const rs = rows(q); size += rs.length;
    value += aggregate(q, rs) * q.weight;
    if (q.dateField) rs.forEach(r => { const d = day(r, q.dateField); if (d) dates.add(d); });
  }
  const sorted = [...dates].sort().slice(-120);
  if (["area", "line"].includes(binding.kind)) for (const q of binding.queries) {
    const rs = rows(q);
    series.push({ label: `${q.entity}${q.field ? " · " + q.field : ""}`, points: sorted.map(label => ({ label, value: aggregate(q, rs.filter(r => day(r, q.dateField) === label)) * q.weight })) });
  }
  if (binding.denominator) { const d = aggregate(binding.denominator, rows(binding.denominator)); value = d > 0 ? value / d * 100 : null; }
  const q = binding.queries[0], groups: Array<{ label: string; value: number }> = [];
  if (q && binding.group) {
    const rs = rows(q), known = options[`${q.entity}.${binding.group}`] ?? [], all = [...known];
    if (rs.some(r => !known.includes(String(r.v[binding.group!] ?? "")))) all.push("Sem categoria");
    for (const label of all) groups.push({ label, value: aggregate(q, rs.filter(r => label === "Sem categoria" ? !known.includes(String(r.v[binding.group!] ?? "")) : String(r.v[binding.group!] ?? "") === label)) });
  }
  // Trend is the same sum over the window of equal length immediately before; without a full dated window there is no comparison.
  let previous: number | null = null;
  if (binding.kind === "metric" && base.from && base.to && binding.queries.every(q => q.dateField) && (!binding.denominator || binding.denominator.dateField)) {
    const a = Date.parse(base.from + "T00:00:00Z"), b = Date.parse(base.to + "T00:00:00Z");
    if (Number.isFinite(a) && Number.isFinite(b) && b >= a) {
      const iso = (t: number) => new Date(t).toISOString().slice(0, 10), before = { ...base, from: iso(a - (b - a) - 86400000), to: iso(a - 86400000) };
      let n = 0, v: number | null = 0;
      for (const q of binding.queries) { const rs = rows(q, before); n += rs.length; v += aggregate(q, rs) * q.weight; }
      if (binding.denominator) { const d = aggregate(binding.denominator, rows(binding.denominator, before)); v = d > 0 ? v / d * 100 : null; }
      if (n > 0 && v !== null && Number.isFinite(v)) previous = v;
    }
  }
  // Mini-trend of an indicator: the same dated sums per day, only when every source has a date; never an invented curve.
  const spark = binding.kind === "metric" && !binding.denominator && binding.queries.length > 0 && binding.queries.every(q => q.dateField) ? sorted.slice(-30).map(label => binding.queries.reduce((t, q) => t + aggregate(q, rows(q).filter(r => day(r, q.dateField) === label)) * q.weight, 0)) : [];
  const activity = binding.kind === "activity" ? binding.queries.flatMap(q => rows(q).map(r => ({ entity: q.entity, id: r.id, at: q.dateField ? (Date.parse(day(r, q.dateField) + "T00:00:00Z") || 0) : typeof r.up === "number" ? r.up : typeof r.at === "number" ? r.at : 0 }))).sort((a, b) => b.at - a.at).slice(0, 8) : [];
  if (value !== null && (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER)) error = true;
  if (error) value = null;
  return { value, series, groups, activity, spark: error || spark.length < 2 || spark.some(v => !Number.isFinite(v)) ? [] : spark, previous: error ? null : previous, empty: size === 0, error };
}
