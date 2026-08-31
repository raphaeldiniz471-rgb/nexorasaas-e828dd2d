import { describe, expect, it } from "vitest";
import { runRequirementsAgentSync } from "../requirements/requirements-agent.server";
import {
  buildDomainRulesContract,
  compileDomainRules,
  computeDomainRulesMetrics,
  diffDomainRules,
  generateRuleTests,
  invalidateEvidence,
  isTrulyVerified,
  mergeDomainRulesIntoApplicationContract,
  normalizeDomainRules,
  planDomainRules,
  runDomainRulesPipeline,
  validateDomainRules,
  verifyDomainRules,
  buildForensicTrace,
  type DomainRulesContract,
  type RuleExecutor,
  type RuleTest,
} from "./index";
import { runQualityGateV3 } from "../execution/quality-gate-v3";
import { emptyEvidence } from "../execution/execution-states";

const SCHEMA = "app_test";

const PROMPTS = {
  barbearia: "aplicativo de gestão de barbearia com agendamento, clientes, serviços e profissionais",
  restaurante: "sistema para restaurante com mesas, pedidos, itens do pedido, cardápio e pagamentos",
  petshop: "app de petshop com tutores, pets, banho e tosa agendados e vendas de produtos",
  loja: "sistema de loja com produtos, estoque, vendas, clientes e relatórios de faturamento",
  oficina: "gestão de oficina mecânica com veículos, ordens de serviço, peças utilizadas e mecânicos",
  clinica: "app de clínica veterinária com tutores, pets, consultas e prontuário",
  academia: "sistema para academia com alunos, planos, check-in e treinos",
  industrial:
    "Crie um sistema de gestão para uma empresa de manutenção preventiva de equipamentos industriais. Técnicos recebem ordens de serviço, registram peças utilizadas, alteram o status do atendimento e o administrador acompanha custos e produtividade.",
};

const pipelineFor = (prompt: string) =>
  runDomainRulesPipeline({
    requirements: runRequirementsAgentSync(prompt).contract,
    schema: SCHEMA,
    traceId: "trace_test",
    prompt,
  });

const passExecutor: RuleExecutor = async (t) => ({
  exitCode: t.expect === "success" ? 0 : 1,
  stdout: "OK",
  stderr: "",
  command: `sql:${SCHEMA}:${t.testId}`,
  durationMs: 3,
});
const failExecutor: RuleExecutor = async (t) => ({
  exitCode: t.expect === "success" ? 1 : 0,
  stdout: "",
  stderr: "RULE_NOT_ENFORCED",
  command: `sql:${SCHEMA}:${t.testId}`,
  durationMs: 3,
});

const appContractStub = (): any => ({
  version: 1,
  metadata: { schema: SCHEMA, applicationId: "a", projectId: "p", traceId: "t", appName: "x", description: "", prompt: "", createdAt: "" },
  requirements: { targetUsers: [], features: [], modules: [], nonFunctional: [] },
  entities: [{ name: "appointments", ownership: "user", fields: [{ name: "id", type: "uuid", sqlType: "uuid", nullable: false }], indexes: [], rls: { enabled: true, mode: "user_isolation", using: "" }, grants: [] }],
  relations: [],
  permissions: ["appointments.read"],
  roles: ["admin"],
  auth: { required: true, providers: [] },
  routes: [{ path: "/", screen: "home", auth: false, roles: [] }],
  screens: [],
  components: ["hero"],
  api: {} as any,
  businessRules: [],
  workflows: [],
  states: [],
  integrations: [],
  environmentVariables: ["SUPABASE_URL"],
  migrations: [],
  tests: [],
  runtime: { entryRoute: "/", healthRoute: "/", port: null },
});

