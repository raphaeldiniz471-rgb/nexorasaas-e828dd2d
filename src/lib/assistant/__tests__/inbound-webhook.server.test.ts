import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { deriveKeys, encryptValue } from "../../vault/crypto";
import { processInboundWebhook, receiveInboundWebhook } from "../inbound-webhook.server";

const OWNER = "10000000-0000-4000-8000-000000000001";
const ENDPOINT = "10000000-0000-4000-8000-000000000002";
const AUTOMATION = "10000000-0000-4000-8000-000000000003";
const REVISION = "10000000-0000-4000-8000-000000000004";
const MASTER = "unit-test-only-vault-master-32-characters";
const SECRET = "unit-test-only-webhook-signing-32-characters";

async function incoming(body = '{"name":"Ana"}', signedBody = body) {
  const timestamp = String(Math.floor(Date.now() / 1000)); const eventId = "evt-1";
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${eventId}.${signedBody}`)));
  return new Request("https://example.com/api/public/automations/webhook/id", { method: "POST", body, headers: {
    "content-type": "application/json", "x-nexora-event-id": eventId, "x-nexora-timestamp": timestamp,
    "x-nexora-signature": `sha256=${Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("")}`,
  } });
}
async function receiver(code = "accepted", level = "plus", status = "active") {
  const ciphertext = await encryptValue(await deriveKeys(MASTER, `${OWNER}:webhook:${AUTOMATION}`), SECRET);
  const endpoint = { id: ENDPOINT, user_id: OWNER, automation_id: AUTOMATION, revision: REVISION, status, secret_ciphertext: ciphertext };
  const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: endpoint, error: null }) };
  const rpc = vi.fn(async (name: string) => ({ data: name === "assistant_effective_level" ? level : { code }, error: null }));
  return { rpc, client: { from: () => chain, rpc } as unknown as SupabaseClient<Database> };
}
afterEach(() => vi.restoreAllMocks());
describe("entrada real: nenhuma escrita antes da prova", () => {
  it("rejeita corpo adulterado antes de consultar nível ou guardar evento", async () => {
    const { client, rpc } = await receiver();
    expect(await receiveInboundWebhook(client, ENDPOINT, await incoming('{"name":"Bia"}', '{"name":"Ana"}'), MASTER)).toEqual({ status: 401, accepted: false });
    expect(rpc).not.toHaveBeenCalled();
  });
  it("guarda somente payload cifrado após assinatura e nível Plus", async () => {
    const { client, rpc } = await receiver();
    expect(await receiveInboundWebhook(client, ENDPOINT, await incoming(), MASTER)).toEqual({ status: 202, accepted: true });
    expect(rpc).toHaveBeenCalledWith("assistant_accept_webhook", expect.objectContaining({ _endpoint: ENDPOINT, _revision: REVISION, _key: "evt-1", _payload: expect.stringMatching(/^nxsec_v1\./) }));
    const stored = rpc.mock.calls.find((c) => c[0] === "assistant_accept_webhook");
    expect(JSON.stringify(stored)).not.toContain('"name":"Ana"');
  });
  it("entrada pausada e nível insuficiente não criam evento", async () => {
    for (const settings of [["medium", "active"], ["plus", "paused"]]) {
      const { client, rpc } = await receiver("accepted", settings[0], settings[1]);
      expect((await receiveInboundWebhook(client, ENDPOINT, await incoming(), MASTER)).accepted).toBe(false);
      expect(rpc.mock.calls.some((c) => c[0] === "assistant_accept_webhook")).toBe(false);
    }
  });
  it.each([["duplicate", 202], ["conflict", 409], ["limited", 429], ["inactive", 409]] as const)("resultado durável %s vira HTTP %i", async (code, status) => {
    const { client } = await receiver(code);
    expect((await receiveInboundWebhook(client, ENDPOINT, await incoming(), MASTER)).status).toBe(status);
  });
});
describe("fila: versão inválida falha fechada sem efeitos", () => {
  it("pausa entrada, limpa payload e não executa automação alterada", async () => {
    const updates: { table: string; patch: unknown }[] = [];
    const rpc = vi.fn(async () => ({ data: [{ id: "event", endpoint_id: ENDPOINT, user_id: OWNER, revision: REVISION, payload_ciphertext: "unused" }], error: null }));
    const client = { rpc, from: (table: string) => {
      const chain = { select: () => chain, eq: () => chain, update: (patch: unknown) => { updates.push({ table, patch }); return chain; },
        maybeSingle: async () => ({ data: table === "assistant_webhook_endpoints" ? { id: ENDPOINT, user_id: OWNER, automation_id: AUTOMATION, revision: "changed", status: "active" } : null, error: null }),
        then: (resolve: (v: unknown) => unknown) => Promise.resolve({ error: null }).then(resolve) };
      return chain;
    } } as unknown as SupabaseClient<Database>;
    expect(await processInboundWebhook(client, ENDPOINT, MASTER)).toEqual({ succeeded: 0, failed: 1 });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(updates).toEqual([
      { table: "assistant_webhook_endpoints", patch: expect.objectContaining({ status: "paused" }) },
      { table: "assistant_webhook_events", patch: expect.objectContaining({ status: "error", payload_ciphertext: null, result_code: "review_required" }) },
    ]);
  });
});