/**
 * Homologação REAL da persistência dos cadastros (sem mocks de banco).
 * Só roda contra um Supabase descartável e isolado; nunca contra o projeto do app.
 * Sem ambiente isolado confirmado, todos os cenários ficam IGNORADOS (não aprovados).
 */
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { signToken } from "../app-auth";
import { recordTable } from "../app-records";

vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (r: unknown) => r }));

const url = process.env["SUPABASE_TEST_URL"] ?? "";
const serviceKey = process.env["SUPABASE_TEST_SERVICE_ROLE_KEY"] ?? "";
const anonKey = process.env["SUPABASE_TEST_ANON_KEY"] ?? "";
const authSecret = process.env["APP_AUTH_TEST_SECRET"] ?? "";
const configured = Boolean(url && serviceKey && anonKey && authSecret);
/** Referência do projeto do app, lida do repositório: a URL de teste nunca pode apontar para ela. */
const appRef = (() => { try { return /project_id\s*=\s*"([a-z0-9]+)"/.exec(readFileSync("supabase/config.toml", "utf8"))?.[1] ?? ""; } catch { return ""; } })();
const host = (() => { try { return new URL(url).host; } catch { return ""; } })();
const isolated = configured && process.env["NEXORA_INTEGRATION_CONFIRM_ISOLATED"] === "1" && appRef.length > 0 && host.length > 0 && !url.includes(appRef);
const log = (...a: unknown[]) => console.log("[HOMOLOG]", ...a);
const short = (id: string) => id.slice(0, 8) + "…";

type Handler = (input: { request: Request }) => Promise<Response>;
async function handler(): Promise<Handler> {
  const { Route } = await import("@/routes/api/public/app-records");
  return (Route as unknown as { server: { handlers: { POST: Handler } } }).server.handlers.POST;
}
async function call(body: unknown, token?: string) {
  const res = await (await handler())({ request: new Request("https://homolog.test/api/public/app-records", { method: "POST", headers: token ? { authorization: "Bearer " + token } : {}, body: JSON.stringify(body) }) });
  return { status: res.status, json: (await res.json()) as { ok?: boolean; error?: string; rows?: Record<string, Array<Record<string, unknown>>> } };
}

describe("guarda de isolamento", () => {
  it.skipIf(!configured)("recusa qualquer URL que não seja comprovadamente o ambiente de teste", () => {
    expect(appRef, "referência do projeto do app não pôde ser lida").not.toBe("");
    expect(url.includes(appRef), "RECUSADO: a URL de teste aponta para o projeto do app").toBe(false);
    expect(process.env["NEXORA_INTEGRATION_CONFIRM_ISOLATED"], "confirmação explícita ausente").toBe("1");
  });
  it.skipIf(configured)("HOMOLOGAÇÃO REAL IGNORADA: ambiente isolado não configurado", () => {
    log("IGNORADA — nenhum teste de escrita foi executado; isto não é aprovação.");
  });
});

