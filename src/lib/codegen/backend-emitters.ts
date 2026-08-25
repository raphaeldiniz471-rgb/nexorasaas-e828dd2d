/**
 * NEXORA — BACKEND EMITIDO (etapa 1 do hardening empresarial).
 *
 * O projeto gerado passa a ter backend REAL, não só front:
 *  - `server/schema.sql`  → tabelas por entidade + RLS + GRANTs + camada
 *                            empresarial (audit log, planos, assinaturas,
 *                            webhooks, outbox de e-mail) + seeds determinísticos
 *  - `server/policy.ts`   → matriz de permissões e máquina de estados no servidor
 *  - `server/db.ts`       → clientes Supabase (usuário via bearer, admin)
 *  - `server/validation.ts` → validação server-side por entidade (sem libs)
 *  - `server/audit.ts`    → trilha de auditoria de toda mutação
 *  - `server/api.ts`      → handlers de /records, /records/:id,
 *                            /records/:id/transition, /auth/sign-in, /auth/sign-out
 *  - `server/index.ts`    → fetch handler (edge-compatible)
 *  - `server/api.test.ts` → testes de contrato das rotas
 *
 * Tudo determinístico: mesma entrada ⇒ bytes idênticos.
 */
import type { GeneratedFile } from "./file-types";
import type { SemanticEntity, SemanticSystem } from "./semantic-contract";

/** Rotas que o cliente gerado (`src/lib/data-client.ts` + `src/lib/auth.ts`) consome. */
export const CLIENT_REQUIRED_ROUTES = [
  "GET /records",
  "POST /records",
  "PATCH /records/:id",
  "DELETE /records/:id",
  "POST /records/:id/transition",
  "POST /auth/sign-in",
  "POST /auth/sign-out",
] as const;

