import { afterEach, describe, expect, it, vi } from "vitest";
import { nativeSemanticPlan, SEMANTIC_VERSION } from "./semantic-contract";
import { parseRequirements } from "../structure";

const { stream } = vi.hoisted(() => ({ stream: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ streamChatCompletion: stream }));
import { planSaasContractWithAi } from "./planner.server";
import { saasStepRunner } from "./jobs.functions";
import { newJob } from "./jobs";

const prompt = "Pacientes (Nome, E-mail).";
const plan = () => ({ ...nativeSemanticPlan(parseRequirements(prompt)).semantic,
  entities: [{ label: "Pacientes", singular: "Paciente", view: "table", fields: [
    { label: "Nome", type: "text", required: true, options: null },
    { label: "E-mail", type: "email", required: false, options: null },
  ] }], dashboard: [],
});
const chunks = (value: object) => (async function* () {
  const text = JSON.stringify(value);
  yield { choices: [{ delta: { content: text.slice(0, 80) } }] };
  yield { choices: [{ delta: { content: text.slice(80) } }] };
})();

describe("planejador semântico integrado", () => {
  afterEach(() => vi.restoreAllMocks());
  it("uma chamada do modelo existente produz contrato validado", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    stream.mockReset(); stream.mockResolvedValueOnce(chunks(plan()));
    const result = await planSaasContractWithAi(prompt);
    expect(result?.semantic.version).toBe(SEMANTIC_VERSION);
    expect(stream).toHaveBeenCalledTimes(1);
    expect(stream.mock.calls[0]?.[0].model).toBe("openai/gpt-5.4-mini");
    const format = stream.mock.calls[0]?.[0].response_format;
    expect(format).toMatchObject({ type: "json_schema", json_schema: { name: "nexora_saas_plan", strict: true } });
    expect(format.json_schema.schema.properties.screens.items.required).toContain("composition");
    expect(stream.mock.calls[0]?.[1].maxRetries).toBe(0);
    expect(timeout).toHaveBeenCalledWith(25_000);
  });
  it("fila persiste semântica junto dos requisitos na etapa plan", async () => {
    stream.mockReset(); stream.mockResolvedValueOnce(chunks(plan()));
    const result = await saasStepRunner("plan", newJob("test", 0, { prompt }));
    if (!result.ok) throw new Error("Falha no plano");
    expect(result.data?.["planner"]).toBe("ai");
    expect(result.data?.["semantic"]).toMatchObject({ version: SEMANTIC_VERSION });
    expect(result.data?.["req"]).toMatchObject({ entities: [{ slug: "pacientes" }] });
    const html = '<div data-app="saas"></div><script type="application/json" id="nx-data">{"views":[["painel","Painel"]]}</script>';
    const screens = await saasStepRunner("screens", newJob("test", 0, { prompt, ...result.data, html }));
    if (!screens.ok) throw new Error("Contrato não chegou às telas");
    const output = String(screens.data?.["html"] ?? "").match(/id="nx-data">([\s\S]*?)<\/script>/);
    if (!output?.[1]) throw new Error("Dados ausentes");
    expect(JSON.parse(output[1]).semantic).toEqual(result.data?.["semantic"]);
  });
  it("contrato adulterado não passa silenciosamente pela etapa de telas", async () => {
    const html = '<div data-app="saas"></div><script type="application/json" id="nx-data">{"views":[]}</script>';
    const result = await saasStepRunner("screens", newJob("test", 0, { prompt, req: parseRequirements(prompt), semantic: { css: "unsafe" }, html }));
    expect(result).toMatchObject({ ok: false, repairTo: "plan" });
  });
  it("falha não repete inferência e preserva o leitor nativo", async () => {
    stream.mockReset(); stream.mockRejectedValueOnce(new Error("indisponível"));
    const result = await saasStepRunner("plan", newJob("test", 0, { prompt }));
    if (!result.ok) throw new Error("Fallback ausente");
    expect(result.data?.["planner"]).toBe("native");
    expect(result.data?.["semantic"]).toMatchObject({ version: SEMANTIC_VERSION });
    expect(stream).toHaveBeenCalledTimes(1);
  });
  it("conteúdo recebido com cadastro sem tela é rejeitado antes da compilação", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    stream.mockReset();
    const raw = plan();
    stream.mockResolvedValueOnce(chunks({ ...raw, screens: raw.screens.filter((s) => !s.entity) }));
    expect(await planSaasContractWithAi(prompt)).toBeNull();
    expect(warn).toHaveBeenCalledWith("[saas-planner] Contrato rejeitado", expect.arrayContaining(["Cadastro sem tela"]));
    expect(stream).toHaveBeenCalledTimes(1);
  });
  it("diagnóstico estrutural aponta o caminho sem registrar o conteúdo rejeitado", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    stream.mockReset();
    const raw = plan();
    stream.mockResolvedValueOnce(chunks({ ...raw, screens: raw.screens.map((s, i) => i ? s : { ...s, kind: "DADO_PRIVADO" }) }));
    expect(await planSaasContractWithAi(prompt)).toBeNull();
    expect(warn).toHaveBeenCalledWith("[saas-planner] Contrato rejeitado", ["screens.0.kind"]);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("DADO_PRIVADO");
    expect(stream).toHaveBeenCalledTimes(1);
  });
  it("falha de comunicação não expõe mensagem do provedor nem repete a chamada", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    stream.mockReset(); stream.mockRejectedValueOnce(new Error("CREDENCIAL_PRIVADA"));
    expect(await planSaasContractWithAi(prompt)).toBeNull();
    expect(warn).toHaveBeenCalledWith("[saas-planner] IA indisponível", "Falha de comunicação ou execução");
    expect(JSON.stringify(warn.mock.calls)).not.toContain("CREDENCIAL_PRIVADA");
    expect(stream).toHaveBeenCalledTimes(1);
  });
});