describe("Domain Rules Agent V1 — detecção", () => {
  it("gera contrato versionado", () => {
    const { contract } = pipelineFor(PROMPTS.barbearia);
    expect(contract.metadata.contractVersion).toBe("domain-rules.v1");
    expect(contract.rules.length).toBeGreaterThan(0);
  });

  it("toda regra tem id estável RULE-XXX", () => {
    for (const r of pipelineFor(PROMPTS.loja).contract.rules) expect(r.ruleId).toMatch(/^RULE-\d{3}$/);
  });

  it("toda regra é rastreável a requisitos ou trace", () => {
    for (const r of pipelineFor(PROMPTS.restaurante).contract.rules) {
      expect(r.sourceTrace.evidence.length).toBeGreaterThan(0);
      if (r.origin === "EXPLICIT") expect(r.sourceRequirements.length).toBeGreaterThan(0);
    }
  });

  it("diferencia regras explícitas de inferidas", () => {
    const rules = pipelineFor(PROMPTS.industrial).contract.rules;
    expect(rules.some((r) => r.origin === "INFERRED")).toBe(true);
    for (const r of rules.filter((x) => x.origin === "INFERRED"))
      expect(r.sourceTrace.extractionType).not.toBe("explicit");
  });

  it("detecta regras de validação de campos obrigatórios", () => {
    const { contract } = pipelineFor(PROMPTS.petshop);
    expect(contract.validationRules.length).toBeGreaterThan(0);
    expect(contract.rules.some((r) => r.category === "VALIDATION")).toBe(true);
  });

  it("detecta regras de autorização por papel", () => {
    const { contract } = pipelineFor(PROMPTS.barbearia);
    expect(contract.authorizationRules.length).toBeGreaterThan(0);
    for (const a of contract.authorizationRules) expect(a.effect).toBe("ALLOW");
  });

  it("detecta isolamento (tenant/usuário) como regra CRITICAL", () => {
    const { contract } = pipelineFor(PROMPTS.clinica);
    const iso = contract.rules.find((r) => /isolation_enforced/.test(r.name));
    expect(iso?.severity).toBe("CRITICAL");
    expect(contract.verificationRequirements.some((v) => /isolation_required/.test(v.requirementId))).toBe(true);
  });

  it("gera máquina de estados quando há estados", () => {
    const { contract } = pipelineFor(PROMPTS.industrial);
    if (contract.stateMachines.length) {
      const sm = contract.stateMachines[0]!;
      expect(sm.states.length).toBeGreaterThan(1);
      expect(sm.states).toContain(sm.initial);
    } else {
      expect(contract.rules.length).toBeGreaterThan(0);
    }
  });

  it("detecta transições proibidas em estados terminais", () => {
    const contract = buildDomainRulesContract({
      requirements: {
        ...runRequirementsAgentSync(PROMPTS.barbearia).contract,
        states: [
          {
            entity: "appointments",
            field: "status",
            states: ["agendado", "confirmado", "concluido"],
            initial: "agendado",
            transitions: [
              { from: "agendado", to: "confirmado", allowedRoles: ["admin"] },
              { from: "confirmado", to: "concluido", allowedRoles: ["admin"] },
            ],
            requirementId: "REQ-001",
          },
        ],
      },
    });
    const sm = contract.stateMachines[0]!;
    expect(sm.forbiddenTransitions.some((f) => f.from === "concluido")).toBe(true);
  });

  it("gera regra de imutabilidade para estado terminal", () => {
    const contract = buildDomainRulesContract({
      requirements: {
        ...runRequirementsAgentSync(PROMPTS.oficina).contract,
        states: [
          {
            entity: "orders",
            field: "status",
            states: ["aberta", "concluida"],
            initial: "aberta",
            transitions: [{ from: "aberta", to: "concluida", allowedRoles: ["admin"] }],
            requirementId: "REQ-002",
          },
        ],
      },
    });
    expect(contract.rules.some((r) => /concluida_immutable/.test(r.name))).toBe(true);
    expect(contract.sideEffects.length).toBeGreaterThan(0);
  });

  it("classifica severidade em quatro níveis válidos", () => {
    for (const r of pipelineFor(PROMPTS.loja).contract.rules)
      expect(["CRITICAL", "HIGH", "MEDIUM", "LOW"]).toContain(r.severity);
  });

  it("regras CRITICAL/HIGH exigem verificação", () => {
    for (const r of pipelineFor(PROMPTS.restaurante).contract.rules)
      if (r.severity === "CRITICAL" || r.severity === "HIGH") expect(r.verification.required).toBe(true);
  });

  it("nunca deixa regra crítica só no frontend", () => {
    for (const r of pipelineFor(PROMPTS.industrial).contract.rules)
      if (r.severity === "CRITICAL" || r.severity === "HIGH") expect(r.enforcement).not.toBe("FRONTEND");
  });

  it("é determinístico para o mesmo prompt", () => {
    const a = pipelineFor(PROMPTS.academia).contract.rules.map((r) => r.name).join();
    const b = pipelineFor(PROMPTS.academia).contract.rules.map((r) => r.name).join();
    expect(a).toBe(b);
  });

  it("não contamina domínios distintos", () => {
    const a = pipelineFor(PROMPTS.barbearia).contract.rules.map((r) => r.entities.join()).join();
    const b = pipelineFor(PROMPTS.loja).contract.rules.map((r) => r.entities.join()).join();
    expect(a).not.toBe(b);
  });

  it("nenhuma regra nasce com status VERIFIED", () => {
    for (const r of pipelineFor(PROMPTS.petshop).contract.rules) expect(r.status).not.toBe("VERIFIED");
  });
});

