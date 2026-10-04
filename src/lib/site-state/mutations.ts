// NEXORA — MOTOR DE MUTAÇÕES SEMÂNTICAS sobre o Site State.
// Uma intenção → uma operação → um alvo → mínima alteração → validação (Regression Guard).
import { detectColorIntent } from "../color-intent";
import { extractBrandIdentity } from "../brand-identity";
import type { SiteLayer, SiteSection, SiteState } from "./index";

export type MutationIntent =
  | "MUTATE_TOKENS" | "MUTATE_NODE_TEXT" | "MUTATE_NODE_ATTR" | "MUTATE_BRAND_NAME"
  | "MUTATE_STRUCTURE" | "APPEND_SECTION" | "REMOVE_SECTION" | "MOVE_SECTION"
  | "REGENERATE_SECTION" | "GLOBAL_REGENERATION";

export type Mutation = { intent: MutationIntent; target: string; operation: string; value?: string; layer?: SiteLayer; index?: number };
export type MutationRecord = Mutation & { before: unknown; after: unknown; validation: { ok: boolean; drift: string[] } };

const flat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const quoted = (s: string) => /["“”'](.+?)["“”']/.exec(s)?.[1] ?? /\bpara\s+(.+?)\.?$/i.exec(s)?.[1]?.trim();

const SECTION_ALIASES: Array<[RegExp, string]> = [
  [/depoiment|testemunh|avaliac/, "testimonials"], [/preco|plano|pricing/, "pricing"],
  [/contato|formulario/, "contact"], [/sobre|about/, "about"], [/faq|perguntas/, "faq"],
  [/servic|recurso|feature/, "features"], [/galeria/, "gallery"], [/hero|banner|topo/, "hero"],
];
const sectionOf = (f: string) => SECTION_ALIASES.find(([re]) => re.test(f))?.[1];

/** Classificação ANTES da execução. Retorna null quando não há alvo semântico seguro. */
export function classifyMutation(prompt: string): Mutation | null {
  const f = flat(prompt);
  const sec = sectionOf(f) ?? "hero";
  if (/\b(gere|gerar|regere|regerar|refaca|recrie)\b.*\b(novamente|de novo|tudo|site)\b|^gere novamente/.test(f)) {
    return /\bsecao|bloco\b/.test(f) && sectionOf(f)
      ? { intent: "REGENERATE_SECTION", target: sec, operation: "regenerate" }
      : { intent: "GLOBAL_REGENERATION", target: "*", operation: "regenerate" };
  }
  if (/\b(nome|marca)\b/.test(f) && /\b(mud|troc|alter|renome)/.test(f)) {
    const name = extractBrandIdentity(prompt).name || quoted(prompt);
    if (name) return { intent: "MUTATE_BRAND_NAME", target: "brand.name", operation: "set_brand", value: name.trim() };
  }
  if (/\b(remov|tir|apag|exclu)/.test(f) && sectionOf(f)) return { intent: "REMOVE_SECTION", target: sec, operation: "remove" };
  if (/\b(adicion|inclu|coloc|cri)\w*/.test(f) && sectionOf(f)) return { intent: "APPEND_SECTION", target: sec, operation: "append" };
  if (/\b(mov|suba|desca|antes|depois)\w*/.test(f) && sectionOf(f)) {
    const idx = /\b(topo|inicio|primeir)/.test(f) ? 1 : /\b(final|fim|ultim)/.test(f) ? 999 : undefined;
    return { intent: "MOVE_SECTION", target: sec, operation: "move", index: idx };
  }
  if (/\b(imagem|foto|banner|midia)\b/.test(f) && /\b(troc|troq|mud|substitu)/.test(f)) {
    return { intent: "MUTATE_NODE_ATTR", target: `${sec}.media`, operation: "set_media", value: quoted(prompt) ?? "" };
  }
  if (/\b(titulo|subtitulo|descricao|botao|texto)\b/.test(f)) {
    const v = quoted(prompt);
    const field = /subtitulo|descricao/.test(f) ? "subtitle" : /botao/.test(f) ? "cta" : /titulo/.test(f) ? "title" : "text";
    if (v) return { intent: "MUTATE_NODE_TEXT", target: `${sec}.${field}`, operation: "set_text", value: v };
  }
  const color = detectColorIntent(prompt);
  if (color && !/\b(titulo|botao|texto)\b/.test(f)) {
    const layer: SiteLayer = { primary_color: color.primary };
    if (color.accent2) layer.accent_color = color.accent2;
    if (color.explicitMood) layer.theme_mode = color.mood;
    return { intent: "MUTATE_TOKENS", target: "design.tokens", operation: "set_palette", layer };
  }
  if (/\b(tema|modo)\s+(escuro|dark)\b/.test(f)) return { intent: "MUTATE_TOKENS", target: "design.tokens", operation: "set_palette", layer: { theme_mode: "dark" } };
  if (/\b(tema|modo)\s+(claro|light)\b/.test(f)) return { intent: "MUTATE_TOKENS", target: "design.tokens", operation: "set_palette", layer: { theme_mode: "light" } };
  return null;
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const reorder = (t: SiteSection[]) => t.map((s, i) => ({ ...s, order: i }));

/** Aplica a mutação somente no alvo e persiste a decisão em user_explicit_overrides. */
export function applyMutation(state: SiteState, m: Mutation, regenerate?: (s: SiteState, target: string) => SiteState): { state: SiteState; record: MutationRecord } {
  const before = clone(state);
  const next = clone(state);
  const ov = next.user_explicit_overrides;
  ov.node_overrides = { ...(ov.node_overrides ?? {}) };
  const setNode = (id: string, kind: "text" | "media", value: string) => {
    const secId = id.split(".")[0]!;
    let sec = next.tree.find((s) => s.id === secId);
    if (!sec) throw new Error(`Alvo inexistente: ${secId}`);
    const node = sec.nodes.find((n) => n.id === id);
    if (node) node.value = value; else sec.nodes.push({ id, kind, value });
    ov.node_overrides![id] = value;
  };
  switch (m.intent) {
    case "MUTATE_TOKENS": Object.assign(ov, m.layer); break;
    case "MUTATE_NODE_TEXT": setNode(m.target, "text", m.value ?? ""); break;
    case "MUTATE_NODE_ATTR": setNode(m.target, "media", m.value || `auto:${Date.now()}`); break;
    case "MUTATE_BRAND_NAME": {
      ov.brand_name = m.value;
      for (const s of next.tree) for (const n of s.nodes) if (n.id.endsWith(".brand")) n.value = m.value!;
      break;
    }
    case "APPEND_SECTION": {
      if (next.tree.some((s) => s.id === m.target)) break;
      const footer = next.tree.findIndex((s) => s.type === "footer" || s.type === "contact");
      const at = footer < 0 ? next.tree.length : footer;
      next.tree.splice(at, 0, { id: m.target, type: m.target, order: at, nodes: [] });
      next.tree = reorder(next.tree);
      ov.sections = next.tree.map((s) => s.id);
      break;
    }
    case "REMOVE_SECTION":
      next.tree = reorder(next.tree.filter((s) => s.id !== m.target));
      ov.sections = next.tree.map((s) => s.id);
      break;
    case "MOVE_SECTION":
    case "MUTATE_STRUCTURE": {
      const i = next.tree.findIndex((s) => s.id === m.target);
      if (i < 0) throw new Error(`Alvo inexistente: ${m.target}`);
      const [sec] = next.tree.splice(i, 1);
      next.tree.splice(Math.min(m.index ?? i, next.tree.length), 0, sec!);
      next.tree = reorder(next.tree);
      ov.sections = next.tree.map((s) => s.id);
      break;
    }
    case "REGENERATE_SECTION":
    case "GLOBAL_REGENERATION": {
      const regen = regenerate ? regenerate(next, m.target) : next;
      Object.assign(next, reapplyOverrides(regen));
      break;
    }
  }
  next.updated_at = new Date().toISOString();
  const drift = regressionGuard(before, next, m);
  if (drift.length) throw Object.assign(new Error(`Regression Guard: alterações fora do alvo (${drift.join(", ")})`), { code: "DRIFT", drift });
  return { state: next, record: { ...m, before: snapshot(before, m), after: snapshot(next, m), validation: { ok: true, drift } } };
}

/** Reaplica decisões explícitas após qualquer regeneração. */
export function reapplyOverrides(s: SiteState): SiteState {
  const out = clone(s);
  const ov = out.user_explicit_overrides;
  if (ov.sections?.length) {
    const byId = new Map(out.tree.map((x) => [x.id, x]));
    out.tree = reorder(ov.sections.map((id) => byId.get(id) ?? { id, type: id, order: 0, nodes: [] }));
  }
  for (const [id, value] of Object.entries(ov.node_overrides ?? {})) {
    const sec = out.tree.find((x) => x.id === id.split(".")[0]);
    if (!sec) continue;
    const n = sec.nodes.find((x) => x.id === id);
    if (n) n.value = value; else sec.nodes.push({ id, kind: id.endsWith(".media") ? "media" : "text", value });
  }
  if (ov.brand_name) for (const sec of out.tree) for (const n of sec.nodes) if (n.id.endsWith(".brand")) n.value = ov.brand_name;
  return out;
}

const TOKEN_KEYS = ["primary_color", "accent_color", "theme_mode", "background_color"] as const;
function snapshot(s: SiteState, m: Mutation) {
  if (m.intent === "MUTATE_TOKENS") return Object.fromEntries(TOKEN_KEYS.map((k) => [k, s.user_explicit_overrides[k]]));
  if (m.intent === "MUTATE_BRAND_NAME") return s.user_explicit_overrides.brand_name;
  if (m.intent.startsWith("MUTATE_NODE")) return s.tree.flatMap((x) => x.nodes).find((n) => n.id === m.target)?.value;
  return s.tree.map((x) => x.id);
}

/** Compara antes/depois e lista tudo que mudou fora do alvo. */
export function regressionGuard(a: SiteState, b: SiteState, m: Mutation): string[] {
  if (m.intent === "GLOBAL_REGENERATION" || m.intent === "REGENERATE_SECTION") {
    // Regeneração pode mudar conteúdo IA, nunca decisões do usuário.
    return JSON.stringify(a.user_explicit_overrides) === JSON.stringify(b.user_explicit_overrides) ? [] : ["user_explicit_overrides"];
  }
  const drift: string[] = [];
  const structural = ["APPEND_SECTION", "REMOVE_SECTION", "MOVE_SECTION", "MUTATE_STRUCTURE"].includes(m.intent);
  const ovA = a.user_explicit_overrides, ovB = b.user_explicit_overrides;
  if (m.intent !== "MUTATE_TOKENS") for (const k of TOKEN_KEYS) if (ovA[k] !== ovB[k]) drift.push(`tokens.${k}`);
  if (m.intent !== "MUTATE_BRAND_NAME" && ovA.brand_name !== ovB.brand_name) drift.push("brand.name");
  if (!structural && JSON.stringify(a.tree.map((s) => s.id)) !== JSON.stringify(b.tree.map((s) => s.id))) drift.push("structure");
  const nodesA = new Map(a.tree.flatMap((s) => s.nodes.map((n) => [n.id, n.value] as const)));
  for (const s of b.tree) for (const n of s.nodes) {
    if (!nodesA.has(n.id) || nodesA.get(n.id) === n.value) continue;
    const allowed = n.id === m.target || (m.intent === "MUTATE_BRAND_NAME" && n.id.endsWith(".brand"));
    if (!allowed) drift.push(n.id);
  }
  if (m.intent === "REMOVE_SECTION") {
    const removed = a.tree.filter((s) => !b.tree.some((x) => x.id === s.id)).map((s) => s.id);
    if (removed.some((id) => id !== m.target)) drift.push("removed:" + removed.join("|"));
  }
  return drift;
}

/** Regression Guard no HTML renderizado (inclui sites legados): conta seções alteradas. */
export function changedSections(before: string, after: string): string[] {
  const grab = (h: string) => {
    const m = new Map<string, string>();
    const re = /<(section|header|footer)\b[^>]*data-nx-id\s*=\s*["']([^"']+)["'][^>]*>[\s\S]*?<\/\1>/gi;
    for (let x; (x = re.exec(h)); ) m.set(x[2]!, x[0].replace(/\s+/g, " "));
    return m;
  };
  const a = grab(before), b = grab(after);
  const ids = new Set([...a.keys(), ...b.keys()]);
  return [...ids].filter((id) => a.get(id) !== b.get(id));
}

/** Edições pontuais (texto/imagem) só podem tocar UMA seção. */
export function htmlRegressionGuard(before: string, after: string, intent: MutationIntent | undefined): string[] {
  if (intent !== "MUTATE_NODE_TEXT" && intent !== "MUTATE_NODE_ATTR") return [];
  const changed = changedSections(before, after);
  return changed.length > 1 ? changed : [];
}