describe.skipIf(!isolated)("persistência real em /api/public/app-records (banco isolado)", () => {
  const ENTITY = "homologacao";
  let db: SupabaseClient;
  let projectA = "", projectB = "", tableA = "", tableB = "";
  let user1 = { token: "", id: "" }, user2 = { token: "", id: "" }, userB = { token: "", id: "" };
  const recordId = randomUUID();
  const owners: string[] = [];
  const count = async (table: string) => { const r = await db.from(table).select("*", { count: "exact", head: true }); if (r.error) throw new Error("contagem falhou: " + r.error.code); return r.count ?? 0; };

  async function makeProject(label: string) {
    const owner = await db.auth.admin.createUser({ email: `teste-homolog-${randomUUID()}@example.invalid`, password: randomUUID() + "Aa1!", email_confirm: true });
    if (owner.error || !owner.data.user) throw new Error("dono de teste não criado: " + owner.error?.message);
    owners.push(owner.data.user.id);
    const p = await db.from("ai_builder_projects").insert({ user_id: owner.data.user.id, name: `TESTE-HOMOLOG ${label}`, source_prompt: "TESTE-HOMOLOG: cadastro sintético" }).select("id").single();
    if (p.error || !p.data) throw new Error("projeto de teste não criado: " + p.error?.message);
    const { materializeEntityTables } = await import("../nexora-engine-v2/orchestrator.server");
    const m = await materializeEntityTables(p.data.id as string, [{ slug: ENTITY, label: "Homologação", singular: "Registro", fields: [
      { name: "titulo", label: "Título", type: "text", required: true },
      { name: "valor", label: "Valor", type: "money", required: false },
    ] }]);
    if (!m.ok) throw new Error("tabela de teste não criada pelo executor seguro: " + m.error);
    expect(m.tables[ENTITY]).toBe(recordTable(p.data.id as string, ENTITY));
    return { id: p.data.id as string, table: m.tables[ENTITY]! };
  }
  async function signup(project: string, n: string) {
    const { appSignup } = await import("../app-auth.server");
    const s = await appSignup(project, `TESTE-HOMOLOG ${n}`, `teste-homolog-${randomUUID()}@example.invalid`, randomUUID() + "Aa1!", "203.0.113." + Math.floor(Math.random() * 200));
    const { sessionHint } = await import("../app-auth");
    return { token: s.s, id: sessionHint(s.s)?.u ?? "" };
  }

  beforeAll(async () => {
    process.env["SUPABASE_URL"] = url;
    process.env["SUPABASE_SERVICE_ROLE_KEY"] = serviceKey;
    process.env["APP_AUTH_SECRET"] = authSecret;
    db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    log("ambiente isolado:", host, "| projeto do app excluído pela guarda");
    const a = await makeProject("A"), b = await makeProject("B");
    projectA = a.id; tableA = a.table; projectB = b.id; tableB = b.table;
    user1 = await signup(projectA, "usuário 1"); user2 = await signup(projectA, "usuário 2"); userB = await signup(projectB, "usuário B");
    log("projetos:", short(projectA), short(projectB), "| contas:", short(user1.id), short(user2.id), short(userB.id));
  });
  afterAll(async () => { for (const id of owners) await db.auth.admin.deleteUser(id).catch(() => undefined); });

  it("create → resposta HTTP → linha confirmada no banco → releitura", async () => {
    const before = await count(tableA);
    const put = await call({ a: "put", p: projectA, e: ENTITY, id: recordId, row: { titulo: "TESTE-HOMOLOG registro", valor: 1450.8 } }, user1.token);
    expect(put.status).toBe(200); expect(put.json.ok).toBe(true);
    const direct = await db.from(tableA).select("id,user_id,titulo,valor").eq("id", recordId);
    expect(direct.error).toBeNull(); expect(direct.data).toHaveLength(1);
    expect(direct.data![0]).toMatchObject({ id: recordId, user_id: user1.id, titulo: "TESTE-HOMOLOG registro" });
    expect(Number(direct.data![0]!["valor"])).toBe(1450.8);
    const after = await count(tableA);
    expect(after).toBe(before + 1);
    log("gravação real confirmada | linhas antes:", before, "depois:", after, "| registro:", short(recordId));
    vi.resetModules(); // simula recarregar: novo grafo de módulos, novo cliente, mesma sessão
    const list = await call({ a: "list", p: projectA, e: [ENTITY] }, user1.token);
    expect(list.status).toBe(200);
    expect(list.json.rows?.[ENTITY]?.map((r) => r["id"])).toContain(recordId);
    expect(list.json.rows?.[ENTITY]?.[0]).not.toHaveProperty("user_id");
    log("read-after-write após recarregar: OK");
  });

  it("sessão ausente, adulterada, expirada e de outro segredo → 401, nada gravado", async () => {
    const before = await count(tableA);
    const body = { a: "put", p: projectA, e: ENTITY, id: randomUUID(), row: { titulo: "TESTE-HOMOLOG negado" } };
    const expired = await signToken({ u: user1.id, p: projectA, k: "s", r: "client" }, authSecret, -10);
    const forged = await signToken({ u: user1.id, p: projectA, k: "s", r: "owner" }, "segredo-errado-de-teste", 600);
    const tampered = user1.token.slice(0, -2) + (user1.token.endsWith("AA") ? "BB" : "AA");
    for (const [name, token] of [["ausente", undefined], ["adulterada", tampered], ["expirada", expired], ["outro segredo", forged]] as const) {
      const r = await call(body, token);
      expect(r.status, name).toBe(401); expect(r.json.ok, name).toBeUndefined();
      log("sessão", name, "→", r.status);
    }
    expect(await count(tableA)).toBe(before);
  });

  it("isolamento entre usuários do mesmo projeto", async () => {
    const list = await call({ a: "list", p: projectA, e: [ENTITY] }, user2.token);
    expect(list.status).toBe(200); expect(list.json.rows?.[ENTITY]).toEqual([]);
    const overwrite = await call({ a: "put", p: projectA, e: ENTITY, id: recordId, row: { titulo: "TESTE-HOMOLOG invasão" } }, user2.token);
    expect(overwrite.json.ok).toBeUndefined(); expect(overwrite.status).toBe(409);
    await call({ a: "del", p: projectA, e: ENTITY, id: recordId }, user2.token);
    const direct = await db.from(tableA).select("user_id,titulo").eq("id", recordId).single();
    expect(direct.data).toMatchObject({ user_id: user1.id, titulo: "TESTE-HOMOLOG registro" });
    log("usuário 2 não lê, não sobrescreve e não exclui o registro do usuário 1");
  });

  it("isolamento entre projetos e entidade não autorizada", async () => {
    const beforeB = await count(tableB);
    const cross = await call({ a: "put", p: projectB, e: ENTITY, id: randomUUID(), row: { titulo: "TESTE-HOMOLOG cruzado" } }, user1.token);
    expect(cross.status).toBe(401);
    const foreign = await call({ a: "list", p: projectA, e: [ENTITY] }, userB.token);
    expect(foreign.status).toBe(401);
    expect(await count(tableB)).toBe(beforeB);
    const unknown = await call({ a: "put", p: projectA, e: "nao_autorizada", id: randomUUID(), row: { titulo: "x" } }, user1.token);
    expect(unknown.status).toBe(404); expect(unknown.json.ok).toBeUndefined();
    const system = await call({ a: "list", p: projectA, e: ["app_end_users"] }, user1.token);
    expect(system.status).toBe(404);
    log("projeto cruzado → 401 | entidade não autorizada → 404");
  });

  it("RLS: chave pública não lê nem grava as tabelas de cadastro e de contas", async () => {
    const pub = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    for (const t of [tableA, "app_end_users", "saas_schema_versions"]) {
      const r = await pub.from(t).select("*").limit(5);
      expect(r.data ?? [], t).toEqual([]);
      log("leitura pública de", t === tableA ? "tabela de cadastro" : t, "→", r.error ? "negada (" + r.error.code + ")" : "0 linhas");
    }
    const w = await pub.from(tableA).insert({ id: randomUUID(), user_id: user1.id, titulo: "TESTE-HOMOLOG anon" });
    expect(w.error).not.toBeNull();
    const still = await db.from(tableA).select("id").eq("titulo", "TESTE-HOMOLOG anon");
    expect(still.data).toEqual([]);
  });

  it("falha real de rede no banco nunca devolve sucesso", async () => {
    const before = await count(tableA);
    vi.resetModules();
    process.env["SUPABASE_URL"] = "http://127.0.0.1:9"; // porta fechada: conexão recusada de verdade
    try {
      const r = await call({ a: "put", p: projectA, e: ENTITY, id: randomUUID(), row: { titulo: "TESTE-HOMOLOG sem rede" } }, user1.token);
      expect(r.status).not.toBe(200); expect(r.json.ok).toBeUndefined();
      log("banco inacessível →", r.status, "(sem sucesso simulado)");
    } finally { process.env["SUPABASE_URL"] = url; vi.resetModules(); }
    expect(await count(tableA)).toBe(before);
  });
});
