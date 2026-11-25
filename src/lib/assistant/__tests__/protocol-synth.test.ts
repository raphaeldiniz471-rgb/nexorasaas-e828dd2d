import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { compileProtocol, documentedDraft, isProtocolRequest, parseCurl, sanitizeProtocolText, synthesizeCurl, DRAFT_CONNECTION } from "../protocol-synth";
import { saveProtocolAutomationForUser, synthesizeProtocolTurn } from "../protocol-synth.server";
import { validateWorkflowDef } from "../workflow.server";
import { decryptValue, deriveKeys } from "../../vault/crypto";

const TOKEN = "test-only-provider-credential";
const USER = "10000000-0000-4000-8000-000000000001";
const MESSAGE = "10000000-0000-4000-8000-000000000003";
const MASTER = "test-only-encryption-material-32-characters";
const curl = `curl -X POST https://api.example.com/v1/messages -H "Authorization: Bearer ${TOKEN}" -H "Content-Type: application/json" -d '{"phone":"5511999999999","text":"Olá"}'`;

beforeEach(() => vi.stubEnv("NEXORA_VAULT_MASTER_KEY", MASTER));
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("interpretação de cURL", () => {
  it("extrai método, destino e corpo, guardando apenas o tipo da credencial", () => {
    const step = parseCurl(curl);
    expect(step.request).toMatchObject({ method: "POST", url: "https://api.example.com/v1/messages", body: { phone: "5511999999999", text: "Olá" } });
    expect(step.auth).toEqual({ type: "bearer", secretField: "token" });
    expect(JSON.stringify(step)).not.toContain(TOKEN);
  });
  it("remove credenciais do texto antes de qualquer histórico ou modelo", () => {
    const safe = sanitizeProtocolText(`${curl}\ncurl -u admin:${TOKEN} https://api.example.com/x\napi_key=${TOKEN}`);
    expect(safe).not.toContain(TOKEN);
    expect(synthesizeCurl(curl).draft).toBeDefined();
  });
  it("cria cabeçalho e Basic protegidos sem manter o valor", () => {
    expect(parseCurl(`curl https://api.example.com/x -H 'x-api-key: ${TOKEN}'`).auth).toEqual({ type: "header", name: "x-api-key", secretField: "token" });
    expect(parseCurl(`curl https://api.example.com/x -u 'usuario:${TOKEN}'`).auth.type).toBe("basic");
  });
  it.each([
    "curl https://api.example.com/x; rm -rf /",
    "curl https://api.example.com/x $(id)",
    "curl -d @arquivo.json https://api.example.com/x",
    "curl -L https://api.example.com/x",
    "curl http://api.example.com/x",
    "curl https://127.0.0.1/x",
    "curl https://api.example.com/x?api_key=[CHAVE_PROTEGIDA]",
    `curl -X POST https://api.example.com/x -d '{"password":"x"}'`,
  ])("recusa entrada perigosa ou não comprovada: %s", (input) => expect(() => parseCurl(input)).toThrow());
  it("monta etapas sequenciais com conexões distintas e sem repetição", () => {
    const draft = synthesizeCurl(`${curl}\ncurl https://api.example.com/v1/status`).draft!;
    const def = compileProtocol(draft, [DRAFT_CONNECTION, "10000000-0000-4000-8000-000000000004"], {});
    expect(def.steps[1]).toMatchObject({ dependsOn: ["etapa1"], retries: 0, http: { connectionId: "10000000-0000-4000-8000-000000000004" } });
    expect(validateWorkflowDef(def).ok).toBe(true);
  });
});