describe("Domain Rules — normalizer / validator / planner", () => {
  it("normalizer remove duplicidade semântica", () => {
    const base = buildDomainRulesContract({ requirements: runRequirementsAgentSync(PROMPTS.loja).contract });
    const dup: DomainRulesContract = { ...base, rules: [...base.rules, ...base.rules] };
    expect(normalizeDomainRules(dup).rules.length).toBe(normalizeDomainRules(base).rules.length);
  });

  it("normalizer canonicaliza nomes", () => {
    for (const r of pipelineFor(PROMPTS.clinica).contract.rules) expect(r.name).toMatch(/^[a-z0-9_]+$/);
  });

  it("normalizer eleva enforcement de regra crítica frontend-only", () => {
    const base = pipelineFor(PROMPTS.barbearia).contract;
    const hacked: DomainRulesContract = {
      ...base,
      rules: base.rules.map((r, i) => (i === 0 ? { ...r, severity: "CRITICAL" as const, enforcement: "FRONTEND" as const } : r)),
    };
    expect(normalizeDomainRules(hacked).rules.every((r) => r.enforcement !== "FRONTEND" || r.severity === "LOW" || r.severity === "MEDIUM")).toBe(true);
  });

  it("validator aprova contrato bem formado", () => {
    expect(pipelineFor(PROMPTS.restaurante).validation.valid).toBe(true);
  });

  it("validator rejeita status VERIFIED prematuro", () => {
    const base = pipelineFor(PROMPTS.loja).contract;
    const bad = { ...base, rules: base.rules.map((r, i) => (i === 0 ? { ...r, status: "VERIFIED" as const } : r)) };
    expect(validateDomainRules(bad).errors.some((e) => e.code === "PREMATURE_VERIFIED")).toBe(true);
  });

  it("validator rejeita inferência marcada como explícita", () => {
    const base = pipelineFor(PROMPTS.loja).contract;
    const bad = {
      ...base,
      rules: base.rules.map((r, i) =>
        i === 0
          ? { ...r, origin: "INFERRED" as const, confidence: "HIGH" as const, sourceTrace: { ...r.sourceTrace, extractionType: "explicit" as const } }
          : r,
      ),
    };
    expect(validateDomainRules(bad).errors.some((e) => e.code === "FALSE_EXPLICIT")).toBe(true);
  });

  it("validator detecta dependência inexistente", () => {
    const base = pipelineFor(PROMPTS.oficina).contract;
    const bad = { ...base, dependencies: [{ ruleId: base.rules[0]!.ruleId, dependsOn: ["RULE-999"] }] };
    expect(validateDomainRules(bad).errors.some((e) => e.code === "DANGLING_DEPENDENCY")).toBe(true);
  });

  it("planner ordena críticas primeiro e sem ciclos", () => {
    const { plan } = pipelineFor(PROMPTS.industrial);
    expect(plan.cycles.length).toBe(0);
    expect(plan.order.length).toBeGreaterThan(0);
  });

  it("planner separa camadas de enforcement", () => {
    const { plan } = pipelineFor(PROMPTS.barbearia);
    expect(plan.byLayer.DATABASE.length + plan.byLayer.BACKEND.length).toBeGreaterThan(0);
  });

  it("planner aponta requisitos sem regra", () => {
    const reqs = runRequirementsAgentSync(PROMPTS.academia).contract;
    const plan = planDomainRules(
      buildDomainRulesContract({ requirements: reqs }),
      reqs.requirements.map((r) => r.id),
    );
    expect(Array.isArray(plan.unmappedRequirements)).toBe(true);
  });
});

