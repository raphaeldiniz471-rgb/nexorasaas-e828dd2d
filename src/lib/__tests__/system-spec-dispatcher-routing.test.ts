import { describe, it, expect } from "bun:test";

// NOTA: não usar `mock.module` aqui — é global ao processo de teste e
// contamina o pipeline real em outros arquivos. O `kind` retornado já
// prova qual pipeline foi acionado.
describe("system-spec.functions → dispatcher routing", () => {
  it("SaaS entra no dispatcher e executa runSaasPipeline (não o legado)", async () => {
    const { dispatchProjectPipeline } = await import("../project-pipeline-dispatcher.server");
    const r = dispatchProjectPipeline("Crie um SaaS de academia profissional", {}, "saas", null);
    expect(r.kind).toBe("saas");
  });
});
