/**
 * Etapa 5 — ponte de banco dos SaaS compilados (puro: sem env, testável).
 * O cliente do app envia só o cadastro (slug) e os valores; o servidor deriva a tabela
 * do projeto, confere que ela foi criada pelo executor seguro e força o dono da linha.
 */
import { z } from "zod";

const slug = z.string().regex(/^[a-z0-9_]{1,40}$/);
const column = /^[a-z][a-z0-9_]{0,62}$/;
const cell = z.union([z.string().max(4000), z.number().finite(), z.boolean(), z.null()]);
/** Colunas que só o servidor/banco decidem: identidade, dono e data de criação. */
export const RESERVED_COLUMNS = new Set(["id", "user_id", "created_at"]);

export const recordsRequest = z.discriminatedUnion("a", [
  z.object({ a: z.literal("list"), p: z.string().uuid(), e: z.array(slug).min(1).max(30) }).strict(),
  z.object({ a: z.literal("inspect"), p: z.string().uuid(), e: z.array(slug).min(1).max(30) }).strict(),
  z.object({
    a: z.literal("put"), p: z.string().uuid(), e: slug, id: z.string().uuid(),
    row: z.record(z.string().regex(column), cell).refine((r) => Object.keys(r).length <= 60, "Campos demais"),
  }).strict(),
  z.object({ a: z.literal("del"), p: z.string().uuid(), e: slug, id: z.string().uuid() }).strict(),
]);
export type RecordsRequest = z.infer<typeof recordsRequest>;

/** Explicit owner-wide reading only; ambiguity/negation keeps account records private. */
export function ownerMayReadClients(prompt: string): boolean {
  const text = prompt.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const clauses = text.split(/[\n.;]+/);
  const grant = /\b(?:o dono|a dona|o proprietario|a proprietaria)\b[^.;\n]{0,40}\b(?:ver|ve|ler|le|visualizar|visualiza|consultar|consulta|acessar|acessa)\b[^.;\n]{0,40}\b(?:dados|registros|conteudo)\b[^.;\n]{0,30}\b(?:todos os clientes|todas as contas|dos clientes|dos usuarios)\b/;
  if (clauses.some((c) => grant.test(c) && /\b(?:nao|nunca|jamais|proibid[oa])\b/.test(c))) return false;
  return clauses.some((c) => grant.test(c) && !/\b(?:se|caso|talvez|exemplo)\b|\?/.test(c));
}

/** Mesmo nome que `materializeEntityTables` cria: sx_v2<10 hex do projeto>_<cadastro>. */
export function recordTable(projectId: string, entity: string): string {
  const prefix = "sx_v2" + projectId.replace(/[^a-f0-9]/gi, "").slice(0, 10).toLowerCase();
  return `${prefix}_${entity.replace(/^_+|_+$/g, "").slice(0, 40) || "campo"}`;
}

/** Remove colunas reservadas e troca vazio por nulo (datas/números vazios não quebram o tipo). */
export function cleanRow(row: Record<string, string | number | boolean | null>): Record<string, string | number | boolean | null> {
  const out: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(row)) if (!RESERVED_COLUMNS.has(k)) out[k] = typeof v === "string" && !v.trim() ? null : v;
  return out;
}