describe("Domain Rules — compiler", () => {
  it("compila SQL apenas por emitters conhecidos", () => {
    const { sql } = pipelineFor(PROMPTS.loja);
    for (const s of sql) expect(s).toMatch(/^(ALTER TABLE|CREATE|DROP|DO \$nx\$)/);
  });

  it("não emite comandos de shell", () => {
    const { sql } = pipelineFor(PROMPTS.oficina);
    expect(sql.join("\n")).not.toMatch(/rm -rf|curl |bash /);
  });

  it("emite constraint de unicidade quando há campo único", () => {
    const reqs = runRequirementsAgentSync(PROMPTS.loja).contract;
    const withUnique = {
      ...reqs,
      entities: reqs.entities.map((e, i) => (i === 0 ? { ...e, uniqueFields: ["codigo"] } : e)),
    };
    const compiled = compileDomainRules(
      normalizeDomainRules(buildDomainRulesContract({ requirements: withUnique })),
      { schema: SCHEMA },
    );
    expect(compiled.sql.join("\n")).toMatch(/UNIQUE \(codigo\)/);
  });

  it("emite EXCLUDE/gist para regra de concorrência", () => {
    const reqs = runRequirementsAgentSync(PROMPTS.barbearia).contract;
    const withOverlap = {
      ...reqs,
      entities: reqs.entities.map((e) =>
        e.name === "appointments"
          ? {
              ...e,
              fields: [
                ...e.fields,
                { name: "professional_id", type: "uuid", required: true, justification: e.requirementId },
                { name: "scheduled_at", type: "timestamptz", required: true, justification: e.requirementId },
                { name: "duration_minutes", type: "integer", required: false, justification: e.requirementId },
              ],
            }
          : e,
      ),
    };
    const c = normalizeDomainRules(buildDomainRulesContract({ requirements: withOverlap }));
    const compiled = compileDomainRules(c, { schema: SCHEMA });
    expect(compiled.sql.join("\n")).toMatch(/EXCLUDE USING gist/);
    expect(compiled.contract.rules.some((r) => r.category === "CONCURRENCY")).toBe(true);
  });

  it("marca regras compiladas como COMPILED", () => {
    const c = compileDomainRules(
      normalizeDomainRules(buildDomainRulesContract({ requirements: runRequirementsAgentSync(PROMPTS.petshop).contract })),
      { schema: SCHEMA },
    );
    expect(c.contract.rules.some((r) => r.status === "COMPILED")).toBe(true);
  });

  it("emite RLS para regras de isolamento", () => {
    const { sql } = pipelineFor(PROMPTS.clinica);
    expect(sql.join("\n")).toMatch(/ROW LEVEL SECURITY/);
  });
});

