import { describe, it, expect } from "vitest";
import {
  deriveCapabilities,
  quickActionsForModule,
  classifyQuickAction,
  classifyKpi,
  kpiAllowed,
  widgetAllowed,
  navIntentLabel,
  dominantVerb,
  ROLE_HOME_BY_AUTHORITY,
} from "./role-capability-matrix.server";

describe("deriveCapabilities", () => {
  it("perfil somente leitura não recebe verbos de autoridade", () => {
    const caps = deriveCapabilities(["read"], "self_service");
    expect([...caps]).toEqual(["read"]);
  });

  it("governança com escrita recebe admin/finance/configure", () => {
    const caps = deriveCapabilities(["read", "create", "update", "delete", "approve"], "governance");
    expect(caps.has("admin")).toBe(true);
    expect(caps.has("finance")).toBe(true);
    expect(caps.has("configure")).toBe(true);
    expect(caps.has("reject")).toBe(true);
  });

  it("operações com CRUD não recebe finance nem admin", () => {
    const caps = deriveCapabilities(["read", "create", "update"], "operations");
    expect(caps.has("finance")).toBe(false);
    expect(caps.has("admin")).toBe(false);
    expect(caps.has("export")).toBe(true);
  });

  it("sem permissões não há capacidades", () => {
    expect(deriveCapabilities([], "governance").size).toBe(0);
  });
});

describe("quickActionsForModule", () => {
  it("perfil read-only não recebe ações de criação", () => {
    const caps = deriveCapabilities(["read"], "self_service");
    const labels = quickActionsForModule("Agenda", caps).map((q) => q.category);
    expect(labels).toEqual(["consultar"]);
  });

  it("recepcionista (CRUD) e paciente (read) recebem conjuntos distintos", () => {
    const recep = quickActionsForModule("Agenda", deriveCapabilities(["read", "create", "update"], "operations"));
    const paciente = quickActionsForModule("Agenda", deriveCapabilities(["read"], "self_service"));
    expect(recep.map((q) => q.category).sort()).not.toEqual(paciente.map((q) => q.category).sort());
    expect(recep.length).toBeGreaterThan(paciente.length);
  });

  it("toda ação declara verbos exigidos", () => {
    const caps = deriveCapabilities(["read", "create", "update", "approve"], "governance");
    for (const q of quickActionsForModule("Financeiro", caps)) {
      expect(q.requiredVerbs.length).toBeGreaterThan(0);
    }
  });
});

describe("classifyQuickAction", () => {
  it("'Novo Agendamento' exige create", () => {
    const spec = classifyQuickAction("Novo Agendamento");
    expect(spec.category).toBe("criar");
    expect(spec.requiredVerbs).toEqual(["create"]);
  });
  it("'Aprovar orçamento' exige approve", () => {
    expect(classifyQuickAction("Aprovar orçamento").requiredVerbs).toEqual(["approve"]);
  });
  it("'Exportar relatório' exige export", () => {
    expect(classifyQuickAction("Exportar relatório").requiredVerbs).toEqual(["export"]);
  });
});

describe("KPIs por perfil", () => {
  const admin = deriveCapabilities(["read", "create", "update", "delete", "approve"], "governance");
  const recep = deriveCapabilities(["read", "create", "update"], "operations");
  const paciente = deriveCapabilities(["read"], "self_service");

  it("KPI financeiro só para quem tem verbo finance", () => {
    expect(kpiAllowed("Receita mensal", admin)).toBe(true);
    expect(kpiAllowed("Receita mensal", recep)).toBe(false);
    expect(kpiAllowed("Receita mensal", paciente)).toBe(false);
  });

  it("KPI operacional para recepção, não para paciente", () => {
    expect(classifyKpi("Check-ins do dia").tier).toBe("operacao");
    expect(kpiAllowed("Check-ins do dia", recep)).toBe(true);
    expect(kpiAllowed("Check-ins do dia", paciente)).toBe(false);
  });

  it("KPI pessoal disponível a qualquer perfil com leitura", () => {
    expect(kpiAllowed("Próximas consultas", paciente)).toBe(true);
  });
});

describe("widgets e navegação", () => {
  it("funil/tendência exigem finance/manage", () => {
    const paciente = deriveCapabilities(["read"], "self_service");
    expect(widgetAllowed("trend", paciente)).toBe(false);
    expect(widgetAllowed("funnel", paciente)).toBe(false);
    expect(widgetAllowed("list", paciente)).toBe(true);
  });

  it("rótulo de navegação muda conforme o verbo dominante", () => {
    const admin = deriveCapabilities(["read", "create", "update", "approve"], "governance");
    const paciente = deriveCapabilities(["read"], "self_service");
    expect(navIntentLabel("Agenda", admin)).not.toEqual(navIntentLabel("Agenda", paciente));
    expect(navIntentLabel("Agenda", paciente)).toBe("Consultar Agenda");
    expect(dominantVerb(paciente)).toBe("read");
  });
});

describe("home interna por autoridade", () => {
  it("cada autoridade tem home própria", () => {
    const slugs = Object.values(ROLE_HOME_BY_AUTHORITY).map((h) => h.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});
