import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { deriveKeys, sealDocument } from "../../vault/crypto";
import { assertHttpActivation, connectionSchema, httpRequestSchema, interpolateHttpBody, interpolateWorkflowText, isPublicAddress, publicHttpsUrl, redactHttpResponse, HTTP_MAX_BYTES, type HttpRequest } from "../http-request";
import { executeHttpRequestStep } from "../http-request.server";
import { runWorkflow, validateWorkflowDef } from "../workflow.server";
import { executeActions, runAutomation } from "../agent.server";

const OWNER = "10000000-0000-4000-8000-000000000001";
const CONNECTION = "10000000-0000-4000-8000-000000000002";
const MASTER = "test-only-encryption-material-32-characters";
const TOKEN = "test-only-provider-credential";
const request: HttpRequest = { connectionId: CONNECTION, url: "https://api.example.com/items", method: "POST", body: { name: "Teste" } };
const connection = { allowedOrigins: ["https://api.example.com"], allowedMethods: ["GET", "POST"], auth: { type: "bearer", secretField: "token" } };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const dns = () => json({ Status: 0, Answer: [{ type: 1, data: "93.184.216.34" }] });

async function vaultClient(options: { owner?: string; plain?: boolean; config?: Record<string, unknown> } = {}) {
  const sealed = await sealDocument(await deriveKeys(MASTER, `${OWNER}:root`), { ...connection, token: TOKEN, ...options.config }, ["username"]);
  const row = { user_id: options.owner ?? OWNER, project_id: null, data: options.plain ? { ...connection, token: TOKEN } : sealed.data, encrypted_fields: sealed.fields };
  const eq = vi.fn();
  const chain = { select: vi.fn(), eq, maybeSingle: vi.fn(async () => ({ data: row, error: null })) };
  chain.select.mockReturnValue(chain); eq.mockReturnValue(chain);
  return { client: { from: vi.fn(() => chain) } as unknown as SupabaseClient<Database>, eq };
}

