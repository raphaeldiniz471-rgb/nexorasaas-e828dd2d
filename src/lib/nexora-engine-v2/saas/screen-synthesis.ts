/** Bounded native geometry, not a registry of complete screen templates. */
import type { SemanticContract } from "./semantic-contract";
import type { Entity, Requirements } from "../structure";

export type Composition = NonNullable<SemanticContract["screens"][number]["composition"]>;
export type Zone = Composition["zones"][number];
export type ZoneNode = Zone & { children: ZoneNode[] };
export type Metric = Composition["metrics"][number];

/** References are resolved once; labels never become executable expressions. */
export function resolveComposition(c: Composition, req: Requirements, entity?: Entity): Composition {
  const field = (e: Entity | undefined, name: string | null) => e?.fields.find((f) => f.name === name || f.label === name)?.name ?? name;
  return {
    ...c,
    metrics: c.metrics.map((m) => {
      const e = req.entities.find((e) => e.label === m.entity || e.slug === m.entity);
      const operand = (op: Metric["numerator"]) => ({ ...op, field: field(e, op.field), ...(op.where ? { where: { ...op.where, field: field(e, op.where.field) ?? op.where.field } } : {}) });
      return { ...m, entity: e?.slug ?? m.entity, numerator: operand(m.numerator), denominator: m.denominator ? operand(m.denominator) : null };
    }),
    facets: c.facets.map((f) => ({ ...f, field: field(entity, f.field) ?? f.field })),
    inspector: c.inspector ? { fields: c.inspector.fields.map((f) => field(entity, f) ?? f) } : null,
  };
}

/** Legacy additive contracts may have bindings without zones; materialize their slots, not new data. */
export function compositionTree(c: Composition): ZoneNode | null {
  const zones = c.zones.map((z) => ({ ...z }));
  const root = zones.find((z) => z.parent === null);
  if (!root || zones.filter((z) => z.parent === null).length !== 1 || new Set(zones.map((z) => z.id)).size !== zones.length) return null;
  // Earlier structural repairs used one-column bindings in a 12-column root.
  // Widen only those reserved repair slots; owner/AI-declared spans stay intact.
  for (const z of zones) if (/^bind_(metrics|facets|inspector)(?:_a)*$/.test(z.id) && z.parent === root.id && z.span === 1) z.span = root.columns;
  for (const content of ["metrics", "facets", "inspector"] as const) {
    const needed = content === "metrics" ? c.metrics.length > 0 : content === "facets" ? c.facets.length > 0 : c.inspector !== null;
    if (needed && !zones.some((z) => z.content === content)) {
      let id = `native_${content}`;
      while (zones.some((z) => z.id === id)) id += "_a";
      zones.push({ id, parent: root.id, layout: "flow", columns: 1, span: root.columns, content });
    }
  }
  const visited = new Set<string>();
  const walk = (z: Zone): ZoneNode | null => {
    if (visited.has(z.id)) return null;
    visited.add(z.id);
    const children: ZoneNode[] = [];
    for (const child of zones.filter((x) => x.parent === z.id)) {
      if (z.content !== "container" || child.span > z.columns) return null;
      const node = walk(child);
      if (!node) return null;
      children.push(node);
    }
    return { ...z, children };
  };
  const tree = walk(root);
  return tree && visited.size === zones.length ? tree : null;
}

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

/** Only native callbacks can supply content; topology is descriptive, never a template switch. */
export function renderComposition(c: Composition, content: (zone: Zone) => string): string | null {
  const tree = compositionTree(c);
  if (!tree) return null;
  const draw = (z: ZoneNode): string => `<section class="nx-zone" data-nx-zone="${esc(z.id)}" data-layout="${z.layout}" data-columns="${z.columns}" data-span="${z.span}" data-content="${z.content}">${z.content === "container" ? z.children.map(draw).join("") : content(z)}</section>`;
  return `<div class="nx-composition" data-topology="${esc(c.topology)}" data-density="${c.density}">${draw(tree)}</div>`;
}

