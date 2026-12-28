import { describe, expect, it } from "vitest";
import { compileEntitySchema, declaredEntities, parseRequirements, slugify } from "../structure";
import { guardRequirements } from "./contract-guard";
import { structurePrompt } from "./prompt-layers";
import { nativeSemanticPlan, validateSemantic } from "./semantic-contract";
import { withNativeBusiness } from "./native-business";
import { nativeEffects } from "./business-effects";

const base = "SaaS PETNEXUS com Pets (Nome, Raça) e Tutores (Nome, Telefone).";
const scenario = "16. CENÁRIO OBRIGATÓRIO DE TESTE INTEGRADO\nCadastrar:\n- 3 funcionários\n- 20 medicamentos\nExecutar:\n- 10 vendas\n- 2 consultas\n";

describe("camadas do pedido: estrutura não é cenário de teste", () => {
  it("não cria entidades nem lê léxico dentro do cenário PetNexus", () => {
    const prompt = `${base}\n${scenario}`;
    expect(parseRequirements(prompt).entities.map((e) => e.label)).toEqual(["Pets", "Tutores"]);
    expect(guardRequirements(parseRequirements(prompt))).toEqual({ ok: true, issues: [] });
    expect(declaredEntities(prompt).map((e) => e.label)).toEqual(["Pets", "Tutores"]);
  });
  it("retoma a leitura no próximo título de mesmo nível sem cortar o final", () => {
    const prompt = `${base}\n${scenario}\n17. CADASTROS ADICIONAIS\nVacinas (Nome, Data).`;
    expect(parseRequirements(prompt).entities.map((e) => e.label)).toEqual(["Pets", "Tutores", "Vacinas"]);
  });
  it("mantém tamanho, posições e quebras de linha para evidência literal", () => {
    const prompt = `${base}\n${scenario}\n17. FINAL\nVacinas (Nome, Data).`;
    const masked = structurePrompt(prompt);
    expect(masked.length).toBe(prompt.length);
    expect(masked.split("\n").map((l) => l.length)).toEqual(prompt.split("\n").map((l) => l.length));
    expect(masked.indexOf("Vacinas")).toBe(prompt.indexOf("Vacinas"));
    expect(structurePrompt(masked)).toBe(masked);
  });
  it.each(["Testes automatizados", "Homologação", "Critérios de aceite", "Roteiro de validação"])("isola título Markdown %s e subtítulos", (title) => {
    const prompt = `${base}\n## ${title}\n### Dados\nMedicamentos (Nome, Valor).\n## Operação\nVacinas (Nome, Data).`;
    expect(parseRequirements(prompt).entities.map((e) => e.label)).toEqual(["Pets", "Tutores", "Vacinas"]);
  });
  it("lista Cadastrar sem título não cria tabela e termina antes de um cadastro real", () => {
    const prompt = `${base}\nCadastrar:\n- 3 funcionários\n- 10 vendas\nVacinas (Nome, Data).`;
    expect(parseRequirements(prompt).entities.map((e) => e.label)).toEqual(["Pets", "Tutores", "Vacinas"]);
  });
  it.each(["Diretrizes", "Requisitos", "Instruções", "Verificar", "Simular"])("%s não vira entidade de campos", (label) => {
    expect(parseRequirements(`${base}\n${label}:\n- Nome\n- Telefone`).entities.map((e) => e.label)).toEqual(["Pets", "Tutores"]);
  });
  it("não descarta cadastros reais de testes laboratoriais", () => {
    expect(parseRequirements("Testes laboratoriais (Nome, Resultado). Amostras (Código, Data).").entities.map((e) => e.label)).toEqual(["Testes laboratoriais", "Amostras"]);
  });
  it("mantém dígitos legítimos com prefixo seguro em vez de apagar o significado", () => {
    expect(slugify("3 funcionários")).toBe("f_3_funcionarios");
    expect(slugify("2FA")).toBe("f_2fa");
    expect(slugify("B2B")).toBe("b2b");
    expect(slugify("3 funcionários")).not.toBe(slugify("Funcionários"));
    const req = parseRequirements("Medições (3D, 2D). Sensores (Nome, Código).");
    expect(guardRequirements(req).ok).toBe(true);
    expect(compileEntitySchema("12345678-1234-1234-1234-123456789012", req.entities)).toContain("f_3d");
  });
  it("mantém cenário como requisito não executado e passa pelo mesmo guardião", () => {
    const prompt = `${base}\n${scenario}`;
    const plan = withNativeBusiness(nativeSemanticPlan(parseRequirements(prompt), prompt), prompt);
    expect(validateSemantic(plan.semantic, plan.requirements, prompt)).toEqual([]);
    expect(plan.semantic.business?.requirements.find((r) => r.evidence === "3 funcionários")).toMatchObject({ status: "unsupported", question: expect.stringContaining("não executa") });
  });
  it("não instala efeito de estoque vindo apenas de um roteiro de teste", () => {
    const original = "Produtos (Nome, Estoque). Vendas (Produto, Quantidade).";
    const plan = withNativeBusiness(nativeSemanticPlan(parseRequirements(original), original), original);
    const relations = plan.semantic.business?.relations ?? [];
    const rule = "Ao vender, baixa o estoque do produto.";
    expect(nativeEffects(plan.requirements, relations, `${original}\n${rule}`).effects).toHaveLength(1);
    expect(nativeEffects(plan.requirements, relations, `${original}\n16. CENÁRIO DE TESTE\n${rule}`).effects).toEqual([]);
  });
});