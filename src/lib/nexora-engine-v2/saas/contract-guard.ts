/**
 * Guardião do contrato de SaaS (puro). Audita a planta (entidades/rotas) e o SQL compilado
 * antes de qualquer migration: identificadores, tipos, dono, RLS, grants, rotas e dinheiro.
 * Devolve erros cirúrgicos (por entidade/campo) para a IA reparar só o trecho quebrado.
 */
import { compileFormula, type Requirements } from "../structure";

export type GuardIssue = { code: string; where: string; fix: string };
export type GuardResult = { ok: boolean; issues: GuardIssue[] };

const IDENT = /^[a-z][a-z0-9_]{0,40}$/;
const RESERVED = new Set(["id", "user_id", "created_at", "select", "from", "where", "table", "user", "order", "group"]);
const FORBIDDEN_SQL = /\b(drop|truncate|alter\s+role|grant\s+\w+\s+on\s+.*\bto\s+anon|security\s+definer|auth\.users|disable\s+row\s+level)\b/i;
const MONEY_NAME = /(pre[cç]o|valor|total|price|amount|saldo|custo|receita|fatura)/i;

export function guardRequirements(req: Requirements): GuardResult {
  const issues: GuardIssue[] = [];
  const add = (code: string, where: string, fix: string) => issues.push({ code, where, fix });
  if (!req.entities.length) add("NO_ENTITIES", "planta", "Declare ao menos uma entidade com campos.");
  const slugs = new Set<string>();
  for (const e of req.entities) {
    if (!IDENT.test(e.slug)) add("BAD_ENTITY", e.slug, "Use nome minúsculo sem espaços/acentos.");
    if (slugs.has(e.slug)) add("DUP_ENTITY", e.slug, "Entidade repetida; una os campos.");
    slugs.add(e.slug);
    if (!e.fields.length) add("NO_FIELDS", e.slug, "Entidade precisa de pelo menos um campo.");
    if (!e.fields.some((f) => f.required)) add("NO_REQUIRED", e.slug, "Marque o campo principal como obrigatório.");
    const names = new Set<string>();
    for (const f of e.fields) {
      const w = `${e.slug}.${f.name}`;
      if (!IDENT.test(f.name)) add("BAD_FIELD", w, "Nome de campo minúsculo sem espaços/acentos.");
      if (RESERVED.has(f.name)) add("RESERVED_FIELD", w, "Nome reservado; renomeie o campo.");
      if (names.has(f.name)) add("DUP_FIELD", w, "Campo repetido na mesma entidade.");
      names.add(f.name);
      if (f.type === "status" && !(f.options?.length)) add("STATUS_NO_OPTIONS", w, "Status precisa da lista de etapas.");
      if (MONEY_NAME.test(f.name) && (f.type === "text" || f.type === "longtext")) add("MONEY_AS_TEXT", w, "Valores monetários devem ser tipo money.");
      if (f.type === "calc") {
        if (!f.expr) add("CALC_NO_EXPR", w, "Campo calculado precisa de fórmula.");
        else if (!compileFormula(f.expr, e.fields.filter((candidate) => candidate.name !== f.name))) add("CALC_BAD_EXPR", w, "Use somente operações aritméticas e campos numéricos existentes.");
      }
    }
  }
  const paths = new Set<string>();
  for (const r of req.routes) {
    if (paths.has(r.path)) add("DUP_ROUTE", r.path, "Rota repetida.");
    paths.add(r.path);
    if (r.view.startsWith("entity:") && !slugs.has(r.view.slice(7))) add("ROUTE_NO_ENTITY", r.path, "Rota aponta para entidade inexistente.");
  }
  return { ok: issues.length === 0, issues };
}

/** Confere o SQL compilado: toda tabela criada tem dono, RLS, policy e grant, sem comando proibido. */
export function guardSchemaSql(sql: string): GuardResult {
  const issues: GuardIssue[] = [];
  const add = (code: string, where: string, fix: string) => issues.push({ code, where, fix });
  if (FORBIDDEN_SQL.test(sql)) add("FORBIDDEN_SQL", "sql", "Comando destrutivo/privilegiado não é permitido.");
  const tables = [...sql.matchAll(/create table if not exists (public\.[a-z0-9_]+) \(([^;]*)\);/g)];
  if (!tables.length) add("NO_TABLES", "sql", "Nenhuma tabela foi compilada.");
  for (const [, t, body] of tables) {
    const esc = t.replace(".", "\\.");
    if (!/user_id uuid not null/.test(body)) add("NO_OWNER", t, "Tabela sem coluna de dono.");
    if (!new RegExp(`alter table ${esc} enable row level security`).test(sql)) add("NO_RLS", t, "Ative RLS.");
    if (!new RegExp(`create policy "[^"]+" on ${esc} [^;]*auth\\.uid\\(\\) = user_id`).test(sql)) add("NO_POLICY", t, "Crie policy por dono.");
    if (!new RegExp(`grant [^;]+ on ${esc} to authenticated`).test(sql)) add("NO_GRANT", t, "Conceda acesso a authenticated.");
  }
  return { ok: issues.length === 0, issues };
}

/** Texto curto de reparo para a IA corrigir só o que falhou (máx. 12 itens). */
export function repairPrompt(issues: GuardIssue[]): string {
  return issues.slice(0, 12).map((i) => `- [${i.code}] ${i.where}: ${i.fix}`).join("\n");
}
