import { describe, it, expect } from "vitest";
import { runApplicationSpecification } from "../application-spec.server";
import { ApplicationDatabasePolicy } from "../application-database-policy.server";
import { buildApplicationBackend } from "../application-backend-engine.server";
import { buildApplicationUi } from "../application-ui-engine.server";
import { buildApplicationContract } from "./contract";
import { generateMigration, validateMigrationSql } from "./sql-generator";
import { buildContractTests } from "./test-runner.server";
import { runQualityGateV2 } from "./quality-gate-v2.server";
import { repairGeneratedProject, classifyFailure } from "./repair-agent.server";
import { runApplicationExecution } from "./application-execution-engine.server";
import { step } from "./execution-record.server";

const PROMPT = "Crie um aplicativo completo de gestão de barbearia com agendamento, clientes, serviços e profissionais";

function barberContract() {
  const spec = runApplicationSpecification(PROMPT, {});
  const db = ApplicationDatabasePolicy(spec);
  const backend = buildApplicationBackend(spec);
  const ui = buildApplicationUi(spec) as any;
  return buildApplicationContract({
    prompt: PROMPT,
    spec,
    db,
    backend,
    ui,
    applicationId: "test-barbearia",
    projectId: "test",
    traceId: "trace_test",
  });
}

const FILES = [
  { path: "package.json", content: JSON.stringify({ name: "app", scripts: { build: "vite build" } }, null, 2) },
  { path: "src/main.tsx", content: "export default function App(){ return null }" },
];

describe("Application Contract", () => {
  it("é a fonte única com entidades, relações reais e rotas", () => {
    const c = barberContract();
    expect(c.version).toBe(1);
    const names = c.entities.map((e) => e.name);
    for (const t of ["clients", "services", "professionals", "appointments"]) expect(names).toContain(t);
    expect(c.relations.some((r) => r.from === "appointments" && r.to === "clients")).toBe(true);
    expect(c.routes.some((r) => r.path === "/")).toBe(true);
    expect(c.metadata.schema).toMatch(/^app_[a-z0-9_]+$/);
  });
});

describe("SQL Generator", () => {
  it("gera FKs reais, índices, RLS e regra de conflito no banco", () => {
    const sql = generateMigration(barberContract()).sql;
    expect(sql).toMatch(/FOREIGN KEY \(client_id\) REFERENCES clients\(id\)/);
    expect(sql).toMatch(/CREATE INDEX IF NOT EXISTS appointments_professional_id_idx/);
    expect(sql).toMatch(/ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/HORARIO_INDISPONIVEL/);
    expect(validateMigrationSql(sql).ok).toBe(true);
  });
});

describe("Test Runner", () => {
  it("gera testes executáveis de CRUD, RLS e regra de conflito", () => {
    const ids = buildContractTests(barberContract()).map((t) => t.id);
    expect(ids).toContain("crud:appointments");
    expect(ids).toContain("isolation:clients");
    expect(ids).toContain("rule:appointment_conflict");
  });
});

describe("Quality Gate V2", () => {
  it("não aprova sem evidência de execução", () => {
    const report = runQualityGateV2({ contract: barberContract(), steps: [], files: FILES });
    expect(report.staticOk).toBe(true);
    expect(report.executionVerified).toBe(false);
    expect(report.approved).toBe(false);
  });

  it("aprova apenas com todas as etapas críticas executadas e aprovadas", () => {
    const steps = (["install", "typecheck", "build", "test", "runtime", "smoke", "migration"] as const).map((s) =>
      step(s, "PASSED", { exitCode: 0 }),
    );
    const report = runQualityGateV2({ contract: barberContract(), steps, files: FILES });
    expect(report.executionVerified).toBe(true);
    expect(report.approved).toBe(true);
  });

  it("falha quando o build falha, mesmo com o resto aprovado", () => {
    const steps = [
      step("install", "PASSED", { exitCode: 0 }),
      step("typecheck", "PASSED", { exitCode: 0 }),
      step("build", "FAILED", { exitCode: 1 }),
      step("test", "PASSED"),
      step("runtime", "PASSED"),
      step("smoke", "PASSED"),
      step("migration", "PASSED"),
    ];
    const report = runQualityGateV2({ contract: barberContract(), steps, files: FILES });
    expect(report.approved).toBe(false);
    expect(report.errors.join()).toMatch(/BUILD/);
  });
});

describe("Repair Agent", () => {
  it("classifica erro de tipo e de configuração", () => {
    expect(
      classifyFailure({ contract: barberContract(), files: FILES, stage: "typecheck", diagnostics: [], stderr: "src/a.ts(1,1): error TS2345: bad" }),
    ).toBe("TYPE_ERROR");
    expect(classifyFailure({ contract: barberContract(), files: FILES, stage: "install", diagnostics: [], stderr: "Missing script: build" })).toBe(
      "CONFIG_ERROR",
    );
  });

  it("repara falha intencional de configuração no projeto gerado", () => {
    const broken = [{ path: "package.json", content: JSON.stringify({ name: "app" }) }, FILES[1]!];
    const result = repairGeneratedProject({
      contract: barberContract(),
      files: broken,
      stage: "build",
      stderr: "Missing script: build",
      diagnostics: [],
    });
    expect(result.repaired).toBe(true);
    expect(JSON.parse(result.files[0]!.content).scripts.build).toBe("vite build");
  });
});

describe("Execution Engine (E2E sem execução real disponível)", () => {
  it("nunca aprova nem declara DEPLOYED quando a execução não foi verificada", async () => {
    const result = await runApplicationExecution(barberContract(), FILES, {
      executeMigrations: false,
      executeTests: false,
      executeSandbox: false,
    });
    expect(result.traceId).not.toBe("dummy-trace-id");
    expect(result.executionVerified).toBe(false);
    expect(result.approved).toBe(false);
    expect(result.deployment.state).not.toBe("DEPLOYED");
    expect(result.attempts).toBeLessThanOrEqual(3);
  });

  it("falha intencional não vira aprovação após o limite de tentativas", async () => {
    const result = await runApplicationExecution(barberContract(), FILES, {
      executeMigrations: false,
      executeTests: false,
      executeSandbox: false,
      injectFailure: (files) => files.filter((f) => f.path !== "package.json"),
    });
    expect(result.approved).toBe(false);
    expect(result.gate.errors.length + result.gate.unverified.length).toBeGreaterThan(0);
  });
});
