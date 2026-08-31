import { describe, expect, it } from "bun:test";
import { runApplicationSpecification as buildApplicationSpecification } from "../application-spec.server";
import { ApplicationDatabasePolicy, SAAS_ONLY_TABLES } from "../application-database-policy.server";
import { buildApplicationUi } from "../application-ui-engine.server";
import { buildApplicationBackend } from "../application-backend-engine.server";
import { runApplicationQualityGate } from "../application-quality-gate.server";
import { runApplicationBuild } from "../application-build-orchestrator.server";
import { runApplicationDeployment } from "../application-deployment-pipeline.server";
import { resolveProjectType, requiresInterview } from "../project-type-router.server";
import { normalizeApplicationScreens } from "../application-engine.server";

function pipeline(prompt: string) {
  const spec = buildApplicationSpecification(prompt);
  const db = ApplicationDatabasePolicy(spec);
  const ui = buildApplicationUi(spec);
  const backend = buildApplicationBackend(spec);
  const quality = runApplicationQualityGate({ spec, db, ui, backend });
  const build = runApplicationBuild({ ui, db });
  const deployment = runApplicationDeployment({ build, quality });
  return { spec, db, ui, backend, quality, build, deployment };
}

describe("ProjectTypeRouter", () => {
  it("aplicativo → APPLICATION sem entrevista", () => {
    expect(resolveProjectType("Crie um aplicativo de tarefas").route).toBe("application");
    expect(requiresInterview("Crie um aplicativo de tarefas")).toBe(false);
  });
  it("app financeiro → APPLICATION", () => {
    expect(resolveProjectType("Crie um app financeiro").route).toBe("application");
  });
  it("aplicação academia → APPLICATION", () => {
    expect(resolveProjectType("Quero uma aplicação para academia").route).toBe("application");
  });
  it("SaaS clínicas → SAAS com entrevista", () => {
    expect(resolveProjectType("Crie um SaaS para clínicas").route).toBe("saas");
    expect(requiresInterview("Crie um SaaS para clínicas")).toBe(true);
  });
  it("site institucional → WEBSITE", () => {
    expect(resolveProjectType("Crie um site institucional premium para uma clínica").route).toBe("website");
    expect(requiresInterview("Crie um site institucional premium para uma clínica")).toBe(false);
  });
  it("intent lock vence inferência textual", () => {
    const r = resolveProjectType("Crie um SaaS de gestão", { projectIntent: "application" });
    expect(r.route).toBe("application");
    expect(r.source).toBe("intent_lock");
  });
  it("ambiguidade sem 'aplicativo' não vira APPLICATION forçado", () => {
    const r = resolveProjectType("Quero um sistema para controlar minhas tarefas");
    expect(["saas", "application", "website"]).toContain(r.route);
  });
});

describe("Application Engine — suíte de aplicativos", () => {
  it("1. app simples entrega", () => {
    const r = pipeline("Crie um aplicativo de notas");
    expect(r.quality.ok).toBe(true);
    expect(r.deployment.status).toBe("DEPLOYED");
  });
  it("2. app CRUD gera telas de lista/form/detalhe", () => {
    const r = pipeline("Crie um aplicativo de tarefas chamado TaskFlow");
    expect(r.ui.screens.some((s) => s.kind === "list")).toBe(true);
    expect(r.ui.screens.some((s) => s.kind === "form")).toBe(true);
  });
  it("3. autenticação materializada", () => {
    const r = pipeline("Crie um aplicativo de tarefas com login");
    expect(r.spec.authentication.required).toBe(true);
  });
  it("4. banco derivado das entidades reais", () => {
    const r = pipeline("Crie um aplicativo de tarefas com categorias");
    expect(r.db.tables.map((t) => t.table)).toEqual(["tasks", "categories"]);
  });
  it("5. RLS por usuário", () => {
    const r = pipeline("Crie um aplicativo de tarefas");
    expect(r.db.tables[0]!.rls.using).toBe("auth.uid() = user_id");
  });
  it("6. multi-tenant explícito exige tenant_id", () => {
    const r = pipeline("Crie um aplicativo multi-tenant de tarefas para equipes separadas");
    expect(r.db.multiTenant).toBe(true);
    expect(r.db.tables[0]!.columns.some((c) => c.name === "tenant_id")).toBe(true);
  });
  it("7. app sem IA marca NOT_APPLICABLE e não bloqueia", () => {
    const r = pipeline("Crie um aplicativo de tarefas");
    const ai = r.quality.checks.find((c) => c.id === "AI_PII_REDACTION")!;
    expect(ai.status).toBe("NOT_APPLICABLE");
    expect(r.quality.errors.length).toBe(0);
  });
  it("8. app com IA exige checks de IA", () => {
    const r = pipeline("Crie um aplicativo de tarefas com IA para sugerir prioridades");
    expect(r.quality.checks.find((c) => c.id === "AI_RATE_LIMIT")!.status).toBe("PASS");
  });
  it("9. app complexo mantém build válido", () => {
    const r = pipeline("Crie um aplicativo de tarefas com categorias, notas, agenda e relatórios");
    expect(r.build.ok).toBe(true);
    expect(r.build.routes).toContain("/");
  });
  it("10. nenhuma tabela SaaS injetada", () => {
    const r = pipeline("Crie um aplicativo de tarefas");
    for (const t of SAAS_ONLY_TABLES) expect(r.db.tables.some((x) => x.table === t)).toBe(false);
  });
  it("11. sem landing de marketing / pricing", () => {
    const r = pipeline("Crie um aplicativo de tarefas");
    expect(r.ui.screens.some((s) => /pricing|planos|landing/.test(s.route))).toBe(false);
  });
  it("12. normaliza telas para o contrato renderizável do quality gate", () => {
    const spec = buildApplicationSpecification("Crie um aplicativo genérico");
    const ui = buildApplicationUi(spec);
    const pages = normalizeApplicationScreens(ui.screens, ui.screens, spec.entities);
    expect(pages.every((page) => page.slug && page.sections.length > 0)).toBe(true);
    expect(pages.some((page) => page.entity === "records" && page.sections.some((section: any) => section.kind === "advanced-table"))).toBe(true);
  });
  it("13. preserva CRUD obrigatório quando o compositor retorna telas genéricas", () => {
    const spec = buildApplicationSpecification("Crie um aplicativo de barbearia");
    const baseline = buildApplicationUi(spec);
    const pages = normalizeApplicationScreens(
      [{ route: "/", kind: "dashboard" }, { route: "/perfil", kind: "profile" }],
      baseline.screens,
      spec.entities,
    );
    for (const entity of spec.entities) {
      expect(pages.some((page) => page.entity === entity.name && page.sections.some((section: any) => section.kind === "advanced-table" || section.kind === "form"))).toBe(true);
    }
  });
});