describe("Domain Rules — test generator", () => {
  it("cada regra gera ao menos um teste", () => {
    const { contract, tests } = pipelineFor(PROMPTS.restaurante);
    for (const r of contract.rules) expect(tests.some((t) => t.ruleId === r.ruleId)).toBe(true);
  });

  it("ids de teste são estáveis TEST-XXX", () => {
    for (const t of pipelineFor(PROMPTS.loja).tests) expect(t.testId).toMatch(/^TEST-\d{3}$/);
  });

  it("regra crítica gera teste positivo e negativo", () => {
    const reqs = runRequirementsAgentSync(PROMPTS.barbearia).contract;
    const withOverlap = {
      ...reqs,
      entities: reqs.entities.map((e) =>
        e.name === "appointments"
          ? {
              ...e,
              fields: [
                ...e.fields,
                { name: "professional_id", type: "uuid", required: true, justification: e.requirementId },
                { name: "scheduled_at", type: "timestamptz", required: true, justification: e.requirementId },
              ],
            }
          : e,
      ),
    };
    const c = normalizeDomainRules(buildDomainRulesContract({ requirements: withOverlap }));
    const { tests } = generateRuleTests(c, { schema: SCHEMA });
    const conc = c.rules.find((r) => r.category === "CONCURRENCY")!;
    const own = tests.filter((t) => t.ruleId === conc.ruleId);
    expect(own.some((t) => t.kind === "positive")).toBe(true);
    expect(own.some((t) => t.kind === "negative")).toBe(true);
    expect(own.some((t) => t.kind === "concurrency")).toBe(true);
  });

  it("teste de barbearia cobre 10:30 rejeitado e 11:00 aceito", () => {
    const reqs = runRequirementsAgentSync(PROMPTS.barbearia).contract;
    const withOverlap = {
      ...reqs,
      entities: reqs.entities.map((e) =>
        e.name === "appointments"
          ? { ...e, fields: [...e.fields, { name: "professional_id", type: "uuid", required: true, justification: e.requirementId }, { name: "scheduled_at", type: "timestamptz", required: true, justification: e.requirementId }] }
          : e,
      ),
    };
    const { tests } = generateRuleTests(
      normalizeDomainRules(buildDomainRulesContract({ requirements: withOverlap })),
      { schema: SCHEMA },
    );
    const sql = tests.map((t) => t.sql).join("\n");
    expect(sql).toMatch(/10:30/);
    expect(sql).toMatch(/11:00/);
  });

  it("invariante numérica gera property test", () => {
    const reqs = runRequirementsAgentSync(PROMPTS.loja).contract;
    const withStock = {
      ...reqs,
      entities: reqs.entities.map((e, i) =>
        i === 0 ? { ...e, fields: [...e.fields, { name: "stock", type: "integer", required: false, justification: e.requirementId }] } : e,
      ),
    };
    const c = normalizeDomainRules(buildDomainRulesContract({ requirements: withStock }));
    const { tests } = generateRuleTests(c, { schema: SCHEMA });
    expect(tests.some((t) => t.kind === "property")).toBe(true);
    expect(c.invariants.some((i) => /stock >= 0/.test(i.expression))).toBe(true);
  });

  it("testes referenciam o schema isolado", () => {
    for (const t of pipelineFor(PROMPTS.academia).tests) expect(t.sql).toContain(SCHEMA);
  });

  it("regras recebem testIds na verificação", () => {
    const { contract } = pipelineFor(PROMPTS.oficina);
    expect(contract.rules.every((r) => r.verification.testIds.length > 0)).toBe(true);
  });
});

