import { beforeEach, describe, expect, it, vi } from "vitest";
import { signToken } from "../app-auth";
import { recordTable } from "../app-records";

const P = "11111111-2222-4333-8444-555555555555";
const U = "11111111-2222-4333-8444-555555555551";
type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = {};
function query(table: string) {
  const filters: Array<(row: Row) => boolean> = [];
  const get = () => (tables[table] ?? []).filter((r) => filters.every((f) => f(r)));
  const q = {
    select: () => q, eq: (k: string, v: unknown) => { filters.push((r) => r[k] === v); return q; },
    neq: (k: string, v: unknown) => { filters.push((r) => r[k] !== v); return q; },
    is: (k: string, v: unknown) => { filters.push((r) => r[k] === v); return q; },
    order: () => q, limit: () => q,
    maybeSingle: async () => ({ data: get()[0] ?? null, error: null }),
    then: (ok: (r: { data: Row[]; error: null }) => unknown) => Promise.resolve({ data: get(), error: null }).then(ok),
  };
  return q;
}
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (r: unknown) => r }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: (t: string) => query(t) } }));
vi.mock("@/lib/security/rate-limit.server", () => ({ consumeRateLimit: async () => ({ allowed: true }) }));

async function request(a: "list" | "inspect", roleInToken = "owner") {
  const token = await signToken({ u: U, p: P, k: "s", r: roleInToken }, "access-test-secret", 600);
  const { Route } = await import("@/routes/api/public/app-records");
  const route = Route as unknown as { server: { handlers: { POST: (input: { request: Request }) => Promise<Response> } } };
  return route.server.handlers.POST({ request: new Request("https://app.test/api/public/app-records", { method: "POST", headers: { authorization: "Bearer " + token }, body: JSON.stringify({ a, p: P, e: ["projetos"] }) }) });
}
beforeEach(() => {
  process.env["APP_AUTH_SECRET"] = "access-test-secret";
  for (const t of Object.keys(tables)) delete tables[t];
  tables["app_end_users"] = [{ id: U, project_id: P }];
  tables["app_end_user_roles"] = [{ end_user_id: U, project_id: P, role: "owner" }];
  tables["ai_builder_projects"] = [{ id: P, deleted_at: null, source_prompt: "SaaS de projetos" }];
  tables["saas_schema_versions"] = [{ project_id: P, status: "applied", created_tables: [recordTable(P, "projetos")] }];
  tables[recordTable(P, "projetos")] = [{ id: "own", user_id: U, titulo: "Do dono" }, { id: "client", user_id: "client-1", titulo: "Do cliente" }];
  tables["nx_saas_alerts"] = [];
});
describe("servidor: leitura do dono só quando o criador pede", () => {
  it("por padrão nem o dono pode consultar registros dos clientes", async () => {
    expect((await request("inspect")).status).toBe(403);
  });
  it("pedido explícito permite consulta do dono, separada dos registros editáveis", async () => {
    const p = tables["ai_builder_projects"]?.[0]; if (!p) throw new Error("Projeto ausente");
    p["source_prompt"] = "O dono pode ver todos os registros dos clientes.";
    const inspect = await request("inspect");
    expect(inspect.status).toBe(200);
    expect((await inspect.json()).rows.projetos).toEqual([{ id: "client", titulo: "Do cliente" }]);
    const own = await request("list");
    expect((await own.json()).rows.projetos).toEqual([{ id: "own", titulo: "Do dono" }]);
  });
  it("cliente com papel forjado no token continua bloqueado; o papel é lido do banco", async () => {
    tables["app_end_user_roles"] = [];
    const p = tables["ai_builder_projects"]?.[0]; if (!p) throw new Error("Projeto ausente");
    p["source_prompt"] = "O dono pode ver todos os registros dos clientes.";
    expect((await request("inspect", "owner")).status).toBe(403);
    expect((await (await request("list")).json()).rows.projetos).toEqual([{ id: "own", titulo: "Do dono" }]);
  });
});