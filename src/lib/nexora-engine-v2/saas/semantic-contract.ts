/** Presentation intent only. Entity/SQL authority remains in structure.ts. */
import { z } from "zod";
import { normalizeAiEntities } from "./planner";
import { guardRequirements } from "./contract-guard";
import { declaredEntities, type Requirements } from "../structure";
import { excludes, productPurpose, requestedDashboard } from "./prompt-rules";
import { presentationCopy } from "./presentation";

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
const screen = z.object({
  id, path, label, purpose: text,
  kind: z.enum(["presentation", "dashboard", "list", "form", "detail", "settings", "auth"]),
  access: z.enum(["public", "authenticated"]), entity: label.nullable(),
  fields: z.array(label).max(12), blocks: z.array(block).max(16),
  actions: z.array(z.object({ kind: z.enum(["navigate", "create", "update", "delete", "submit", "export"]), label, target: id.nullable() }).strict()).max(8),
}).strict();

export const SEMANTIC_VERSION = "nexora.semantic.v1" as const;
export const semanticSchema = z.object({
  version: z.literal(SEMANTIC_VERSION), intent: z.enum(["website", "saas", "application"]),
  screens: z.array(screen).min(1).max(24), questions: z.array(text).max(8),
}).strict();
export const semanticPlanSchema = semanticSchema.extend({
  entities: z.array(z.object({ label, singular: label, view: z.enum(["table", "kanban", "cards", "master_detail", "timeline"]), fields: z.array(field).min(2).max(12) }).strict()).min(1).max(8),
  dashboard: z.array(z.object({ entity: label, kind: z.enum(["by_status", "sum_money", "funnel"]), title: label }).strict()).max(4),
}).strict();
export type SemanticContract = z.infer<typeof semanticSchema>;
export type SemanticPlan = { requirements: Requirements; semantic: SemanticContract };
export type SemanticResult = { ok: true; plan: SemanticPlan } | { ok: false; issues: string[] };

/** Reject broken references, executable payloads and unproven public content before persistence. */
export function validateSemantic(semantic: SemanticContract, req: Requirements, prompt: string): string[] {
  const issues: string[] = [];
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
  if (semantic.intent !== "saas") issues.push("O planejador SaaS não pode mudar a intenção do projeto.");
  for (const expected of declaredEntities(prompt)) {
    const actual = req.entities.find((e) => e.label === expected.label || e.slug === expected.slug);
    for (const f of expected.fields) if (!actual?.fields.some((a) => a.name === f.name && (f.type === "text" || a.type === f.type))) issues.push(`Campo explícito ausente/alterado: ${expected.label}.${f.label}`);
    for (const f of expected.fields.filter((f) => f.options?.length)) if (JSON.stringify(actual?.fields.find((a) => a.name === f.name)?.options) !== JSON.stringify(f.options)) issues.push(`Etapas explícitas alteradas: ${expected.label}.${f.label}`);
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
    screens: req.routes.map((r) => {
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
    }),
  } };
}