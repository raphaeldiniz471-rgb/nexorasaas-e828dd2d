/**
 * NEXORA — REQUIREMENTS VALIDATOR (determinístico).
 * O LLM interpreta; o validador garante consistência. Nenhuma saída de modelo
 * é autoridade final.
 */
import type { RequirementsContract } from "./contract";

export type ValidationIssue = { code: string; severity: "ERROR" | "WARNING"; message: string };
export type ValidationReport = { ok: boolean; issues: ValidationIssue[]; errors: string[]; warnings: string[] };

export function validateRequirementsContract(c: RequirementsContract): ValidationReport {
  const issues: ValidationIssue[] = [];
  const err = (code: string, message: string) => issues.push({ code, severity: "ERROR", message });
  const warn = (code: string, message: string) => issues.push({ code, severity: "WARNING", message });

  if (c.metadata.contractVersion !== "requirements.v1") err("INVALID_VERSION", `versão inesperada: ${c.metadata.contractVersion}`);
  if (!c.entities.length) err("NO_ENTITIES", "contrato sem entidades");

  const names = c.entities.map((e) => e.name);
  const dup = names.filter((n, i) => names.indexOf(n) !== i);
  if (dup.length) err("DUPLICATE_ENTITIES", `entidades duplicadas: ${[...new Set(dup)].join(", ")}`);

  const known = new Set(names);
  const reqIds = new Set(c.requirements.map((r) => r.id));

  for (const e of c.entities) {
    if (!/^[a-z][a-z0-9_]*$/.test(e.name)) err("INVALID_ENTITY_NAME", `nome inválido: ${e.name}`);
    if (!e.fields.length) err("EMPTY_ENTITY", `${e.name} sem campos`);
    if (!reqIds.has(e.requirementId)) err("ORPHAN_ENTITY_REQ", `${e.name} aponta para requisito inexistente`);
    for (const f of e.fields) {
      if (f.type.startsWith("ref:") && !known.has(f.type.slice(4))) err("INVALID_REFERENCE", `${e.name}.${f.name} referencia entidade inexistente`);
      if (!reqIds.has(f.justification)) warn("FIELD_WITHOUT_JUSTIFICATION", `${e.name}.${f.name} sem requisito de origem`);
    }
    if (!e.requiredFields.length) warn("NO_REQUIRED_FIELDS", `${e.name} sem campo obrigatório`);
  }

  for (const r of c.relationships) {
    if (!known.has(r.from) || !known.has(r.to)) err("INVALID_RELATIONSHIP", `relacionamento inválido ${r.from}→${r.to}`);
    if (!["one-to-one", "one-to-many", "many-to-one", "many-to-many"].includes(r.type)) err("INVALID_RELATIONSHIP_TYPE", `tipo inválido em ${r.id}`);
  }

  const roleNames = new Set(c.roles.map((r) => r.role));
  for (const p of c.permissions) {
    if (!known.has(p.entity)) err("ORPHAN_PERMISSION", `permissão sobre entidade inexistente: ${p.permission}`);
    for (const role of p.roles) if (!roleNames.has(role)) err("INVALID_ROLE", `permissão ${p.permission} referencia role inexistente ${role}`);
  }
  if (!c.roles.length) err("NO_ROLES", "contrato sem atores");

  for (const s of c.states) {
    if (!known.has(s.entity)) err("ORPHAN_STATE", `máquina de estados de entidade inexistente: ${s.entity}`);
    if (!s.states.includes(s.initial)) err("INVALID_INITIAL_STATE", `${s.entity} tem estado inicial fora da lista`);
    for (const t of s.transitions)
      if (!s.states.includes(t.from) || !s.states.includes(t.to)) err("INVALID_TRANSITION", `${s.entity}: ${t.from}→${t.to} inválida`);
  }

  const routes = c.screens.map((s) => s.route);
  const dupRoutes = routes.filter((r, i) => routes.indexOf(r) !== i);
  if (dupRoutes.length) err("DUPLICATE_ROUTES", `rotas duplicadas: ${[...new Set(dupRoutes)].join(", ")}`);
  for (const s of c.screens) {
    if (!s.states.error || !s.states.empty || !s.states.loading) err("INCOMPLETE_SCREEN_STATES", `${s.screenId} sem estados de UX completos`);
  }

  for (const w of c.workflows) for (const e of w.entities) if (!known.has(e)) err("INVALID_WORKFLOW_ENTITY", `${w.id} referencia entidade inexistente ${e}`);

  for (const rule of c.businessRules) {
    if (rule.severity === "CRITICAL" && rule.enforcementLayer === "FRONTEND") err("CRITICAL_RULE_FRONTEND_ONLY", `${rule.ruleId} crítica apenas no frontend`);
    for (const e of rule.entities) if (!known.has(e)) warn("RULE_ENTITY_UNKNOWN", `${rule.ruleId} cita entidade desconhecida ${e}`);
  }

  for (const api of c.apiRequirements) if (!c.permissions.some((p) => p.permission === api.permission)) warn("API_WITHOUT_PERMISSION", `${api.method} ${api.path} sem permissão declarada`);

  for (const conflict of c.conflicts) if (conflict.severity === "CRITICAL") err("UNRESOLVED_CRITICAL_CONFLICT", conflict.description);

  // Negações do usuário não podem virar requisito positivo.
  for (const excluded of c.excluded) {
    const token = excluded.split(/\s+/).find((t) => t.length > 4);
    if (!token) continue;
    const hit = c.features.find((f) => f.name.toLowerCase().includes(token));
    if (hit) err("NEGATION_VIOLATED", `usuário excluiu "${excluded}" mas a feature ${hit.name} foi criada`);
  }

  const errors = issues.filter((i) => i.severity === "ERROR").map((i) => `${i.code}: ${i.message}`);
  const warnings = issues.filter((i) => i.severity === "WARNING").map((i) => `${i.code}: ${i.message}`);
  return { ok: errors.length === 0, issues, errors, warnings };
}
