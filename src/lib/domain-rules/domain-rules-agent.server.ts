/**
 * NEXORA — DOMAIN RULES AGENT V1.
 *
 * Entrada: RequirementsContract (+ ApplicationSpecification opcional).
 * Saída: DomainRulesContract determinístico e rastreável.
 *
 * Nenhuma regra é criada sem sourceRequirements/sourceTrace. Regras
 * inferidas nunca são apresentadas como pedido explícito do usuário.
 */
import type { Confidence, EntityRequirement, RequirementsContract, SourceTrace } from "../requirements/contract";
import {
  ruleIdFactory,
  type AuthorizationRule,
  type CalculationRule,
  type ConsistencyRule,
  type DependencyRule,
  type DomainInvariant,
  type DomainRule,
  type DomainRulesContract,
  type DomainStateMachine,
  type EnforcementLayer,
  type RuleCategory,
  type RuleSeverity,
  type SideEffectRule,
  type StateTransition,
  type TemporalRule,
  type ValidationRule,
  type VerificationRequirement,
  emptyDomainRulesContract,
} from "./contract";

const TEMPORAL_FIELD = /(scheduled_at|starts_at|start_time|start|inicio|data_hora|appointment|horario|_at$|date$|data$)/i;
const END_FIELD = /(ends_at|end_time|end|fim|termino|duration|duracao)/i;
const STOCK_FIELD = /(stock|estoque|quantity|quantidade|saldo_itens|qty)/i;
const MONEY_FIELD = /(price|preco|valor|total|amount|custo|cost|subtotal|discount|desconto|tax|imposto|commission|comissao|balance|saldo|profit|lucro)/i;
const CLOSED_STATES = /(conclu|complet|final|encerr|closed|paid|pago|cancel)/i;

const FORBIDDEN_BACK_TRANSITIONS = /(conclu|complet|encerr|closed|cancel|no_show)/i;

const trace = (
  source: SourceTrace["source"],
  evidence: string,
  extractionType: SourceTrace["extractionType"],
): SourceTrace => ({ source, evidence, extractionType });

function severityFor(category: RuleCategory): RuleSeverity {
  switch (category) {
    case "AUTHORIZATION":
    case "CONCURRENCY":
    case "INVARIANT":
    case "CONSISTENCY":
      return "CRITICAL";
    case "STATE_TRANSITION":
    case "UNIQUENESS":
    case "TEMPORAL":
    case "DEPENDENCY":
    case "CALCULATION":
      return "HIGH";
    case "BUSINESS_LOGIC":
    case "SIDE_EFFECT":
      return "MEDIUM";
    default:
      return "LOW";
  }
}

function enforcementFor(category: RuleCategory): EnforcementLayer {
  switch (category) {
    case "AUTHORIZATION":
    case "CONCURRENCY":
    case "UNIQUENESS":
    case "INVARIANT":
      return "DATABASE_AND_BACKEND";
    case "CONSISTENCY":
    case "TEMPORAL":
    case "DEPENDENCY":
      return "DATABASE_AND_BACKEND";
    case "STATE_TRANSITION":
    case "CALCULATION":
    case "SIDE_EFFECT":
    case "BUSINESS_LOGIC":
      return "BACKEND";
    default:
      return "BACKEND";
  }
}

/** Classifica texto livre de requisito em categoria de regra. */
export function classifyRuleText(text: string): RuleCategory {
  const t = text.toLowerCase();
  if (/(sobrepo|overlap|mesmo hor|conflito de hor|simult|concorr)/.test(t)) return "CONCURRENCY";
  if (/(somente|apenas|só pode|only|permiss|admin|papel|role|próprio|proprio)/.test(t)) return "AUTHORIZATION";
  if (/(status|estado|transi|fluxo|etapa)/.test(t)) return "STATE_TRANSITION";
  if (/(único|unico|duplic|unique|repetid)/.test(t)) return "UNIQUENESS";
  if (/(total|soma|calcul|comiss|desconto|imposto|preço|preco|custo)/.test(t)) return "CALCULATION";
  if (/(negativ|nunca pode ser menor|>=|estoque)/.test(t)) return "INVARIANT";
  if (/(não pode.*sem|nao pode.*sem|antes de|depende|precisa (ter|possuir)|obrigat)/.test(t)) return "DEPENDENCY";
  if (/(hor|data|prazo|expira|agenda|janela|recorr)/.test(t)) return "TEMPORAL";
  if (/(ao (concluir|finalizar|pagar)|então|dispara|atualiza automaticamente|reduzir estoque)/.test(t))
    return "SIDE_EFFECT";
  if (/(consist|refletir|bater com|coerente)/.test(t)) return "CONSISTENCY";
  if (/(valid|formato|obrigatório|obrigatorio|campo)/.test(t)) return "VALIDATION";
  return "BUSINESS_LOGIC";
}