beforeEach(() => vi.stubEnv("NEXORA_VAULT_MASTER_KEY", MASTER));
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("contrato HTTP e isolamento de destinos", () => {
  it("limita o tempo padrão a 30s e o máximo a 60s", () => {
    expect(httpRequestSchema.parse(request).timeoutMs).toBe(30_000);
    expect(httpRequestSchema.safeParse({ ...request, timeoutMs: 60_000 }).success).toBe(true);
    expect(httpRequestSchema.safeParse({ ...request, timeoutMs: 60_001 }).success).toBe(false);
  });
  it("não guarda autenticação inline na definição", () => {
    expect(httpRequestSchema.safeParse({ ...request, auth: { token: TOKEN } }).success).toBe(false);
    expect(httpRequestSchema.safeParse({ ...request, headers: { Authorization: `Bearer ${TOKEN}` } }).success).toBe(false);
    expect(httpRequestSchema.safeParse({ ...request, headers: { "x-api-key": TOKEN } }).success).toBe(false);
  });
  it("bloqueia cabeçalhos de roteamento, cookie e quebra de linha", () => {
    for (const headers of [{ Host: "localhost" }, { Cookie: "x=1" }, { "X-Forwarded-Host": "localhost" }, { "X-Test": "x\r\ny" }]) {
      expect(httpRequestSchema.safeParse({ ...request, headers }).success).toBe(false);
    }
  });
  it("recusa corpo em GET e métodos não suportados", () => {
    expect(httpRequestSchema.safeParse({ ...request, method: "GET" }).success).toBe(false);
    expect(httpRequestSchema.safeParse({ ...request, method: "TRACE" }).success).toBe(false);
  });
  it("limita o tamanho da definição e do corpo", () => {
    expect(httpRequestSchema.safeParse({ ...request, body: "x".repeat(HTTP_MAX_BYTES) }).success).toBe(false);
  });
  it("recusa ciclos e profundidade excessiva no corpo antes da validação recursiva", () => {
    const cyclic: Record<string, unknown> = {}; cyclic["self"] = cyclic;
    expect(httpRequestSchema.safeParse({ ...request, body: cyclic }).success).toBe(false);
    let deep: unknown = "fim";
    for (let i = 0; i < 22; i++) deep = { next: deep };
    expect(httpRequestSchema.safeParse({ ...request, body: deep }).success).toBe(false);
    expect(httpRequestSchema.safeParse({ ...request, body: "{{cliente..id}}" }).success).toBe(false);
  });
  for (const url of [
    "http://example.com", "https://localhost", "https://foo.local", "https://metadata.google.internal",
    "https://127.0.0.1", "https://2130706433", "https://0x7f000001", "https://127.1",
    "https://10.0.0.1", "https://172.16.0.1", "https://192.168.0.1", "https://169.254.169.254",
    "https://100.64.0.1", "https://224.0.0.1", "https://0.0.0.0", "https://192.0.2.1",
    "https://[::1]", "https://[fc00::1]", "https://[fe80::1]", "https://[::ffff:127.0.0.1]",
    "https://example.com.", "https://user:password@example.com", "https://example.com:8443", "https://example.com/#fragment",
  ]) it(`bloqueia ${url}`, () => expect(() => publicHttpsUrl(url)).toThrow());
  it("aceita apenas endereços globalmente roteáveis", () => {
    expect(isPublicAddress("8.8.8.8")).toBe(true);
    expect(isPublicAddress("2001:4860:4860::8888")).toBe(true);
    expect(isPublicAddress("2001:db8::1")).toBe(false);
  });
  it("não permite variável no domínio ou origens com wildcard", () => {
    expect(httpRequestSchema.safeParse({ ...request, url: "https://{{a.host}}/items" }).success).toBe(false);
    expect(connectionSchema.safeParse({ ...connection, allowedOrigins: ["https://*.example.com"] }).success).toBe(false);
  });
});

describe("variáveis e proteção de saída", () => {
  const results = new Map([["cliente", { output: '{"id":42}', data: { id: 42, nested: { active: true }, path: "a/b?x=y" } }]]);
  it("preserva tipos JSON no corpo e acessa campos encadeados", () => {
    expect(interpolateHttpBody({ id: "{{cliente.id}}", active: "{{cliente.nested.active}}" }, results)).toEqual({ id: 42, active: true });
  });
  it("codifica variáveis de URL sem mudar o destino", () => {
    expect(interpolateWorkflowText("https://example.com/{{cliente.path}}", results, true, true)).toBe("https://example.com/a%2Fb%3Fx%3Dy");
  });
  it("falha quando variável falta e não acessa protótipos", () => {
    expect(() => interpolateHttpBody("{{cliente.ausente}}", results)).toThrow();
    expect(() => interpolateHttpBody("{{cliente.constructor}}", results)).toThrow();
    expect(() => interpolateHttpBody(JSON.parse('{"__proto__":"x"}'), results)).toThrow();
  });
  it("remove credenciais de JSON, texto e eco codificado", () => {
    expect(redactHttpResponse({ access_token: "novo", echo: TOKEN, text: `Bearer ${TOKEN}`, encoded: btoa(TOKEN) }, [TOKEN])).toEqual({
      access_token: "[credencial omitida]", echo: "[credencial omitida]", text: "Bearer [credencial omitida]", encoded: "[credencial omitida]",
    });
  });
});