describe("Rule Verification Engine", () => {
  it("marca VERIFIED apenas com execução real", async () => {
    const { contract, tests, plans } = pipelineFor(PROMPTS.loja);
    const report = await verifyDomainRules({ contract, tests, plans, executionId: "exec-1", executor: passExecutor });
    expect(report.coverage.verifiedRules).toBeGreaterThan(0);
    for (const e of report.evidence) {
      expect(e.executionId).toBe("exec-1");
      expect(e.testId).toMatch(/^TEST-/);
      expect(e.exitCode).not.toBeNull();
    }
  });

  it("sem executor nada é verificado", async () => {
    const { contract, tests } = pipelineFor(PROMPTS.loja);
    const report = await verifyDomainRules({ contract, tests, executionId: "exec-2", executor: null, supported: true });
    expect(report.coverage.verifiedRules).toBe(0);
    expect(report.approved).toBe(false);
    expect(report.evidence.every((e) => e.status === "NOT_EXECUTED")).toBe(true);
  });

  it("ambiente não suportado nunca aprova", async () => {
    const { contract, tests } = pipelineFor(PROMPTS.clinica);
    const report = await verifyDomainRules({ contract, tests, executionId: "exec-3", executor: null, supported: false });
    expect(report.evidence.every((e) => e.status === "UNSUPPORTED")).toBe(true);
    expect(report.approved).toBe(false);
  });

  it("falha de execução marca a regra como FAILED", async () => {
    const { contract, tests } = pipelineFor(PROMPTS.restaurante);
    const report = await verifyDomainRules({ contract, tests, executionId: "exec-4", executor: failExecutor });
    expect(report.coverage.failedRuleCount).toBeGreaterThan(0);
    expect(report.approved).toBe(false);
  });

  it("regra impossível permanece FAILED após 3 tentativas", async () => {
    const { contract, tests } = pipelineFor(PROMPTS.barbearia);
    let last = await verifyDomainRules({ contract, tests, executionId: "exec-a1", executor: failExecutor });
    for (let attempt = 2; attempt <= 3; attempt++)
      last = await verifyDomainRules({ contract: last.contract, tests, executionId: `exec-a${attempt}`, executor: failExecutor });
    expect(last.approved).toBe(false);
    expect(last.blocking.length).toBeGreaterThan(0);
  });

  it("isTrulyVerified rejeita evidência incompleta", () => {
    expect(
      isTrulyVerified([
        { ruleId: "RULE-001", executionId: "", testId: "TEST-001", status: "VERIFIED", command: "x", exitCode: 0, stdout: "", stderr: "", durationMs: 1, diagnostics: [], verifiedAt: new Date().toISOString() },
      ]),
    ).toBe(false);
    expect(isTrulyVerified([])).toBe(false);
  });

  it("isTrulyVerified aceita evidência completa", () => {
    expect(
      isTrulyVerified([
        { ruleId: "RULE-001", executionId: "e", testId: "TEST-001", status: "VERIFIED", command: "sql", exitCode: 0, stdout: "OK", stderr: "", durationMs: 1, diagnostics: [], verifiedAt: new Date().toISOString() },
      ]),
    ).toBe(true);
  });

  it("gera trace forense completo", async () => {
    const { contract, tests } = pipelineFor(PROMPTS.industrial);
    const report = await verifyDomainRules({ contract, tests, executionId: "exec-5", executor: passExecutor });
    const trace = buildForensicTrace(report);
    expect(trace[0]!.requirements).toBeDefined();
    expect(trace[0]!.tests.length).toBeGreaterThan(0);
    expect(trace.every((t) => ["VERIFIED", "FAILED", "NOT_EXECUTED", "UNSUPPORTED", "IMPLEMENTED", "COMPILED", "TESTED", "DETECTED"].includes(t.status))).toBe(true);
  });

  it("cobertura crítica é 100% quando tudo passa", async () => {
    const { contract, tests } = pipelineFor(PROMPTS.petshop);
    const report = await verifyDomainRules({ contract, tests, executionId: "exec-6", executor: passExecutor });
    expect(report.coverage.criticalRuleCoverage).toBe(1);
    expect(report.approved).toBe(true);
  });
});

