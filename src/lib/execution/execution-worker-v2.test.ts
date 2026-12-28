import { describe, it, expect } from "vitest";
import { runApplicationSpecification } from "../application-spec.server";
import { ApplicationDatabasePolicy } from "../application-database-policy.server";
import { buildApplicationBackend } from "../application-backend-engine.server";
import { buildApplicationUi } from "../application-ui-engine.server";
import { buildApplicationContract } from "./contract";
import { runQualityGateV3 } from "./quality-gate-v3";
import { emptyEvidence, type ExecutionEvidence } from "./execution-states";
import { computeExecutionMetrics } from "./execution-metrics.server";
import { runApplicationExecution } from "./application-execution-engine.server";
import { repairGeneratedProject } from "./repair-agent.server";
import { generateMigration } from "./sql-generator";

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
    traceId: "trace_test_v2",
  });
}

const FILES = [
  { path: "package.json", content: JSON.stringify({ name: "app", scripts: { build: "vite build" } }, null, 2) },
  { path: "src/main.tsx", content: "export default function App(){ return null }" },
];

const fullEvidence = (): ExecutionEvidence => {
  const e = emptyEvidence();
  for (const k of Object.keys(e) as (keyof ExecutionEvidence)[]) {
    e[k] = { status: "PASS", durationMs: 1000, exitCode: 0, logs: "ok", diagnostics: [] };
  }
  return e;
};

describe("Contrato da barbearia (fonte da verdade)", () => {
  it("possui entidades e regras de negócio reais", () => {
    const c = barberContract();
    const names = c.entities.map((e) => e.name);
    for (const t of ["clients", "services", "professionals", "appointments"]) expect(names).toContain(t);
    const sql = generateMigration(c).sql;
    expect(sql).toMatch(/FOREIGN KEY/);
    expect(sql).toMatch(/ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/HORARIO_INDISPONIVEL/);
  });
});

describe("Quality Gate V3", () => {
  it("não aprova sem evidência real de execução", () => {
    const r = runQualityGateV3({ contract: barberContract(), steps: [], files: FILES, evidence: emptyEvidence() });
    expect(r.staticOk).toBe(true);
    expect(r.evidenceOk).toBe(false);
    expect(r.approved).toBe(false);
  });

  it("UNSUPPORTED nunca é sucesso", () => {
    const r = runQualityGateV3({ contract: barberContract(), steps: [], files: FILES, evidence: emptyEvidence("UNSUPPORTED") });
    expect(r.approved).toBe(false);
    expect(r.missingEvidence.length).toBeGreaterThan(0);
  });

  it("aprova apenas com install+typecheck+build+test+runtime+health+smoke PASS", () => {
    const r = runQualityGateV3({ contract: barberContract(), steps: [], files: FILES, evidence: fullEvidence() });
    expect(r.evidenceOk).toBe(true);
    expect(r.approved).toBe(true);
  });

  it("build falhando reprova mesmo com o resto aprovado", () => {
    const ev = fullEvidence();
    ev.build = { status: "FAIL", durationMs: 10, exitCode: 1, logs: "vite build error", diagnostics: [] };
    const r = runQualityGateV3({ contract: barberContract(), steps: [], files: FILES, evidence: ev });
    expect(r.approved).toBe(false);
    expect(r.errors.join()).toMatch(/BUILD_FAILED/);
  });
});

describe("Control Plane (sem Execution Worker disponível)", () => {
  it("nunca aprova nem faz deploy quando não há plano de execução", async () => {
    const result = await runApplicationExecution(barberContract(), FILES, {
      executeRemote: false,
      executeMigrations: false,
      executeTests: false,
    });
    expect(result.approved).toBe(false);
    expect(result.executionVerified).toBe(false);
    expect(result.state).toBe("UNSUPPORTED_ENVIRONMENT");
    expect(result.deployment.state).not.toBe("DEPLOYED");
    expect(result.evidence.build.status).toBe("UNSUPPORTED");
  });

  it("respeita o limite de 3 tentativas e termina FAILED, nunca APPROVED", async () => {
    const result = await runApplicationExecution(barberContract(), FILES, {
      executeRemote: false,
      executeMigrations: false,
      executeTests: false,
      injectFailure: (files) => files.filter((f) => f.path !== "package.json"),
    });
    expect(result.attempts).toBeLessThanOrEqual(3);
    expect(result.approved).toBe(false);
    expect(result.deployment.state).not.toBe("DEPLOYED");
  });
});

describe("Repair loop com diagnóstico real do worker", () => {
  it("repara build quebrado por script ausente", () => {
    const broken = [{ path: "package.json", content: JSON.stringify({ name: "app" }) }, FILES[1]!];
    const repair = repairGeneratedProject({
      contract: barberContract(),
      files: broken,
      stage: "build",
      stderr: "Missing script: build",
      diagnostics: [],
    });
    expect(repair.repaired).toBe(true);
    expect(JSON.parse(repair.files[0]!.content).scripts.build).toBeTruthy();
  });
});

describe("Métricas de execução", () => {
  it("separa sucesso, falha e ambiente não suportado", () => {
    const m = computeExecutionMetrics([
      { status: "SUCCEEDED", attempt: 1, result: { evidence: fullEvidence(), runtime: { status: "RUNNING" } } as any },
      { status: "FAILED", attempt: 2, result: { evidence: fullEvidence(), runtime: { status: "CRASHED" } } as any },
      { status: "UNSUPPORTED", attempt: 1, result: null },
    ]);
    expect(m.total).toBe(3);
    expect(m.execution_success_rate).toBeCloseTo(0.3333, 3);
    expect(m.unsupported_environment_rate).toBeCloseTo(0.3333, 3);
    expect(m.runtime_crash_rate).toBeCloseTo(0.5, 3);
    expect(m.average_build_time).toBe(1000);
  });
});