/** Numerical grammar used verbatim in the canonical runtime; no eval, constants or fake rows. */
export function compositionMetric(metric: Metric, rows: Record<string, unknown>[]): number | null {
  const aggregate = (op: Metric["numerator"]): number | null => {
    const scope = op.where, scoped = scope ? rows.filter((r) => String(r[scope.field] ?? "") === scope.value) : rows;
    if (op.operation === "count") return scoped.length;
    const values = scoped.flatMap((r) => {
      const v = op.field ? r[op.field] : null;
      return typeof v === "number" && Number.isFinite(v) ? [v] : [];
    });
    if (!values.length) return op.operation === "sum" ? 0 : null;
    if (op.operation === "min") return Math.min(...values);
    if (op.operation === "max") return Math.max(...values);
    const sum = values.reduce((a, b) => a + b, 0);
    return op.operation === "average" ? sum / values.length : sum;
  };
  const n = aggregate(metric.numerator), d = metric.denominator ? aggregate(metric.denominator) : 1;
  if (n === null || d === null || d === 0) return null;
  const result = n / d;
  return Number.isFinite(result) ? result : null;
}

/** Token-driven geometry: generated numeric selectors are bounded by the schema. */
export const SYNTHESIS_CSS = `.nx-composition{display:grid;gap:var(--sp-5);min-width:0}.nx-composition[data-density="compact"]{--nx-row-pad:10px;--nx-zone-gap:var(--sp-3)}.nx-composition[data-density="comfortable"]{--nx-row-pad:16px;--nx-zone-gap:var(--sp-5)}.nx-zone{min-width:0;display:grid;align-content:start;gap:var(--nx-zone-gap)}.nx-zone[data-layout="flow"]{grid-template-columns:minmax(0,1fr)}.nx-zone[data-layout="grid"],.nx-zone[data-layout="split"]{grid-template-columns:repeat(var(--nx-zone-columns),minmax(0,1fr))}.nx-zone[data-span]{grid-column:span var(--nx-zone-span)}.nx-zone[data-content="container"]{border:0;background:none}.nx-zone:is([data-content="records"],[data-content="queue"],[data-content="gallery"],[data-content="controls"])>[data-nx-compose-records]{display:grid;grid-template-columns:repeat(var(--nx-zone-columns),minmax(0,1fr));gap:var(--nx-zone-gap)}.nx-composition .nx-form{grid-template-columns:repeat(var(--nx-zone-columns),minmax(0,1fr));border:0;box-shadow:none;background:none;padding:0}.nx-synth-record{display:grid;align-content:start;gap:var(--sp-4);padding:var(--nx-row-pad);border:1px solid var(--nx-border);border-radius:var(--r-in);background:var(--nx-surface-card);min-width:0}.nx-synth-record[aria-current="true"]{border-color:var(--nx-primary)}.nx-synth-record .nx-dl{grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr))}.nx-synth-record .nx-dl div{padding:var(--sp-2) 0}.nx-synth-record dd,.nx-synth-record strong{overflow-wrap:anywhere;white-space:pre-wrap}.nx-synth-record .nx-racts{flex-wrap:wrap}.nx-inspect-trigger{text-align:left;justify-content:flex-start;white-space:normal;line-height:1.4}.nx-synth-inspector{min-width:0;border-top:2px solid var(--nx-primary);padding-top:var(--sp-5)}.nx-synth-inspector h2{font-size:var(--fs-2);overflow-wrap:anywhere}.nx-synth-inspector dd{overflow-wrap:anywhere;white-space:pre-wrap}.nx-facet{display:flex;flex-wrap:wrap;align-items:center;gap:var(--sp-2)}.nx-facet legend{font-size:var(--fs-m2);color:var(--nx-text-muted);margin-bottom:var(--sp-2)}fieldset.nx-facet{border:0;margin:0;padding:0}.nx-facet [aria-pressed="true"]{background:var(--nx-primary);color:var(--nx-primary-foreground);border-color:var(--nx-primary)}.nx-composition .nx-kpi{min-width:0;border-radius:var(--r-in)}.nx-composition .nx-kpi b{font-size:var(--fs-3);overflow-wrap:anywhere}.nx-composition .nx-racts .nx-btn{white-space:normal;line-height:1.4}.nx-composition [data-nx-list]{min-width:0}.nx-composition [data-nx-list]>.nx-tools{padding-top:0}.nx-composition .nx-zone:is([data-content="records"],[data-content="queue"],[data-content="gallery"],[data-content="controls"]){display:block}.nx-composition .nx-zone:is([data-content="records"],[data-content="queue"],[data-content="gallery"],[data-content="controls"])>.nx-form{display:grid}` + Array.from({ length: 12 }, (_, n) => {
  const i = n + 1;
  return `.nx-zone[data-columns="${i}"]{--nx-zone-columns:${i}}.nx-zone[data-span="${i}"]{--nx-zone-span:${i}}`;
}).join("") + `.nx-zone[data-layout="flow"][data-columns]{--nx-zone-columns:1}.nx-zone[data-layout="flow"]>.nx-zone[data-span]{grid-column:1/-1}@media(max-width:860px){.nx-zone[data-layout],.nx-zone:is([data-content="records"],[data-content="queue"],[data-content="gallery"],[data-content="controls"])>[data-nx-compose-records],.nx-composition .nx-form{grid-template-columns:minmax(0,1fr)}.nx-zone[data-span]{grid-column:1/-1}.nx-composition .nx-kpi b{font-size:var(--fs-2)}.nx-composition .nx-btn{white-space:normal;overflow-wrap:anywhere}}`;
/** Legible data surfaces cap columns by available width, not by a whole-screen template. */
export const SYNTHESIS_READABILITY_CSS = `.nx-zone:is([data-content="records"],[data-content="queue"],[data-content="gallery"],[data-content="controls"]) .nx-workspace>[data-nx-compose-records]{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,max(240px,calc(100% / var(--nx-zone-columns) - var(--nx-zone-gap)))),1fr));gap:var(--nx-zone-gap)}.nx-zone[data-content="metrics"][data-layout="grid"],.nx-zone[data-content="metrics"][data-layout="split"]{grid-template-columns:repeat(auto-fit,minmax(min(100%,max(180px,calc(100% / var(--nx-zone-columns) - var(--nx-zone-gap)))),1fr))}.nx-zone[data-content="inspector"]>.nx-synth-inspector,.nx-zone[data-content="facets"]>.nx-facet{grid-column:1/-1}.nx-composition .nx-form{grid-template-columns:repeat(auto-fit,minmax(min(100%,max(240px,calc(100% / var(--nx-zone-columns) - var(--nx-zone-gap)))),1fr))}@media(max-width:860px){.nx-zone:is([data-content="records"],[data-content="queue"],[data-content="gallery"],[data-content="controls"]) .nx-workspace>[data-nx-compose-records],.nx-composition .nx-form{grid-template-columns:minmax(0,1fr)}}`;


