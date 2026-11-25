import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { beforeAll, describe, expect, it } from "vitest";

const exec = promisify(execFile);
// Explicitly opt in: this only reads effective production schema privileges.
describe.runIf(process.env["NEXORA_LIVE_DB_TESTS"] === "1")("permissões efetivas do inbox", () => {
  let privileges: Record<string, boolean>;
  beforeAll(async () => {
    const sql = `select
      has_column_privilege('authenticated','public.assistant_webhook_endpoints','id','SELECT') as metadata,
      has_column_privilege('authenticated','public.assistant_webhook_endpoints','secret_ciphertext','SELECT') as secret,
      has_column_privilege('authenticated','public.assistant_webhook_events','payload_ciphertext','SELECT') as payload,
      has_table_privilege('authenticated','public.assistant_webhook_endpoints','UPDATE') as activation,
      has_function_privilege('authenticated','public.assistant_accept_webhook(uuid,uuid,text,text,text)','EXECUTE') as accept,
      has_function_privilege('authenticated','public.assistant_claim_webhook(uuid)','EXECUTE') as claim`;
    const { stdout } = await exec("lovable", ["supabase", "query", sql, "--json"], { timeout: 30_000 });
    const parsed: unknown = JSON.parse(stdout);
    if (!parsed || typeof parsed !== "object" || !("rows" in parsed) || !Array.isArray(parsed.rows) || !parsed.rows[0]) throw new Error("Consulta de permissões inválida");
    privileges = parsed.rows[0] as Record<string, boolean>;
  }, 35_000);
  it("preserva leitura de metadados autenticados", () => { expect(privileges["metadata"]).toBe(true); });
  it("navegador não pode ler a chave cifrada", () => { expect(privileges["secret"]).toBe(false); });
  it("navegador não pode ler o corpo cifrado", () => { expect(privileges["payload"]).toBe(false); });
  it("navegador não pode ativar nem aceitar ou adquirir eventos diretamente", () => {
    expect(privileges["activation"]).toBe(false); expect(privileges["accept"]).toBe(false); expect(privileges["claim"]).toBe(false);
  });
});