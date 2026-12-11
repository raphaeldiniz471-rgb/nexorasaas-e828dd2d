import { describe, expect, it } from "vitest";
import { parseRequirements } from "../structure";
import { runEngineV2 } from "../index";
import { nativeSemanticPlan, validateSemantic } from "./semantic-contract";
import { withNativeBusiness } from "./native-business";
import { businessBindings } from "./business-execution";

const read = (prompt: string) => withNativeBusiness(nativeSemanticPlan(parseRequirements(prompt), prompt), prompt);

describe("Bloco 1: comandos não são entidades e vínculos usam registros reais", () => {
  it.each([
    "Cada pet shop deve possuir (nome, endereço, telefone).",
    "Desenvolva um calendário profissional para (banho, tosa, consulta).",
    "Crie um módulo financeiro com (receitas, despesas, saldo).",
  ])("não transforma instrução em nome de tabela: %s", (instruction) => {
    const req = parseRequirements(`SaaS com Pets (Nome, Raça) e Tutores (Nome, Telefone). ${instruction}`);
    expect(req.entities.map((e) => e.label)).toEqual(["Pets", "Tutores"]);
  });
  it("liga filho em prosa ao pai declarado sem inventar campo de outro cadastro", () => {
    const prompt = "SaaS com Pacientes (Nome, Telefone). Registro consultas com data e observações. Consultas vinculadas ao paciente.";
    const plan = read(prompt);
    expect(plan.semantic.business?.relations.map((r) => [r.from.entity, r.from.field, r.to])).toEqual([["Consultas", "Paciente", "Pacientes"]]);
    expect(validateSemantic(plan.semantic, plan.requirements, prompt)).toEqual([]);
    expect(businessBindings(plan.semantic.business, plan.requirements).relations.map((r) => [r.from, r.field, r.to])).toEqual([["consultas", "paciente", "pacientes"]]);
  });
  it("nome exato do pai prevalece sobre nomes compostos com a mesma primeira palavra", () => {
    const plan = read("SaaS com Clientes (Nome, Telefone), Clientes corporativos (Nome, CNPJ) e Pedidos (Cliente, Valor).");
    expect(plan.semantic.business?.relations.map((r) => r.to)).toEqual(["Clientes"]);
  });
  it("não escolhe pai ambíguo", () => {
    const plan = read("SaaS com Projetos de vídeo (Nome, Formato), Projetos de áudio (Nome, Duração) e Entregas (Projeto, Data).");
    expect(plan.semantic.business?.relations).toEqual([]);
  });
  it("não inventa um pai não declarado nem aceita instrução de vínculo negada", () => {
    const plan = read("SaaS com Pacientes (Nome, Telefone) e Consultas (Data, Observações). Consultas não vinculadas ao paciente. Consultas vinculadas ao médico.");
    expect(plan.semantic.business?.relations).toEqual([]);
    expect(plan.requirements.entities.map((e) => e.label)).toEqual(["Pacientes", "Consultas"]);
  });
  it("entrega inicial inclui vínculos 1:N restritos no contrato do runtime existente", () => {
    const result = runEngineV2({ prompt: "Crie um SaaS chamado PetNexus com Tutores (Nome, Telefone), Pets (Nome, Tutor) e Consultas (Pet, Data)." });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.reason);
    const data = JSON.parse(result.html.match(/id="nx-data">([^<]+)</)?.[1] ?? "{}");
    expect(data.business.relations.map((r: { from: string; field: string; to: string }) => [r.from, r.field, r.to])).toEqual([["pets", "tutor", "tutores"], ["consultas", "pet", "pets"]]);
  });
});