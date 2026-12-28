import { describe, it, expect } from "vitest";
import { buildSemanticKpis, detectModuleDomain } from "./feature-kpi-semantics.server";
import type { CrudPermission } from "./role-module-authority.server";

const setOf = (labels: string[]) => new Set(labels);
const labelsFor = (kpis: ReturnType<typeof buildSemanticKpis>, role: string) =>
  kpis.filter((k) => k.recommendedRole === role).map((k) => k.label);

describe("Feature Engine — KPIs semânticos por papel", () => {
  const perms: Record<string, CrudPermission[]> = {
    Administrador: ["read", "create", "update", "delete", "approve"],
    Recepcionista: ["read", "create", "update"],
    Dentista: ["read", "update"],
    Paciente: ["read"],
  };

  it("detecta o domínio de negócio do módulo", () => {
    expect(detectModuleDomain("Agenda")).toBe("agenda");
    expect(detectModuleDomain("Pacientes")).toBe("pessoas");
    expect(detectModuleDomain("Financeiro")).toBe("financeiro");
    expect(detectModuleDomain("Módulo X")).toBe("operacao");
  });

  it("perfis que compartilham o módulo recebem KPIs diferentes", () => {
    const kpis = buildSemanticKpis("Agenda", perms);
    const admin = setOf(labelsFor(kpis, "Administrador"));
    const recep = setOf(labelsFor(kpis, "Recepcionista"));
    const paciente = setOf(labelsFor(kpis, "Paciente"));
    expect(admin.size).toBeGreaterThan(0);
    expect(recep.size).toBeGreaterThan(0);
    expect(paciente.size).toBeGreaterThan(0);
    for (const l of admin) expect(recep.has(l)).toBe(false);
    for (const l of admin) expect(paciente.has(l)).toBe(false);
  });

  it("nunca gera KPI genérico baseado só no nome do módulo", () => {
    const kpis = buildSemanticKpis("Agenda", perms);
    for (const k of kpis) {
      expect(k.label).not.toMatch(/^Total de /);
      expect(k.label).not.toMatch(/criados nos últimos/);
    }
  });

  it("cada KPI declara perfil, autoridade, verbos, categoria, objetivo e prioridade", () => {
    for (const k of buildSemanticKpis("Financeiro", perms)) {
      expect(k.recommendedRole).toBeTruthy();
      expect(k.minAuthority).toBeTruthy();
      expect(k.requiredVerbs.length).toBeGreaterThan(0);
      expect(["financeiro", "gestao", "operacao", "pessoal"]).toContain(k.category);
      expect(k.objective.length).toBeGreaterThan(10);
      expect(k.priority).toBeGreaterThanOrEqual(1);
    }
  });

  it("perfil administrativo recebe KPI financeiro; operacional não", () => {
    const kpis = buildSemanticKpis("Agenda", perms);
    expect(kpis.some((k) => k.recommendedRole === "Administrador" && k.category === "financeiro")).toBe(true);
    expect(kpis.some((k) => k.recommendedRole === "Recepcionista" && k.category === "financeiro")).toBe(false);
  });

  it("perfil de autoatendimento recebe apenas KPIs pessoais", () => {
    const kpis = buildSemanticKpis("Agenda", perms).filter((k) => k.recommendedRole === "Paciente");
    expect(kpis.length).toBeGreaterThan(0);
    for (const k of kpis) expect(k.category).toBe("pessoal");
  });

  it("perfis especializados e personalizados obtêm conjuntos próprios", () => {
    const kpis = buildSemanticKpis("Consultas", {
      Dentista: ["read", "update"],
      "Coordenador Clínico": ["read", "create", "update", "approve"],
    });
    const a = setOf(labelsFor(kpis, "Dentista"));
    const b = setOf(labelsFor(kpis, "Coordenador Clínico"));
    expect(a.size).toBeGreaterThan(0);
    expect(b.size).toBeGreaterThan(0);
    expect([...a].some((l) => b.has(l))).toBe(false);
  });

  it("perfil sem permissões não gera KPI", () => {
    expect(buildSemanticKpis("Agenda", { Visitante: [] }).length).toBe(0);
  });
});