/** Shared finish follows each compiled palette; it never rearranges the owner's zone tree. */
export const SYNTHESIS_FINISH_CSS = `
.nx-composition{--nx-synth-tint:color-mix(in oklab,var(--nx-primary) 7%,var(--nx-surface-card));--nx-synth-ring:color-mix(in oklab,var(--nx-primary) 22%,transparent);--nx-synth-radius:min(var(--r-in),8px)}
.nx-composition .nx-kpi{position:relative;grid-template-rows:minmax(30px,auto) auto minmax(1.5em,auto);align-content:start;gap:var(--sp-4);padding:var(--sp-5);border:1px solid var(--nx-edge);border-radius:var(--nx-synth-radius);background:var(--nx-depth);box-shadow:var(--sh-1);overflow:hidden}
.nx-composition .nx-kpi::before{content:"";position:absolute;inset:var(--sp-5) auto var(--sp-5) 0;width:2px;background:var(--nx-primary)}
.nx-composition .nx-kpi header{align-items:flex-start;line-height:1.5;min-width:0}.nx-composition .nx-kpi .nx-ico{width:30px;height:30px;background:var(--nx-synth-tint);border:1px solid var(--nx-edge);border-radius:var(--nx-synth-radius);color:var(--nx-primary)}
.nx-composition .nx-kpi b{line-height:1.15;font-variant-numeric:tabular-nums;min-height:1.15em}.nx-composition .nx-kpi small{line-height:1.5;overflow-wrap:anywhere}
.nx-composition .nx-facet{min-width:0;gap:var(--sp-2);padding-block:var(--sp-3);border-bottom:1px solid var(--nx-border)}
.nx-composition .nx-facet legend{padding:0;font-weight:600;line-height:1.5;overflow-wrap:anywhere;margin-bottom:var(--sp-2)}
.nx-composition .nx-facet .nx-btn{min-height:44px;padding:var(--sp-2) var(--sp-4);border-radius:var(--nx-synth-radius);font-weight:500;line-height:1.4;white-space:normal;overflow-wrap:anywhere;max-width:100%;background:var(--nx-surface-card)}
.nx-composition .nx-facet [aria-pressed="true"]{background:var(--nx-synth-tint);color:var(--nx-text);border-color:var(--nx-primary);box-shadow:inset 0 -2px 0 var(--nx-primary);font-weight:600}
.nx-composition .nx-workspace>.nx-tools{gap:var(--sp-3);padding-block:0 var(--sp-4);margin-bottom:var(--sp-4)}
.nx-composition .nx-tools input{min-width:0;background:var(--nx-surface-card)}
.nx-composition .nx-tools [data-nx-export]{flex:0 0 44px;width:44px;padding:0;font-size:var(--fs-1)}
.nx-composition .nx-synth-record{gap:var(--sp-4);padding:var(--nx-row-pad);border-radius:var(--nx-synth-radius);background:var(--nx-surface-card);box-shadow:var(--sh-1);transition:border-color .18s,box-shadow .18s}
.nx-composition .nx-synth-record[aria-current="true"]{background:var(--nx-synth-tint);box-shadow:inset 3px 0 0 var(--nx-primary),var(--sh-1)}
.nx-synth-record>header{min-width:0}.nx-synth-record>header>strong{display:block;font:600 var(--fs-1)/1.45 var(--f-head)}
.nx-composition .nx-inspect-trigger{width:100%;height:auto;min-height:44px;justify-content:space-between;gap:var(--sp-3);padding:var(--sp-2) 0;border:0;border-radius:0;font:600 var(--fs-1)/1.45 var(--f-head);color:var(--nx-text)}
.nx-inspect-trigger>span:first-child{min-width:0;overflow-wrap:anywhere}.nx-inspect-trigger>span[aria-hidden]{flex:none;color:var(--nx-text-muted)}
.nx-composition .nx-synth-record .nx-dl{gap:0 var(--sp-4)}
.nx-composition .nx-dl>div{min-width:0;gap:var(--sp-2)}.nx-composition .nx-dl dt{font-size:var(--fs-m2);line-height:1.5;text-transform:none;font-weight:500;overflow-wrap:anywhere}
.nx-composition .nx-dl dd{font-size:var(--fs-m1);line-height:1.6;overflow-wrap:anywhere;white-space:pre-wrap}
.nx-composition .nx-dl [data-type="number"] dd,.nx-composition .nx-dl [data-type="money"] dd,.nx-composition .nx-dl [data-type="calc"] dd{font-variant-numeric:tabular-nums;font-weight:600}
.nx-composition .nx-dl [data-type="longtext"]{grid-column:1/-1}
.nx-composition .nx-badge{max-width:100%;border-radius:4px;padding:var(--sp-1) var(--sp-2);background:var(--nx-surface-elevated);border-color:var(--nx-border);color:var(--nx-text);line-height:1.5;white-space:normal;overflow-wrap:anywhere}
.nx-zone:is([data-content="records"],[data-content="queue"],[data-content="gallery"],[data-content="controls"]) .nx-workspace>[data-nx-compose-records].nx-synth-board{grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));align-items:start}
.nx-synth-col{display:grid;align-content:start;gap:var(--sp-3);min-width:0;padding:var(--sp-3);border:1px solid var(--nx-border);border-radius:var(--nx-synth-radius);background:color-mix(in oklab,var(--nx-surface-card) 55%,transparent)}
.nx-synth-col>header{display:flex;justify-content:space-between;align-items:center;gap:var(--sp-3);padding:var(--sp-1) var(--sp-2)}.nx-synth-col h3{font:600 var(--fs-m1)/1.4 var(--f-head);overflow-wrap:anywhere}.nx-synth-col>header span{font-size:var(--fs-m2);font-variant-numeric:tabular-nums;color:var(--nx-text-muted)}.nx-synth-col>p{font-size:var(--fs-m2);color:var(--nx-text-muted);padding:var(--sp-2)}
.nx-synth-actions{display:flex;flex-wrap:wrap;justify-content:flex-start;align-items:center;gap:var(--sp-3);padding-top:var(--sp-3);margin-top:auto}
.nx-synth-actions>.nx-racts:empty{display:none}.nx-synth-actions>.nx-racts:last-child{margin-left:auto}
.nx-composition .nx-racts .nx-btn{min-height:44px;border-radius:var(--nx-synth-radius)}
.nx-composition .nx-synth-inspector{border-top:2px solid var(--nx-primary);padding-top:var(--sp-5);scroll-margin-top:var(--sp-5)}
.nx-synth-inspector>header{display:grid;gap:var(--sp-3);padding-bottom:var(--sp-5);border-bottom:1px solid var(--nx-border)}
.nx-synth-inspector h2{line-height:1.35;font-size:var(--fs-2)}
.nx-composition .nx-synth-inspector .nx-dl{grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));column-gap:var(--sp-5)}
.nx-composition .nx-synth-inspector .nx-dl>div{padding:var(--sp-4) 0}.nx-synth-inspector>.nx-racts{margin-top:var(--sp-5);display:flex;flex-wrap:wrap}
.nx-composition .nx-form .nx-f{min-width:0}.nx-composition .nx-form input,.nx-composition .nx-form select,.nx-composition .nx-form textarea{min-width:0;background:var(--nx-surface-card)}
.nx-composition .nx-empty{border-bottom:0;min-height:260px;padding:var(--sp-7) var(--sp-4)}
.nx-composition :is(button,input,select,textarea):focus-visible{outline:2px solid var(--nx-primary);outline-offset:3px;box-shadow:0 0 0 5px var(--nx-synth-ring)}
@media(hover:hover){.nx-composition .nx-synth-record:hover{border-color:var(--nx-edge);box-shadow:var(--sh-2)}.nx-composition .nx-synth-record[aria-current="true"]:hover{border-color:var(--nx-primary);box-shadow:inset 3px 0 0 var(--nx-primary),var(--sh-2)}}
@media(max-width:860px){.nx-composition .nx-kpi{padding:var(--sp-4)}.nx-composition .nx-synth-inspector .nx-dl{grid-template-columns:minmax(0,1fr)}.nx-composition .nx-facet .nx-btn{padding-inline:var(--sp-3)}}
@media(prefers-reduced-motion:reduce){.nx-composition .nx-synth-record{transition:none}}
`;

