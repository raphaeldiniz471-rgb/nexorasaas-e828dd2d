import { deriveKeys, encryptValue, decryptValue } from "@/lib/vault/crypto";
import { compileStatements, prefixFor, type CapState } from "./orchestrator";
import { compileEntitySchema, slugify, type Entity } from "./structure";
import { isSafeEvolutionStatement, type SchemaEvolution } from "./saas/evolution";
import type { Archetype } from "./compiler/schema";

const keys = (appId: string) => deriveKeys(process.env["NEXORA_VAULT_MASTER_KEY"] ?? "", `prov:${appId}`);
const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

/** Estado da entrevista de serviços; chaves ficam cifradas. */
export async function loadCapState(appId: string): Promise<CapState> {
  const sb = await admin();
  const { data } = await sb.from("nx_app_providers" as never).select("capability,provider,secret_token").eq("app_id", appId);
  const out: CapState = {};
  for (const r of (data ?? []) as Array<{ capability: string; provider: string | null; secret_token: string | null }>) {
    const k = r.secret_token ? JSON.parse(String(await decryptValue(await keys(appId), r.secret_token))) : {};
    out[r.capability] = { provider: r.provider, keys: k };
  }
  return out;
}

export async function saveCapState(appId: string, ownerId: string, state: CapState) {
  const sb = await admin();
  for (const [capability, s] of Object.entries(state)) {
    const token = Object.keys(s.keys).length ? await encryptValue(await keys(appId), JSON.stringify(s.keys)) : null;
    await sb.from("nx_app_providers" as never).upsert({ app_id: appId, owner_id: ownerId, capability, provider: s.provider, secret_token: token, updated_at: new Date().toISOString() } as never, { onConflict: "app_id,capability" } as never);
  }
}

/** Cria as tabelas reais do app pelo executor seguro (uma vez por projeto). */
export async function materializeAppTables(projectId: string, archs: Archetype[]) {
  const sb = await admin();
  const { data: prev } = await sb.from("saas_schema_versions").select("created_tables").eq("project_id", projectId).eq("status", "applied").limit(1);
  if (prev?.length) return { ok: true as const, tables: (prev[0] as { created_tables: string[] }).created_tables, reused: true };
  const prefix = prefixFor(projectId);
  const { statements, tables } = compileStatements(prefix, archs);
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(statements.join("\n"))))).map((b) => b.toString(16).padStart(2, "0")).join("");
  const { error } = await sb.rpc("nx_exec_saas_migration", { _project_id: projectId, _organization_id: null as never, _version: 1, _migration_hash: hash, _table_prefix: prefix, _statements: statements });
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const, tables, reused: false };
}

/** Uma tabela real por cadastro do app (sx_v2<projeto>_<entidade>), RLS por dono, via executor seguro. */
export async function materializeEntityTables(projectId: string, entities: Entity[]) {
  if (!entities.length) return { ok: true as const, tables: {} as Record<string, string> };
  const prefix = prefixFor(projectId);
  const sql = compileEntitySchema(prefix.slice(3), entities);
  const statements = sql.split("\n").filter(Boolean);
  const tables = Object.fromEntries(entities.map((e) => [e.slug, `${prefix}_${slugify(e.slug)}`]));
  const sb = await admin();
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sql)))).map((b) => b.toString(16).padStart(2, "0")).join("");
  const { data: prev } = await sb.from("saas_schema_versions").select("version").eq("project_id", projectId).order("version", { ascending: false }).limit(1);
  const version = ((prev?.[0] as { version?: number } | undefined)?.version ?? 0) + 1;
  const { error } = await sb.rpc("nx_exec_saas_migration", { _project_id: projectId, _organization_id: null as never, _version: version, _migration_hash: hash, _table_prefix: prefix, _statements: statements });
  if (error && !/already|duplicate|hash/i.test(error.message)) return { ok: false as const, error: error.message, tables };
  return { ok: true as const, tables };
}

/** Evolução pelo chat: só SQL aditivo da lista branca, no prefixo deste projeto, pelo executor seguro. */
export async function applySchemaEvolution(projectId: string, schema: SchemaEvolution) {
  const prefix = prefixFor(projectId);
  if (schema.prefix !== prefix) return { ok: false as const, error: "prefixo de outro projeto" };
  if (!schema.statements.length) return { ok: true as const };
  if (schema.statements.length > 80 || schema.statements.some((s) => !isSafeEvolutionStatement(prefix, s))) return { ok: false as const, error: "comando fora da lista permitida" };
  const sb = await admin();
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(schema.statements.join("\n"))))).map((b) => b.toString(16).padStart(2, "0")).join("");
  const { data: prev } = await sb.from("saas_schema_versions").select("version").eq("project_id", projectId).order("version", { ascending: false }).limit(1);
  const version = ((prev?.[0] as { version?: number } | undefined)?.version ?? 0) + 1;
  const { error } = await sb.rpc("nx_exec_saas_migration", { _project_id: projectId, _organization_id: null as never, _version: version, _migration_hash: hash, _table_prefix: prefix, _statements: schema.statements });
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}