describe("execução HTTP usando cofre real de criptografia", () => {
  it("busca por dono, decifra só no servidor e entrega JSON seguro", async () => {
    const { client, eq } = await vaultClient();
    const send = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      if (String(url).startsWith("https://cloudflare-dns.com/")) return dns();
      expect(new Headers(init?.headers).get("authorization")).toBe(`Bearer ${TOKEN}`);
      expect(init?.redirect).toBe("manual");
      return json({ id: 42, echo: TOKEN });
    });
    vi.stubGlobal("fetch", send);
    const result = await executeHttpRequestStep({ supabase: client, userId: OWNER, request, results: new Map() });
    expect(eq).toHaveBeenCalledWith("user_id", OWNER);
    expect(result.httpStatus).toBe(200);
    expect(result.data).toEqual({ id: 42, echo: "[credencial omitida]" });
    expect(result.output).not.toContain(TOKEN);
    expect(send).toHaveBeenCalledTimes(3);
  });
  it("não usa credencial de outra pessoa", async () => {
    const { client } = await vaultClient({ owner: "outro" });
    const send = vi.fn(); vi.stubGlobal("fetch", send);
    await expect(executeHttpRequestStep({ supabase: client, userId: OWNER, request, results: new Map() })).rejects.toMatchObject({ code: "connection_unavailable" });
    expect(send).not.toHaveBeenCalled();
  });
  it("não aceita credencial não cifrada", async () => {
    const { client } = await vaultClient({ plain: true });
    const send = vi.fn(); vi.stubGlobal("fetch", send);
    await expect(executeHttpRequestStep({ supabase: client, userId: OWNER, request, results: new Map() })).rejects.toMatchObject({ code: "credential_unavailable" });
    expect(send).not.toHaveBeenCalled();
  });
  it("não envia credencial a origem ou método não autorizado", async () => {
    const { client } = await vaultClient(); const send = vi.fn(); vi.stubGlobal("fetch", send);
    for (const req of [{ ...request, url: "https://evil.example.com/items" }, { ...request, method: "DELETE" as const }]) {
      await expect(executeHttpRequestStep({ supabase: client, userId: OWNER, request: req, results: new Map() })).rejects.toMatchObject({ code: "connection_denied" });
    }
    expect(send).not.toHaveBeenCalled();
  });
  it("bloqueia DNS privado mesmo que haja outro endereço público", async () => {
    const { client } = await vaultClient();
    const send = vi.fn(async () => json({ Status: 0, Answer: [{ type: 1, data: "8.8.8.8" }, { type: 1, data: "10.0.0.1" }] }));
    vi.stubGlobal("fetch", send);
    await expect(executeHttpRequestStep({ supabase: client, userId: OWNER, request, results: new Map() })).rejects.toMatchObject({ code: "ssrf_blocked" });
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("falha fechado quando DNS não confirma endereço público", async () => {
    const { client } = await vaultClient(); vi.stubGlobal("fetch", vi.fn(async () => json({ Status: 2 })));
    await expect(executeHttpRequestStep({ supabase: client, userId: OWNER, request, results: new Map() })).rejects.toMatchObject({ code: "dns_unavailable" });
  });
  it.each([301, 302, 307, 400, 401, 403, 429, 500, 503])("não segue ou repete HTTP %i", async (status) => {
    const { client } = await vaultClient();
    const send = vi.fn(async (url: RequestInfo | URL) => String(url).includes("cloudflare-dns.com") ? dns() : json({ secret: TOKEN }, status));
    vi.stubGlobal("fetch", send);
    await expect(executeHttpRequestStep({ supabase: client, userId: OWNER, request, results: new Map() })).rejects.toMatchObject({ httpStatus: status });
    expect(send).toHaveBeenCalledTimes(3);
  });
  it("trata 204 vazio como sucesso", async () => {
    const { client } = await vaultClient(); vi.stubGlobal("fetch", vi.fn(async (url: RequestInfo | URL) => String(url).includes("cloudflare-dns.com") ? dns() : new Response(null, { status: 204 })));
    expect((await executeHttpRequestStep({ supabase: client, userId: OWNER, request, results: new Map() })).httpStatus).toBe(204);
  });
  it("limita resposta sem content-length", async () => {
    const { client } = await vaultClient();
    vi.stubGlobal("fetch", vi.fn(async (url: RequestInfo | URL) => String(url).includes("cloudflare-dns.com") ? dns() : new Response("x".repeat(HTTP_MAX_BYTES + 1), { headers: { "content-type": "text/plain" } })));
    await expect(executeHttpRequestStep({ supabase: client, userId: OWNER, request, results: new Map() })).rejects.toMatchObject({ code: "response_too_large" });
  });
  it("aborta também resposta que fica aberta depois dos cabeçalhos", async () => {
    const { client } = await vaultClient();
    vi.stubGlobal("fetch", vi.fn(async (url: RequestInfo | URL) => String(url).includes("cloudflare-dns.com") ? dns() : new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode("inicio")); } }), { headers: { "content-type": "text/plain" } })));
    await expect(executeHttpRequestStep({ supabase: client, userId: OWNER, request: { ...request, timeoutMs: 1000 }, results: new Map() })).rejects.toMatchObject({ code: "timeout" });
  });
  it("não repete erro de JSON ou validação posterior ao envio", async () => {
    const { client } = await vaultClient();
    const send = vi.fn(async (url: RequestInfo | URL) => String(url).includes("cloudflare-dns.com") ? dns() : new Response("{", { headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", send);
    const run = await runWorkflow({ supabase: client, userId: OWNER, level: "plus", def: { steps: [{ id: "req", kind: "http_request", http: request }] }, goal: "Teste" });
    expect(run.steps[0]).toMatchObject({ status: "error", errorCode: "invalid_json", attempts: 1 });
    expect(send).toHaveBeenCalledTimes(3);
  });
  it("autentica com cabeçalho próprio e Basic sem expor eco", async () => {
    for (const auth of [{ type: "header", name: "x-api-key", secretField: "token" }, { type: "basic", usernameField: "username", passwordField: "token" }]) {
      const { client } = await vaultClient({ config: { auth, username: "test-user" } });
      vi.stubGlobal("fetch", vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
        if (String(url).includes("cloudflare-dns.com")) return dns();
        const headers = new Headers(init?.headers);
        const echo = headers.get(auth.type === "header" ? "x-api-key" : "authorization");
        expect(echo).toBe(auth.type === "header" ? TOKEN : `Basic ${btoa(`test-user:${TOKEN}`)}`);
        return json({ echo });
      }));
      expect((await executeHttpRequestStep({ supabase: client, userId: OWNER, request, results: new Map() })).output).not.toContain(TOKEN);
    }
  });
});