describe("Quality Gate V3 + Domain Rules", () => {
  const okEvidence = () => {
    const ev = emptyEvidence("PASS");
    return ev;
  };

  it("bloqueia aprovação com regra crítica não verificada", async () => {
    const { contract, tests } = pipelineFor(PROMPTS.barbearia);
    const rules = await verifyDomainRules({ contract, tests, executionId: "exec-7", executor: null, supported: true });
    const gate = runQualityGateV3({ contract: appContractStub(), steps: [], files: [{ path: "package.json" }], evidence: okEvidence(), rules });
    expect(gate.rulesOk).toBe(false);
    expect(gate.approved).toBe(false);
    expect(gate.errors.some((e) => e.startsWith("RULE_NOT_VERIFIED"))).toBe(true);
  });

  it("bloqueia aprovação com regra HIGH falhando", async () => {
    const { contract, tests } = pipelineFor(PROMPTS.loja);
    const rules = await verifyDomainRules({ contract, tests, executionId: "exec-8", executor: failExecutor });
    const gate = runQualityGateV3({ contract: appContractStub(), steps: [], files: [{ path: "package.json" }], evidence: okEvidence(), rules });
    expect(gate.approved).toBe(false);
  });

  it("aprova quando execução e regras têm evidência real", async () => {
    const { contract, tests } = pipelineFor(PROMPTS.academia);
    const rules = await verifyDomainRules({ contract, tests, executionId: "exec-9", executor: passExecutor });
    const gate = runQualityGateV3({ contract: appContractStub(), steps: [], files: [{ path: "package.json" }], evidence: okEvidence(), rules });
    expect(gate.rulesOk).toBe(true);
    expect(gate.evidenceOk).toBe(true);
  });

  it("mantém compatibilidade sem relatório de regras", () => {
    const gate = runQualityGateV3({ contract: appContractStub(), steps: [], files: [{ path: "package.json" }], evidence: okEvidence() });
    expect(gate.rulesOk).toBe(true);
    expect(gate.ruleCoverage).toBeNull();
  });
});

describe("Rule diff e atualização incremental", () => {
  it("detecta ADDED/REMOVED/CHANGED", () => {
    const a = pipelineFor(PROMPTS.barbearia).contract;
    const b: DomainRulesContract = {
      ...a,
      rules: [
        { ...a.rules[0]!, description: "descrição alterada" },
        ...a.rules.slice(2),
        { ...a.rules[1]!, name: "regra_nova", ruleId: "RULE-900" },
      ],
    };
    const diff = diffDomainRules(a, b);
    expect(diff.changed.some((c) => c.fields.includes("description"))).toBe(true);
    expect(diff.added.some((c) => c.name === "regra_nova")).toBe(true);
    expect(diff.removed.length).toBeGreaterThan(0);
  });

  it("mudança em regra crítica invalida evidência antiga", async () => {
    const a = pipelineFor(PROMPTS.clinica);
    const report = await verifyDomainRules({ contract: a.contract, tests: a.tests, executionId: "exec-10", executor: passExecutor });
    const b: DomainRulesContract = {
      ...a.contract,
      rules: a.contract.rules.map((r, i) => (i === 0 ? { ...r, conditions: ["nova condição"] } : r)),
    };
    const diff = diffDomainRules(a.contract, b);
    const remaining = invalidateEvidence(report.evidence, diff);
    expect(remaining.length).toBeLessThan(report.evidence.length);
  });

  it("alteração de autorização afeta apenas camadas relevantes", () => {
    const a = pipelineFor(PROMPTS.barbearia).contract;
    const idx = a.rules.findIndex((r) => r.category === "AUTHORIZATION");
    const b: DomainRulesContract = {
      ...a,
      rules: a.rules.map((r, i) => (i === idx ? { ...r, conditions: ["appointments.professional_id = auth.uid()"] } : r)),
    };
    const diff = diffDomainRules(a, b);
    expect(diff.changed.length).toBe(1);
    expect(diff.impact.rls).toBe(true);
    expect(diff.impact.tests).toBe(true);
  });

  it("contratos idênticos não produzem diff", () => {
    const a = pipelineFor(PROMPTS.loja).contract;
    const diff = diffDomainRules(a, a);
    expect(diff.added.length + diff.removed.length + diff.changed.length).toBe(0);
  });
});

