import { describe, it, expect } from "vitest";
import { auditProjectCompleteness } from "../project-completeness-auditor.server";
import { classifyEntity } from "../entity-semantics";

const crudPage = (name: string) => ({
  slug: name,
  title: name,
  type: "list",
  entity: name,
  sections: [
    { kind: "page-header", props: {} },
    { kind: "table", entity: name, props: { emptyState: "Sem registros", search: true, pagination: true } },
    { kind: "form", entity: name, props: {} },
  ],
});

const baseApp = {
  projectIntent: "application",
  authentication: { required: true },
  roles: ["user"],
  entities: [
    { name: "tarefas", schema: { fields: [{ name: "titulo" }] } },
    { name: "sessions", schema: { fields: [{ name: "token" }] } },
    { name: "audit_logs", schema: { fields: [{ name: "acao" }] } },
    { name: "metrics", schema: { fields: [{ name: "valor" }] } },
  ],
  pages: [crudPage("tarefas"), { slug: "login", type: "auth", sections: [{ kind: "auth-split", props: {} }] }],
};

describe("COMPLETENESS_SEMANTIC_INTEGRITY", () => {
  it("classifica entidades internas sem exigir CRUD", () => {
    expect(classifyEntity({ name: "sessions" }).semantic).toBe("AUTH_ENTITY");
    expect(classifyEntity({ name: "audit_logs" }).requiresCrudScreen).toBe(false);
    expect(classifyEntity({ name: "metrics" }).operations).toEqual({ create: false, read: true, update: false, delete: false });
    expect(classifyEntity({ name: "tarefas" }).requiresCrudScreen).toBe(true);
  });

  it("TESTE A/D — APPLICATION não gera ENTITY_WITHOUT_CRUD para entidades internas", () => {
    const r = auditProjectCompleteness(baseApp, { intent: "application" });
    const crud = r.findings.filter((f) => f.code === "ENTITY_WITHOUT_CRUD");
    expect(crud).toHaveLength(0);
    expect(r.findings.some((f) => f.code === "MISSING_AUTH_PAGE")).toBe(false);
  });

  it("APPLICATION sem recovery declarado não bloqueia por recovery", () => {
    const r = auditProjectCompleteness(baseApp, { intent: "application" });
    expect(r.criticalErrors.join()).not.toContain("recovery");
  });

  it("SaaS com recovery declarado exige a rota", () => {
    const r = auditProjectCompleteness(
      { ...baseApp, systemType: "saas", authentication: { required: true, recovery: true } },
      { intent: "saas" },
    );
    expect(r.findings.some((f) => f.code === "MISSING_AUTH_PAGE" && /recovery/.test(f.message))).toBe(true);
  });

  it("TESTE C — WEBSITE não exige CRUD nem backend artificial", () => {
    const site = {
      projectIntent: "website",
      entities: [{ name: "servicos", schema: { fields: [{ name: "titulo" }] } }],
      roles: ["visitante"],
      pages: [{ slug: "home", type: "landing", sections: [{ kind: "hero", props: {} }] }],
    };
    const r = auditProjectCompleteness(site, { intent: "website" });
    expect(r.findings.some((f) => f.code === "ENTITY_WITHOUT_CRUD")).toBe(false);
    expect(r.findings.some((f) => f.code === "MISSING_AUTH_PAGE")).toBe(false);
  });

  it("gráfico com dataSource real é aceito; sem fonte é bloqueado", () => {
    const withSource = auditProjectCompleteness(
      { ...baseApp, pages: [...baseApp.pages, { slug: "painel", type: "dashboard", sections: [{ kind: "chart-line", entity: "tarefas", props: { dataSource: "tarefas.count_by_day" } }] }] },
      { intent: "application" },
    );
    expect(withSource.findings.some((f) => f.code === "CHART_WITHOUT_DATA")).toBe(false);

    const noSource = auditProjectCompleteness(
      { ...baseApp, pages: [...baseApp.pages, { slug: "painel", type: "dashboard", sections: [{ kind: "chart-line", props: {} }] }] },
      { intent: "application" },
    );
    expect(noSource.findings.some((f) => f.code === "CHART_WITHOUT_DATA")).toBe(true);
  });

  it("KPI sem métrica é reportado como widget inválido", () => {
    const r = auditProjectCompleteness(
      { ...baseApp, pages: [...baseApp.pages, { slug: "painel", type: "dashboard", sections: [{ kind: "kpi-grid", props: { items: [{ label: "" }] } }] }] },
      { intent: "application" },
    );
    expect(r.findings.some((f) => f.code === "DASHBOARD_EMPTY_WIDGET")).toBe(true);
  });

  it("agrupa erros derivados sob a causa raiz", () => {
    const broken = { projectIntent: "application", entities: [], roles: ["user"], pages: [] };
    const r = auditProjectCompleteness(broken, { intent: "application" });
    expect(r.rootCauses).toContain("MISSING_ENTITIES");
    expect(r.errorCode).toBe("MISSING_ENTITIES");
  });
});
