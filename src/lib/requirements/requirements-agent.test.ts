import { describe, expect, it } from "vitest";
import { runRequirementsAgentSync } from "./requirements-agent.server";
import { diffRequirements } from "./requirements-diff.server";
import { buildRequirementsSample, domainContaminationRate } from "./requirements-metrics.server";
import { runApplicationSpecification } from "../application-spec.server";

const barber = "aplicativo de gestão de barbearia com agendamento, clientes, serviços e profissionais";
const gym = "sistema para academia com alunos, planos, check-in e treinos, sem pagamento online";
const clinic = "app de clínica veterinária com tutores, pets, consultas e prontuário";

describe("Requirements Agent V1", () => {
  it("gera contrato rastreável com requisitos", () => {
    const { contract, validation } = runRequirementsAgentSync(barber);
    expect(validation.ok).toBe(true);
    expect(contract.metadata.contractVersion).toBe("requirements.v1");
    expect(contract.requirements.length).toBeGreaterThan(0);
    for (const e of contract.entities) expect(e.requirementId).toMatch(/^REQ-\d{3}$/);
  });

  it("detecta entidades do domínio pedido", () => {
    const names = runRequirementsAgentSync(barber).contract.entities.map((e) => e.name);
    expect(names).toContain("clients");
    expect(names).toContain("appointments");
  });

  it("respeita negação explícita do usuário", () => {
    const { contract } = runRequirementsAgentSync(gym);
    expect(contract.excluded.join(" ")).toMatch(/pagamento/);
    expect(contract.integrations.map((i) => i.provider)).not.toContain("stripe");
  });

  it("não contamina domínios diferentes", () => {
    const a = runRequirementsAgentSync(barber).contract;
    const b = runRequirementsAgentSync(clinic).contract;
    expect(domainContaminationRate(a)).toBeLessThan(0.35);
    expect(new Set(a.entities.map((e) => e.name)).size).toBeGreaterThan(0);
    expect(a.entities.map((e) => e.name).join()).not.toBe(b.entities.map((e) => e.name).join());
  });

  it("é determinístico para o mesmo prompt", () => {
    const a = runRequirementsAgentSync(barber).contract.entities.map((e) => e.name);
    const b = runRequirementsAgentSync(barber).contract.entities.map((e) => e.name);
    expect(a).toEqual(b);
  });

  it("produz diff incremental entre contratos", () => {
    const before = runRequirementsAgentSync(barber).contract;
    const after = runRequirementsAgentSync(`${barber} e controle de estoque de produtos`).contract;
    const diff = diffRequirements(before, after);
    expect(diff.added.length + diff.changed.length).toBeGreaterThan(0);
    expect(diff.unchanged.length).toBeGreaterThan(0);
  });

  it("alimenta a ApplicationSpecification", () => {
    const spec = runApplicationSpecification(barber);
    expect(spec.requirementsContract?.metadata.contractVersion).toBe("requirements.v1");
    expect(spec.entities.map((e) => e.name)).toContain("appointments");
    expect(spec.businessRules.join(" ")).toMatch(/HORARIO_INDISPONIVEL/);
  });

  it("gera amostra de métricas", () => {
    const { contract, validation } = runRequirementsAgentSync(clinic);
    const sample = buildRequirementsSample({ contract, validation, durationMs: 12 });
    expect(sample.entitiesDetected).toBeGreaterThan(0);
    expect(sample.engine).toBe("deterministic");
  });
});
