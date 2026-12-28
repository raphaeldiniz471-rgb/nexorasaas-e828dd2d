/** Native business reading: deterministic, literal evidence only, no AI. Invented thresholds/checklists are never produced. */
import { MAX_ENTITIES, MAX_FIELDS, type Entity, type Requirements } from "../structure";
import { systemScreenKind } from "./prompt-rules";
import { planningHold, sourceClauses, type BusinessContract, type PlanningHold } from "./business-contract";
import { withEffects } from "./business-effects";
import { withGuards } from "./business-guards";
import { isValidationEvidence } from "./prompt-layers";
import { missingDeclaredScreens, validateSemantic, type SemanticContract, type SemanticPlan } from "./semantic-contract";

type Screen = SemanticContract["screens"][number];
type Composition = NonNullable<Screen["composition"]>;
const words = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const stem = (w: string) => w.length > 3 ? w.replace(/(?:oes|aes)$/, "ao").replace(/([aeiou])is$/, "$1l").replace(/([rz])es$/, "$1").replace(/s$/, "") : w;
const stems = (v: string) => words(v).map(stem);
const STOP = new Set(["de", "da", "do", "das", "dos", "e", "a", "o", "em", "para", "com"]);
const core = (v: string) => stems(v).filter((w) => !STOP.has(w));
const key = (v: string) => (`k_${words(v).join("_")}`).slice(0, 40).replace(/_+$/, "");
/** "Envie e-mail", "todo dia": automatic sending/scheduling is not installed, so it is reported, never claimed. */
const AUTOMATION = /\b(?:envi(?:e|ar|a)|dispar(?:e|ar|a)|mand(?:e|ar|a))\b[^.]{0,60}\b(?:e-?mail|whats ?app|sms)\b|\b(?:todo|toda|a cada)\s+(?:dia|semana|m[eê]s|hora|manh[aã]|noite)\b/i;

/** Real zones from the entity's own fields: records always; facets only from literal status options. */
export function nativeComposition(e: Entity): Composition {
  const status = e.fields.find((f) => f.type === "status" && (f.options?.length ?? 0) >= 2);
  return { version: "nexora.composition.v1", topology: e.label.slice(0, 80), density: "comfortable",
    zones: [
      { id: "root", parent: null, layout: "flow", columns: 1, span: 1, content: "container" },
      ...(status ? [{ id: "filtros", parent: "root", layout: "flow" as const, columns: 1, span: 1, content: "facets" as const }] : []),
      { id: "registros", parent: "root", layout: "flow", columns: 1, span: 1, content: "records" },
    ],
    metrics: [], facets: status ? [{ field: status.label, values: (status.options ?? []).slice(0, 8) }] : [], inspector: null };
}
function dashboardComposition(req: Requirements): Composition {
  const metrics = req.entities.slice(0, 8).map((e, i) => ({ id: `m${i + 1}`, entity: e.label, title: e.label.slice(0, 80), unit: null, numerator: { operation: "count" as const, field: null }, denominator: null }));
  return { version: "nexora.composition.v1", topology: "Painel", density: "comfortable",
    zones: [{ id: "root", parent: null, layout: "flow", columns: 1, span: 1, content: "container" }, ...(metrics.length ? [{ id: "indicadores", parent: "root", layout: "flow" as const, columns: 1, span: 1, content: "metrics" as const }] : [])],
    metrics, facets: [], inspector: null };
}

