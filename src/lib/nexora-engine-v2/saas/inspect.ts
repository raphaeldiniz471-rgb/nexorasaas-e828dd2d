/** Phase 2 inspector (pure). The owner's browser opens the built app in an isolated frame and reports what it saw;
 * the report can only send a free design back to the native screen, never grant, save or change data. */
import { z } from "zod";
import type { SemanticPlan } from "./semantic-contract";
import { auditCompiledApp } from "./visual-compiler";
import { applySaasSynthesis } from "../universal/saas-bridge";
import type { UniversalSynthesis } from "../universal/synthesis";

export { INSPECT_WIDTHS, INSPECT_ROUNDS, withProbe } from "./inspect-probe";
import { INSPECT_WIDTHS } from "./inspect-probe";

/** Stable fingerprint tying a report to the exact document that was opened. */
export function docHash(html: string): string {
  let a = 0x811c9dc5, b = 5381;
  for (let i = 0; i < html.length; i++) { const c = html.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; }
  return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0") + html.length.toString(16);
}

const screenSchema = z.object({ id: z.string().max(80), owner: z.boolean(), shown: z.boolean(), empty: z.boolean(), overflow: z.number().int().min(0).max(100000), dead: z.number().int().min(0).max(1000), list: z.boolean(), form: z.boolean(), free: z.boolean(), shell: z.boolean() }).strict();
export const inspectionSchema = z.object({
  unavailable: z.boolean().optional(),
  runs: z.array(z.object({ width: z.number().int().min(200).max(4000), errors: z.array(z.string().max(160)).max(8), screens: z.array(screenSchema).max(40) }).strict()).max(INSPECT_WIDTHS.length),
}).strict();
export type Inspection = z.infer<typeof inspectionSchema>;

/** Classification is compiled authority, not a flag supplied by the reporting browser. Observations remain diagnostic. */
export function classifyInspection(report: Inspection, html: string): Inspection {
  const sections = new Map([...html.matchAll(/<section id="(s-[^"]+)"([\s\S]*?)(?=<section id="s-|<div class="nx-toast|$)/g)].map(m => [m[1]!, m[2]!]));
  return { ...report, runs: report.runs.map(run => ({ ...run, screens: run.screens.map(screen => {
    const source = sections.get(screen.id) ?? "";
    return { ...screen, owner: /data-nx-aud="owner"/.test(source.split(">")[0] ?? ""), free: /data-nx-universal=/.test(source), shell: /class="nu-shell"/.test(source) };
  }) })) };
}

/** A truncated or duplicated run is never treated as proof of a passed inspection. */
export function completeInspection(report: Inspection, html: string): boolean {
  if (report.unavailable || report.runs.length !== INSPECT_WIDTHS.length) return false;
  const expected = [...html.matchAll(/<section id="(s-[^"]+)"/g)].map(m => m[1] as string);
  return expected.length > 0 && INSPECT_WIDTHS.every(width => {
    const runs = report.runs.filter(run => run.width === width);
    if (runs.length !== 1) return false;
    const ids = runs[0]!.screens.map(s => s.id);
    return new Set(ids).size === ids.length && expected.length === ids.length && expected.every(id => ids.includes(id));
  });
}

export type Finding = { screen: string | null; kind: "error" | "hidden" | "empty" | "overflow" | "dead_link" | "list" | "form"; width: number; free: boolean; shell: boolean };
/** Owner-only screens stay closed without an owner session, so they are not judged here. */
export function findings(report: Inspection): Finding[] {
  const out: Finding[] = [];
  for (const run of report.runs) {
    if (run.errors.length) out.push({ screen: null, kind: "error", width: run.width, free: run.screens.some(s => s.free), shell: run.screens.some(s => s.shell) });
    for (const s of run.screens) {
      if (s.owner) continue;
      const add = (kind: Finding["kind"]) => out.push({ screen: s.id.replace(/^s-/, ""), kind, width: run.width, free: s.free, shell: s.shell });
      if (!s.shown) { add("hidden"); continue; }
      if (s.empty) add("empty");
      if (s.overflow > 2) add("overflow");
      if (s.dead) add("dead_link");
      if (!s.list) add("list");
      if (!s.form) add("form");
    }
  }
  return out;
}

const dataOf = (html: string): Record<string, unknown> => { try { return JSON.parse(html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1] ?? "{}") as Record<string, unknown>; } catch { return {}; } };
const composition = (html: string) => (dataOf(html)["universal"] as { composition?: UniversalSynthesis } | undefined)?.composition ?? null;
export const hasFreeDesign = (html: string) => !!composition(html);

