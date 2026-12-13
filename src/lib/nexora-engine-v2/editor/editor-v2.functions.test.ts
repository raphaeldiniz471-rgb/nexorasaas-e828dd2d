import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  edit: vi.fn(), migrate: vi.fn(), rpc: vi.fn(), update: vi.fn(), insert: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain = { middleware: () => chain, inputValidator: () => chain, handler: (handler: unknown) => handler };
  return chain;
} }));
vi.mock("@/lib/verified-auth.middleware", () => ({ requireVerifiedAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  rpc: mocks.rpc,
  from: (table: string) => {
    const chain = {
      select: () => chain, eq: () => chain,
      update: (value: unknown) => { mocks.update(value); return chain; },
      insert: mocks.insert,
      maybeSingle: async () => ({ data: table === "ai_builder_projects"
        ? { id: "project", name: "Original", current_version_id: "version" }
        : table === "ai_builder_versions" ? { html: "original" } : null }),
    };
    return chain;
  },
} }));
vi.mock("./index", () => ({ editV2: mocks.edit, isV2App: () => true, readData: () => null, enablePaymentInHtml: () => null }));
vi.mock("./advisor", () => ({ isQuestion: () => false, suggest: () => [] }));
vi.mock("../payments", () => ({ stripPaymentKeysV2: (s: string) => s, extractMpPublicKeyV2: () => null, PAY_LABEL: {} }));
vi.mock("../orchestrator.server", () => ({ applySchemaEvolution: mocks.migrate }));
import { editAppV2ByChat } from "./editor-v2.functions";

const run = editAppV2ByChat as unknown as (input: { data: { projectId: string; prompt: string }; context: { userId: string } }) => Promise<{ status: string; renamedTo: string | null; html: string | null; changes: string[] }>;
describe("edição do chat: banco antes da versão e do nome", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.edit.mockReturnValue({ html: "edited", changes: ["Nome alterado"], missing: [], renamedTo: "Novo", schema: { statements: ["sql"] }, paymentKey: null, card: null });
    mocks.rpc.mockResolvedValue({ data: "new-version", error: null });
    mocks.insert.mockResolvedValue({ error: null });
  });
  it("falha da migração não salva versão, não renomeia e não anuncia alteração aplicada", async () => {
    mocks.migrate.mockResolvedValue({ ok: false, error: "falha simulada" });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const result = await run({ data: { projectId: "project", prompt: "pedido" }, context: { userId: "owner" } });
      expect(result).toMatchObject({ status: "not_applied", renamedTo: null, html: null, changes: [] });
      expect(mocks.rpc).not.toHaveBeenCalled();
      expect(mocks.update).not.toHaveBeenCalled();
    } finally { log.mockRestore(); }
  });
  it("falha ao salvar a versão não renomeia o projeto", async () => {
    mocks.migrate.mockResolvedValue({ ok: true });
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "falha de gravação simulada" } });
    await expect(run({ data: { projectId: "project", prompt: "pedido" }, context: { userId: "owner" } })).rejects.toThrow("falha de gravação simulada");
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});