/** Qualifiers that only describe the linked record's role ("Tutor responsável", "Pet atendido"); a closed list, never a guess. */
const ROLE = new Set(["responsavel", "atendido", "atendida", "vinculado", "vinculada", "interessado", "interessada", "relacionado", "relacionada", "associado", "associada", "solicitante", "titular", "selecionado", "selecionada", "designado", "designada", "alocado", "alocada", "envolvido", "envolvida", "escolhido", "escolhida"]);
/** Text field naming another entity ("Projeto" → "Projetos de Vídeo") becomes a restricted many-to-one link. */
function nativeRelations(req: Requirements): BusinessContract["relations"] {
  const out: BusinessContract["relations"] = [];
  const names = (o: Entity) => [o.singular, o.label].map((n) => core(n));
  const push = (e: Entity, f: Entity["fields"][number], hits: Entity[]) => {
    const to = hits.length === 1 ? hits[0] : undefined;
    if (!to || out.length >= 24 || out.some((r) => r.from.entity === e.label && r.from.field === f.label)) return;
    out.push({ id: key(`rel ${e.slug} ${f.name}`), from: { entity: e.label, field: f.label }, to: to.label, cardinality: "many_to_one", onDelete: "restrict" });
  };
  const each = (visit: (e: Entity, f: Entity["fields"][number], fs: string, others: Entity[]) => void) => {
    for (const e of req.entities) for (const f of e.fields) if (f.type === "text") visit(e, f, core(f.label).join(" "), req.entities.filter((o) => o !== e));
  };
  // Exact names first: they decide before any looser reading and anchor the cycle check below.
  each((e, f, fs, others) => push(e, f, others.filter((o) => names(o).some((n) => n.join(" ") === fs))));
  each((e, f, fs, others) => {
    const base = core(f.label);
    while (base.length > 1 && ROLE.has(base[base.length - 1] ?? "")) base.pop();
    const bs = base.join(" ");
    const tiers = [
      others.filter((o) => names(o).some((n) => n[0] === fs)),
      ...(bs !== fs ? [others.filter((o) => names(o).some((n) => n.join(" ") === bs)), others.filter((o) => names(o).some((n) => n[0] === bs))] : []),
      // "Inquilino" → "Clientes Compradores e Inquilinos": one of the names joined by "e" in the record's own label.
      others.filter((o) => { const parts = o.label.split(/\s+e\s+/i); return parts.length > 1 && parts.some((part) => core(part).join(" ") === bs); }),
    ];
    const hits = tiers.find((t) => t.length) ?? [];
    // A looser reading never closes a loop with an existing link ("Prontuário" of a patient is a number, not a selector).
    if (hits.length === 1 && out.some((r) => r.from.entity === hits[0]?.label && r.to === e.label)) return;
    push(e, f, hits);
  });
  return out;
}
function nativeAttachments(req: Requirements): BusinessContract["attachments"] {
  return req.entities.flatMap((e) => e.fields.filter((f) => /^(?:fotos?|imagens?|anexos?|arquivos?|documentos?|pdf)\b/i.test(f.label)).slice(0, 1)
    .map((f) => ({ id: key(`anexo ${e.slug}`), entity: e.label, label: f.label, media: /foto|imagem/i.test(f.label) ? "image" as const : "document" as const }))).slice(0, 12);
}

/** Literal source spans: every clause is covered; >48 clauses merge into contiguous literal spans (≤1200 chars). */
function evidenceSpans(prompt: string): string[] {
  const spans: Array<[number, number]> = [];
  let cursor = 0;
  for (const c of sourceClauses(prompt)) {
    const at = prompt.indexOf(c, cursor);
    if (at < 0) continue;
    if (c.length > 1200) { for (const part of c.split(/(?<=[,;:])\s+/)) { const p = prompt.indexOf(part, at); if (p >= 0) spans.push([p, p + Math.min(part.length, 1200)]); } }
    else spans.push([at, at + c.length]);
    cursor = at + c.length;
  }
  const merged: Array<[number, number]> = [];
  const size = Math.ceil(spans.length / 48);
  for (let i = 0; i < spans.length; i += size) {
    const group = spans.slice(i, i + size);
    const first = group[0], last = group[group.length - 1];
    if (!first || !last) continue;
    if (last[1] - first[0] <= 1200) merged.push([first[0], last[1]]); else merged.push(...group);
  }
  return merged.map(([a, b]) => prompt.slice(a, b).trim()).filter(Boolean);
}

