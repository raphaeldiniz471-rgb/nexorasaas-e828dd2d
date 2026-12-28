import { afterEach, describe, expect, it, vi } from "vitest";
import { nativeSemanticPlan, SEMANTIC_VERSION } from "./semantic-contract";
import { parseRequirements } from "../structure";

const { stream } = vi.hoisted(() => ({ stream: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ streamChatCompletion: stream }));
vi.mock("./presentation.server", () => ({ requestCommercialCopy: vi.fn().mockResolvedValue(null), requestCommercialCopyDetailed: vi.fn().mockResolvedValue({ copy: null, skip: "no_key" }) }));
import { planSaasContractWithAi } from "./planner.server";
import { saasStepRunner } from "./jobs.functions";
import { newJob } from "./jobs";
import { compileSemanticApp } from "./visual-compiler";

const prompt = "Pacientes (Nome, E-mail).";
const plan = () => ({ ...nativeSemanticPlan(parseRequirements(prompt)).semantic,
  business: { version: "nexora.business.v1", requirements: [{ id: "pacientes", evidence: prompt, status: "specified", screens: ["ent_pacientes"], fields: [], capabilities: [], question: null }], relations: [], checklists: [], attachments: [], rules: [] },
  screens: nativeSemanticPlan(parseRequirements(prompt)).semantic.screens.map((s) => ({ ...s, composition: s.entity || s.kind === "dashboard" ? { version: "nexora.composition.v1", topology: "Operação de pacientes", density: "comfortable", zones: [
    { id: "root", parent: null, layout: "flow", columns: 1, span: 1, content: "container" },
    ...(s.entity ? [{ id: "dados", parent: "root", layout: "flow", columns: 1, span: 1, content: "records" }] : []),
  ], metrics: [], facets: [], inspector: null } : null })),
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
    expect(stream.mock.calls[0]?.[0].model).toBe("google/gemini-3.1-flash-lite");
    const format = stream.mock.calls[0]?.[0].response_format;
    expect(format).toEqual({ type: "json_object" });
    const schema = JSON.parse(stream.mock.calls[0]?.[0].messages[0].content.split("Contrato JSON obrigatório (validado estritamente pelo núcleo): ")[1]);
    expect(schema.properties.screens.items.required).toContain("composition");
    expect(stream.mock.calls[0]?.[1].maxRetries).toBe(0);
    expect(timeout).not.toHaveBeenCalled();
  });
  it("fila persiste semântica junto dos requisitos na etapa plan", async () => {
    stream.mockReset(); stream.mockResolvedValueOnce(chunks(plan()));
    const result = await saasStepRunner("plan", newJob("test", 0, { prompt }));
    if (!result.ok) throw new Error("Falha no plano");
    expect(result.data?.["planner"]).toBe("ai");
    expect(result.data?.["semantic"]).toMatchObject({ version: SEMANTIC_VERSION });
    expect(result.data?.["req"]).toMatchObject({ entities: [{ slug: "pacientes" }] });
    expect(stream).toHaveBeenCalledTimes(1);
    const screens = await saasStepRunner("screens", newJob("test", 0, { prompt, ...result.data }));
    expect(screens).toMatchObject({ ok: true });
    const normalized = (await import("./semantic-contract")).normalizeSemanticPlan(plan(), prompt);
    if (!normalized.ok) throw new Error(normalized.issues.join("; "));
    const html = compileSemanticApp({ brand: "Teste", prompt, plan: normalized.plan });
    const output = String(html ?? "").match(/id="nx-data">([\s\S]*?)<\/script>/);
    if (!output?.[1]) throw new Error("Dados ausentes");
    expect(JSON.parse(output[1]).semantic).toEqual(result.data?.["semantic"]);
  });
  it("contrato adulterado não passa silenciosamente pela etapa de telas", async () => {
    const html = '<div data-app="saas"></div><script type="application/json" id="nx-data">{"views":[]}</script>';
    const result = await saasStepRunner("screens", newJob("test", 0, { prompt, req: parseRequirements(prompt), semantic: { css: "unsafe" }, html }));
    expect(result).toMatchObject({ ok: false, repairTo: "plan" });
  });
  it("falha da IA não aborta: o leitor nativo entrega contrato de negócio validado", async () => {
    stream.mockReset(); stream.mockRejectedValueOnce(new Error("indisponível"));
    const result = await saasStepRunner("plan", newJob("test", 0, { prompt }));
    expect(result).toMatchObject({ ok: true });
    expect(result.data?.["planner"]).toBe("native");
    expect(result.data?.["semantic"]).toMatchObject({ version: SEMANTIC_VERSION, business: { version: "nexora.business.v1" } });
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
  it("pedido de 32.000 caracteres chega inteiro ao Gemini, incluindo o final", async () => {
    stream.mockReset(); stream.mockResolvedValueOnce(chunks(plan()));
    const long = prompt + " ".repeat(32_000 - prompt.length - 5) + "FINAL";
    await planSaasContractWithAi(long);
    const input = JSON.parse(stream.mock.calls[0]?.[0].messages[1].content);
    expect(input.original_prompt).toBe(long);
    expect(input.original_prompt).toHaveLength(32_000);
    expect(input.planning_context).toBe(long);
    expect(stream).toHaveBeenCalledTimes(1);
  });
  it("excesso é diagnosticado sem cortar nem chamar IA", async () => {
    stream.mockReset();
    const report = { issues: [] as string[] };
    expect(await planSaasContractWithAi("x".repeat(32_001), undefined, [], report)).toBeNull();
    expect(report.issues).toEqual([expect.stringContaining("sem cortar")]);
    expect(stream).not.toHaveBeenCalled();
  });
  it("separa cenário na entrada da IA sem perder o original", async () => {
    stream.mockReset(); stream.mockResolvedValueOnce(chunks(plan()));
    const original = `${prompt}\n16. CENÁRIO DE TESTE\nCadastrar:\n- 3 funcionários\n- 10 vendas`;
    await planSaasContractWithAi(original);
    const input = JSON.parse(stream.mock.calls[0]?.[0].messages[1].content);
    expect(input.original_prompt).toBe(original);
    expect(input.structural_prompt).not.toContain("funcionários");
    expect(input.source_clauses).toContain("3 funcionários");
  });
  it("JSON inválido usa a recuperação nativa na fila sem nova inferência", async () => {
    stream.mockReset(); stream.mockResolvedValueOnce((async function* () { yield { choices: [{ delta: { content: "não é JSON" } }] }; })());
    const result = await saasStepRunner("plan", newJob("test", 0, { prompt }));
    expect(result).toMatchObject({ ok: true, data: { planner: "native" } });
    expect(stream).toHaveBeenCalledTimes(1);
  });
  it("recusa drena o stream e não aceita conteúdo nem repete inferência", async () => {
    let drained = false;
    stream.mockReset(); stream.mockResolvedValueOnce((async function* () {
      yield { choices: [{ delta: { refusal: "recusado" } }] };
      yield { choices: [{ delta: { content: JSON.stringify(plan()) } }] };
      drained = true;
    })());
    expect(await planSaasContractWithAi(prompt)).toBeNull();
    expect(drained).toBe(true);
    expect(stream).toHaveBeenCalledTimes(1);
  });
  it("contrato semanticamente inválido passa para nativo na mesma etapa", async () => {
    stream.mockReset();
    const raw = plan();
    stream.mockResolvedValueOnce(chunks({ ...raw, screens: raw.screens.filter((s) => !s.entity) }));
    const result = await saasStepRunner("plan", newJob("test", 0, { prompt }));
    expect(result).toMatchObject({ ok: true, data: { planner: "native", planningAiIssues: expect.arrayContaining(["Cadastro sem tela"]) } });
    expect(stream).toHaveBeenCalledTimes(1);
  });
  it("raiz records isolada vira filha de container sem alterar dados ou ações", async () => {
    stream.mockReset();
    const raw = plan();
    for (const s of raw.screens) if (s.entity && s.composition) s.composition.zones = [
      { id: "repair_root", parent: null, layout: "flow", columns: 1, span: 3, content: "records" },
    ];
    stream.mockResolvedValueOnce(chunks(raw));
    const result = await planSaasContractWithAi(prompt);
    const screen = result?.semantic.screens.find((s) => s.entity);
    expect(screen?.composition?.zones).toEqual([
      { id: "repair_root_1", parent: null, layout: "flow", columns: 3, span: 3, content: "container" },
      { id: "repair_root", parent: "repair_root_1", layout: "flow", columns: 1, span: 3, content: "records" },
    ]);
    expect(result?.planningRepairs).toContain("root_container_wrapper");
    expect(result?.requirements.entities[0]?.fields.map((f) => f.label)).toEqual(["Nome", "E-mail"]);
    expect(screen?.actions).toEqual([]);
  });
  it("várias raízes e pai records continuam rejeitados", async () => {
    for (const multiple of [true, false]) {
      const raw = plan();
      for (const s of raw.screens) if (s.entity && s.composition) s.composition.zones = [
        { id: "a", parent: null, layout: "flow", columns: 1, span: 1, content: "records" },
        { id: "b", parent: multiple ? null : "a", layout: "flow", columns: 1, span: 1, content: "records" },
      ];
      stream.mockReset(); stream.mockResolvedValueOnce(chunks(raw));
      expect(await planSaasContractWithAi(prompt)).toBeNull();
      expect(stream).toHaveBeenCalledTimes(1);
    }
  });
  it("omissão preserva evidência como limitação, sem fingir função especificada", async () => {
    const original = `${prompt}\nEnviar SMS a cada atendimento.`;
    stream.mockReset(); stream.mockResolvedValueOnce(chunks(plan()));
    const result = await planSaasContractWithAi(original);
    expect(result?.semantic.business?.requirements).toContainEqual(expect.objectContaining({
      evidence: "Enviar SMS a cada atendimento.", status: "unsupported", screens: [], fields: [], capabilities: [],
      question: expect.stringContaining("não recebeu especificação validada"),
    }));
    expect(result?.planningRepairs).toContain("unmapped_requirement_warning");
    expect(result?.semantic.business?.rules).toEqual([]);
  });
  it("mais de 48 cláusulas omitidas agrupam trechos literais sem cortar o final", async () => {
    const original = `${prompt}\n${Array.from({ length: 60 }, (_, i) => `Orientação ${i}: confirmar escopo.`).join("\n")}`;
    stream.mockReset(); stream.mockResolvedValueOnce(chunks(plan()));
    const result = await planSaasContractWithAi(original);
    const requirements = result?.semantic.business?.requirements ?? [];
    expect(result).not.toBeNull();
    expect(requirements.length).toBeLessThanOrEqual(48);
    expect(requirements.every((r) => original.includes(r.evidence) && r.evidence.length <= 1200)).toBe(true);
    expect(requirements.some((r) => r.evidence.includes("Orientação 59"))).toBe(true);
  });
  it("cenário omitido é explicitamente não executado, não cadastro", async () => {
    const original = `${prompt}\n16. CENÁRIO DE TESTE\nCadastrar:\n- 3 funcionários\n- 10 vendas`;
    stream.mockReset(); stream.mockResolvedValueOnce(chunks(plan()));
    const result = await planSaasContractWithAi(original);
    expect(result?.requirements.entities.map((e) => e.label)).toEqual(["Pacientes"]);
    expect(result?.semantic.business?.requirements).toContainEqual(expect.objectContaining({
      status: "unsupported", question: expect.stringContaining("não executa nem certifica"), evidence: expect.stringContaining("10 vendas"),
    }));
  });
  it("evidência falsa e campo explícito omitido continuam rejeitados", async () => {
    const fake = plan();
    fake.business.requirements[0]!.evidence = "Pacientes inventados";
    const missing = plan();
    missing.entities[0]!.fields = [missing.entities[0]!.fields[0]!, { label: "Telefone", type: "phone", required: false, options: null }];
    for (const raw of [fake, missing]) {
      stream.mockReset(); stream.mockResolvedValueOnce(chunks(raw));
      expect(await planSaasContractWithAi(prompt)).toBeNull();
    }
  });
  it("limite de evidência permanece estrito, sem truncar requisito longo", async () => {
    stream.mockReset(); stream.mockResolvedValueOnce(chunks(plan()));
    expect(await planSaasContractWithAi(`${prompt}\n${"x".repeat(1201)}`)).toBeNull();
  });
});