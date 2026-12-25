import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  edit: vi.fn(), migrate: vi.fn(), rpc: vi.fn(), update: vi.fn(), insert: vi.fn(), html: "original",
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
        : table === "ai_builder_versions" ? { html: mocks.html } : null }),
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
    mocks.html = "original";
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
// Desenho de aplicativo: crédito só na nova composição, nunca ao ocultar um campo.
const designMocks = vi.hoisted(() => ({ edit: vi.fn(), compose: vi.fn(), reserve: vi.fn(), confirm: vi.fn(), release: vi.fn() }));
vi.mock("../universal/app-edit", () => ({ editAppDesign: designMocks.edit }));
vi.mock("../universal/app-bridge", () => ({ stripAppSynthesis: (s: string) => s }));
vi.mock("../universal/app-compose.server", () => ({ composeApp: designMocks.compose }));
vi.mock("@/lib/credit-engine/engine.server", () => ({ reserveCredits: designMocks.reserve, confirmCredits: designMocks.confirm, releaseCredits: designMocks.release, buildIdempotencyKey: () => "key" }));
describe("aplicativos compostos: salvar, recusar e estornar o desenho", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.html = '<script id="nx-app-composition"></script>';
    designMocks.reserve.mockResolvedValue({ ok: true, operationId: "op" });
    designMocks.confirm.mockResolvedValue({ ok: true });
    designMocks.release.mockResolvedValue({ ok: true });
    mocks.rpc.mockResolvedValue({ data: "new-version", error: null }); mocks.insert.mockResolvedValue({ error: null });
    designMocks.edit.mockReturnValue({ kind: "redraw" });
  });
  it("novo desenho recusado não salva e estorna uma única vez", async () => {
    designMocks.compose.mockResolvedValue({ applied: false, reason: "contract" });
    const r = await run({ data: { projectId: "project", prompt: "Redesenhe o visual" }, context: { userId: "user" } });
    expect(r.status).toBe("not_applied"); expect(r.html).toBeNull();
    expect(mocks.rpc).not.toHaveBeenCalled(); expect(designMocks.confirm).not.toHaveBeenCalled();
    expect(designMocks.compose).toHaveBeenCalledTimes(1); expect(designMocks.release).toHaveBeenCalledWith("op", "APP_COMPOSITION_contract");
  });
  it("novo desenho aceito salva a versão e confirma a reserva", async () => {
    designMocks.compose.mockResolvedValue({ applied: true, html: "new-design" });
    const r = await run({ data: { projectId: "project", prompt: "Redesenhe o visual" }, context: { userId: "user" } });
    expect(r.status).toBe("applied"); expect(r.html).toBe("new-design");
    expect(mocks.rpc).toHaveBeenCalledTimes(1); expect(designMocks.confirm).toHaveBeenCalledWith("op"); expect(designMocks.release).not.toHaveBeenCalled();
  });
  it("falta de saldo não chama IA nem salva versão", async () => {
    designMocks.reserve.mockResolvedValue({ ok: false, message: "Saldo insuficiente" });
    const r = await run({ data: { projectId: "project", prompt: "Redesenhe o visual" }, context: { userId: "user" } });
    expect(r.status).toBe("not_applied"); expect(designMocks.compose).not.toHaveBeenCalled(); expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("falha ao salvar estorna e não confirma cobrança", async () => {
    designMocks.compose.mockResolvedValue({ applied: true, html: "new-design" }); mocks.rpc.mockResolvedValue({ data: null, error: { message: "falha simulada" } });
    await expect(run({ data: { projectId: "project", prompt: "Redesenhe o visual" }, context: { userId: "user" } })).rejects.toThrow("falha simulada");
    expect(designMocks.confirm).not.toHaveBeenCalled(); expect(designMocks.release).toHaveBeenCalledWith("op", "app_redraw_save_failed");
  });
  it("reserva repetida não gera de novo nem salva", async () => {
    designMocks.reserve.mockResolvedValue({ ok: true, operationId: "op", duplicate: true });
    const r = await run({ data: { projectId: "project", prompt: "Redesenhe o visual" }, context: { userId: "user" } });
    expect(r.status).toBe("not_applied"); expect(designMocks.compose).not.toHaveBeenCalled(); expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("campo opcional do cartão muda sem cobrar IA", async () => {
    designMocks.edit.mockReturnValue({ kind: "local", html: "local-edit", changes: ["Campo retirado"], missing: [] });
    const r = await run({ data: { projectId: "project", prompt: "Oculte a descrição do cartão" }, context: { userId: "user" } });
    expect(r.status).toBe("applied"); expect(r.html).toBe("local-edit"); expect(designMocks.reserve).not.toHaveBeenCalled(); expect(designMocks.compose).not.toHaveBeenCalled();
  });
});