/** Self-heal: the free design of a failing part is removed and that part returns to the native screen.
 * `all` (second round, or an execution error) drops every free part. Returns null when nothing can be removed. */
export function cureSaas(native: string, current: string, plan: SemanticPlan, prompt: string, found: Finding[], all: boolean): { html: string; removed: string[] } | null {
  const comp = composition(current), brand = String(dataOf(current)["brand"] ?? "");
  if (!comp || !native || !found.length) return null;
  const everything = () => ({ html: native, removed: [...comp.screens.map(s => s.id), ...(comp.shell ? ["shell"] : [])] });
  if (all || found.some(f => f.kind === "error")) return everything();
  const bad = new Set(found.filter(f => f.free && f.screen).map(f => (f.screen as string).replace(/-/g, "_")));
  const dropShell = !!comp.shell && found.some(f => f.shell && !f.free);
  const keep = comp.screens.filter(s => !bad.has(s.id));
  if (keep.length === comp.screens.length && !dropShell) return null;
  const removed = [...comp.screens.filter(s => bad.has(s.id)).map(s => s.id), ...(dropShell ? ["shell"] : [])];
  if (!keep.length && (dropShell || !comp.shell)) return { html: native, removed };
  const used = new Set(keep.flatMap(s => s.nodes.flatMap(n => n.binding ? [n.binding] : [])));
  const { shell, ...rest } = comp;
  const next = { ...rest, screens: keep, bindings: comp.bindings.filter(b => used.has(b.id)), ...(shell && !dropShell ? { shell } : {}) };
  const out = keep.length ? applySaasSynthesis(native, next, plan, brand, prompt) : null;
  // A partial removal that does not rebuild cleanly falls back to the whole native app instead of delivering a doubtful mix.
  return out && !auditCompiledApp(out, plan, prompt).length ? { html: out, removed } : everything();
}

const KIND: Record<Finding["kind"], string> = { error: "erro ao abrir o sistema", hidden: "a tela não abriu", empty: "a tela abriu vazia", overflow: "o conteúdo passou da largura da tela", dead_link: "um botão levava a uma tela inexistente", list: "a lista de registros não apareceu", form: "o botão de novo registro não abriu o formulário" };
export type InspectionState = { status: "passed" | "healed" | "accepted" | "skipped" | "repairing" | "checking"; rounds: number; screens: number; removed: string[]; aiRepaired?: string[]; pendingAi?: string[]; pendingRemoved?: string[]; open: Finding[] };
/** Lines for the delivery report: only what the inspection opened and what it changed. */
export function inspectionLines(state: InspectionState | null | undefined, plan: SemanticPlan): string[] {
  if (!state || state.status === "skipped") return ["Teste automático não executado neste navegador: as telas não foram abertas antes da entrega."];
  if (state.status === "repairing" || state.status === "checking") return ["Correção em andamento: o novo desenho ainda não passou pela reabertura no teste."];
  const label = (id: string | null) => plan.semantic.screens.find(s => s.id === id || s.id.replace(/-/g, "_") === id)?.label ?? (id === "shell" ? "Menu do sistema" : "Sistema");
  const L = [`Teste automático: ${state.screens} ${state.screens === 1 ? "tela aberta" : "telas abertas"} em computador (1280px) e celular (351px)${state.open.length ? "" : ", sem erro, tela vazia ou conteúdo cortado"}.`];
  if (state.removed.length) L.push(`Correção automática: voltou ao desenho padrão — ${[...new Set(state.removed.map(label))].join(", ")}.`);
  if (state.aiRepaired?.length) L.push(`Desenho corrigido por IA e reaberto no teste: ${[...new Set(state.aiRepaired.map(label))].join(", ")}.`);
  for (const f of state.open.slice(0, 8)) L.push(`Não corrigido: ${label(f.screen)} — ${KIND[f.kind]} (${f.width}px).`);
  return L;
}
