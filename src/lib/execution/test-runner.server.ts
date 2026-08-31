/**
 * NEXORA EXECUTION ENGINE V1 — TEST RUNNER REAL.
 *
 * Testes de banco/regra de negócio executam SQL de verdade contra o schema
 * isolado do aplicativo. Existência de arquivo de teste nunca é aprovação.
 */
import type { ApplicationContract } from "./contract";
import { step, recordExecutionStep, type ExecutionContextIds, type ExecutionStepResult } from "./execution-record.server";

export type AppTest = {
  id: string;
  category: "Database" | "Authorization" | "BusinessRule" | "Isolation";
  sql: string;
  expect: "success" | "exception";
};

/** Gera testes executáveis a partir do contrato (CRUD, regras, isolamento). */
export function buildContractTests(contract: ApplicationContract): AppTest[] {
  const tests: AppTest[] = [];
  const uuid = (n: number) => `'00000000-0000-0000-0000-0000000000${String(n).padStart(2, "0")}'::uuid`;

  for (const e of contract.entities) {
    const cols = ["user_id"];
    const vals = [uuid(1)];
    if (e.rls.mode === "tenant_isolation") {
      cols.push("tenant_id");
      vals.push(uuid(9));
    }
    const textField = e.fields.find((f) => f.sqlType === "text" && !f.references);
    if (textField) {
      cols.push(textField.name);
      vals.push(`'nexora_test'`);
    }
    tests.push({
      id: `crud:${e.name}`,
      category: "Database",
      sql: `DO $t$ BEGIN
  INSERT INTO ${e.name} (${cols.join(", ")}) VALUES (${vals.join(", ")});
  IF (SELECT count(*) FROM ${e.name} WHERE user_id = ${uuid(1)}) = 0 THEN RAISE EXCEPTION 'CRUD_FAILED'; END IF;
  DELETE FROM ${e.name} WHERE user_id = ${uuid(1)};
END $t$;`,
      expect: "success",
    });
    tests.push({
      id: `isolation:${e.name}`,
      category: "Isolation",
      sql: `DO $t$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = '${contract.metadata.schema}' AND c.relname = '${e.name}' AND c.relrowsecurity
  ) THEN RAISE EXCEPTION 'RLS_DISABLED:${e.name}'; END IF;
END $t$;`,
      expect: "success",
    });
  }

  const appts = contract.entities.find((e) => e.name === "appointments");
  if (appts?.fields.some((f) => f.name === "professional_id")) {
    tests.push({
      id: "rule:appointment_conflict",
      category: "BusinessRule",
      sql: `DO $t$
DECLARE prof uuid; raised boolean := false;
BEGIN
  INSERT INTO professionals (user_id) VALUES (${uuid(1)}) RETURNING id INTO prof;
  INSERT INTO appointments (user_id, professional_id, scheduled_at, duration_minutes, status)
    VALUES (${uuid(1)}, prof, now() + interval '1 day', 30, 'agendado');
  BEGIN
    INSERT INTO appointments (user_id, professional_id, scheduled_at, duration_minutes, status)
      VALUES (${uuid(1)}, prof, now() + interval '1 day' + interval '10 minutes', 30, 'agendado');
  EXCEPTION WHEN others THEN raised := true;
  END;
  DELETE FROM appointments WHERE user_id = ${uuid(1)};
  DELETE FROM professionals WHERE user_id = ${uuid(1)};
  IF NOT raised THEN RAISE EXCEPTION 'CONFLICT_RULE_NOT_ENFORCED'; END IF;
END $t$;`,
      expect: "success",
    });
  }
  return tests;
}

export type TestRunOutcome = {
  status: "PASSED" | "FAILED" | "SKIPPED";
  total: number;
  passed: number;
  failed: { id: string; error: string }[];
};

export async function runContractTests(
  contract: ApplicationContract,
  ids: ExecutionContextIds,
  opts: { execute?: boolean } = {},
): Promise<{ outcome: TestRunOutcome; step: ExecutionStepResult }> {
  const startedAt = new Date().toISOString();
  const tests = buildContractTests(contract);
  if (opts.execute === false) {
    return {
      outcome: { status: "SKIPPED", total: tests.length, passed: 0, failed: [] },
      step: step("test", "SKIPPED", { stdout: `${tests.length} testes gerados, execução desabilitada` }, startedAt),
    };
  }

  const failed: { id: string; error: string }[] = [];
  let passed = 0;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  for (const t of tests) {
    try {
      const res = await supabaseAdmin.rpc("nexora_apply_application_migration" as any, {
        _schema: contract.metadata.schema,
        _sql: t.sql,
      } as any);
      if (res.error) throw new Error(res.error.message);
      passed++;
    } catch (e) {
      failed.push({ id: t.id, error: (e as Error).message });
    }
  }

  const outcome: TestRunOutcome = {
    status: failed.length ? "FAILED" : "PASSED",
    total: tests.length,
    passed,
    failed,
  };
  const s = step("test", failed.length ? "FAILED" : "PASSED", {
    stdout: `${passed}/${tests.length} testes reais aprovados`,
    stderr: failed.map((f) => `${f.id}: ${f.error}`).join("\n"),
    diagnostics: failed.map((f) => ({ message: `${f.id}: ${f.error}`, category: "TEST_ERROR" as const })),
  }, startedAt);
  await recordExecutionStep(ids, s);
  return { outcome, step: s };
}