function ruleName(category: RuleCategory, subject: string, suffix: string): string {
  return `${subject}_${suffix}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60) || category.toLowerCase();
}

function baseRule(input: {
  ruleId: string;
  name: string;
  description: string;
  category: RuleCategory;
  origin: DomainRule["origin"];
  sourceRequirements: string[];
  entities: string[];
  fields?: string[];
  actors?: string[];
  trigger: string;
  conditions?: string[];
  action: string;
  invariants?: string[];
  confidence: Confidence;
  sourceTrace: SourceTrace;
  severity?: RuleSeverity;
  enforcement?: EnforcementLayer;
  strategy?: DomainRule["verification"]["strategy"];
}): DomainRule {
  const severity = input.severity ?? severityFor(input.category);
  const required = severity === "CRITICAL" || severity === "HIGH";
  return {
    ruleId: input.ruleId,
    name: input.name,
    description: input.description,
    category: input.category,
    severity,
    priority: severity === "CRITICAL" ? 1 : severity === "HIGH" ? 2 : severity === "MEDIUM" ? 3 : 4,
    status: "DETECTED",
    origin: input.origin,
    sourceRequirements: input.sourceRequirements,
    entities: input.entities,
    fields: input.fields ?? [],
    actors: input.actors ?? [],
    trigger: input.trigger,
    conditions: input.conditions ?? [],
    action: input.action,
    invariants: input.invariants ?? [],
    enforcement: input.enforcement ?? enforcementFor(input.category),
    verification: {
      required,
      strategy: input.strategy ?? (input.category === "CONCURRENCY" ? "concurrency_test" : "sql_test"),
      testIds: [],
    },
    confidence: input.confidence,
    sourceTrace: input.sourceTrace,
  };
}

const entityHasField = (e: EntityRequirement, re: RegExp) => e.fields.some((f) => re.test(f.name));
const fieldNames = (e: EntityRequirement, re: RegExp) => e.fields.filter((f) => re.test(f.name)).map((f) => f.name);

/**
 * Constrói o DomainRulesContract a partir do RequirementsContract.
 * 100% determinístico e rastreável — sem geração livre de SQL por LLM.
 */
export function buildDomainRulesContract(input: {
  requirements: RequirementsContract;
  traceId?: string;
  prompt?: string;
}): DomainRulesContract {
  const startedAt = Date.now();
  const req = input.requirements;
  const out = emptyDomainRulesContract({
    traceId: input.traceId ?? req.metadata.traceId,
    prompt: input.prompt ?? req.metadata.prompt,
    engine: "deterministic",
  });
  const nextRuleId = ruleIdFactory();
  const push = (r: DomainRule) => {
    out.rules.push(r);
    return r;
  };

  // ── 1. Regras explícitas vindas de businessRules dos requisitos ─────────
  for (const br of req.businessRules) {
    const category = classifyRuleText(br.description);
    const rule = push(
      baseRule({
        ruleId: nextRuleId(),
        name: ruleName(category, br.entities[0] ?? "domain", br.ruleId || category.toLowerCase()),
        description: br.description,
        category,
        origin: "EXPLICIT",
        sourceRequirements: [br.requirementId].filter(Boolean),
        entities: br.entities,
        trigger: br.trigger || "operação de escrita",
        conditions: br.conditions,
        action: br.action,
        confidence: "HIGH",
        severity: br.severity,
        enforcement:
          br.enforcementLayer === "FRONTEND" && (br.severity === "CRITICAL" || br.severity === "HIGH")
            ? "DATABASE_AND_BACKEND"
            : br.enforcementLayer,
        sourceTrace: trace("user_prompt", br.description, "explicit"),
      }),
    );
    if (category === "CONSISTENCY" || category === "INVARIANT") {
      out.consistencyRules.push({
        consistencyId: `CONS-${out.consistencyRules.length + 1}`,
        description: br.description,
        entities: br.entities,
        expression: br.action,
        enforcement: rule.enforcement,
        ruleId: rule.ruleId,
      });
    }
  }

  // ── 2. Validação e unicidade a partir das entidades ─────────────────────
  for (const e of req.entities) {
    for (const f of e.fields.filter((x) => x.required)) {
      const rule = push(
        baseRule({
          ruleId: nextRuleId(),
          name: ruleName("VALIDATION", e.name, `${f.name}_required`),
          description: `${e.name}.${f.name} é obrigatório.`,
          category: "VALIDATION",
          origin: "INFERRED",
          sourceRequirements: [f.justification || e.requirementId].filter(Boolean),
          entities: [e.name],
          fields: [f.name],
          trigger: `insert/update em ${e.name}`,
          action: `rejeitar registro sem ${f.name}`,
          confidence: e.confidence,
          enforcement: "DATABASE_AND_BACKEND",
          sourceTrace: trace("existing_contract", `campo obrigatório ${e.name}.${f.name}`, "inferred"),
        }),
      );
      out.validationRules.push({
        validationId: `VAL-${out.validationRules.length + 1}`,
        entity: e.name,
        field: f.name,
        constraint: "NOT NULL",
        enforcement: rule.enforcement,
        ruleId: rule.ruleId,
      });
    }
    for (const uf of e.uniqueFields) {
      push(
        baseRule({
          ruleId: nextRuleId(),
          name: ruleName("UNIQUENESS", e.name, `${uf}_unique`),
          description: `${e.name}.${uf} não pode repetir.`,
          category: "UNIQUENESS",
          origin: "INFERRED",
          sourceRequirements: [e.requirementId],
          entities: [e.name],
          fields: [uf],
          trigger: `insert/update em ${e.name}`,
          action: `rejeitar duplicidade de ${uf}`,
          confidence: e.confidence,
          sourceTrace: trace("existing_contract", `campo único ${e.name}.${uf}`, "inferred"),
        }),
      );
    }

    // ── 3. Invariantes numéricas (estoque nunca negativo) ─────────────────
    for (const sf of fieldNames(e, STOCK_FIELD)) {
      const rule = push(
        baseRule({
          ruleId: nextRuleId(),
          name: ruleName("INVARIANT", e.name, `${sf}_non_negative`),
          description: `${e.name}.${sf} nunca pode ser negativo.`,
          category: "INVARIANT",
          origin: "INFERRED",
          sourceRequirements: [e.requirementId],
          entities: [e.name],
          fields: [sf],
          trigger: `qualquer alteração de ${sf}`,
          action: `bloquear operação que torne ${sf} < 0`,
          invariants: [`${e.name}.${sf} >= 0`],
          confidence: e.confidence,
          strategy: "property_test",
          sourceTrace: trace("existing_contract", `campo de estoque ${e.name}.${sf}`, "inferred"),
        }),
      );
      out.invariants.push({
        invariantId: `INV-${out.invariants.length + 1}`,
        expression: `${e.name}.${sf} >= 0`,
        entities: [e.name],
        enforcement: "DATABASE_AND_BACKEND",
        severity: "CRITICAL",
        verification: { required: true, strategy: "property_test", testIds: [] },
        ruleId: rule.ruleId,
      });
    }

    // ── 4. Regras temporais e concorrência ────────────────────────────────
    const startFields = fieldNames(e, TEMPORAL_FIELD);
    const endFields = fieldNames(e, END_FIELD);
    if (startFields.length && (endFields.length || entityHasField(e, /duration|duracao/i))) {
      const start = startFields[0]!;
      const end = endFields[0] ?? "duration_minutes";
      const tRule = push(
        baseRule({
          ruleId: nextRuleId(),
          name: ruleName("TEMPORAL", e.name, "interval_valid"),
          description: `O término de ${e.name} deve ser posterior ao início.`,
          category: "TEMPORAL",
          origin: "INFERRED",
          sourceRequirements: [e.requirementId],
          entities: [e.name],
          fields: [start, end],
          trigger: `insert/update em ${e.name}`,
          action: "rejeitar intervalo inválido",
          invariants: [`${e.name}.${end} > ${e.name}.${start}`],
          confidence: e.confidence,
          sourceTrace: trace("existing_contract", `campos temporais ${start}/${end}`, "inferred"),
        }),
      );
      out.temporalRules.push({
        temporalId: `TMP-${out.temporalRules.length + 1}`,
        entity: e.name,
        start,
        end: endFields[0] ?? null,
        timezone: "UTC",
        interval: entityHasField(e, /duration|duracao/i) ? "duration_minutes" : null,
        constraints: [`${end} > ${start}`],
        conflictPolicy: "ALLOW_OVERLAP",
        ruleId: tRule.ruleId,
      });

      // Overlap por recurso (profissional/técnico/sala/equipamento)
      const owner = e.fields.find((f) => /(professional|profissional|tecnico|technician|resource|room|sala|equipment|equipamento|staff)_id$/i.test(f.name));
      if (owner) {
        const cRule = push(
          baseRule({
            ruleId: nextRuleId(),
            name: ruleName("CONCURRENCY", e.name, "overlap_forbidden"),
            description: `Nenhum ${owner.name.replace(/_id$/, "")} pode ter dois registros de ${e.name} sobrepostos no tempo.`,
            category: "CONCURRENCY",
            origin: "INFERRED",
            sourceRequirements: [e.requirementId],
            entities: [e.name],
            fields: [owner.name, start],
            trigger: `insert/update em ${e.name}`,
            conditions: [`mesmo ${owner.name}`, "intervalos sobrepostos"],
            action: "rejeitar a segunda reserva conflitante",
            invariants: [`sem overlap de [${start}, ${start}+duração) por ${owner.name}`],
            confidence: "HIGH",
            strategy: "concurrency_test",
            sourceTrace: trace("existing_contract", `${e.name}.${owner.name} + ${start}`, "inferred"),
          }),
        );
        out.temporalRules.push({
          temporalId: `TMP-${out.temporalRules.length + 1}`,
          entity: e.name,
          start,
          end: endFields[0] ?? null,
          timezone: "UTC",
          interval: "duration_minutes",
          constraints: [`no_overlap(${owner.name})`],
          conflictPolicy: "FORBID_OVERLAP",
          ruleId: cRule.ruleId,
        });
        out.verificationRequirements.push({
          requirementId: "concurrency_verification_required",
          ruleId: cRule.ruleId,
          description: "Overlap deve ser garantido no banco (constraint/trigger), não por SELECT-then-INSERT.",
          mandatory: true,
        });
      }
    }

    // ── 5. Cálculos ───────────────────────────────────────────────────────
    const money = fieldNames(e, MONEY_FIELD);
    if (money.some((m) => /total|valor|amount|custo|cost/i.test(m))) {
      const output = money.find((m) => /total|valor|amount|custo|cost/i.test(m))!;
      const inputs = money.filter((m) => m !== output);
      const rule = push(
        baseRule({
          ruleId: nextRuleId(),
          name: ruleName("CALCULATION", e.name, `${output}_consistency`),
          description: `${e.name}.${output} deve refletir os itens/valores registrados.`,
          category: "CALCULATION",
          origin: "INFERRED",
          sourceRequirements: [e.requirementId],
          entities: [e.name],
          fields: [output, ...inputs],
          trigger: `recálculo em ${e.name}`,
          action: `${output} = soma dos componentes`,
          invariants: [`${e.name}.${output} >= 0`],
          confidence: e.confidence,
          strategy: "property_test",
          sourceTrace: trace("existing_contract", `campos monetários em ${e.name}`, "inferred"),
        }),
      );
      out.calculationRules.push({
        calculationId: `CALC-${out.calculationRules.length + 1}`,
        formula: inputs.length ? `${output} = ${inputs.join(" + ")}` : `${output} = sum(items)`,
        inputs: inputs.length ? inputs : ["items"],
        outputs: [output],
        rounding: "half_up",
        currency: "BRL",
        constraints: [`${output} >= 0`],
        ruleId: rule.ruleId,
      });
    }

    // ── 6. Dependências relacionais obrigatórias ──────────────────────────
    for (const rel of req.relationships.filter((r) => r.from === e.name && r.required)) {
      push(
        baseRule({
          ruleId: nextRuleId(),
          name: ruleName("DEPENDENCY", e.name, `requires_${rel.to}`),
          description: `${e.name} não pode existir sem ${rel.to}.`,
          category: "DEPENDENCY",
          origin: "INFERRED",
          sourceRequirements: [rel.requirementId],
          entities: [e.name, rel.to],
          fields: [rel.field],
          trigger: `insert em ${e.name}`,
          conditions: [`${rel.field} deve referenciar ${rel.to}`],
          action: "rejeitar registro órfão",
          confidence: "MEDIUM",
          sourceTrace: trace("existing_contract", `relação obrigatória ${e.name}->${rel.to}`, "inferred"),
        }),
      );
      out.dependencyRules.push({
        dependencyId: `DEP-${out.dependencyRules.length + 1}`,
        description: `${e.name} exige ${rel.to}`,
        preconditions: [`${rel.to} existente`],
        dependencies: [rel.to],
        blockingConditions: [`${rel.field} nulo`],
        ruleId: out.rules[out.rules.length - 1]!.ruleId,
      });
    }
  }

  // ── 7. Máquinas de estado ────────────────────────────────────────────────
  for (const sm of req.states) {
    if (sm.states.length < 2) continue;
    const roles = req.roles.map((r) => r.role);
    const transitions: StateTransition[] = sm.transitions.length
      ? sm.transitions.map((t) => ({
          from: t.from,
          to: t.to,
          allowedRoles: t.allowedRoles.length ? t.allowedRoles : roles,
          conditions: t.condition ? [t.condition] : [],
          sideEffects: [],
          validation: [`${sm.field} atual deve ser ${t.from}`],
        }))
      : sm.states.slice(0, -1).map((s, i) => ({
          from: s,
          to: sm.states[i + 1]!,
          allowedRoles: roles,
          conditions: [],
          sideEffects: [],
          validation: [`${sm.field} atual deve ser ${s}`],
        }));

    const forbidden: DomainStateMachine["forbiddenTransitions"] = [];
    for (const terminal of sm.states.filter((s) => FORBIDDEN_BACK_TRANSITIONS.test(s))) {
      for (const to of sm.states.filter((s) => s !== terminal)) {
        if (!transitions.some((t) => t.from === terminal && t.to === to)) {
          forbidden.push({ from: terminal, to, reason: `${terminal} é estado terminal do domínio` });
        }
      }
    }

    const rule = push(
      baseRule({
        ruleId: nextRuleId(),
        name: ruleName("STATE_TRANSITION", sm.entity, `${sm.field}_transitions`),
        description: `Transições válidas de ${sm.entity}.${sm.field}.`,
        category: "STATE_TRANSITION",
        origin: "INFERRED",
        sourceRequirements: [sm.requirementId],
        entities: [sm.entity],
        fields: [sm.field],
        actors: roles,
        trigger: `update de ${sm.entity}.${sm.field}`,
        conditions: transitions.map((t) => `${t.from} → ${t.to}`),
        action: "rejeitar transição não declarada",
        confidence: "MEDIUM",
        sourceTrace: trace("existing_contract", `estados de ${sm.entity}`, "inferred"),
      }),
    );
    out.stateMachines.push({
      entity: sm.entity,
      field: sm.field,
      states: sm.states,
      initial: sm.initial,
      transitions,
      forbiddenTransitions: forbidden,
      ruleId: rule.ruleId,
    });

    // Imutabilidade de estado terminal
    const terminal = sm.states.find((s) => CLOSED_STATES.test(s));
    if (terminal) {
      const immutable = push(
        baseRule({
          ruleId: nextRuleId(),
          name: ruleName("DEPENDENCY", sm.entity, `${terminal}_immutable`),
          description: `${sm.entity} em "${terminal}" não deve ser alterado normalmente.`,
          category: "DEPENDENCY",
          origin: "INFERRED",
          sourceRequirements: [sm.requirementId],
          entities: [sm.entity],
          fields: [sm.field],
          trigger: `update em ${sm.entity}`,
          conditions: [`${sm.field} = '${terminal}'`],
          action: "bloquear alteração",
          confidence: "MEDIUM",
          sourceTrace: trace("existing_contract", `estado terminal ${terminal}`, "inferred"),
        }),
      );
      out.dependencyRules.push({
        dependencyId: `DEP-${out.dependencyRules.length + 1}`,
        description: `${sm.entity} imutável em ${terminal}`,
        preconditions: [`${sm.field} <> '${terminal}'`],
        dependencies: [],
        blockingConditions: [`${sm.field} = '${terminal}'`],
        ruleId: immutable.ruleId,
      });
      out.sideEffects.push({
        sideEffectId: `SE-${out.sideEffects.length + 1}`,
        trigger: `${sm.entity}.${sm.field} → ${terminal}`,
        sideEffect: "consolidar totais/custos e registrar histórico",
        target: sm.entity,
        transactionBoundary: "ATOMIC",
        failureBehavior: "rollback completo da transição",
        ruleId: immutable.ruleId,
      });
    }
  }

  // ── 8. Autorização (papéis × permissões) ─────────────────────────────────
  for (const p of req.permissions) {
    for (const role of p.roles) {
      const ownerScoped = /profission|tecnic|technic|client|customer|user|member/i.test(role);
      const rule = push(
        baseRule({
          ruleId: nextRuleId(),
          name: ruleName("AUTHORIZATION", p.entity, `${role}_${p.action}`),
          description: `${role} pode ${p.action} em ${p.entity}${ownerScoped ? " apenas nos próprios registros" : ""}.`,
          category: "AUTHORIZATION",
          origin: "INFERRED",
          sourceRequirements: [p.requirementId],
          entities: [p.entity],
          actors: [role],
          trigger: `${p.action} em ${p.entity}`,
          conditions: ownerScoped ? [`${p.entity}.user_id = auth.uid()`] : [],
          action: "ALLOW",
          confidence: "MEDIUM",
          sourceTrace: trace("existing_contract", `permissão ${p.permission} para ${role}`, "inferred"),
        }),
      );
      out.authorizationRules.push({
        authId: `AUTH-${out.authorizationRules.length + 1}`,
        actor: role,
        resource: p.entity,
        action: p.action,
        conditions: ownerScoped ? [`${p.entity}.user_id = currentUser.id`] : [],
        effect: "ALLOW",
        enforcement: "DATABASE_AND_BACKEND",
        ruleId: rule.ruleId,
      });
    }
  }

  // ── 9. Isolamento (tenant/usuário) ───────────────────────────────────────
  const isolation = req.dataRequirements.tenantIsolation;
  if (isolation !== "public") {
    const rule = push(
      baseRule({
        ruleId: nextRuleId(),
        name: isolation === "required" ? "tenant_isolation_enforced" : "user_isolation_enforced",
        description:
          isolation === "required"
            ? "Um tenant nunca pode acessar dados de outro tenant."
            : "Um usuário nunca pode acessar dados de outro usuário.",
        category: "AUTHORIZATION",
        origin: "INFERRED",
        sourceRequirements: [req.authentication.requirementId].filter(Boolean),
        entities: req.entities.map((e) => e.name),
        trigger: "qualquer leitura/escrita",
        conditions: [isolation === "required" ? "tenant_id = current_tenant" : "user_id = auth.uid()"],
        action: "DENY quando o escopo não bate",
        confidence: "HIGH",
        severity: "CRITICAL",
        enforcement: "DATABASE",
        sourceTrace: trace("existing_contract", `dataRequirements.tenantIsolation=${isolation}`, "inferred"),
      }),
    );
    out.verificationRequirements.push({
      requirementId: isolation === "required" ? "tenant_isolation_required" : "user_isolation_required",
      ruleId: rule.ruleId,
      description: "Isolamento verificado contra banco real (RLS habilitada e ativa).",
      mandatory: true,
    });
  }

  // ── 10. Dependências entre regras ────────────────────────────────────────
  for (const r of out.rules) {
    if (r.category === "VALIDATION") continue; // validações são a base: não dependem de ninguém
    const dependsOn = out.rules
      .filter((o) => o.ruleId !== r.ruleId && o.category === "VALIDATION" && o.entities.some((e) => r.entities.includes(e)))
      .map((o) => o.ruleId);
    if (dependsOn.length) out.dependencies.push({ ruleId: r.ruleId, dependsOn });
  }

  out.metadata.durationMs = Date.now() - startedAt;
  return out;
}

export type { DomainRulesContract, DomainRule, DomainInvariant, AuthorizationRule, ValidationRule, ConsistencyRule, TemporalRule, CalculationRule, DependencyRule, SideEffectRule, DomainStateMachine, VerificationRequirement };