/** Studio zones (Bloco 2): parameters, stage, queue and gallery reuse the compiled palette tokens only. */
export const SYNTHESIS_STUDIO_CSS = `
.nx-zone[data-content="controls"]>.nx-form{position:sticky;top:var(--sp-5);align-content:start;gap:var(--sp-5);padding:var(--sp-5);border:1px solid var(--nx-edge);border-radius:var(--nx-synth-radius);background:var(--nx-depth);box-shadow:var(--sh-1)}
.nx-zone[data-content="controls"] .nx-end{grid-column:1/-1}.nx-zone[data-content="controls"] .nx-end .nx-btn-primary{width:100%;min-height:48px;font-weight:600}
.nx-chips{display:flex;flex-wrap:wrap;gap:var(--sp-2);min-width:0}
.nx-chip{display:inline-flex;align-items:center;gap:var(--sp-2);min-height:44px;max-width:100%;padding:var(--sp-2) var(--sp-4);border:1px solid var(--nx-border);border-radius:999px;background:var(--nx-surface-card);color:var(--nx-text);font:500 var(--fs-m1)/1.3 var(--f-body);cursor:pointer;overflow-wrap:anywhere;transition:border-color .15s,background .15s,box-shadow .15s}
.nx-chip[aria-pressed="true"]{border-color:var(--nx-primary);background:var(--nx-synth-tint);box-shadow:0 0 0 3px var(--nx-synth-ring);font-weight:600}
.nx-chip:focus-visible{outline:2px solid var(--nx-primary);outline-offset:2px}
.nx-chip i{display:block;flex:none;height:16px;max-width:30px;border:1.5px solid currentColor;border-radius:2px;opacity:.85}
.nx-stage{display:grid;gap:var(--sp-5);min-width:0}
.nx-stage-screen{position:relative;display:grid;place-items:center;width:100%;aspect-ratio:var(--nx-stage-ratio,16/9);margin-inline:auto;border:1px solid var(--nx-edge);border-radius:calc(var(--nx-synth-radius) + 4px);background:radial-gradient(120% 90% at 50% 0%,color-mix(in oklab,var(--nx-primary) 16%,transparent),transparent 62%),var(--nx-surface-elevated);box-shadow:var(--sh-2);overflow:hidden;transition:width .25s ease}
.nx-stage[data-orient="tall"] .nx-stage-screen{width:min(100%,340px)}.nx-stage[data-orient="square"] .nx-stage-screen{width:min(100%,520px)}
.nx-stage-screen::before{content:"";position:absolute;inset:var(--sp-4);border:1px dashed color-mix(in oklab,var(--nx-text) 16%,transparent);border-radius:var(--nx-synth-radius);pointer-events:none}
.nx-stage-in{position:relative;display:grid;justify-items:center;gap:var(--sp-3);padding:var(--sp-6);text-align:center;max-width:44ch;min-width:0}
.nx-stage-in .nx-ico{width:56px;height:56px;border-radius:50%;background:var(--nx-synth-tint);border:1px solid var(--nx-edge);color:var(--nx-primary)}
.nx-stage-in strong{font:600 var(--fs-2)/1.3 var(--f-head);overflow-wrap:anywhere}.nx-stage[data-state="empty"] .nx-stage-in strong{font-size:var(--fs-1);color:var(--nx-text-muted)}
.nx-stage-screen [data-nx-stage-status]{position:absolute;top:var(--sp-4);right:var(--sp-4);max-width:calc(100% - 2 * var(--sp-4))}
.nx-stage .nx-synth-inspector{border-top:0;padding-top:0}
.nx-zone[data-content="queue"] .nx-synth-col{border-top:2px solid var(--nx-primary)}
.nx-zone[data-content="gallery"] .nx-workspace>[data-nx-compose-records].nx-synth-gallery{grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr));align-items:start}
.nx-synth-gallery .nx-synth-record{padding:0;gap:0;overflow:hidden}.nx-synth-gallery .nx-synth-record>:not(.nx-synth-thumb){padding-inline:var(--nx-row-pad)}.nx-synth-gallery .nx-synth-record>header{padding-top:var(--sp-4)}.nx-synth-gallery .nx-synth-record>footer{padding-bottom:var(--nx-row-pad)}
.nx-synth-thumb{position:relative;display:grid;place-items:center;aspect-ratio:16/10;background:radial-gradient(90% 90% at 30% 20%,color-mix(in oklab,var(--nx-primary) 22%,transparent),transparent 70%),var(--nx-surface-elevated);border-bottom:1px solid var(--nx-border);color:var(--nx-primary)}
.nx-synth-thumb .nx-ico{width:44px;height:44px}.nx-synth-thumb .nx-badge{position:absolute;left:var(--sp-3);bottom:var(--sp-3)}
@media(max-width:860px){.nx-zone[data-content="controls"]>.nx-form{position:static}.nx-stage[data-orient="tall"] .nx-stage-screen{width:min(100%,280px)}}
@media(prefers-reduced-motion:reduce){.nx-stage-screen,.nx-chip{transition:none}}`;