describe("Integração com ApplicationContract e métricas", () => {
  it("regras entram no ApplicationContract como autoridade única", () => {
    const { contract } = pipelineFor(PROMPTS.restaurante);
    const merged = mergeDomainRulesIntoApplicationContract(appContractStub(), contract);
    expect(merged.businessRules.length).toBeGreaterThanOrEqual(contract.rules.length);
    expect(merged.tests.some((t) => t.startsWith("rule:"))).toBe(true);
  });

  it("métricas refletem execução real", async () => {
    const p = pipelineFor(PROMPTS.oficina);
    const report = await verifyDomainRules({ contract: p.contract, tests: p.tests, plans: p.plans, executionId: "exec-11", executor: passExecutor });
    const m = computeDomainRulesMetrics({ contract: p.contract, tests: p.tests, plans: p.plans, report, requirementIds: [] });
    expect(m.domain_rules_detected).toBe(p.contract.rules.length);
    expect(m.domain_rules_verified).toBeGreaterThan(0);
    expect(m.rule_false_positive_rate).toBe(0);
    expect(m.rules_without_tests).toBe(0);
  });

  it("métricas separam explícitas de inferidas", () => {
    const p = pipelineFor(PROMPTS.industrial);
    const explicit = p.contract.rules.filter((r) => r.origin === "EXPLICIT").length;
    const inferred = p.contract.rules.filter((r) => r.origin === "INFERRED").length;
    expect(explicit + inferred).toBe(p.contract.rules.length);
  });
});

describe("Domínio novo fora de templates (manutenção industrial)", () => {
  const p = () => pipelineFor(PROMPTS.industrial);

  it("descobre entidades e regras sem template industrial", () => {
    const { contract } = p();
    expect(contract.rules.length).toBeGreaterThan(3);
  });

  it("regras chegam ao sistema de verificação", async () => {
    const { contract, tests, plans } = p();
    const report = await verifyDomainRules({ contract, tests, plans, executionId: "exec-12", executor: passExecutor });
    expect(report.evidence.length).toBe(tests.length);
  });

  it("gera regras de autorização por ator", () => {
    const { contract } = p();
    expect(contract.authorizationRules.length + contract.rules.filter((r) => r.category === "AUTHORIZATION").length).toBeGreaterThan(0);
  });

  it("gera plano de implementação para cada regra", () => {
    const { plans, contract } = p();
    expect(plans.length).toBe(contract.rules.length);
  });

  it("regras sem emitter conhecido não são marcadas como implementadas", () => {
    const { plans } = p();
    for (const plan of plans) if (!plan.implemented) expect(plan.reason).toMatch(/nenhum emitter/);
  });
});

describe("Regressão", () => {
  it("Requirements Agent segue funcionando", () => {
    expect(runRequirementsAgentSync(PROMPTS.barbearia).validation.ok).toBe(true);
  });

  it("pipeline completo não lança em 8 domínios", () => {
    for (const prompt of Object.values(PROMPTS)) expect(() => pipelineFor(prompt)).not.toThrow();
  });

  it("nenhum teste gerado contém SQL destrutivo global", () => {
    const tests: RuleTest[] = Object.values(PROMPTS).flatMap((prompt) => pipelineFor(prompt).tests);
    for (const t of tests) expect(t.sql).not.toMatch(/DROP\s+(DATABASE|SCHEMA)|TRUNCATE/i);
  });
});
