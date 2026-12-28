/** Operational screens: one layout per project, instantiated per cadastro with that cadastro's own real sources. Pure. */
import { synthesisWireSchema, expandSynthesisWire } from "./synthesis-wire";

type Wire = { t?: unknown; x?: unknown; s?: unknown; m?: unknown; r?: unknown; c?: unknown };
type Screen = { id?: unknown; title?: unknown; lead?: unknown; bindings?: unknown };

export function operateWireSchema(screenIds: string[]) {
  const base = synthesisWireSchema(screenIds) as unknown as { properties: { version: unknown; bindings: { items: unknown }; warnings: unknown }; $defs: unknown };
  const str = { type: "string" };
  const obj = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
  return { ...obj({ version: base.properties.version, tree: { $ref: "#/$defs/node" }, shell: { $ref: "#/$defs/node" }, screens: { type: "array", items: obj({ id: { type: "string", enum: screenIds }, title: str, lead: str, bindings: { type: "array", items: base.properties.bindings.items } }) }, warnings: base.properties.warnings }), $defs: base.$defs };
}

/** Layout + per-screen sources → the canonical composition. A piece whose source a screen lacks is removed with its emptied card. */
export function expandOperateWire(raw: unknown): unknown {
  const r = raw as { version?: unknown; tree?: Wire; screens?: unknown; warnings?: unknown } | null;
  if (!r || typeof r !== "object" || !r.tree || typeof r.tree !== "object" || !Array.isArray(r.screens)) return raw;
  const bindings: unknown[] = [];
  const screens = (r.screens as Screen[]).map(sc => {
    if (!sc || typeof sc !== "object" || typeof sc.id !== "string") return sc;
    const own = new Map((Array.isArray(sc.bindings) ? sc.bindings as Array<{ id?: unknown }> : []).filter(b => b && typeof b.id === "string").map(b => [b.id as string, b]));
    const used = new Set<string>(), title = String(sc.title ?? "").trim(), lead = String(sc.lead ?? "").trim();
    const name = (slot: string) => `${sc.id}-${slot}`.slice(0, 64);
    const prune = (n: Wire, depth: number): Wire | null => {
      const ref = typeof n.r === "string" ? n.r : "";
      if (ref.startsWith("b:")) { const slot = ref.slice(2); if (!own.has(slot) || used.has(slot)) return null; used.add(slot); return { ...n, r: `b:${name(slot)}`, c: [] }; }
      const before = typeof n.x === "string" ? n.x : "", text = before.split("{titulo}").join(title).split("{resumo}").join(lead).trim();
      const had = Array.isArray(n.c) ? (n.c as Wire[]).filter(c => c && typeof c === "object") : [];
      const kids = depth < 14 ? had.map(c => prune(c, depth + 1)).filter((c): c is Wire => !!c) : [];
      if (!ref && !text && !kids.length && (had.length || before)) return null;
      return { ...n, x: text, c: kids };
    };
    const tree = prune(r.tree as Wire, 0);
    for (const [slot, b] of own) if (used.has(slot)) bindings.push({ ...b, id: name(slot) });
    return { id: sc.id, tree };
  });
  return expandSynthesisWire({ version: r.version, screens, bindings, warnings: r.warnings });
}
