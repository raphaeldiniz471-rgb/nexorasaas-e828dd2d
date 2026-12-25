/** Presentation intent only. Entity/SQL authority remains in structure.ts. */
import { z } from "zod";
import { isPlansLabel, normalizeAiEntities } from "./planner";
import { guardRequirements } from "./contract-guard";
import { declaredEntities, type Requirements } from "../structure";
import { nativeScreens } from "./native-screens";
import { declaredScreens, excludes, plain, productPurpose, requestedDashboard, systemScreenKind } from "./prompt-rules";
import { presentationCopy } from "./presentation";
import { businessSchema, sourceClauses, uncoveredSourceClauses, validateBusiness } from "./business-contract";
import { validateEffects } from "./business-effects";
import { validateGuards } from "./business-guards";
import { isValidationEvidence } from "./prompt-layers";

const pureText = (max: number) => z.string().trim().min(1).max(max).refine((s) => !/<\/?[a-z][^>]*>|javascript:|\b(?:function\s*\(|document\.|window\.|@import)|\{[^}]*:[^}]*\}/i.test(s), "Código não permitido");
const text = pureText(600);
const label = pureText(80); // schema simples, sem allOf de pipelines incompatível com a leitura estruturada
const id = z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/);
const path = z.string().regex(/^\/(?:[a-z][a-z0-9_-]*(?:\/[a-z][a-z0-9_-]*)*)?$/).max(160);
const field = z.object({ label, type: z.enum(["text", "email", "phone", "number", "money", "date", "datetime", "status", "longtext"]), required: z.boolean(), options: z.array(label).max(8).nullable() }).strict();
const block = z.object({
  kind: z.enum(["heading", "paragraph", "list_item"]), text,
  source: z.enum(["user_prompt", "inferred"]), evidence: text.nullable(),
}).strict();
// Additive construction grammar, not a catalog of complete screens. No executable expressions.
// where narrows the aggregated records to one real status option ("assinantes ativos"); absent/null = all records.
const aggregate = z.object({ operation: z.enum(["count", "sum", "average", "min", "max"]), field: label.nullable(), where: z.object({ field: label, value: label }).strict().nullable().optional() }).strict();
export const screenCompositionSchema = z.object({
  version: z.literal("nexora.composition.v1"),
  topology: label, density: z.enum(["compact", "comfortable"]),
  zones: z.array(z.object({
    id, parent: id.nullable(), layout: z.enum(["flow", "grid", "split"]),
    columns: z.number().int().min(1).max(12), span: z.number().int().min(1).max(12),
    // controls = inline parameters/form, stage = selected record on stage, queue = records by status, gallery = produced records.
    content: z.enum(["container", "records", "metrics", "facets", "inspector", "controls", "stage", "queue", "gallery"]),
  }).strict()).min(1).max(24),
  metrics: z.array(z.object({
    id, entity: label, title: label, unit: label.nullable(),
    numerator: aggregate, denominator: aggregate.nullable(),
  }).strict()).max(8),
  facets: z.array(z.object({ field: label, values: z.array(label).min(1).max(8) }).strict()).max(8),
  inspector: z.object({ fields: z.array(label).min(1).max(20) }).strict().nullable(),
}).strict();
const screen = z.object({
  id, path, label, purpose: text,
  kind: z.enum(["presentation", "dashboard", "list", "form", "detail", "settings", "auth"]),
  access: z.enum(["public", "authenticated"]), entity: label.nullable(),
  fields: z.array(label).max(20), blocks: z.array(block).max(16),
  actions: z.array(z.union([
    z.object({ kind: z.literal("navigate"), label, target: id }).strict(),
    // execute = dispatch to an owner-connected provider (specification until the provider is wired), never a claim of output.
    z.object({ kind: z.enum(["create", "update", "delete", "submit", "export", "execute", "download", "copy"]), label, target: z.null() }).strict(),
  ])).max(8),
  composition: screenCompositionSchema.nullable().optional(), // old saved contracts stay valid
  audience: z.literal("owner").optional(), // absent = every signed-in account; see audience.ts
}).strict();

export const SEMANTIC_VERSION = "nexora.semantic.v1" as const;
/** Zones that carry an entity's records (any one satisfies "screen with records"); the rest still need the entity. */
export const RECORD_ZONES: readonly string[] = ["records", "controls", "queue", "gallery"];
const ENTITY_ZONES: readonly string[] = [...RECORD_ZONES, "facets", "inspector", "stage"];
/** "Perguntas e Respostas" satisfies both halves an inline list may have split; otherwise names must match. */
const screenNameMatches = (label: string, name: string) => { const l = stemName(label), n = stemName(name); return l === n || plain(label).split(/\s+e\s+/).some((part) => stemName(part) === n); };
/** Owner-declared screens with no screen of that name (or of that native system kind). */
export function missingDeclaredScreens(screens: SemanticContract["screens"], prompt: string): string[] {
  return declaredScreens(prompt).filter((name) => {
    const sys = systemScreenKind(name);
    if (sys && screens.some((s) => sys === "plans" ? s.id === "planos" || s.path === "/planos" : s.kind === sys)) return false;
    return !screens.some((s) => screenNameMatches(s.label, name));
  });
}
export const semanticSchema = z.object({
  version: z.literal(SEMANTIC_VERSION), intent: z.enum(["website", "saas", "application"]),
  screens: z.array(screen).min(1).max(40), questions: z.array(text).max(8),
  business: businessSchema.optional(), // legacy saved contracts remain readable
}).strict();
export const semanticPlanSchema = semanticSchema.extend({
  entities: z.array(z.object({ label, singular: label, view: z.enum(["table", "kanban", "cards", "master_detail", "timeline", "calendar", "pos"]), fields: z.array(field).min(2).max(20) }).strict()).min(1).max(16),
  dashboard: z.array(z.object({ entity: label, kind: z.enum(["by_status", "sum_money", "funnel"]), title: label }).strict()).max(4),
}).strict();
export type SemanticContract = z.infer<typeof semanticSchema>;
export type SemanticPlan = { requirements: Requirements; semantic: SemanticContract; planningRepairs?: string[] };
export type SemanticResult = { ok: true; plan: SemanticPlan } | { ok: false; issues: string[] };