describe("integração com o motor existente", () => {
  it("executa uma chamada e usa sua propriedade na etapa seguinte", async () => {
    const { client } = await vaultClient(); let calls = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      if (String(url).includes("cloudflare-dns.com")) return dns();
      calls++;
      if (calls === 2) expect(JSON.parse(String(init?.body))).toEqual({ clientId: 42 });
      return json(calls === 1 ? { id: 42 } : { saved: true });
    }));
    const run = await runWorkflow({ supabase: client, userId: OWNER, level: "plus", goal: "Teste", def: { steps: [
      { id: "cliente", kind: "http_request", http: request },
      { id: "pedido", kind: "http_request", http: { ...request, body: { clientId: "{{cliente.id}}" } }, dependsOn: ["cliente"] },
      { id: "check", kind: "validate", prompt: "{{pedido.saved}}", dependsOn: ["pedido"], expect: { contains: "true" } },
    ] } });
    expect(run.status).toBe("success"); expect(calls).toBe(2); expect(run.steps[2]?.status).toBe("success");
  });
  it("rejeita ciclos, variável sem dependência e dependência no mesmo grupo paralelo", () => {
    expect(validateWorkflowDef({ steps: [{ id: "a", kind: "task", dependsOn: ["b"] }, { id: "b", kind: "task", dependsOn: ["a"] }] }).ok).toBe(false);
    expect(validateWorkflowDef({ steps: [{ id: "a", kind: "task" }, { id: "b", kind: "http_request", http: { ...request, body: "{{a.id}}" } }] }).ok).toBe(false);
    expect(validateWorkflowDef({ steps: [{ id: "a", kind: "task", parallel: true }, { id: "b", kind: "task", parallel: true, dependsOn: ["a"] }] }).ok).toBe(false);
  });
  it("recusa payloads malformados sem lançar exceção", () => {
    for (const step of [null, {}, { id: "a", kind: "task", dependsOn: {} }, { id: "a", kind: "http_request" }]) expect(validateWorkflowDef({ steps: [step] }).ok).toBe(false);
  });
  it("não permite repetição automática de HTTP", () => {
    expect(validateWorkflowDef({ steps: [{ id: "a", kind: "http_request", http: request, retries: 1 }] }).ok).toBe(false);
  });
  it("mantém conexões externas no Plus inclusive com uma única etapa", async () => {
    const { client } = await vaultClient(); const send = vi.fn(); vi.stubGlobal("fetch", send);
    const run = await runWorkflow({ supabase: client, userId: OWNER, level: "medium", def: { steps: [{ id: "a", kind: "http_request", http: request }] }, goal: "Teste" });
    expect(run.status).toBe("error"); expect(send).not.toHaveBeenCalled();
    expect((await executeActions([{ type: "create_automation", name: "Teste", workflow_def: { steps: [{ id: "a", kind: "http_request", http: request }] } }], { supabase: { from: () => ({ insert: async () => ({}) }) }, userId: OWNER, conversationId: null, level: "medium" }))[0]?.ok).toBe(false);
  });
  it("a IA não cria HTTP por uma ação sem revisão, mesmo no Plus", async () => {
    const inserts: string[] = [];
    const result = await executeActions([{ type: "create_automation", name: "Teste", workflow_def: { steps: [{ id: "a", kind: "http_request", http: request }] } }], { supabase: { from: (table: string) => ({ insert: async () => { inserts.push(table); return {}; } }) }, userId: OWNER, conversationId: null, level: "plus" });
    expect(result[0]?.ok).toBe(false);
    expect(inserts).not.toContain("assistant_automations");
  });
  it("o chat não reativa HTTP sem a confirmação da interface", async () => {
    const update = vi.fn();
    const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: { workflow_def: { steps: [{ kind: "http_request" }] } }, error: null }), update };
    const result = await executeActions([{ type: "toggle_automation", id: "automation", status: "active" }], { supabase: { from: (table: string) => table === "assistant_activity" ? { insert: async () => ({}) } : chain }, userId: OWNER, conversationId: null, level: "plus" });
    expect(result[0]?.ok).toBe(false); expect(update).not.toHaveBeenCalled();
  });
  it("limita grupos paralelos a seis tarefas simultâneas", async () => {
    let active = 0; let peak = 0;
    const client = { from: () => ({ insert: async () => { active++; peak = Math.max(peak, active); await new Promise((r) => setTimeout(r, 5)); active--; return { error: null }; } }) };
    const run = await runWorkflow({ supabase: client, userId: OWNER, level: "plus", goal: "Teste", def: { steps: Array.from({ length: 25 }, (_, i) => ({ id: `task${i}`, kind: "task" as const, title: "Teste", parallel: true })) } });
    expect(run.status).toBe("success"); expect(peak).toBe(6);
  });
});

