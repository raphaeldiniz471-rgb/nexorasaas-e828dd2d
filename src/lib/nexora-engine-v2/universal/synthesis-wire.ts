/** Compact provider format: a nested tree with CSS strings. Fewer output tokens, same native guard afterwards. */
import { FREE_TAGS, FREE_STYLES, FREE_KINDS, FREE_ICONS, safeStyle } from "./synthesis";

export function synthesisWireSchema(screenIds: string[]) {
  const str = { type: "string" }, id = { type: "string", pattern: "^[a-z][a-z0-9_-]{0,63}$" }, field = { type: "string", pattern: "^[a-z][a-z0-9_]{0,39}$" }, nul = { type: "null" };
  const obj = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
  const list = (items: unknown) => ({ type: "array", items });
  const query = obj({ entity: field, op: { type: "string", enum: ["count", "sum"] }, field: { anyOf: [field, nul] }, dateField: { anyOf: [field, nul] }, filter: { anyOf: [obj({ field, value: str }), nul] }, weight: { type: "integer", enum: [1, -1] } });
  const node = obj({ t: { type: "string", enum: [...FREE_TAGS] }, x: str, s: str, m: str, r: { type: "string", pattern: "^(|[bkgp]:[a-z][a-z0-9_-]{0,63})$" }, c: list({ $ref: "#/$defs/node" }) });
  return { ...obj({ version: { type: "string", enum: ["nexora.synthesis.v1"] }, screens: list(obj({ id: { type: "string", enum: screenIds }, tree: { $ref: "#/$defs/node" } })), bindings: list(obj({ id, kind: { type: "string", enum: [...FREE_KINDS] }, label: str, format: { type: "string", enum: ["number", "money", "percent"] }, queries: list(query), denominator: { anyOf: [query, nul] }, group: { anyOf: [field, nul] }, icon: { anyOf: [{ type: "string", enum: [...FREE_ICONS] }, nul] } })), warnings: list(str) }), $defs: { node } };
}

/** Cosmetic repair only: a declaration outside the allowlist is dropped, never rendered. */
export function parseWireCss(css: unknown): Array<{ property: string; value: string }> {
  const out = new Map<string, string>();
  for (const decl of String(css ?? "").split(";")) {
    const at = decl.indexOf(":"); if (at < 1) continue;
    const property = decl.slice(0, at).trim().toLowerCase(), value = decl.slice(at + 1).trim();
    if (!value || value.length > 240 || !(FREE_STYLES as readonly string[]).includes(property) || !safeStyle(property, value)) continue;
    out.delete(property); out.set(property, value);
  }
  return [...out].slice(0, 24).map(([property, value]) => ({ property, value }));
}

type Wire = { t?: unknown; x?: unknown; s?: unknown; m?: unknown; r?: unknown; c?: unknown };
/** Tree → canonical flat nodes with deterministic ids. Anything else passes through for the native guard to judge. */
export function expandSynthesisWire(raw: unknown): unknown {
  const r = raw as { screens?: unknown } | null;
  if (!r || typeof r !== "object" || !Array.isArray(r.screens)) return raw;
  return { ...r, screens: r.screens.map((sc: { id?: unknown; tree?: Wire }) => {
    if (!sc || typeof sc !== "object" || !sc.tree || typeof sc.tree !== "object") return sc;
    const nodes: unknown[] = [];
    const walk = (n: Wire, depth: number): string => {
      const id = `n${nodes.length}`, slot: Record<string, unknown> = { id };
      nodes.push(slot);
      const r = typeof n.r === "string" ? n.r : "", ref = (kind: string) => r.startsWith(kind + ":") ? r.slice(2) : null;
      const kids = Array.isArray(n.c) && depth < 14 ? (n.c as Wire[]).filter(c => c && typeof c === "object") : [];
      Object.assign(slot, { tag: n.t, text: typeof n.x === "string" && n.x ? n.x : null, styles: parseWireCss(n.s), mobile: parseWireCss(n.m), children: nodes.length > 400 ? [] : kids.map(c => walk(c, depth + 1)), binding: ref("b"), block: ref("k"), target: ref("g"), ...(ref("p") ? { slot: ref("p") } : {}) });
      return id;
    };
    return { id: sc.id, root: walk(sc.tree, 0), nodes };
  }) };
}