/** Structural repairs only: no new entity, business field, threshold, action or formula. */
const plainWords = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
/** "Projetos de Vídeo" and "Projeto de vídeo" name the same thing: plural endings are spelling, not meaning. */
const stemName = (v: string) => plainWords(v).map((w) => w.length > 3 ? w.replace(/(?:oes|aes)$/, "ao").replace(/([aeiou])is$/, "$1l").replace(/s$/, "") : w).join(" ");
const slugOf = (v: string) => plainWords(v).join("_");
export function repairSemanticDraft(raw: z.infer<typeof semanticPlanSchema>, prompt: string): { raw: z.infer<typeof semanticPlanSchema>; repairs: string[] } {
  const draft = structuredClone(raw), repairs: string[] = [];
  // Plans/prices are the native public pricing page, never a records table (normalizeAiEntities drops them):
  // screens bound to such an entity become that page and their references follow it, instead of failing.
  // An undeclared entity made of look-and-feel words ("Marca: Tema, Fundo, Tipografia") is the visual
  // identity the native palette applies, never a table; its screens fold into the home screen.
  const declared = new Set(declaredEntities(prompt).map((e) => stemName(e.label)));
  const VISUAL = new Set(["tema", "fundo", "cor", "cores", "paleta", "tipografia", "fonte", "fontes", "cards", "botoes", "destaques", "bordas", "identidade", "visual", "estilo"]);
  const visualNames = new Set(draft.entities.filter((e) => declared.size > 0 && !declared.has(stemName(e.label)) && e.fields.filter((f) => plainWords(f.label).some((w) => VISUAL.has(w))).length * 2 >= e.fields.length).map((e) => e.label));
  const planNames = new Set(draft.entities.filter((e) => isPlansLabel(e.label) && !excludes(prompt, "plans")).map((e) => e.label));
  const gone = new Set([...planNames, ...visualNames]);
  if (gone.size && draft.entities.length > gone.size) {
    const bound = draft.screens.filter((s) => !!s.entity && planNames.has(s.entity));
    const looks = draft.screens.filter((s) => !!s.entity && visualNames.has(s.entity));
    const page = draft.screens.find((s) => !bound.includes(s) && (s.id === "planos" || s.path === "/planos")) ?? bound[0];
    const home = draft.screens.find((s) => !s.entity && s.kind === "presentation") ?? draft.screens.find((s) => s.kind === "auth") ?? draft.screens.find((s) => !s.entity || !gone.has(s.entity));
    const remap = new Map([...bound.filter((s) => s !== page).map((s) => [s.id, page?.id ?? ""] as const), ...looks.map((s) => [s.id, home?.id ?? ""] as const)]);
    draft.entities = draft.entities.filter((e) => !gone.has(e.label));
    draft.dashboard = draft.dashboard.filter((d) => !gone.has(d.entity));
    draft.screens = draft.screens.filter((s) => !remap.has(s.id));
    if (page && bound.includes(page)) Object.assign(page, { path: "/planos", kind: "presentation", access: "public", entity: null, fields: [], actions: [], composition: null });
    for (const s of draft.screens) for (const a of s.actions) if (a.kind === "navigate" && remap.has(a.target)) a.target = remap.get(a.target) ?? a.target;
    if (draft.business) {
      const b = draft.business;
      b.relations = b.relations.filter((r) => !gone.has(r.from.entity) && !gone.has(r.to));
      b.checklists = b.checklists.filter((c) => !gone.has(c.entity));
      b.attachments = b.attachments.filter((a) => !gone.has(a.entity));
      b.rules = b.rules.filter((r) => !gone.has(r.entity));
      if (b.guards) b.guards = b.guards.filter((g) => !gone.has(g.entity));
      const caps = new Set([...b.relations, ...b.checklists, ...b.attachments, ...b.rules, ...(b.effects ?? []), ...(b.guards ?? [])].map((x) => x.id));
      for (const r of b.requirements) {
        r.fields = r.fields.filter((f) => !gone.has(f.entity));
        r.screens = [...new Set(r.screens.map((id) => remap.get(id) ?? id))];
        r.capabilities = r.capabilities.filter((id) => caps.has(id));
      }
    }
    repairs.push(visualNames.size ? "visual_identity_native" : "plans_native_page");
  }
  // Existing compiler already derives forms. Materialize only explicit, unambiguous
  // form_/detail_ references to a declared list; arbitrary missing destinations still fail.
  const targets = new Set(draft.screens.flatMap((s) => s.actions.filter((a) => a.kind === "navigate").map((a) => a.target)).filter((t): t is string => t !== null));
  for (const target of targets) {
    if (draft.screens.some((s) => s.id === target) || draft.screens.length >= 24) continue;
    const match = /^(form|detail)_(.+)$/.exec(target);
    if (!match) continue;
    const list = draft.screens.find((s) => s.id === `list_${match[2]}` && s.kind === "list" && s.entity);
    const e = draft.entities.find((e) => e.label === list?.entity);
    if (!list || !e) continue;
    const kind = match[1] === "form" ? "form" : "detail";
    const path = `${list.path === "/" ? "" : list.path}/${kind === "form" ? "novo" : "ficha"}`;
    if (path.length > 160 || draft.screens.some((s) => s.path === path)) continue;
    draft.screens.push({ id: target, path, label: `${kind === "form" ? "Cadastrar" : "Ficha"} ${e.singular}`.slice(0, 80), purpose: e.label,
      kind, access: "authenticated", entity: e.label, fields: e.fields.map((f) => f.label), blocks: [], actions: [],
      composition: { version: "nexora.composition.v1", topology: `${kind === "form" ? "Cadastro" : "Inspeção"} de ${e.label}`, density: "comfortable", zones: [
        { id: "root", parent: null, layout: "flow", columns: 1, span: 1, content: "container" },
        { id: "fields", parent: "root", layout: "flow", columns: 1, span: 1, content: "records" },
      ], metrics: [], facets: [], inspector: null },
    });
    repairs.push("referenced_entity_screen");
  }
  for (const s of draft.screens) {
    for (const b of s.blocks) {
      if (b.source !== "user_prompt") continue;
      const at = prompt.toLocaleLowerCase("pt-BR").indexOf(b.text.toLocaleLowerCase("pt-BR"));
      if (at < 0) continue; // unverifiable copy is removed below, never invented
      const literal = prompt.slice(at, at + b.text.length);
      if (b.text !== literal || !b.evidence || !prompt.includes(b.evidence) || !b.evidence.includes(literal)) {
        b.text = literal; b.evidence = literal; repairs.push("literal_copy_reference");
      }
    }
    // Copy the owner did not write is dropped (the core derives the presentation), never certified.
    const proven = s.blocks.filter((b) => b.source === "user_prompt" ? !!b.evidence && prompt.includes(b.evidence) && b.evidence.includes(b.text) : s.access !== "public");
    if (proven.length !== s.blocks.length) { s.blocks = proven; repairs.push("unproven_copy_removed"); }
    for (const b of s.blocks) if (b.source === "inferred" && b.evidence !== null) { b.evidence = null; repairs.push("unproven_copy_removed"); }
    if (new Set(s.fields).size !== s.fields.length) { s.fields = [...new Set(s.fields)]; repairs.push("duplicate_reference"); }
    const c = s.composition;
    if (!c) continue;
    // Wrap only a single leaf root. Ambiguous roots, non-container parents and cycles still fail.
    const leafRoots = c.zones.filter((z) => z.parent === null);
    const leaf = leafRoots[0];
    if (leafRoots.length === 1 && leaf && leaf.content !== "container" && !c.zones.some((z) => z.parent === leaf.id) && c.zones.length < 24) {
      let index = 0, rootId = "repair_root";
      while (c.zones.some((z) => z.id === rootId)) rootId = `repair_root_${++index}`;
      leaf.parent = rootId;
      c.zones.unshift({ id: rootId, parent: null, layout: "flow", columns: leaf.span, span: leaf.span, content: "container" });
      repairs.push("root_container_wrapper");
    }
    // Repeated references are the same intent written twice, never two features.
    const facets = c.facets.filter((f, i) => c.facets.findIndex((x) => x.field === f.field) === i).map((f) => ({ ...f, values: [...new Set(f.values)] }));
    const metrics = c.metrics.filter((m, i) => c.metrics.findIndex((x) => x.id === m.id) === i);
    if (JSON.stringify(facets) !== JSON.stringify(c.facets) || metrics.length !== c.metrics.length) { c.facets = facets; c.metrics = metrics; repairs.push("duplicate_reference"); }
    if (c.inspector && new Set(c.inspector.fields).size !== c.inspector.fields.length) { c.inspector.fields = [...new Set(c.inspector.fields)]; repairs.push("duplicate_reference"); }
    // count(*) has no operand: a field named next to "count" adds nothing to the aggregate.
    for (const m of c.metrics) for (const op of [m.numerator, m.denominator]) if (op?.operation === "count" && op.field !== null) { op.field = null; repairs.push("count_without_field"); }
    // A screen without its own records (a global dashboard) keeps only metrics: lists, filters and records
    // sheets need one entity, so they are dropped here instead of rejecting the whole reading.
    if (!s.entity) {
      const before = c.zones.length;
      c.zones = c.zones.filter((z) => !ENTITY_ZONES.includes(z.content));
      if (c.facets.length || c.inspector || before !== c.zones.length) { c.facets = []; c.inspector = null; repairs.push("global_screen_without_records"); }
    }
    // A title naming exactly one real status option ("assinantes ativos") cannot total every record.
    for (const m of c.metrics) {
      const source = draft.entities.find((e) => e.label === m.entity);
      if (!source || m.numerator.where) continue;
      const words = plainWords(m.title);
      const hits = source.fields.flatMap((f) => (f.options ?? []).filter((o) => { const w = plainWords(o); return w.length === 1 && (w[0]?.length ?? 0) >= 4 && words.some((t) => t === w[0] || t === `${w[0]}s`); }).map((value) => ({ field: f.label, value })));
      if (hits.length === 1 && hits[0]) { m.numerator.where = hits[0]; repairs.push("metric_scope_from_title"); }
    }
    const roots = c.zones.filter((z) => z.parent === null && z.content === "container");
    const root = roots[0];
    if (roots.length !== 1 || !root) continue;
    for (const content of ["metrics", "facets", "inspector"] as const) {
      const hasData = content === "metrics" ? c.metrics.length > 0 : content === "facets" ? c.facets.length > 0 : c.inspector !== null;
      if (hasData && !c.zones.some((z) => z.content === content) && c.zones.length < 24) {
        let id = `bind_${content}`;
        while (c.zones.some((z) => z.id === id)) id += "_a";
        if (id.length > 40) continue;
        c.zones.push({ id, parent: root.id, layout: "flow", columns: 1, span: 1, content });
        repairs.push("missing_data_zone");
      }
      if (!hasData) {
        const before = c.zones.length;
        c.zones = c.zones.filter((z) => z.content !== content || c.zones.some((child) => child.parent === z.id));
        if (before !== c.zones.length) repairs.push("empty_data_zone");
      }
    }
  }
  // A queue groups by stage: without a status field with options it is the same records, shown as records.
  for (const s of draft.screens) {
    const e = draft.entities.find((x) => x.label === s.entity);
    if (!s.composition || e?.fields.some((f) => f.type === "status" && f.options?.length)) continue;
    for (const z of s.composition.zones) if (z.content === "queue") { z.content = "records"; repairs.push("queue_without_stages"); }
  }
  // Prompt sovereignty: a declared screen the reading named another way keeps the owner's exact name
  // when exactly one non-system screen is that name with or without extra words (label only; id/path stay).
  const sem = draft.screens as SemanticContract["screens"];
  for (const name of missingDeclaredScreens(sem, prompt)) {
    const words = plainWords(stemName(name));
    const taken = (s: SemanticContract["screens"][number]) => declaredScreens(prompt).some((d) => screenNameMatches(s.label, d));
    const candidates = draft.screens.filter((s) => !["auth", "presentation"].includes(s.kind) && !taken(s) && (() => {
      const l = plainWords(stemName(s.label));
      return words.length > 0 && l.length > 0 && (words.every((w) => l.includes(w)) || l.every((w) => words.includes(w)));
    })());
    const only = candidates[0];
    if (candidates.length === 1 && only && name.length <= 80) { only.label = name; repairs.push("declared_screen_label"); }
  }
  // A view the owner wrote for one entity ("em lista com ficha", "em formato de quadro") is applied, not debated.
  for (const expected of declaredEntities(prompt)) {
    const e = draft.entities.find((x) => x.label === expected.label || plainWords(x.label).join("_") === expected.slug);
    if (e && expected.view && e.view !== expected.view) { e.view = expected.view; repairs.push("explicit_view"); }
  }
  // A metric with no source the core can compute (status counts without a status field, repeats) is
  // dropped before comparison; totals the owner literally asked for are re-added right below.
  const computable = normalizeAiEntities(draft.entities, prompt, draft.dashboard);
  if (computable) {
    const taken = new Set<string>();
    const dash = draft.dashboard.filter((d) => {
      const en = computable.entities.find((e) => e.label === d.entity || e.slug === slugOf(d.entity));
      const key = `${en?.slug}:${d.kind}`;
      if (!en || taken.has(key) || !computable.dash?.some((x) => x.entity === en.slug && x.kind === d.kind)) return false;
      taken.add(key); return true;
    });
    if (dash.length !== draft.dashboard.length) { draft.dashboard = dash; repairs.push("metric_without_source"); }
  }
  // Totals the owner literally asked for ("Soma do valor dos fretes") are part of the reading, not a choice.
  const draftReq = normalizeAiEntities(draft.entities, prompt, draft.dashboard);
  for (const d of draftReq ? requestedDashboard(prompt, draftReq.entities) : []) {
    const e = draftReq?.entities.find((x) => x.slug === d.entity);
    if (!e || draft.dashboard.length >= 4 || draftReq?.dash?.some((x) => x.entity === d.entity && x.kind === d.kind)) continue;
    draft.dashboard.push({ entity: e.label, kind: d.kind, title: d.title }); repairs.push("requested_total");
  }
  if (draft.business) {
    const b = draft.business;
    // Evidence copied with other capitalisation is re-anchored to the owner's exact text.
    const literal = (v: string | null) => {
      if (!v || prompt.includes(v)) return v;
      // Line breaks the reader turned into spaces ("Identidade Visual: Tema…") are the same literal text.
      const spaced = new RegExp(v.trim().split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+"), "i").exec(prompt);
      if (spaced) { repairs.push("evidence_case"); return spaced[0]; }
      const at = prompt.toLocaleLowerCase("pt-BR").indexOf(v.toLocaleLowerCase("pt-BR"));
      if (at < 0) return v;
      repairs.push("evidence_case"); return prompt.slice(at, at + v.length);
    };
    for (const r of b.requirements) r.evidence = literal(r.evidence) ?? r.evidence;
    for (const r of b.rules) r.right.evidence = literal(r.right.evidence);
    // References written as labels/paths or another spelling point to the real IDs; unknown ones are dropped.
    const key = (v: string) => plainWords(v).join("_");
    const screenIds = new Set(draft.screens.map((x) => x.id));
    const capIds = new Set([...b.relations, ...b.checklists, ...b.attachments, ...b.rules, ...(b.effects ?? []), ...(b.guards ?? [])].map((x) => x.id));
    const entityOf = (name: string) => draft.entities.find((e) => [e.label, e.singular].some((n) => key(n) === key(name)));
    for (const r of b.requirements) {
      const screens = r.screens.map((id) => screenIds.has(id) ? id : draft.screens.find((x) => [x.id, x.path.slice(1), x.label, ...(x.entity ? [x.entity] : [])].some((n) => n && key(n) === key(id)))?.id ?? null);
      const fields = r.fields.map((f) => {
        const e = draft.entities.find((x) => x.label === f.entity) ?? entityOf(f.entity);
        const field = e?.fields.find((x) => x.label === f.field) ?? e?.fields.find((x) => key(x.label) === key(f.field));
        return e && field ? { entity: e.label, field: field.label } : null;
      });
      const next = { screens: [...new Set(screens.filter((x): x is string => !!x))], fields: fields.filter((x): x is { entity: string; field: string } => !!x), capabilities: r.capabilities.filter((id) => capIds.has(id)) };
      if (JSON.stringify(next) !== JSON.stringify({ screens: r.screens, fields: r.fields, capabilities: r.capabilities })) { Object.assign(r, next); repairs.push("requirement_reference"); }
      // A specified requirement left without references keeps the screen of the entity its own text names.
      if (r.status === "specified" && !r.screens.length && !r.fields.length && !r.capabilities.length) {
        const words = plainWords(r.evidence);
        const named = draft.entities.filter((e) => [e.label, e.singular].some((n) => { const w = plainWords(n); return w.length > 0 && w.every((x) => words.includes(x)); }));
        const target = named.length === 1 ? draft.screens.find((x) => x.entity === named[0]?.label && x.kind === "list") : undefined;
        if (target) { r.screens = [target.id]; repairs.push("requirement_reference"); }
      }
    }
    // A checklist naming its parent instead of the link ID uses the only link from its items.
    for (const c of b.checklists) {
      if (b.relations.some((r) => r.id === c.parentRelation)) continue;
      const own = b.relations.filter((r) => r.from.entity === c.entity);
      const parent = entityOf(c.parentRelation);
      const match = own.filter((r) => !parent || r.to === parent.label);
      if (match.length === 1 && match[0]) { c.parentRelation = match[0].id; repairs.push("checklist_parent_relation"); }
    }
    // A checklist must hang from its own items→parent link. When the items entity names exactly one
    // other entity in a text field, declare that link instead of rejecting the whole reading.
    const plainName = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    for (const c of draft.business.checklists) {
      const state = draft.entities.find((e) => e.label === c.entity)?.fields.find((f) => f.label === c.checkedField);
      const same = (state?.options ?? []).filter((o) => o.toLocaleLowerCase("pt-BR") === c.checkedValue.toLocaleLowerCase("pt-BR"));
      if (same.length === 1 && same[0] && same[0] !== c.checkedValue) { c.checkedValue = same[0]; repairs.push("checklist_value_case"); }
      const current = draft.business.relations.find((r) => r.id === c.parentRelation);
      const items = draft.entities.find((e) => e.label === c.entity);
      if (!items || current?.from.entity === c.entity) continue;
      const texts = items.fields.filter((f) => f.type === "text" && f.label !== c.itemField);
      const named = texts.flatMap((f) => {
        const parent = draft.entities.find((e) => e !== items && [e.label, e.singular].some((n) => plainName(n) === plainName(f.label) || stemName(n) === stemName(f.label)));
        return parent ? [{ field: f.label, to: parent.label }] : [];
      });
      // Otherwise the mistaken link still names the owner: its origin entity, through the only free text field.
      const owner = current && current.from.entity !== c.entity ? draft.entities.find((e) => e.label === current.from.entity) : undefined;
      const candidates = named.length ? named : owner && texts.length === 1 && texts[0] ? [{ field: texts[0].label, to: owner.label }] : [];
      const only = candidates[0];
      if (candidates.length !== 1 || !only) continue; // ambiguous parent stays rejected
      const existing = draft.business.relations.find((r) => r.from.entity === c.entity && r.from.field === only.field);
      if (existing && existing.to !== only.to) continue;
      let relationId = existing?.id ?? `${c.id}_pai`.slice(0, 40);
      if (!existing) {
        if (draft.business.relations.length >= 24 || [...draft.business.relations, ...draft.business.checklists, ...draft.business.attachments, ...draft.business.rules].some((x) => x.id === relationId)) continue;
        draft.business.relations.push({ id: relationId, from: { entity: c.entity, field: only.field }, to: only.to, cardinality: "many_to_one", onDelete: "restrict" });
      }
      c.parentRelation = relationId; repairs.push("checklist_parent_relation");
    }
    // Priced plan lines ("Creator por R$ 97/mês: …") are read by the native pricing page itself: an
    // uncited one is cited by that page, never dropped and never turned into a table.
    const pricing = draft.screens.find((x) => x.id === "planos" || x.path === "/planos");
    if (pricing && !excludes(prompt, "plans")) {
      const cited = (v: string) => b.requirements.some((r) => r.evidence.toLocaleLowerCase("pt-BR").replace(/\s+/g, " ").includes(v.toLocaleLowerCase("pt-BR").replace(/\s+/g, " ")));
      for (const line of sourceClauses(prompt)) {
        if (!/R\$\s*\d[^\n]*?(?:\/\s*(?:m[eê]s|ano)|por m[eê]s|mensal|anual)/i.test(line) || !prompt.includes(line) || cited(line) || b.requirements.length >= 48) continue;
        let rid = `plano_${b.requirements.length}`;
        while (b.requirements.some((r) => r.id === rid)) rid += "_a";
        b.requirements.push({ id: rid.slice(0, 40), evidence: line, status: "specified", screens: [pricing.id], fields: [], capabilities: [], question: null });
        repairs.push("pricing_line_native");
      }
    }
    // Colours/theme are applied by the native palette: never a question or an unsupported item.
    for (const r of draft.business.requirements) {
      const words = plainWords(r.evidence);
      const visual = words.some((w) => ["cor", "cores", "paleta", "tipografia"].includes(w)) || /\b(?:tema|modo|visual)\s+(?:claro|escuro)\b|identidade visual/i.test(r.evidence);
      if (r.status === "specified" || !visual || r.capabilities.length || draft.entities.some((e) => plainWords(e.label).every((w) => words.includes(w)))) continue;
      const home = draft.screens.find((x) => x.kind === "presentation") ?? draft.screens.find((x) => x.kind === "auth") ?? draft.screens[0];
      if (!home) continue;
      draft.questions = draft.questions.filter((q) => q !== r.question);
      r.status = "specified"; r.question = null;
      if (!r.screens.length) r.screens = [home.id];
      repairs.push("visual_requirement_native");
    }
    for (const r of draft.business.requirements) for (const relation of draft.business.relations) {
      if (r.fields.some((f) => f.entity === relation.from.entity && f.field === relation.from.field) && !r.capabilities.includes(relation.id) && r.capabilities.length < 16) {
        r.capabilities.push(relation.id); repairs.push("relation_field_reference");
      }
    }
    // A free question with every requirement specified contradicts the reading itself (often about a link
    // the repairs above already resolved); real missing information is a needs_input requirement.
    const anchored = new Set(b.requirements.filter((r) => r.status !== "specified").flatMap((r) => r.question ? [r.question] : []));
    if (draft.questions.some((q) => !anchored.has(q))) { draft.questions = draft.questions.filter((q) => anchored.has(q)); repairs.push("unanchored_question"); }
    // A declared capability nobody cited belongs to the requirement about its own entity.
    const used = new Set(b.requirements.flatMap((r) => r.capabilities));
    for (const c of b.checklists) if (used.has(c.id)) used.add(c.parentRelation);
    const owners: Array<{ id: string; entity: string }> = [
      ...b.relations.map((r) => ({ id: r.id, entity: r.from.entity })), ...b.checklists.map((c) => ({ id: c.id, entity: c.entity })),
      ...b.attachments.map((a) => ({ id: a.id, entity: a.entity })), ...b.rules.map((r) => ({ id: r.id, entity: r.entity })),
    ];
    for (const cap of owners) {
      if (used.has(cap.id)) continue;
      const e = draft.entities.find((x) => x.label === cap.entity);
      const screen = e ? draft.screens.find((x) => x.entity === e.label)?.id : undefined;
      const names = e ? [e.label, e.singular].map(plainWords).filter((w) => w.length) : [];
      const open = b.requirements.filter((r) => r.status === "specified" && r.capabilities.length < 16);
      const target = open.find((r) => r.fields.some((f) => f.entity === cap.entity)) ?? open.find((r) => !!screen && r.screens.includes(screen))
        ?? open.find((r) => { const w = plainWords(r.evidence); return names.some((n) => n.every((x) => w.includes(x))); });
      if (!target) continue;
      target.capabilities.push(cap.id); used.add(cap.id); repairs.push("capability_requirement");
    }
    // Preserve omitted literal clauses as explicit limitations, NEVER as specified functionality.
    // Adjacent spans share a warning only within the existing evidence/requirement limits.
    const spans: Array<{ start: number; end: number; validation: boolean }> = [];
    let cursor = 0;
    for (const clause of uncoveredSourceClauses(b, prompt)) {
      const start = prompt.indexOf(clause, cursor);
      if (start < 0 || clause.length > 1200) continue; // final validation still rejects uncovered text
      const end = start + clause.length, validation = isValidationEvidence(prompt, clause);
      const previous = spans[spans.length - 1];
      if (previous && previous.validation === validation && end - previous.start <= 1200) previous.end = end;
      else spans.push({ start, end, validation });
      cursor = end;
    }
    for (const span of spans) {
      if (b.requirements.length >= 48) break;
      let index = b.requirements.length, rid = `residual_${index}`;
      while (b.requirements.some((r) => r.id === rid)) rid = `residual_${++index}`;
      b.requirements.push({ id: rid, evidence: prompt.slice(span.start, span.end), status: "unsupported", screens: [], fields: [], capabilities: [],
        question: span.validation ? "Este trecho pede testes de validação. A criação não executa nem certifica esses testes automaticamente."
          : "Este trecho do pedido foi preservado, mas não recebeu especificação validada. Sua funcionalidade não está garantida nesta entrega." });
      repairs.push("unmapped_requirement_warning");
    }
  }
  // The public presentation is native to every SaaS unless the owner forbade it: a reading that omitted it
  // receives the same screen the native plan creates (owner texts only), never a product without its page.
  if (!excludes(prompt, "presentation") && draft.screens.length < 40 && !draft.screens.some((s) => (s.kind === "presentation" && s.id !== "planos" && s.path !== "/planos") || s.id === "sobre" || s.path === "/")) {
    const copy = presentationCopy(prompt), purpose = productPurpose(prompt);
    draft.screens.unshift({ id: "sobre", path: "/", label: "Apresentação", purpose: "Apresentação", kind: "presentation", access: "public", entity: null, fields: [],
      blocks: [...copy, ...(purpose && !copy.some((b) => b.kind === "paragraph") ? [{ kind: "paragraph" as const, text: purpose, source: "user_prompt" as const, evidence: purpose }] : [])], actions: [], composition: null });
    repairs.push("presentation_native");
  }
  return { raw: draft, repairs: [...new Set(repairs)] };
}

/** Reject broken references, executable payloads and unproven public content before persistence. */
export function validateSemantic(semantic: SemanticContract, req: Requirements, prompt: string): string[] {
  const issues: string[] = [];
  if (semantic.business) issues.push(...validateBusiness(semantic.business, req, semantic.screens, prompt), ...validateEffects(semantic.business, req, prompt), ...validateGuards(semantic.business, req, prompt));
  const ids = new Set<string>(), paths = new Set<string>();
  const findEntity = (name: string | null) => req.entities.find((e) => e.slug === name || e.label === name);
  for (const s of semantic.screens) {
    if (s.kind === "presentation" && s.id !== "planos" && excludes(prompt, "presentation")) issues.push(`Apresentação proibida: ${s.id}`);
    if ((s.id === "planos" || s.path === "/planos") && excludes(prompt, "plans")) issues.push(`Planos proibidos: ${s.id}`);
    if (ids.has(s.id) || paths.has(s.path)) issues.push(`Tela/rota repetida: ${s.id}`);
    ids.add(s.id); paths.add(s.path);
    const entity = findEntity(s.entity);
    if (s.entity && !entity) issues.push(`Entidade inexistente: ${s.entity}`);
    if (["list", "form", "detail"].includes(s.kind) && !entity) issues.push(`Tela sem entidade: ${s.id}`);
    if (entity && s.access !== "authenticated") issues.push(`Dados de cadastro exigem acesso autenticado: ${s.id}`);
    if (s.kind === "dashboard" && s.access !== "authenticated") issues.push(`Painel exige acesso autenticado: ${s.id}`);
    if (new Set(s.fields).size !== s.fields.length) issues.push(`Campos repetidos: ${s.id}`);
    for (const f of s.fields) if (!entity?.fields.some((v) => v.name === f || v.label === f)) issues.push(`Campo inexistente: ${s.id}.${f}`);
    const c = s.composition;
    if (semantic.business && (["list", "form", "detail", "dashboard"].includes(s.kind) || s.entity) && !c) issues.push(`Composição operacional ausente: ${s.id}`);
    if (c) {
      const zones = new Map(c.zones.map((z) => [z.id, z]));
      if (zones.size !== c.zones.length || c.zones.filter((z) => z.parent === null).length !== 1) issues.push(`Árvore de composição inválida: ${s.id}`);
      if (c.zones.some((z) => z.parent === null && z.content !== "container")) issues.push(`Raiz não é container: ${s.id}`);
      if (semantic.business) {
        if (s.entity && !c.zones.some((z) => RECORD_ZONES.includes(z.content))) issues.push(`Composição sem registros: ${s.id}`);
        if (c.metrics.length && !c.zones.some((z) => z.content === "metrics") || c.facets.length && !c.zones.some((z) => z.content === "facets") || c.inspector && !c.zones.some((z) => z.content === "inspector")) issues.push(`Dados sem zona: ${s.id}`);
      }
      for (const zone of c.zones) {
        const visited = new Set([zone.id]);
        let parent = zone.parent;
        while (parent !== null) {
          const node = zones.get(parent);
          if (!node || visited.has(parent) || node.content !== "container") { issues.push(`Zona órfã/cíclica: ${s.id}.${zone.id}`); break; }
          visited.add(parent); parent = node.parent;
        }
        const container = zone.parent ? zones.get(zone.parent) : null;
        if (container && zone.span > container.columns) issues.push(`Zona excede colunas: ${s.id}.${zone.id}`);
        if (ENTITY_ZONES.includes(zone.content) && !entity) issues.push(`Zona sem entidade: ${s.id}.${zone.id}`);
        if (zone.content === "queue" && entity && !entity.fields.some((f) => f.type === "status" && f.options?.length)) issues.push(`Fila sem etapas: ${s.id}.${zone.id}`);
        if (zone.content === "metrics" && !c.metrics.length) issues.push(`Zona sem indicadores: ${s.id}.${zone.id}`);
        if (zone.content === "facets" && !c.facets.length) issues.push(`Zona sem filtros: ${s.id}.${zone.id}`);
        if (zone.content === "inspector" && !c.inspector) issues.push(`Zona sem ficha: ${s.id}.${zone.id}`);
      }
      if (new Set(c.metrics.map((m) => m.id)).size !== c.metrics.length) issues.push(`Indicadores repetidos: ${s.id}`);
      if (new Set(c.facets.map((f) => f.field)).size !== c.facets.length) issues.push(`Filtros repetidos: ${s.id}`);
      if (s.access !== "authenticated" && (c.metrics.length || c.facets.length || c.inspector || c.zones.some((z) => z.content !== "container"))) issues.push(`Composição de dados exige autenticação: ${s.id}`);
      for (const metric of c.metrics) {
        const source = findEntity(metric.entity);
        if (!source) issues.push(`Indicador sem entidade: ${s.id}.${metric.id}`);
        for (const operand of [metric.numerator, ...(metric.denominator ? [metric.denominator] : [])]) {
          const value = source?.fields.find((f) => f.name === operand.field || f.label === operand.field);
          if (operand.operation === "count" ? operand.field !== null : !value || !["number", "money", "calc"].includes(value.type)) issues.push(`Operando inválido: ${s.id}.${metric.id}`);
          const scope = operand.where;
          if (scope && !source?.fields.find((f) => f.name === scope.field || f.label === scope.field)?.options?.includes(scope.value)) issues.push(`Operando inválido: ${s.id}.${metric.id}`);
        }
      }
      for (const facet of c.facets) {
        const f = entity?.fields.find((f) => f.name === facet.field || f.label === facet.field);
        if (!f?.options?.length || new Set(facet.values).size !== facet.values.length || facet.values.some((v) => !f.options?.includes(v))) issues.push(`Filtro sem opções reais: ${s.id}.${facet.field}`);
      }
      if (c.inspector) {
        if (new Set(c.inspector.fields).size !== c.inspector.fields.length) issues.push(`Ficha com campos repetidos: ${s.id}`);
        for (const f of c.inspector.fields) if (!entity?.fields.some((v) => v.name === f || v.label === f)) issues.push(`Ficha com campo inexistente: ${s.id}.${f}`);
      }
    }
    for (const b of s.blocks) {
      if (b.source === "user_prompt" && (!b.evidence || !prompt.includes(b.evidence) || !b.evidence.includes(b.text))) issues.push(`Conteúdo sem evidência literal: ${s.id}`);
      // Inferred labels/purpose may guide the compiler; invented public copy must not become a fact.
      if (b.source === "inferred" && (s.access === "public" || b.evidence !== null)) issues.push(`Conteúdo público não comprovado: ${s.id}`);
    }
  }
  for (const s of semantic.screens) for (const a of s.actions) {
    if (a.kind === "navigate") {
      if (!a.target || !ids.has(a.target)) issues.push(`Destino inexistente: ${s.id}`);
    } else {
      if (!findEntity(s.entity) || s.access !== "authenticated" || a.target !== null) issues.push(`Ação sem cadastro válido: ${s.id}`);
    }
  }
  for (const e of req.entities) if (!semantic.screens.some((s) => s.entity === e.slug || s.entity === e.label)) issues.push(`Cadastro sem tela: ${e.slug}`);
  return issues;
}

export function normalizeSemanticPlan(raw: unknown, prompt: string): SemanticResult {
  const parsed = semanticPlanSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).slice(0, 12) };
  const { entities, dashboard, ...semantic } = parsed.data;
  const req = normalizeAiEntities(entities, prompt, dashboard);
  if (!req) return { ok: false, issues: ["Nenhum cadastro válido."] };
  // Normalization must not silently drop a field/entity/metric requested in the manifest.
  const issues = validateSemantic(semantic, req, prompt);
  // Reject lossy normalization rather than certifying a modified AI response.
  for (const e of entities) {
    const actual = req.entities.find((n) => n.label === e.label);
    if (!actual || actual.singular !== e.singular || actual.view !== e.view || e.fields.some((f) => {
      const a = actual.fields.find((v) => v.label === f.label);
      return !a || a.type !== f.type || a.required !== f.required || JSON.stringify(a.options ?? null) !== JSON.stringify(f.options ?? null);
    })) issues.push("Normalização alteraria o contrato");
  }
  if (semantic.intent !== "saas") issues.push("O planejador SaaS não pode mudar a intenção do projeto.");
  for (const name of missingDeclaredScreens(semantic.screens, prompt)) issues.push(`Tela declarada ausente: ${name}`);
  for (const expected of declaredEntities(prompt)) {
    const actual = req.entities.find((e) => e.label === expected.label || e.slug === expected.slug);
    // Same storage family (short/long text, date/date-time, number/money) is one field written two ways, not a change.
    const family = (t: string) => t === "longtext" ? "text" : t === "datetime" ? "date" : t === "money" ? "number" : t;
    for (const f of expected.fields) if (!actual?.fields.some((a) => a.name === f.name && (f.type === "text" || family(a.type) === family(f.type)))) issues.push(`Campo explícito ausente/alterado: ${expected.label}.${f.label}`);
    for (const f of expected.fields.filter((f) => f.options?.length)) {
      const got = actual?.fields.find((a) => a.name === f.name)?.options ?? [];
      // "Status: A, B, Valor": a trailing option that the AI kept as a real field of the entity is a field, not a stage.
      const tail = (f.options ?? []).slice(got.length);
      const same = JSON.stringify(got) === JSON.stringify((f.options ?? []).slice(0, got.length)) && got.length >= 2 && tail.every((o) => actual?.fields.some((a) => plainWords(a.label).join(" ") === plainWords(o).join(" ")));
      if (!same) issues.push(`Etapas explícitas alteradas: ${expected.label}.${f.label}`);
    }
    if (expected.view && actual?.view !== expected.view) issues.push(`Composição explícita alterada: ${expected.label}`);
  }
  for (const d of requestedDashboard(prompt, req.entities)) if (!req.dash?.some((x) => x.entity === d.entity && x.kind === d.kind)) issues.push(`Indicador solicitado ausente: ${d.entity}`);
  if (req.entities.length !== entities.length || req.dash?.length !== dashboard.length || entities.some((e) => req.entities.find((n) => n.label === e.label)?.fields.filter((f) => f.type !== "calc").length !== e.fields.length)) issues.push("Entidades, campos ou métricas inválidos.");
  issues.push(...guardRequirements(req).issues.map((i) => `${i.where}: ${i.fix}`));
  return issues.length ? { ok: false, issues: issues.slice(0, 12) } : { ok: true, plan: { requirements: req, semantic } };
}

/** Existing deterministic reader remains the fallback; no generated copy or extra model call. */
export function nativeSemanticPlan(req: Requirements, prompt = ""): SemanticPlan {
  return { requirements: req, semantic: {
    version: SEMANTIC_VERSION, intent: "saas", questions: [],
    screens: nativeScreens(req.routes.map((r): SemanticContract["screens"][number] => {
      const entity = req.entities.find((e) => r.view === `ent_${e.slug}`);
      return { id: r.view, path: r.path, label: r.label, purpose: r.label,
        kind: entity ? "list" : r.view === "painel" ? "dashboard" : r.view === "conta" ? "auth" : "presentation",
        access: entity || r.view === "painel" || r.auth ? "authenticated" : "public",
        entity: entity?.slug ?? null, fields: entity?.fields.map((f) => f.name) ?? [], blocks: r.view === "sobre" ? (() => {
          const text = productPurpose(prompt);
          const copy = presentationCopy(prompt);
          return [...copy, ...(text && !copy.some((b) => b.kind === "paragraph") ? [{ kind: "paragraph" as const, text, source: "user_prompt" as const, evidence: text }] : [])];
        })() : [], actions: [],
      };
    }), req, prompt),
  } };
}