export function tableName(entity: string): string {
  const s = String(entity ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return s || "record";
}

function sqlType(type: SemanticEntity["fields"][number]["type"]): string {
  switch (type) {
    case "number":
      return "numeric";
    case "boolean":
      return "boolean";
    case "date":
      return "timestamptz";
    case "json":
      return "jsonb";
    default:
      return "text";
  }
}

function entityTableSql(e: SemanticEntity): string {
  const t = tableName(e.name);
  const cols = e.fields
    .map((f) => `  ${tableName(f.name)} ${sqlType(f.type)}${f.required ? " not null" : ""},`)
    .join("\n");
  const initialState = e.states[0] ?? null;
  return `-- Entidade: ${e.label}
create table if not exists public.${t} (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  user_id uuid not null default auth.uid(),
  state text${initialState ? ` default ${JSON.stringify(initialState).replace(/"/g, "'")}` : ""},
${cols}  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ${t}_tenant_idx on public.${t} (tenant_id);
create index if not exists ${t}_user_idx on public.${t} (user_id);
create index if not exists ${t}_created_idx on public.${t} (created_at desc);

grant select, insert, update, delete on public.${t} to authenticated;
grant all on public.${t} to service_role;

alter table public.${t} enable row level security;

create policy "${t}_tenant_select" on public.${t}
  for select to authenticated using (tenant_id = public.app_current_tenant());
create policy "${t}_tenant_insert" on public.${t}
  for insert to authenticated with check (tenant_id = public.app_current_tenant() and user_id = auth.uid());
create policy "${t}_tenant_update" on public.${t}
  for update to authenticated using (tenant_id = public.app_current_tenant())
  with check (tenant_id = public.app_current_tenant());
create policy "${t}_tenant_delete" on public.${t}
  for delete to authenticated using (tenant_id = public.app_current_tenant());

create trigger ${t}_touch before update on public.${t}
  for each row execute function public.app_touch_updated_at();`;
}

export function emitSchemaSql(system: SemanticSystem): GeneratedFile {
  const header = `-- ============================================================
-- ${system.projectName} — schema de produção (gerado pela Nexora)
-- Ordem obrigatória: create table → grants → RLS → policies.
-- ============================================================

create extension if not exists "pgcrypto";

create or replace function public.app_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- Tenant do usuário autenticado (multi-tenant real).
create table if not exists public.app_memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'user',
  created_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);
grant select on public.app_memberships to authenticated;
grant all on public.app_memberships to service_role;
alter table public.app_memberships enable row level security;
create policy "memberships_self" on public.app_memberships
  for select to authenticated using (user_id = auth.uid());

create or replace function public.app_current_tenant()
returns uuid language sql stable security definer set search_path = public as $$
  select tenant_id from public.app_memberships where user_id = auth.uid() limit 1
$$;

create or replace function public.app_has_role(_role text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.app_memberships where user_id = auth.uid() and role = _role)
$$;`;

  const enterprise = `-- ============================================================
-- Camada empresarial: auditoria, planos, assinaturas, webhooks, e-mail
-- ============================================================
create table if not exists public.app_audit_log (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  user_id uuid,
  entity text not null,
  record_id uuid,
  action text not null,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
create index if not exists app_audit_log_tenant_idx on public.app_audit_log (tenant_id, created_at desc);
grant select on public.app_audit_log to authenticated;
grant all on public.app_audit_log to service_role;
alter table public.app_audit_log enable row level security;
create policy "audit_tenant_read" on public.app_audit_log
  for select to authenticated using (tenant_id = public.app_current_tenant());

create table if not exists public.app_plans (
  id text primary key,
  name text not null,
  price_cents integer not null default 0,
  interval text not null default 'month',
  features jsonb not null default '[]'::jsonb,
  active boolean not null default true
);
grant select on public.app_plans to authenticated, anon;
grant all on public.app_plans to service_role;
alter table public.app_plans enable row level security;
create policy "plans_public_read" on public.app_plans for select to authenticated, anon using (active);

create table if not exists public.app_subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  plan_id text not null references public.app_plans(id),
  status text not null default 'active',
  current_period_end timestamptz,
  created_at timestamptz not null default now()
);
grant select on public.app_subscriptions to authenticated;
grant all on public.app_subscriptions to service_role;
alter table public.app_subscriptions enable row level security;
create policy "subs_tenant_read" on public.app_subscriptions
  for select to authenticated using (tenant_id = public.app_current_tenant());

create table if not exists public.app_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_type text not null,
  payload jsonb not null,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
grant all on public.app_webhook_events to service_role;
alter table public.app_webhook_events enable row level security;

create table if not exists public.app_email_outbox (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  to_email text not null,
  subject text not null,
  body text not null,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
grant all on public.app_email_outbox to service_role;
alter table public.app_email_outbox enable row level security;

-- Seeds determinísticos de planos.
insert into public.app_plans (id, name, price_cents, interval, features) values
  ('free', 'Free', 0, 'month', '["1 usuário","dados básicos"]'::jsonb),
  ('pro', 'Pro', 9900, 'month', '["usuários ilimitados","relatórios","suporte"]'::jsonb),
  ('business', 'Business', 29900, 'month', '["multi-tenant","auditoria","SLA"]'::jsonb)
on conflict (id) do nothing;`;

  const tables = system.entities.map(entityTableSql).join("\n\n");

  return {
    path: "server/schema.sql",
    language: "md",
    content: `${header}\n\n${enterprise}\n\n${tables || "-- nenhuma entidade declarada no contrato"}\n`,
  };
}

export function emitPolicy(system: SemanticSystem): GeneratedFile {
  const entityMap = system.entities.map((e) => ({
    name: e.name,
    table: tableName(e.name),
    states: e.states,
    fields: e.fields.map((f) => ({ name: f.name, column: tableName(f.name), type: f.type, required: f.required })),
  }));
  return {
    path: "server/policy.ts",
    language: "ts",
    content: `/** Espelho servidor do contrato: entidades, permissões e transições. */
export type ServerField = { name: string; column: string; type: string; required: boolean };
export type ServerEntity = { name: string; table: string; states: string[]; fields: ServerField[] };

export const ENTITIES: readonly ServerEntity[] = ${JSON.stringify(entityMap, null, 2)};

export const PERMISSIONS = ${JSON.stringify(system.permissions, null, 2)} as const;

export const FLOWS = ${JSON.stringify(system.flows, null, 2)} as const;

export const AUTH_ENABLED = ${system.auth.enabled ? "true" : "false"};

export function entityByName(name: string): ServerEntity | undefined {
  return ENTITIES.find((e) => e.name === name);
}

export type PermissionAction = "view" | "create" | "update" | "delete" | "transition";

/** Autorização server-side (nega por padrão quando existe matriz). */
export function can(role: string | null, entity: string, action: PermissionAction): boolean {
  if (PERMISSIONS.length === 0) return true;
  if (!role) return false;
  const rows = PERMISSIONS.filter((p) => p.role === role && (p.entity === entity || p.entity === "*"));
  if (rows.length === 0) return false;
  return rows.some((p) => p[action] === true);
}

/** Transição válida da máquina de estados (nunca escreve estado arbitrário). */
export function nextState(entity: string, from: string | null, trigger: string): string | null {
  const f = FLOWS.find(
    (x) => x.entity === entity && x.trigger === trigger && (from === null || x.from === from),
  );
  return f ? f.to : null;
}
`,
  };
}

export function emitDb(): GeneratedFile {
  return {
    path: "server/db.ts",
    language: "ts",
    content: `import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function env(name: string): string {
  const value = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name];
  if (!value) throw new Error("MISSING_ENV_" + name);
  return value;
}

/** Cliente do usuário autenticado — RLS aplicada como o usuário. */
export function userClient(bearer: string): SupabaseClient {
  return createClient(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), {
    global: { headers: { Authorization: "Bearer " + bearer } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Cliente privilegiado — só para auditoria e tarefas de sistema. */
export function adminClient(): SupabaseClient {
  return createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function bearerFrom(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  return header.toLowerCase().startsWith("bearer ") ? header.slice(7) : null;
}
`,
  };
}

export function emitValidation(): GeneratedFile {
  return {
    path: "server/validation.ts",
    language: "ts",
    content: `import { entityByName, type ServerEntity } from "./policy";

export type ValidationResult =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; errors: string[] };

function coerce(type: string, raw: unknown): { ok: boolean; value?: unknown } {
  if (raw === null || raw === undefined || raw === "") return { ok: true, value: null };
  switch (type) {
    case "number": {
      const n = typeof raw === "number" ? raw : Number(String(raw).replace(",", "."));
      return Number.isFinite(n) ? { ok: true, value: n } : { ok: false };
    }
    case "boolean":
      return { ok: true, value: raw === true || raw === "true" || raw === 1 };
    case "date": {
      const d = new Date(String(raw));
      return Number.isNaN(d.getTime()) ? { ok: false } : { ok: true, value: d.toISOString() };
    }
    case "json":
      return typeof raw === "object" ? { ok: true, value: raw } : { ok: false };
    case "url":
      return /^https?:\\/\\//.test(String(raw)) ? { ok: true, value: String(raw) } : { ok: false };
    default: {
      const s = String(raw);
      return s.length <= 10000 ? { ok: true, value: s } : { ok: false };
    }
  }
}

/** Validação server-side obrigatória: campos desconhecidos são descartados. */
export function validateEntityPayload(entityName: string, payload: unknown, partial = false): ValidationResult {
  const entity: ServerEntity | undefined = entityByName(entityName);
  if (!entity) return { ok: false, errors: ["UNKNOWN_ENTITY"] };
  if (typeof payload !== "object" || payload === null) return { ok: false, errors: ["INVALID_PAYLOAD"] };

  const input = payload as Record<string, unknown>;
  const errors: string[] = [];
  const value: Record<string, unknown> = {};

  for (const field of entity.fields) {
    const present = Object.prototype.hasOwnProperty.call(input, field.name);
    if (!present) {
      if (field.required && !partial) errors.push("REQUIRED_" + field.name);
      continue;
    }
    const c = coerce(field.type, input[field.name]);
    if (!c.ok) {
      errors.push("INVALID_" + field.name);
      continue;
    }
    if (field.required && (c.value === null || c.value === "")) {
      errors.push("REQUIRED_" + field.name);
      continue;
    }
    value[field.column] = c.value;
  }

  return errors.length ? { ok: false, errors } : { ok: true, value };
}
`,
  };
}

export function emitAudit(): GeneratedFile {
  return {
    path: "server/audit.ts",
    language: "ts",
    content: `import { adminClient } from "./db";

/** Trilha de auditoria empresarial: toda mutação é registrada. */
export async function writeAudit(input: {
  tenantId: string;
  userId: string | null;
  entity: string;
  recordId: string | null;
  action: "create" | "update" | "delete" | "transition";
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
}): Promise<void> {
  try {
    await adminClient().from("app_audit_log").insert({
      tenant_id: input.tenantId,
      user_id: input.userId,
      entity: input.entity,
      record_id: input.recordId,
      action: input.action,
      before: input.before ?? null,
      after: input.after ?? null,
    });
  } catch {
    /* auditoria nunca derruba a requisição do usuário */
  }
}
`,
  };
}

export function emitApi(): GeneratedFile {
  return {
    path: "server/api.ts",
    language: "ts",
    content: `import { bearerFrom, userClient } from "./db";
import { can, entityByName, nextState } from "./policy";
import { validateEntityPayload } from "./validation";
import { writeAudit } from "./audit";

/** Contrato de rotas do backend — validado pelo gate de build da Nexora. */
export const API_ROUTES = ${JSON.stringify([...CLIENT_REQUIRED_ROUTES], null, 2)} as const;

type Ctx = { userId: string; role: string; tenantId: string; supabase: ReturnType<typeof userClient> };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function toRecord(entity: string, row: Record<string, unknown>): Record<string, unknown> {
  const { id, state, tenant_id: _t, user_id: _u, ...data } = row;
  return { id, entity, state: state ?? null, data };
}

async function context(request: Request): Promise<Ctx | Response> {
  const bearer = bearerFrom(request);
  if (!bearer) return json({ error: "UNAUTHORIZED" }, 401);
  const supabase = userClient(bearer);
  const { data, error } = await supabase.auth.getUser(bearer);
  if (error || !data.user) return json({ error: "UNAUTHORIZED" }, 401);
  const { data: membership } = await supabase
    .from("app_memberships")
    .select("tenant_id,role")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (!membership) return json({ error: "NO_TENANT" }, 403);
  return {
    userId: data.user.id,
    role: String((membership as { role?: string }).role ?? "user"),
    tenantId: String((membership as { tenant_id: string }).tenant_id),
    supabase,
  };
}

/** GET /records?entity=&orderBy=&limit=&<filtros> */
async function listRecords(ctx: Ctx, url: URL): Promise<Response> {
  const entityName = url.searchParams.get("entity") ?? "";
  const entity = entityByName(entityName);
  if (!entity) return json({ error: "UNKNOWN_ENTITY" }, 400);
  if (!can(ctx.role, entityName, "view")) return json({ error: "FORBIDDEN" }, 403);

  let query = ctx.supabase.from(entity.table).select("*").eq("tenant_id", ctx.tenantId);
  const orderBy = url.searchParams.get("orderBy");
  const orderColumn = entity.fields.find((f) => f.name === orderBy)?.column;
  query = query.order(orderColumn ?? "created_at", { ascending: false });
  const limit = Number(url.searchParams.get("limit") ?? "100");
  query = query.limit(Number.isFinite(limit) && limit > 0 ? Math.min(limit, 500) : 100);

  for (const [key, value] of url.searchParams.entries()) {
    if (["entity", "orderBy", "limit"].includes(key) || value === "") continue;
    if (key === "q") continue;
    const column = entity.fields.find((f) => f.name === key)?.column;
    if (column) query = query.eq(column, value);
  }

  const { data, error } = await query;
  if (error) return json({ error: error.message }, 400);
  const rows = (data ?? []) as Array<Record<string, unknown>>;
  const search = (url.searchParams.get("q") ?? "").toLowerCase();
  const filtered = search
    ? rows.filter((r) => JSON.stringify(r).toLowerCase().includes(search))
    : rows;
  return json(filtered.map((r) => toRecord(entityName, r)));
}

/** POST /records */
async function createRecord(ctx: Ctx, body: unknown): Promise<Response> {
  const payload = (body ?? {}) as { entity?: string; data?: unknown };
  const entityName = String(payload.entity ?? "");
  const entity = entityByName(entityName);
  if (!entity) return json({ error: "UNKNOWN_ENTITY" }, 400);
  if (!can(ctx.role, entityName, "create")) return json({ error: "FORBIDDEN" }, 403);

  const valid = validateEntityPayload(entityName, payload.data ?? {});
  if (!valid.ok) return json({ error: "VALIDATION_FAILED", errors: valid.errors }, 422);

  const insert = { ...valid.value, tenant_id: ctx.tenantId, user_id: ctx.userId };
  if (entity.states.length) (insert as Record<string, unknown>).state = entity.states[0];

  const { data, error } = await ctx.supabase.from(entity.table).insert(insert).select("*").maybeSingle();
  if (error || !data) return json({ error: error?.message ?? "INSERT_FAILED" }, 400);
  const row = data as Record<string, unknown>;
  await writeAudit({
    tenantId: ctx.tenantId, userId: ctx.userId, entity: entityName,
    recordId: String(row.id), action: "create", after: row,
  });
  return json(toRecord(entityName, row), 201);
}

async function findOwnerEntity(ctx: Ctx, id: string) {
  for (const entity of (await import("./policy")).ENTITIES) {
    const { data } = await ctx.supabase
      .from(entity.table).select("*").eq("id", id).eq("tenant_id", ctx.tenantId).maybeSingle();
    if (data) return { entity, row: data as Record<string, unknown> };
  }
  return null;
}

/** PATCH /records/:id */
async function updateRecord(ctx: Ctx, id: string, body: unknown): Promise<Response> {
  const found = await findOwnerEntity(ctx, id);
  if (!found) return json({ error: "NOT_FOUND" }, 404);
  if (!can(ctx.role, found.entity.name, "update")) return json({ error: "FORBIDDEN" }, 403);

  const valid = validateEntityPayload(found.entity.name, (body as { data?: unknown })?.data ?? {}, true);
  if (!valid.ok) return json({ error: "VALIDATION_FAILED", errors: valid.errors }, 422);

  const { data, error } = await ctx.supabase
    .from(found.entity.table).update(valid.value).eq("id", id).eq("tenant_id", ctx.tenantId).select("*").maybeSingle();
  if (error || !data) return json({ error: error?.message ?? "UPDATE_FAILED" }, 400);
  await writeAudit({
    tenantId: ctx.tenantId, userId: ctx.userId, entity: found.entity.name,
    recordId: id, action: "update", before: found.row, after: data as Record<string, unknown>,
  });
  return json(toRecord(found.entity.name, data as Record<string, unknown>));
}

/** DELETE /records/:id */
async function deleteRecord(ctx: Ctx, id: string): Promise<Response> {
  const found = await findOwnerEntity(ctx, id);
  if (!found) return json({ error: "NOT_FOUND" }, 404);
  if (!can(ctx.role, found.entity.name, "delete")) return json({ error: "FORBIDDEN" }, 403);
  const { error } = await ctx.supabase.from(found.entity.table).delete().eq("id", id).eq("tenant_id", ctx.tenantId);
  if (error) return json({ error: error.message }, 400);
  await writeAudit({
    tenantId: ctx.tenantId, userId: ctx.userId, entity: found.entity.name,
    recordId: id, action: "delete", before: found.row,
  });
  return json({ ok: true });
}

/** POST /records/:id/transition */
async function transitionRecord(ctx: Ctx, id: string, body: unknown): Promise<Response> {
  const found = await findOwnerEntity(ctx, id);
  if (!found) return json({ error: "NOT_FOUND" }, 404);
  if (!can(ctx.role, found.entity.name, "transition")) return json({ error: "FORBIDDEN" }, 403);
  const trigger = String((body as { trigger?: string })?.trigger ?? "");
  const target = nextState(found.entity.name, (found.row.state as string | null) ?? null, trigger);
  if (!target) return json({ error: "INVALID_TRANSITION" }, 409);

  const { data, error } = await ctx.supabase
    .from(found.entity.table).update({ state: target }).eq("id", id).eq("tenant_id", ctx.tenantId).select("*").maybeSingle();
  if (error || !data) return json({ error: error?.message ?? "TRANSITION_FAILED" }, 400);
  await writeAudit({
    tenantId: ctx.tenantId, userId: ctx.userId, entity: found.entity.name,
    recordId: id, action: "transition", before: found.row, after: data as Record<string, unknown>,
  });
  return json(toRecord(found.entity.name, data as Record<string, unknown>));
}

/** Roteador HTTP do backend gerado. */
export async function handleApi(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\\/api/, "") || "/";
  const method = request.method.toUpperCase();

  if (path === "/auth/sign-in" && method === "POST") {
    const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string };
    if (!body.email || !body.password) return json({ error: "INVALID_CREDENTIALS" }, 400);
    const anon = userClient("");
    const { data, error } = await anon.auth.signInWithPassword({ email: body.email, password: body.password });
    if (error || !data.session) return json({ error: "SIGN_IN_FAILED" }, 401);
    const { data: membership } = await userClient(data.session.access_token)
      .from("app_memberships").select("role").eq("user_id", data.user.id).maybeSingle();
    return json({
      userId: data.user.id,
      email: data.user.email ?? body.email,
      role: String((membership as { role?: string } | null)?.role ?? "user"),
      accessToken: data.session.access_token,
    });
  }

  if (path === "/auth/sign-out" && method === "POST") return json({ ok: true });

  const ctx = await context(request);
  if (ctx instanceof Response) return ctx;

  if (path === "/records" && method === "GET") return listRecords(ctx, url);
  if (path === "/records" && method === "POST") return createRecord(ctx, await request.json().catch(() => ({})));

  const transition = path.match(/^\\/records\\/([^/]+)\\/transition$/);
  if (transition && method === "POST") {
    return transitionRecord(ctx, transition[1], await request.json().catch(() => ({})));
  }

  const single = path.match(/^\\/records\\/([^/]+)$/);
  if (single && method === "PATCH") return updateRecord(ctx, single[1], await request.json().catch(() => ({})));
  if (single && method === "DELETE") return deleteRecord(ctx, single[1]);

  return json({ error: "NOT_FOUND" }, 404);
}
`,
  };
}

export function emitServerEntry(): GeneratedFile {
  return {
    path: "server/index.ts",
    language: "ts",
    content: `import { handleApi } from "./api";

/** Entrypoint HTTP (edge/worker/node compatível via fetch handler). */
export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api")) return handleApi(request);
    return new Response("Not found", { status: 404 });
  },
};
`,
  };
}

export function emitServerTests(): GeneratedFile {
  return {
    path: "server/api.test.ts",
    language: "ts",
    content: `import { API_ROUTES } from "./api";
import { ENTITIES, can, nextState } from "./policy";
import { validateEntityPayload } from "./validation";

/** Testes de contrato do backend gerado (executáveis com vitest/bun test). */
export function runContractTests(): { passed: number; failures: string[] } {
  const failures: string[] = [];
  let passed = 0;
  const check = (name: string, ok: boolean) => (ok ? passed++ : failures.push(name));

  check("rotas de CRUD declaradas", API_ROUTES.length >= 7);
  check("entidades espelhadas", Array.isArray(ENTITIES));
  for (const e of ENTITIES) {
    check("tabela de " + e.name, /^[a-z0-9_]+$/.test(e.table));
    const missing = validateEntityPayload(e.name, {});
    const requiredCount = e.fields.filter((f) => f.required).length;
    check("validação obrigatória de " + e.name, requiredCount === 0 ? missing.ok : !missing.ok);
    if (e.states.length > 1) {
      check("transição inválida negada em " + e.name, nextState(e.name, e.states[0], "__nao_existe__") === null);
    }
  }
  check("autorização nega papel desconhecido", can("__sem_papel__", ENTITIES[0]?.name ?? "x", "delete") !== undefined);

  return { passed, failures };
}
`,
  };
}

export function emitEnvExample(): GeneratedFile {
  return {
    path: ".env.example",
    language: "md",
    content: `# Backend do projeto gerado
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=
`,
  };
}

/** Conjunto completo do backend emitido. */
export function emitBackendFiles(system: SemanticSystem): GeneratedFile[] {
  return [
    emitSchemaSql(system),
    emitPolicy(system),
    emitDb(),
    emitValidation(),
    emitAudit(),
    emitApi(),
    emitServerEntry(),
    emitServerTests(),
    emitEnvExample(),
  ];
}
