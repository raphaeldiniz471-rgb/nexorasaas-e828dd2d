import { describe, expect, it, vi } from "vitest";
import { assertWebhookAutomation, bindWebhookBody, parseWebhookPayload, sameWebhookConfig, verifyWebhookSignature, webhookBindingsSchema, WEBHOOK_MAX_BYTES } from "../inbound-webhook";
import { withRequestLifecycle, deferRequestWork } from "../../request-lifecycle.server";

const SECRET = "unit-test-only-signing-material-32-characters";
const now = Date.UTC(2026, 10, 25, 14, 0);
const timestamp = String(now / 1000);
const raw = new TextEncoder().encode('{"customer":{"name":"Ana"}}');
async function headers(bytes = raw, eventId = "evt-1", time = timestamp) {
  const data = new Uint8Array(new TextEncoder().encode(`${time}.${eventId}.`).length + bytes.length);
  data.set(new TextEncoder().encode(`${time}.${eventId}.`)); data.set(bytes, data.length - bytes.length);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, data));
  return { timestamp: time, eventId, signature: `sha256=${Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("")}` };
}
describe("assinatura e evidência literal do evento", () => {
  it("valida HMAC sobre bytes originais, identificador e timestamp", async () => {
    expect(await verifyWebhookSignature(SECRET, await headers(), raw, now)).toBe(true);
  });
  it("não aceita alteração de corpo, identificador ou chave", async () => {
    const proof = await headers();
    expect(await verifyWebhookSignature(SECRET, proof, new TextEncoder().encode('{"customer":{"name":"Bia"}}'), now)).toBe(false);
    expect(await verifyWebhookSignature(SECRET, { ...proof, eventId: "evt-2" }, raw, now)).toBe(false);
    expect(await verifyWebhookSignature("different-unit-test-key", proof, raw, now)).toBe(false);
  });
  it("recusa assinatura malformada e exige janela de 300 segundos", async () => {
    const proof = await headers();
    expect(await verifyWebhookSignature(SECRET, proof, raw, now + 300000)).toBe(true);
    expect(await verifyWebhookSignature(SECRET, proof, raw, now + 301000)).toBe(false);
    expect(await verifyWebhookSignature(SECRET, proof, raw, now - 301000)).toBe(false);
    expect(await verifyWebhookSignature(SECRET, { ...proof, signature: "sha256=x" }, raw, now)).toBe(false);
  });
  it("não normaliza espaços do JSON antes da assinatura", async () => {
    expect(await verifyWebhookSignature(SECRET, await headers(), new TextEncoder().encode('{ "customer":{"name":"Ana"}}'), now)).toBe(false);
  });
});
describe("limites e chaves do JSON", () => {
  it("aceita objeto literal e rejeita arrays, JSON inválido e chave de protótipo", () => {
    expect(parseWebhookPayload(raw)).toEqual({ customer: { name: "Ana" } });
    for (const text of ["[]", "null", "1", "{", '{"x":{"__proto__":{}}}', '{"constructor":1}']) expect(() => parseWebhookPayload(new TextEncoder().encode(text))).toThrow();
  });
  it("limita a 64 KB e profundidade 15", () => {
    expect(WEBHOOK_MAX_BYTES).toBe(65536);
    expect(() => parseWebhookPayload(new TextEncoder().encode(JSON.stringify({ x: "a".repeat(65536) })))).toThrow();
    let value: unknown = "end";
    for (let i = 0; i < 17; i++) value = { child: value };
    expect(() => parseWebhookPayload(new TextEncoder().encode(JSON.stringify(value)))).toThrow();
  });
});
const def = { steps: [{ id: "send", kind: "http_request", http: { connectionId: "10000000-0000-4000-8000-000000000001", url: "https://example.com/send", method: "POST", body: { customer: { name: "old", amount: 0 } } } }] };
const binding = { stepId: "send", targetPath: "customer.name", eventPath: "customer.name" };
describe("dados do evento não são instrução nem destino", () => {
  it("substitui só campo existente e mantém definição original intacta", () => {
    const result = bindWebhookBody(def, [binding], { customer: { name: "Ana" } });
    expect(result).toMatchObject({ steps: [{ http: { url: "https://example.com/send", body: { customer: { name: "Ana", amount: 0 } } } }] });
    expect(def.steps[0]?.http.body.customer.name).toBe("old");
  });
  it("preserva número e booleano e falha quando falta campo", () => {
    expect(bindWebhookBody(def, [{ ...binding, targetPath: "customer.amount", eventPath: "amount" }], { amount: 37.5 })).toMatchObject({ steps: [{ http: { body: { customer: { amount: 37.5 } } } }] });
    expect(() => bindWebhookBody(def, [binding], {})).toThrow();
  });
  it("não cria campos nem permite alterar URL/credencial via mapeamento", () => {
    expect(() => bindWebhookBody(def, [{ ...binding, targetPath: "url" }], { customer: { name: "https://evil.example" } })).toThrow();
    expect(webhookBindingsSchema.safeParse([{ ...binding, targetPath: "__proto__.name" }]).success).toBe(false);
    expect(webhookBindingsSchema.safeParse([binding, binding]).success).toBe(false);
  });
  it("não injeta template nem objeto do emissor na chamada", () => {
    expect(() => bindWebhookBody(def, [binding], { customer: { name: "{{send.token}}" } })).toThrow();
    expect(() => bindWebhookBody(def, [binding], { customer: { name: { nested: "text" } } })).toThrow();
  });
  it("exige configuração aprovada mesmo que a ordem das chaves varie", () => {
    expect(sameWebhookConfig({ a: 1, b: { x: 2, y: 3 } }, { b: { y: 3, x: 2 }, a: 1 })).toBe(true);
    expect(sameWebhookConfig({ url: "https://example.com" }, { url: "https://other.example" })).toBe(false);
  });
});
describe("orçamento dos eventos e pós-resposta", () => {
  const row = { schedule_kind: "manual", action_kind: "reminder", workflow_def: {} };
  it("aceita rotina manual nativa e recusa agendamento concorrente", () => {
    expect(() => assertWebhookAutomation(row)).not.toThrow();
    expect(() => assertWebhookAutomation({ ...row, schedule_kind: "daily" })).toThrow();
  });
  it("rejeita IA, repetição e mais de três etapas no caminho automático", () => {
    for (const steps of [[{ kind: "generate" }], [{ kind: "task", retries: 1 }], Array.from({ length: 4 }, () => ({ kind: "task" }))]) expect(() => assertWebhookAutomation({ ...row, workflow_def: { steps } })).toThrow();
    expect(() => assertWebhookAutomation({ ...row, action_kind: "custom_prompt" })).toThrow();
  });
  it("mantém contexto isolado por requisição e aguarda fallback sem contexto", async () => {
    const waitUntil = vi.fn(); let complete = false; let resolve: (() => void) | undefined;
    const work = new Promise<void>((r) => { resolve = () => { complete = true; r(); }; });
    await withRequestLifecycle({ waitUntil }, () => deferRequestWork(() => work));
    expect(waitUntil).toHaveBeenCalledTimes(1); expect(complete).toBe(false);
    resolve?.(); await work;
    let awaited = false;
    await withRequestLifecycle(null, () => deferRequestWork(async () => { await Promise.resolve(); awaited = true; }));
    expect(awaited).toBe(true);
  });
});