describe("documentação interpretada", () => {
  const draft = { version: 1, name: "Mensagens", source: "documented", steps: [{ id: "etapa1", auth: { type: "bearer", secretField: "token" },
    request: { connectionId: DRAFT_CONNECTION, url: "https://api.example.com/v1/messages", method: "POST", headers: {}, body: { phone: "{{input.telefone}}", text: "{{input.mensagem}}" } } }] };
  const docs = "POST https://api.example.com/v1/messages Authorization Bearer. Body JSON: phone, text.";
  it("aceita somente destino, método e campos presentes na documentação", () => {
    expect(documentedDraft(draft, docs).steps[0]?.request.url).toBe("https://api.example.com/v1/messages");
    expect(() => documentedDraft({ ...draft, steps: [{ ...draft.steps[0], request: { ...draft.steps[0]!.request, url: "https://evil.example/v1/messages" } }] }, docs)).toThrow();
    expect(() => documentedDraft({ ...draft, steps: [{ ...draft.steps[0], request: { ...draft.steps[0]!.request, body: { invented: "x" } } }] }, docs)).toThrow();
  });
  it("exige preenchimento dos dados do usuário antes de compilar", () => {
    expect(() => compileProtocol(documentedDraft(draft, docs), [DRAFT_CONNECTION], { telefone: "5511" })).toThrow();
    expect(compileProtocol(documentedDraft(draft, docs), [DRAFT_CONNECTION], { telefone: "5511", mensagem: "Oi" }).steps[0]?.http.body).toEqual({ phone: "5511", text: "Oi" });
  });
  it("pergunta dados ausentes sem chamar IA nem criar rascunho", async () => {
    const plan = await synthesizeProtocolTurn("Quero automatizar minha API de mensagens", []);
    expect(plan.reply).toContain("Para não inventar");
    expect((plan as { protocol?: unknown }).protocol).toBeUndefined();
  });
  it("detecta continuação apenas do fluxo de integração", () => {
    expect(isProtocolRequest("Integrar com a API https://api.example.com")).toBe(true);
    expect(isProtocolRequest("Qual a capital do Brasil?")).toBe(false);
  });
});

function db(protocol: unknown, failAutomation = false) {
  const inserts: Record<string, Record<string, unknown>[]> = {}; const deletes: string[][] = [];
  const from = (table: string) => {
    let mode = "select"; let ids: string[] = [];
    const chain: any = {
      select: () => chain, eq: () => chain, contains: () => chain, limit: () => chain,
      in: (_: string, v: string[]) => { ids = v; return chain; },
      delete: () => { mode = "delete"; return chain; },
      insert: (row: Record<string, unknown>) => { (inserts[table] ??= []).push(row); mode = "insert"; return chain; },
      maybeSingle: async () => ({ data: table === "assistant_messages" ? { id: MESSAGE, actions: { protocol } } : null, error: null }),
      single: async () => failAutomation ? { data: null, error: { message: "falha" } } : { data: { id: "automation-1" }, error: null },
      then: (resolve: (x: unknown) => unknown) => { if (mode === "delete") deletes.push(ids); return Promise.resolve({ error: null }).then(resolve); },
    };
    return chain;
  };
  return { client: { from }, inserts, deletes };
}

describe("salvamento protegido", () => {
  it("usa o rascunho do servidor e cifra a chave no cofre", async () => {
    const draft = synthesizeCurl(curl).draft!;
    const { client, inserts } = db(draft);
    const result = await saveProtocolAutomationForUser({ supabase: client, userId: USER, messageId: MESSAGE, name: "Mensagens", credentials: [{ secret: TOKEN }], inputs: {}, schedule: { kind: "manual" } });
    expect(result.automationId).toBe("automation-1");
    const vault = inserts["nx_vault_files"]?.[0] as { data: Record<string, string>; encrypted_fields: string[] };
    expect(JSON.stringify(vault)).not.toContain(TOKEN);
    expect(await decryptValue(await deriveKeys(MASTER, `${USER}:root`), vault.data["token"]!)).toBe(TOKEN);
    const automation = inserts["assistant_automations"]?.[0] as { workflow_def: { steps: { http: { url: string; connectionId: string } }[] }; status: string };
    expect(automation.workflow_def.steps[0]?.http).toMatchObject({ url: "https://api.example.com/v1/messages", connectionId: (vault as unknown as { id: string }).id });
    expect(automation.status).toBe("active");
  });
  it("remove credenciais já cifradas se a automação não for salva", async () => {
    const { client, deletes } = db(synthesizeCurl(curl).draft!, true);
    await expect(saveProtocolAutomationForUser({ supabase: client, userId: USER, messageId: MESSAGE, name: "Mensagens", credentials: [{ secret: TOKEN }], inputs: {}, schedule: { kind: "manual" } })).rejects.toThrow();
    expect(deletes[0]).toHaveLength(1);
  });
  it("não salva sem a credencial exigida nem com rascunho adulterado", async () => {
    await expect(saveProtocolAutomationForUser({ supabase: db(synthesizeCurl(curl).draft!).client, userId: USER, messageId: MESSAGE, name: "X", credentials: [{}], inputs: {}, schedule: { kind: "manual" } })).rejects.toThrow();
    await expect(saveProtocolAutomationForUser({ supabase: db({ version: 1, steps: [{ request: { url: "https://127.0.0.1" } }] }).client, userId: USER, messageId: MESSAGE, name: "X", credentials: [{}], inputs: {}, schedule: { kind: "manual" } })).rejects.toThrow();
  });
});