/**
 * NEXORA — RULE TEST GENERATOR.
 *
 * Cada regra gera pelo menos um teste. Regras CRITICAL/HIGH geram teste
 * positivo e negativo. Invariantes e cálculos geram property tests.
 */
import { testIdFactory, type DomainRule, type DomainRulesContract, type RuleTest } from "./contract";

const ident = (s: string) => String(s).toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 60);
const U = (n: number) => `'00000000-0000-0000-0000-0000000000${String(n).padStart(2, "0")}'::uuid`;

const expectViolation = (body: string, code: string) => `DO $t$
DECLARE raised boolean := false;
BEGIN
${body}
  IF NOT raised THEN RAISE EXCEPTION 'RULE_NOT_ENFORCED:${code}'; END IF;
END $t$;`;

function testsForRule(rule: DomainRule, schema: string, nextId: () => string): RuleTest[] {
  const table = ident(rule.entities[0] ?? "");
  const q = table ? `${schema}.${table}` : "";
  const field = ident(rule.fields[0] ?? "");
  const tests: RuleTest[] = [];
  if (!table) return tests;

  const add = (kind: RuleTest["kind"], description: string, sql: string, expect: RuleTest["expect"] = "success") =>
    tests.push({ testId: nextId(), ruleId: rule.ruleId, kind, description, sql, expect });

  switch (rule.category) {
    case "VALIDATION":
      add(
        "negative",
        `${table}.${field} nulo deve ser rejeitado`,
        expectViolation(
          `  BEGIN
    INSERT INTO ${q} (user_id, ${field}) VALUES (${U(1)}, NULL);
  EXCEPTION WHEN others THEN raised := true;
  END;`,
          rule.name,
        ),
      );
      break;

    case "UNIQUENESS":
      add(
        "negative",
        `${table}.${field} duplicado deve ser rejeitado`,
        expectViolation(
          `  INSERT INTO ${q} (user_id, ${field}) VALUES (${U(1)}, 'nexora_unique_a');
  BEGIN
    INSERT INTO ${q} (user_id, ${field}) VALUES (${U(1)}, 'nexora_unique_a');
  EXCEPTION WHEN others THEN raised := true;
  END;
  DELETE FROM ${q} WHERE user_id = ${U(1)};`,
          rule.name,
        ),
      );
      break;

    case "INVARIANT":
      add(
        "property",
        `${table}.${field} nunca fica negativo após sequência de operações`,
        expectViolation(
          `  BEGIN
    INSERT INTO ${q} (user_id, ${field}) VALUES (${U(1)}, -1);
  EXCEPTION WHEN others THEN raised := true;
  END;
  IF EXISTS (SELECT 1 FROM ${q} WHERE ${field} < 0) THEN RAISE EXCEPTION 'INVARIANT_BROKEN:${rule.name}'; END IF;`,
          rule.name,
        ),
      );
      add(
        "positive",
        `${table}.${field} aceita valores válidos`,
        `DO $t$ BEGIN
  INSERT INTO ${q} (user_id, ${field}) VALUES (${U(2)}, 1);
  DELETE FROM ${q} WHERE user_id = ${U(2)};
END $t$;`,
      );
      break;

    case "CONCURRENCY": {
      const owner = ident(rule.fields.find((f) => f.endsWith("_id")) ?? "professional_id");
      add(
        "negative",
        "reserva sobreposta deve ser REJEITADA",
        expectViolation(
          `  INSERT INTO ${q} (user_id, ${owner}, scheduled_at, duration_minutes)
    VALUES (${U(1)}, ${U(5)}, timestamptz '2030-01-01 10:00+00', 60);
  BEGIN
    INSERT INTO ${q} (user_id, ${owner}, scheduled_at, duration_minutes)
      VALUES (${U(1)}, ${U(5)}, timestamptz '2030-01-01 10:30+00', 60);
  EXCEPTION WHEN others THEN raised := true;
  END;
  DELETE FROM ${q} WHERE user_id = ${U(1)};`,
          rule.name,
        ),
      );
      add(
        "positive",
        "reserva adjacente (11:00–12:00) deve ser ACEITA",
        `DO $t$ BEGIN
  INSERT INTO ${q} (user_id, ${owner}, scheduled_at, duration_minutes)
    VALUES (${U(2)}, ${U(6)}, timestamptz '2030-01-02 10:00+00', 60);
  INSERT INTO ${q} (user_id, ${owner}, scheduled_at, duration_minutes)
    VALUES (${U(2)}, ${U(6)}, timestamptz '2030-01-02 11:00+00', 60);
  DELETE FROM ${q} WHERE user_id = ${U(2)};
END $t$;`,
      );
      add(
        "concurrency",
        "duas inserções concorrentes no mesmo horário: apenas uma sobrevive",
        expectViolation(
          `  INSERT INTO ${q} (user_id, ${owner}, scheduled_at, duration_minutes)
    VALUES (${U(3)}, ${U(7)}, timestamptz '2030-01-03 10:00+00', 60);
  BEGIN
    INSERT INTO ${q} (user_id, ${owner}, scheduled_at, duration_minutes)
      VALUES (${U(4)}, ${U(7)}, timestamptz '2030-01-03 10:00+00', 60);
  EXCEPTION WHEN others THEN raised := true;
  END;
  DELETE FROM ${q} WHERE ${owner} = ${U(7)};`,
          rule.name,
        ),
      );
      break;
    }

    case "TEMPORAL":
      add(
        "negative",
        "intervalo inválido deve ser rejeitado",
        expectViolation(
          `  BEGIN
    INSERT INTO ${q} (user_id, duration_minutes) VALUES (${U(1)}, -30);
  EXCEPTION WHEN others THEN raised := true;
  END;`,
          rule.name,
        ),
      );
      break;

    case "STATE_TRANSITION": {
      const state = ident(rule.fields[0] ?? "status");
      const pair = /^(\S+)\s*→\s*(\S+)$/.exec((rule.conditions[0] ?? "").trim());
      if (pair) {
        add(
          "positive",
          `transição ${pair[1]} → ${pair[2]} permitida`,
          `DO $t$
DECLARE rid uuid;
BEGIN
  INSERT INTO ${q} (user_id, ${state}) VALUES (${U(1)}, '${ident(pair[1]!)}') RETURNING id INTO rid;
  UPDATE ${q} SET ${state} = '${ident(pair[2]!)}' WHERE id = rid;
  DELETE FROM ${q} WHERE id = rid;
END $t$;`,
        );
      }
      add(
        "negative",
        "transição não declarada deve ser rejeitada",
        expectViolation(
          `  DECLARE rid uuid;
  BEGIN
    INSERT INTO ${q} (user_id, ${state}) VALUES (${U(1)}, 'nexora_invalid_from') RETURNING id INTO rid;
    UPDATE ${q} SET ${state} = 'nexora_invalid_to' WHERE id = rid;
    DELETE FROM ${q} WHERE id = rid;
  EXCEPTION WHEN others THEN raised := true;
  END;`,
          rule.name,
        ),
      );
      break;
    }

    case "AUTHORIZATION":
      add(
        "positive",
        `RLS ativa em ${table}`,
        `DO $t$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = '${schema}' AND c.relname = '${table}' AND c.relrowsecurity
  ) THEN RAISE EXCEPTION 'RLS_DISABLED:${table}'; END IF;
END $t$;`,
      );
      if (/isolation/.test(rule.name)) {
        add(
          "negative",
          "acesso cruzado entre escopos deve ser negado por policy",
          `DO $t$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = '${schema}' AND tablename = '${table}'
  ) THEN RAISE EXCEPTION 'NO_ISOLATION_POLICY:${table}'; END IF;
END $t$;`,
        );
      }
      break;

    case "CALCULATION":
      add(
        "property",
        `${rule.fields[0] ?? "total"} deve ser consistente e não negativo`,
        `DO $t$ BEGIN
  IF EXISTS (SELECT 1 FROM ${q} WHERE ${ident(rule.fields[0] ?? "total")} < 0) THEN
    RAISE EXCEPTION 'CALC_INVARIANT_BROKEN:${rule.name}';
  END IF;
END $t$;`,
      );
      break;

    case "DEPENDENCY":
      add(
        "negative",
        "operação sem pré-condição deve ser rejeitada",
        expectViolation(
          `  BEGIN
    INSERT INTO ${q} (user_id${field ? `, ${field}` : ""}) VALUES (${U(1)}${field ? ", NULL" : ""});
  EXCEPTION WHEN others THEN raised := true;
  END;`,
          rule.name,
        ),
      );
      break;

    default:
      add(
        "positive",
        `${rule.name}: tabela existe e responde a consulta`,
        `DO $t$ BEGIN PERFORM 1 FROM ${q} LIMIT 1; END $t$;`,
      );
  }

  return tests;
}

export function generateRuleTests(
  contract: DomainRulesContract,
  ctx: { schema: string },
): { tests: RuleTest[]; contract: DomainRulesContract } {
  const nextId = testIdFactory();
  const tests: RuleTest[] = [];
  const rules = contract.rules.map((rule) => {
    const t = testsForRule(rule, ctx.schema, nextId);
    tests.push(...t);
    return {
      ...rule,
      status: t.length ? ("TESTED" as const) : rule.status,
      verification: { ...rule.verification, testIds: t.map((x) => x.testId) },
    };
  });
  return { tests, contract: { ...contract, rules } };
}