export function nativeBusinessContract(req: Requirements, screens: Screen[], prompt: string): BusinessContract {
  const relations = nativeRelations(req), attachments = nativeAttachments(req);
  const caps = [...relations.map((r) => ({ id: r.id, entity: r.from.entity })), ...attachments.map((a) => ({ id: a.id, entity: a.entity }))];
  const fallback = screens.find((s) => s.id === "sobre") ?? screens.find((s) => s.kind === "presentation") ?? screens[0];
  const requirements: BusinessContract["requirements"] = evidenceSpans(prompt).slice(0, 48 - (req.overflow ? 1 + req.overflow.fields.length : 0)).map((evidence, i) => {
    if (isValidationEvidence(prompt, evidence)) return { id: `r${i + 1}`, evidence, status: "unsupported" as const, screens: [], fields: [], capabilities: [], question: "Este trecho pede testes de validação. A criação não executa nem certifica esses testes automaticamente." };
    const ev = new Set(stems(evidence));
    const has = (n: string) => { const c = core(n); return c.length > 0 && c.every((w) => ev.has(w)); };
    const ents = req.entities.filter((e) => has(e.label) || has(e.singular));
    const fields = req.entities.flatMap((e) => e.fields.filter((f) => f.type !== "calc" && (ents.includes(e) || req.entities.length === 1) && has(f.label)).map((f) => ({ entity: e.label, field: f.label }))).slice(0, 24);
    const sc = [...new Set([...ents, ...req.entities.filter((e) => fields.some((f) => f.entity === e.label))].flatMap((e) => screens.filter((s) => s.entity === e.slug || s.entity === e.label).map((s) => s.id)))].slice(0, 24);
    const capabilities = caps.filter((c) => ents.some((e) => e.label === c.entity)).map((c) => c.id).slice(0, 16);
    if (AUTOMATION.test(evidence)) return { id: `r${i + 1}`, evidence, status: "unsupported" as const, screens: [], fields: [], capabilities: [], question: `Envio ou agendamento automático ainda não é executado pela Nexora: "${evidence.slice(0, 400)}"` };
    return { id: `r${i + 1}`, evidence, status: "specified" as const, screens: sc.length || fields.length || capabilities.length ? sc : fallback ? [fallback.id] : [], fields, capabilities, question: null };
  });
  // Every capability must belong to a requirement that cites its entity's screen (or the first specified one).
  const used = new Set(requirements.flatMap((r) => r.capabilities));
  for (const c of caps) if (!used.has(c.id)) {
    const target = requirements.find((r) => r.status === "specified" && r.capabilities.length < 16);
    if (target) { target.capabilities.push(c.id); used.add(c.id); }
  }
  // A listed screen no record of the request can fill is reported, never silently dropped or faked.
  for (const name of missingDeclaredScreens(screens, prompt)) if (requirements.length < 48) requirements.push({ id: `t${requirements.length + 1}`, evidence: name, status: "unsupported", screens: [], fields: [], capabilities: [], question: systemScreenKind(name) === "plans" ? `A tela "${name}" não foi criada: o pedido não lista os planos com seus preços.` : `A tela "${name}" não foi criada: o pedido não diz qual cadastro ela mostra.` });
  // Capacity: what did not fit is named to the owner, never dropped in silence and never a reason to fail.
  const over = req.overflow, note = (evidence: string, question: string) => { if (requirements.length < 48) requirements.push({ id: `t${requirements.length + 1}`, evidence, status: "unsupported", screens: [], fields: [], capabilities: [], question }); };
  if (over?.entities.length) note(over.entities[0] ?? "", `Este sistema comporta ${MAX_ENTITIES} cadastros. Ficaram de fora: ${over.entities.join(", ").slice(0, 400)}. Peça-os em um segundo sistema ou troque por um dos atuais.`);
  for (const f of over?.fields ?? []) note(f.entity, `O cadastro "${f.entity}" comporta ${MAX_FIELDS} campos. Ficaram de fora: ${f.fields.join(", ").slice(0, 400)}.`);
  return withGuards(withEffects({ version: "nexora.business.v1", requirements, relations, checklists: [], attachments, rules: [] }, req, prompt), req, prompt);
}

/** Native gate: a request that names nothing to register asks one plain question instead of delivering an empty system. */
export function nativeHold(plan: SemanticPlan, issues: string[]): PlanningHold | null {
  if (!plan.requirements.entities.length) return { kind: "needs_input", questions: ["O que você quer registrar no sistema? Conte com suas palavras o que precisa guardar e o que cada registro deve ter."], reasons: [] };
  return issues.length ? { kind: "invalid", questions: [], reasons: issues } : planningHold(plan.semantic);
}

/** Native plan ready for the zero-trust gate: compositions + business contract, still checked by validateSemantic/planningHold. */
export function withNativeBusiness(plan: SemanticPlan, prompt: string): SemanticPlan {
  const req = plan.requirements;
  const screens = plan.semantic.screens.map((s) => {
    const e = req.entities.find((x) => x.slug === s.entity || x.label === s.entity);
    return { ...s, composition: e ? s.composition ?? nativeComposition(e) : s.kind === "dashboard" ? dashboardComposition(req) : null };
  });
  return { ...plan, semantic: { ...plan.semantic, screens, business: nativeBusinessContract(req, screens, prompt) } };
}

/** An accepted AI reading gains the natively read effects; if they break its own coverage, the reading stays as it was. */
export function withNativeEffects(plan: SemanticPlan, prompt: string): SemanticPlan {
  const b = plan.semantic.business;
  if (!b) return plan;
  const next = { ...plan, semantic: { ...plan.semantic, business: withGuards(withEffects(b, plan.requirements, prompt), plan.requirements, prompt) } };
  return validateSemantic(next.semantic, next.requirements, prompt).length ? plan : next;
}
