/**
 * Popula o NEXORA OPERATIONAL KNOWLEDGE BASE no banco a partir do catálogo de
 * autoria (src/lib/assistant/nokb). Idempotente: reescreve o conhecimento
 * operacional e registra a mudança em knowledge_change_log.
 *
 *   bun run scripts/nokb-seed.ts
 */
import { createClient } from "@supabase/supabase-js";
import { NOKB_CAPABILITIES } from "../src/lib/assistant/nokb/catalog";
import {
  NOKB_DECISION_RULES,
  NOKB_DOMAINS,
  NOKB_ERRORS,
  NOKB_POLICIES,
  NOKB_TOOLS,
  NOKB_WORKFLOW_TEMPLATES,
} from "../src/lib/assistant/nokb/library";

const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

function check(label: string, error: { message: string } | null) {
  if (error) throw new Error(`${label}: ${error.message}`);
}

async function wipe(table: string) {
  const { error } = await db.from(table).delete().neq("id", "00000000-0000-0000-0000-000000000000");
  check(`limpar ${table}`, error);
}

async function main() {
  // Ordem de limpeza respeita as foreign keys (filhos primeiro).
  for (const t of [
    "capability_steps",
    "capability_inputs",
    "capability_outputs",
    "capability_rules",
    "capability_validations",
    "capability_recovery",
    "capability_errors",
    "capability_dependencies",
    "capability_tools",
    "capability_examples",
    "capability_counterexamples",
    "capability_test_cases",
    "capability_level_access",
    "capability_versions",
    "knowledge_tags",
    "knowledge_sources",
    "knowledge_relations",
    "capabilities",
    "knowledge_domains",
    "workflow_conditions",
    "workflow_steps",
    "workflow_templates",
    "tool_playbooks",
    "decision_rules",
    "execution_policies",
  ]) {
    await wipe(t);
  }

  const { data: domains, error: domErr } = await db
    .from("knowledge_domains")
    .insert(NOKB_DOMAINS.map((d) => ({ slug: d.slug, name: d.name, description: d.description })))
    .select("id,slug");
  check("domínios", domErr);
  const domainId = new Map((domains ?? []).map((d: any) => [d.slug, d.id]));

  const { data: caps, error: capErr } = await db
    .from("capabilities")
    .insert(
      NOKB_CAPABILITIES.map((c) => ({
        slug: c.slug,
        name: c.name,
        description: c.description,
        objective: c.objective,
        domain_id: domainId.get(c.domain) ?? null,
        domain_slug: c.domain,
        category: c.category,
        status: "active",
        minimum_level: c.minLevel,
        maximum_level: c.maxLevel ?? "plus",
        complexity: c.complexity,
        when_to_use: c.whenToUse,
        when_not_to_use: c.whenNotToUse,
        preconditions: c.preconditions,
        requires_tools: Boolean(c.requiresTools),
        requires_permission: Boolean(c.requiresPermission),
        supports_multistep: Boolean(c.supportsMultistep),
        supports_background: Boolean(c.supportsBackground),
        supports_automation: Boolean(c.supportsAutomation),
        assistant_capability: c.assistantCapability ?? null,
        version: c.version ?? 1,
      })),
    )
    .select("id,slug");
  check("capacidades", capErr);
  const capId = new Map((caps ?? []).map((c: any) => [c.slug, c.id]));

  const steps: any[] = [];
  const inputs: any[] = [];
  const outputs: any[] = [];
  const rules: any[] = [];
  const validations: any[] = [];
  const tools: any[] = [];
  const deps: any[] = [];
  const examples: any[] = [];
  const counter: any[] = [];
  const tests: any[] = [];
  const levelAccess: any[] = [];
  const tags: any[] = [];
  const sources: any[] = [];
  const relations: any[] = [];
  const versions: any[] = [];
  const LEVELS = ["simple", "medium", "plus"] as const;
  const rank = { simple: 0, medium: 1, plus: 2 } as const;

  for (const c of NOKB_CAPABILITIES) {
    const id = capId.get(c.slug);
    c.steps.forEach((s, i) =>
      steps.push({
        capability_id: id,
        capability_slug: c.slug,
        position: i + 1,
        name: s.name,
        objective: s.objective,
        instruction: s.instruction,
        input_required: s.input,
        expected_output: s.output,
        tool_slug: s.tool ?? null,
        condition: s.condition ?? "",
        validation: s.validation,
        error_code: s.error,
        recovery: s.recovery,
        next_step: s.next,
      }),
    );
    c.inputs.forEach((i) =>
      inputs.push({ capability_id: id, capability_slug: c.slug, name: i.name, label: i.label, kind: i.kind ?? "text", required: Boolean(i.required), description: i.description ?? "", example: i.example ?? "" }),
    );
    c.outputs.forEach((o) => outputs.push({ capability_id: id, capability_slug: c.slug, name: o.name, kind: o.kind, description: o.description, validation: o.validation }));
    c.rules.forEach((r) => rules.push({ capability_id: id, capability_slug: c.slug, rule_type: r.type, statement: r.statement, severity: r.severity ?? "high" }));
    c.validations.forEach((v) => validations.push({ capability_id: id, capability_slug: c.slug, code: v.code, question: v.question, method: v.method, blocking: v.blocking ?? true }));
    c.tools.forEach((t) => tools.push({ capability_id: id, capability_slug: c.slug, tool_slug: t.slug, purpose: t.purpose, required: t.required ?? true }));
    c.dependsOn.forEach((d) => {
      deps.push({ capability_id: id, capability_slug: c.slug, depends_on_slug: d, kind: "requires" });
      relations.push({ from_slug: c.slug, to_slug: d, relation: "depends_on" });
    });
    c.examples.forEach((e) => examples.push({ capability_id: id, capability_slug: c.slug, input: e.input, expected_output: e.output, note: e.note ?? "" }));
    c.counterexamples.forEach((e) =>
      counter.push({ capability_id: id, capability_slug: c.slug, input: e.input, wrong_output: e.wrong, classification: "invalida", reason: e.reason, action: "descartar_e_regenerar" }),
    );
    c.tests.forEach((t) => tests.push({ capability_id: id, capability_slug: c.slug, name: t.name, kind: t.kind, scenario: t.scenario, input: t.input, expectation: t.expectation }));
    for (const level of LEVELS) {
      const allowed = rank[level] >= rank[c.minLevel] && rank[level] <= rank[c.maxLevel ?? "plus"];
      levelAccess.push({ capability_id: id, capability_slug: c.slug, level, allowed, notes: allowed ? "" : `Requer nível ${c.minLevel}.` });
    }
    c.tags.forEach((t) => tags.push({ capability_id: id, capability_slug: c.slug, tag: t }));
    (c.sources ?? []).forEach((s) => sources.push({ capability_slug: c.slug, kind: "code", reference: s, note: "Implementação real usada por esta capacidade." }));
    versions.push({
      capability_id: id,
      capability_slug: c.slug,
      version: c.version ?? 1,
      status: "published",
      change_reason: "Carga inicial do NOKB a partir do catálogo de autoria.",
      snapshot: c as unknown as Record<string, unknown>,
    });
  }

  const batches: [string, any[]][] = [
    ["capability_steps", steps],
    ["capability_inputs", inputs],
    ["capability_outputs", outputs],
    ["capability_rules", rules],
    ["capability_validations", validations],
    ["capability_tools", tools],
    ["capability_dependencies", deps],
    ["capability_examples", examples],
    ["capability_counterexamples", counter],
    ["capability_test_cases", tests],
    ["capability_level_access", levelAccess],
    ["knowledge_tags", tags],
    ["knowledge_sources", sources],
    ["capability_versions", versions],
  ];
  for (const [table, rowsToInsert] of batches) {
    for (let i = 0; i < rowsToInsert.length; i += 400) {
      const { error } = await db.from(table).insert(rowsToInsert.slice(i, i + 400));
      check(table, error);
    }
  }

  // Relações únicas.
  const uniqueRelations = Array.from(new Map(relations.map((r) => [`${r.from_slug}|${r.to_slug}|${r.relation}`, r])).values());
  check("knowledge_relations", (await db.from("knowledge_relations").insert(uniqueRelations)).error);

  // Erros globais + recuperação.
  check(
    "capability_errors",
    (
      await db.from("capability_errors").insert(
        NOKB_ERRORS.map((e) => ({
          code: e.code,
          title: e.title,
          detection: e.detection,
          severity: e.severity,
          retryable: e.retryable,
          max_retries: e.maxRetries,
          alternative_strategy: e.alternative,
          stop_condition: e.stopWhen,
          user_message: e.userMessage,
        })),
      )
    ).error,
  );
  check(
    "capability_recovery",
    (await db.from("capability_recovery").insert(NOKB_ERRORS.map((e) => ({ error_code: e.code, strategy: e.recovery.strategy, steps: e.recovery.steps })))).error,
  );

  check(
    "tool_playbooks",
    (
      await db.from("tool_playbooks").insert(
        NOKB_TOOLS.map((t) => ({
          slug: t.slug,
          name: t.name,
          description: t.description,
          when_to_use: t.whenToUse,
          how_to_use: t.howToUse,
          inputs: t.inputs,
          outputs: t.outputs,
          failure_modes: t.failureModes,
          implementation_ref: t.implementation,
          min_level: t.minLevel,
        })),
      )
    ).error,
  );

  check(
    "decision_rules",
    (
      await db.from("decision_rules").insert(
        NOKB_DECISION_RULES.map((r) => ({
          pattern: r.pattern,
          intent: r.intent,
          capability_slug: r.capability,
          priority: r.priority,
          requires_context: Boolean(r.requiresContext),
          notes: r.notes ?? "",
        })),
      )
    ).error,
  );

  check(
    "execution_policies",
    (await db.from("execution_policies").insert(NOKB_POLICIES.map((p) => ({ slug: p.slug, name: p.name, statement: p.statement, applies_to: p.appliesTo, blocking: p.blocking })))).error,
  );

  const { data: templates, error: tplErr } = await db
    .from("workflow_templates")
    .insert(
      NOKB_WORKFLOW_TEMPLATES.map((t) => ({
        slug: t.slug,
        name: t.name,
        description: t.description,
        min_level: t.minLevel,
        trigger: t.trigger,
        retry_policy: t.retryPolicy,
        timeout_seconds: t.timeoutSeconds,
        error_policy: t.errorPolicy,
        completion_condition: t.completionCondition,
      })),
    )
    .select("id,slug");
  check("workflow_templates", tplErr);
  const tplId = new Map((templates ?? []).map((t: any) => [t.slug, t.id]));

  const wfSteps = NOKB_WORKFLOW_TEMPLATES.flatMap((t) =>
    t.steps.map((s, i) => ({
      template_id: tplId.get(t.slug),
      template_slug: t.slug,
      position: i + 1,
      name: s.name,
      kind: s.kind,
      config: s.config,
      depends_on: s.dependsOn ?? [],
      parallel: Boolean(s.parallel),
    })),
  );
  check("workflow_steps", (await db.from("workflow_steps").insert(wfSteps)).error);
  const wfConditions = NOKB_WORKFLOW_TEMPLATES.flatMap((t) =>
    t.conditions.map((c) => ({ template_id: tplId.get(t.slug), template_slug: t.slug, step_name: c.step, expression: c.expression, on_true: c.onTrue, on_false: c.onFalse })),
  );
  check("workflow_conditions", (await db.from("workflow_conditions").insert(wfConditions)).error);

  check(
    "knowledge_change_log",
    (
      await db.from("knowledge_change_log").insert({
        entity: "nokb",
        entity_slug: "carga_inicial",
        action: "seed",
        change_reason: "Implementação do NEXORA OPERATIONAL KNOWLEDGE BASE com capacidades, playbooks, etapas, erros, ferramentas e níveis.",
        payload: { capabilities: NOKB_CAPABILITIES.length, steps: steps.length, tools: NOKB_TOOLS.length, errors: NOKB_ERRORS.length },
      })
    ).error,
  );

  console.log(
    JSON.stringify(
      {
        capacidades: NOKB_CAPABILITIES.length,
        etapas: steps.length,
        entradas: inputs.length,
        regras: rules.length,
        validacoes: validations.length,
        ferramentas_por_capacidade: tools.length,
        dependencias: deps.length,
        exemplos: examples.length,
        contraexemplos: counter.length,
        testes: tests.length,
        niveis: levelAccess.length,
        erros: NOKB_ERRORS.length,
        playbooks_de_ferramenta: NOKB_TOOLS.length,
        regras_de_decisao: NOKB_DECISION_RULES.length,
        politicas: NOKB_POLICIES.length,
        workflows: NOKB_WORKFLOW_TEMPLATES.length,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error("SEED FALHOU:", err.message);
  process.exit(1);
});