describe("automação externa: pausa e histórico", () => {
  function automationClient(cached = false, vaultRow?: Record<string, unknown>) {
    let status = "active";
    let updatedAt = "2026-11-25T12:00:00.000Z";
    const updates: Record<string, unknown>[] = []; const runs: Record<string, unknown>[] = []; const lookups: [string, unknown][] = [];
    const from = (table: string) => {
      let patch: Record<string, unknown> | undefined;
      const filters: [string, unknown][] = [];
      const finish = () => {
        if (patch) {
          if (filters.some(([key, value]) => (key === "status" && value !== status) || (key === "updated_at" && value !== updatedAt))) return { data: null, error: null };
          updates.push(patch); if (typeof patch["status"] === "string") status = patch["status"];
          if (typeof patch["updated_at"] === "string") updatedAt = patch["updated_at"];
          return { data: { id: "automation", updated_at: updatedAt }, error: null };
        }
        if (table === "nx_vault_files" && vaultRow) return { data: vaultRow, error: null };
        return { data: table === "assistant_automation_runs" ? cached ? { status: "success", output: "já executada" } : null : [], error: null };
      };
      const chain = {
        select: (..._a: unknown[]) => chain, eq: (key: string, value: unknown) => { filters.push([key, value]); return chain; }, contains: (key: string, value: unknown) => { lookups.push([key, value]); return chain; },
        order: (..._a: unknown[]) => chain, limit: (..._a: unknown[]) => chain, gte: (..._a: unknown[]) => chain, lte: (..._a: unknown[]) => chain,
        update: (p: Record<string, unknown>) => { patch = p; return chain; },
        insert: async (p: Record<string, unknown>) => { if (table === "assistant_automation_runs") runs.push(p); return { error: null }; },
        maybeSingle: async () => finish(), then: (resolve: (x: unknown) => unknown) => Promise.resolve(finish()).then(resolve),
      };
      return chain;
    };
    return { client: { from }, updates, runs, lookups };
  }
  const automation = { id: "automation", user_id: OWNER, name: "Teste", status: "active", updated_at: "2026-11-25T12:00:00.000Z", automation_kind: "complex", schedule_kind: "manual", retry_count: 0, max_attempts: 3,
    workflow_def: { steps: [{ id: "req", kind: "http_request", http: request }] } };
  it("não repete janela concluída e consulta idempotência no JSON existente", async () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-11-25T12:00:00Z"));
    try {
      const { client, updates, runs, lookups } = automationClient(true);
      expect(await runAutomation(client, OWNER, automation, "manual", "plus")).toEqual({ status: "success", output: "já executada" });
      expect(lookups).toEqual([["output_json", { idempotency_key: "automation:manual:2026-11-25T12:00" }]]);
      expect(updates).toHaveLength(0); expect(runs).toHaveLength(0);
    } finally { vi.useRealTimers(); }
  });
  it("ativação exige confirmação da versão atual", () => {
    expect(() => assertHttpActivation({ ...automation, processing_status: "idle" }, automation.updated_at, false)).toThrow();
    expect(() => assertHttpActivation({ ...automation, processing_status: "idle" }, "versão antiga", true)).toThrow();
    expect(() => assertHttpActivation({ ...automation, processing_status: "running" }, automation.updated_at, true)).toThrow();
    expect(() => assertHttpActivation({ ...automation, processing_status: "idle" }, automation.updated_at, true)).not.toThrow();
  });
  it("autocorreção: leitura GET com falha passageira antes do envio é reagendada, sem pausar", async () => {
    const sealed = await sealDocument(await deriveKeys(MASTER, `${OWNER}:root`), { ...connection, token: TOKEN }, ["username"]);
    const { client, updates, runs } = automationClient(false, { user_id: OWNER, project_id: null, data: sealed.data, encrypted_fields: sealed.fields });
    const fetchMock = vi.fn(async () => { throw new TypeError("network"); });
    vi.stubGlobal("fetch", fetchMock);
    const getFlow = { ...automation, workflow_def: { steps: [{ id: "req", kind: "http_request", http: { connectionId: CONNECTION, url: "https://api.example.com/items", method: "GET" } }] } };
    const run = await runAutomation(client, OWNER, getFlow, "manual", "plus");
    expect(run.status).toBe("error");
    expect(fetchMock).toHaveBeenCalledTimes(1); // only the DNS check; the service was never called
    expect(updates.at(-1)).toMatchObject({ status: "active", processing_status: "retry", retry_count: 1 });
    expect(typeof updates.at(-1)?.["next_run_at"]).toBe("string");
    expect(runs.at(-1)?.["output_json"]).toMatchObject({ will_retry: true, diagnosis: { category: "destination_check", delivery: "not_sent" }, self_heal: { attempt: 1 } });
  });
  it("autocorreção: a mesma falha vinda de evento externo pausa sem repetir", async () => {
    const sealed = await sealDocument(await deriveKeys(MASTER, `${OWNER}:root`), { ...connection, token: TOKEN }, ["username"]);
    const { client, updates } = automationClient(false, { user_id: OWNER, project_id: null, data: sealed.data, encrypted_fields: sealed.fields });
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("network"); }));
    const getFlow = { ...automation, workflow_def: { steps: [{ id: "req", kind: "http_request", http: { connectionId: CONNECTION, url: "https://api.example.com/items", method: "GET" } }] } };
    await runAutomation(client, OWNER, getFlow, "webhook", "plus", "event-9");
    expect(updates.at(-1)).toMatchObject({ status: "paused", next_run_at: null, processing_status: "error" });
  });
  it("pausa sem reagendar após falha HTTP e guarda os resultados das etapas", async () => {
    const { client, updates, runs } = automationClient();
    // Missing Vault connection fails safely before sending anything.
    vi.stubGlobal("fetch", vi.fn());
    const run = await runAutomation(client, OWNER, automation, "manual", "plus");
    expect(run.status).toBe("error");
    expect(updates.at(-1)).toMatchObject({ status: "paused", next_run_at: null, processing_status: "error" });
    expect(runs.at(-1)?.["output_json"]).toMatchObject({ will_retry: false, diagnosis: { category: "not_authorized", delivery: "not_sent" } });
    expect(runs.at(-1)?.["output_json"]).not.toHaveProperty("self_heal");
    expect(runs.at(-1)?.["steps"]).toEqual([expect.objectContaining({ id: "req", status: "error", attempts: 1 })]);
  });
  it("a aquisição atômica impede duas execuções externas simultâneas", async () => {
    const { client, updates } = automationClient();
    await Promise.all([runAutomation(client, OWNER, automation, "manual", "plus"), runAutomation(client, OWNER, automation, "manual", "plus")]);
    expect(updates.filter((p) => p["processing_status"] === "running")).toHaveLength(1);
  });
  it("não executa automação pertencente a outra conta", async () => {
    const { client, updates } = automationClient();
    expect((await runAutomation(client, "outro", automation, "manual", "plus")).status).toBe("error"); expect(updates).toHaveLength(0);
  });
  it("não executa definição desatualizada ou alterada enquanto aguardava", async () => {
    const { client, updates } = automationClient();
    const stale = { ...automation, updated_at: "2026-11-24T12:00:00.000Z" };
    expect((await runAutomation(client, OWNER, stale, "manual", "plus")).status).toBe("error");
    expect(updates).toHaveLength(0);
  });
  it("não pausa nem modifica uma automação quando falta nível Plus", async () => {
    const { client, updates } = automationClient();
    expect((await runAutomation(client, OWNER, automation, "manual", "medium")).status).toBe("error");
    expect(updates).toHaveLength(0);
  });
  it("webhooks têm chave por evento, não agrupam eventos do mesmo minuto", async () => {
    const { client, lookups } = automationClient(true);
    await runAutomation(client, OWNER, automation, "webhook", "plus", "event-1");
    await runAutomation(client, OWNER, automation, "webhook", "plus", "event-2");
    expect(lookups).toEqual([["output_json", { idempotency_key: "automation:webhook:event-1" }], ["output_json", { idempotency_key: "automation:webhook:event-2" }]]);
  });
  it("não executa webhook sem identidade de evento", async () => {
    const { client, updates } = automationClient();
    expect((await runAutomation(client, OWNER, automation, "webhook", "plus")).status).toBe("error");
    expect(updates).toHaveLength(0);
  });
});