import { describe, expect, it } from "vitest";
import type { MasterDocument } from "./master-document.server";
import { auditArchitectureAgainstMaster, buildArchitectureFromMaster } from "./project-architect-brain.server";

function master(roles: string[], dashboards: Array<{ name: string; kpis: string[] }>): MasterDocument {
  return {
    identity: { name: "Clínica Viva", slogan: null, type: "SaaS", niche: "clinica", goal: "Operar a clínica", problem: "Processos dispersos", audience: "Clínicas", description: "Gestão clínica", languages: ["pt-BR"], countries: ["BR"], business: "Clínica", aiPersona: false },
    branding: { brandName: "Clínica Viva", styles: ["clean"], palette: "azul", typography: "sans", extras: [] },
    landing: { enabled: true, pages: ["Início"], elements: [] },
    dashboards,
    users: {
      profiles: roles,
      permissions: Object.fromEntries(roles.map((role, index) => [role, index === 0 ? ["read", "create", "update", "delete"] : ["read"]])),
      logins: ["email"], loginFeatures: [], authByRole: {},
    },
    database: { features: [] }, integrations: [],
    features: { modules: ["Agenda", "Pacientes", "Financeiro"], custom: null },
    rules: { automations: [], ai: [] }, meta: { createdBy: "wizard", sourceVersion: 1, sourcePrompt: "prompt de teste" },
  };
}

describe("Project Architect — Dashboard → Perfil", () => {
  it("mapeia múltiplos dashboards para múltiplos perfis", () => {
    const md = master(["Administrador", "Recepcionista", "Paciente"], [
      { name: "Visão da Clínica", kpis: ["Receita"] },
      { name: "Recepção", kpis: ["Consultas hoje"] },
      { name: "Minha Área", kpis: ["Próxima consulta"] },
    ]);
    const arch = buildArchitectureFromMaster(md);
    expect(arch.dashboards.map((d) => [d.dashboardName, d.role])).toEqual([
      ["Visão da Clínica", "Administrador"], ["Recepção", "Recepcionista"], ["Minha Área", "Paciente"],
    ]);
    expect(auditArchitectureAgainstMaster(arch, md).ok).toBe(true);
  });

  it("preserva nomes personalizados sem tratá-los como perfil", () => {
    const md = master(["Dentista"], [{ name: "Central Sorriso", kpis: ["Tratamentos ativos"] }]);
    const dashboard = buildArchitectureFromMaster(md).dashboards[0];
    expect(dashboard.role).toBe("Dentista");
    expect(dashboard.dashboardName).toBe("Central Sorriso");
  });

  it("aceita nomes livres e mantém o contrato completo", () => {
    const md = master(["Professor"], [{ name: "Pulso Pedagógico", kpis: ["Aulas hoje"] }]);
    const dashboard = buildArchitectureFromMaster(md).dashboards[0];
    expect(dashboard).toMatchObject({ role: "Professor", dashboardName: "Pulso Pedagógico", permissions: ["read", "create", "update", "delete"] });
    expect(dashboard.description).toBeTruthy();
    expect(dashboard.objective).toBeTruthy();
    expect(dashboard.widgets.length).toBeGreaterThan(0);
    expect(dashboard.navigation.length).toBeGreaterThan(0);
  });

  it("mantém todos os perfis associados quando há um dashboard compartilhado", () => {
    const md = master(["Professor", "Aluno"], [{ name: "Portal Acadêmico", kpis: ["Atividades"] }]);
    const dashboards = buildArchitectureFromMaster(md).dashboards;
    expect(dashboards.map((d) => d.role)).toEqual(["Professor", "Aluno"]);
    expect(new Set(dashboards.map((d) => d.dashboardName))).toEqual(new Set(["Portal Acadêmico"]));
  });

  it("associa dashboard exclusivo ao perfil semanticamente correspondente", () => {
    const md = master(["Administrador", "Financeiro"], [
      { name: "Visão Geral", kpis: ["Operações"] },
      { name: "Painel Financeiro", kpis: ["Receita"] },
    ]);
    const dashboards = buildArchitectureFromMaster(md).dashboards;
    expect(dashboards.find((d) => d.dashboardName === "Painel Financeiro")?.role).toBe("Financeiro");
  });

  it("detecta perfil inexistente, duplicidade, órfão e divergência de permissões", () => {
    const md = master(["Administrador"], [{ name: "Visão Geral", kpis: ["Receita"] }, { name: "Operação", kpis: [] }]);
    const arch = buildArchitectureFromMaster(md);
    arch.dashboards = [
      { ...arch.dashboards[0], role: "Fantasma", permissions: [] },
      { ...arch.dashboards[0] },
      { ...arch.dashboards[0] },
    ];
    const errors = auditArchitectureAgainstMaster(arch, md).errors.join("\n");
    expect(errors).toContain("ARCHITECT_DASHBOARD_INVALID_ROLE");
    expect(errors).toContain("ARCHITECT_DASHBOARD_DUPLICATED");
    expect(errors).toContain("ARCHITECT_DASHBOARD_ORPHAN");
  });
});