/**
 * NOKB — recuperação contextual em execução.
 *
 * Consulta o banco operacional (tabelas do NOKB) pela capacidade identificada,
 * trazendo playbook, etapas, regras, ferramentas, validações, erros e
 * recuperação. Se o banco estiver indisponível, usa o catálogo de autoria —
 * nunca inventa procedimento.
 */
import type { AssistantLevel } from "../levels";
import { NOKB_CAPABILITY_BY_SLUG } from "./catalog";
import { NOKB_ERRORS } from "./library";
import { capabilityAllowedAtLevel, matrixRow, playbookPromptBlock, resolveCapability, type NokbDecision } from "./decide";
import type { NokbCapability, NokbErrorDef, NokbExecutionState } from "./types";

type Db = { from: (table: string) => any };

export type NokbPlaybook = {
  capability: NokbCapability;
  source: "database" | "catalog";
  errors: NokbErrorDef[];
  matrix: ReturnType<typeof matrixRow>;
};

/** Carrega o playbook da capacidade a partir do banco, com fallback no catálogo. */
export async function loadPlaybook(db: Db | null, slug: string): Promise<NokbPlaybook | null> {
  const fromCatalog = NOKB_CAPABILITY_BY_SLUG.get(slug) ?? null;
  const errorsFor = (cap: NokbCapability) => NOKB_ERRORS.filter((e) => cap.errors.includes(e.code));

  if (db) {
    try {
      const [cap, steps, rules, validations, tools, deps, inputs, outputs, counter] = await Promise.all([
        db.from("capabilities").select("*").eq("slug", slug).maybeSingle(),
        db.from("capability_steps").select("*").eq("capability_slug", slug).order("position"),
        db.from("capability_rules").select("*").eq("capability_slug", slug),
        db.from("capability_validations").select("*").eq("capability_slug", slug),
        db.from("capability_tools").select("*").eq("capability_slug", slug),
        db.from("capability_dependencies").select("*").eq("capability_slug", slug),
        db.from("capability_inputs").select("*").eq("capability_slug", slug),
        db.from("capability_outputs").select("*").eq("capability_slug", slug),
        db.from("capability_counterexamples").select("*").eq("capability_slug", slug),
      ]);
      const row = cap?.data;
      if (row && Array.isArray(steps?.data) && steps.data.length > 0) {
        const built: NokbCapability = {
          slug: row.slug,
          name: row.name,
          description: row.description,
          objective: row.objective,
          domain: row.domain_slug,
          category: row.category,
          minLevel: row.minimum_level as AssistantLevel,
          maxLevel: row.maximum_level as AssistantLevel,
          complexity: row.complexity,
          assistantCapability: row.assistant_capability ?? undefined,
          whenToUse: row.when_to_use,
          whenNotToUse: row.when_not_to_use,
          preconditions: row.preconditions,
          requiresTools: row.requires_tools,
          requiresPermission: row.requires_permission,
          supportsMultistep: row.supports_multistep,
          supportsBackground: row.supports_background,
          supportsAutomation: row.supports_automation,
          version: row.version,
          tags: fromCatalog?.tags ?? [],
          inputs: (inputs?.data ?? []).map((i: any) => ({ name: i.name, label: i.label, kind: i.kind, required: i.required, description: i.description, example: i.example })),
          outputs: (outputs?.data ?? []).map((o: any) => ({ name: o.name, kind: o.kind, description: o.description, validation: o.validation })),
          rules: (rules?.data ?? []).map((r: any) => ({ type: r.rule_type, statement: r.statement, severity: r.severity })),
          validations: (validations?.data ?? []).map((v: any) => ({ code: v.code, question: v.question, method: v.method, blocking: v.blocking })),
          errors: fromCatalog?.errors ?? [],
          tools: (tools?.data ?? []).map((t: any) => ({ slug: t.tool_slug, purpose: t.purpose, required: t.required })),
          dependsOn: (deps?.data ?? []).map((d: any) => d.depends_on_slug),
          steps: (steps.data ?? []).map((s: any) => ({
            name: s.name,
            objective: s.objective,
            instruction: s.instruction,
            input: s.input_required,
            output: s.expected_output,
            tool: s.tool_slug ?? undefined,
            condition: s.condition || undefined,
            validation: s.validation,
            error: s.error_code,
            recovery: s.recovery,
            next: s.next_step,
          })),
          examples: fromCatalog?.examples ?? [],
          counterexamples: (counter?.data ?? []).map((c: any) => ({ input: c.input, wrong: c.wrong_output, reason: c.reason })),
          tests: fromCatalog?.tests ?? [],
        };
        return { capability: built, source: "database", errors: errorsFor(built), matrix: matrixRow(slug) };
      }
    } catch {
      // segue para o catálogo
    }
  }

  if (!fromCatalog) return null;
  return { capability: fromCatalog, source: "catalog", errors: errorsFor(fromCatalog), matrix: matrixRow(slug) };
}

export type NokbContext = {
  decision: NokbDecision;
  playbook: NokbPlaybook;
  allowed: boolean;
  promptBlock: string;
};

/** Fluxo real: intenção → capacidade → banco → playbook → nível → bloco de prompt. */
export async function resolveOperationalContext(
  db: Db | null,
  message: string,
  level: AssistantLevel,
  opts: { hasHistory?: boolean } = {},
): Promise<NokbContext | null> {
  const decision = resolveCapability(message, opts);
  if (!decision) return null;
  const playbook = await loadPlaybook(db, decision.capability.slug);
  if (!playbook) return null;
  const allowed = capabilityAllowedAtLevel(playbook.capability, level);
  const deps = decision.dependencies.slice(0, 3);
  const depsBlock = deps.length
    ? `\n\nDEPENDÊNCIAS DIRETAS (execute na ordem quando necessário):\n${deps
        .map((d) => `- ${d.slug}: ${d.objective} | etapas-chave: ${d.steps.slice(0, 4).map((s) => s.name).join(" → ")}`)
        .join("\n")}`
    : "";
  const errorsBlock = playbook.errors.length
    ? `\n\nERROS PREVISTOS E RECUPERAÇÃO:\n${playbook.errors
        .map((e) => `- ${e.code} (${e.severity}${e.retryable ? `, até ${e.maxRetries} tentativas` : ", sem retry"}): detectar por ${e.detection}; recuperação: ${e.recovery.strategy}`)
        .join("\n")}`
    : "";
  return {
    decision,
    playbook,
    allowed,
    promptBlock: `${playbookPromptBlock(playbook.capability, level)}${depsBlock}${errorsBlock}`,
  };
}

/** Registro real da execução (§29). Nunca bloqueia a resposta. */
export async function recordCapabilityExecution(
  db: Db | null,
  payload: {
    userId: string;
    capabilitySlug: string;
    level: AssistantLevel;
    status: NokbExecutionState;
    request: string;
    plan?: unknown;
    validations?: unknown;
    error?: string;
  },
): Promise<void> {
  if (!db) return;
  try {
    await db.from("capability_executions").insert({
      user_id: payload.userId,
      capability_slug: payload.capabilitySlug,
      level: payload.level,
      status: payload.status,
      request: payload.request.slice(0, 2000),
      plan: payload.plan ?? [],
      validations: payload.validations ?? [],
      error: payload.error ?? "",
      finished_at: payload.status === "EM_EXECUCAO" || payload.status === "PLANEJADO" ? null : new Date().toISOString(),
    });
  } catch (err) {
    console.error("[nokb] falha ao registrar execução:", (err as Error)?.message);
  }
}
