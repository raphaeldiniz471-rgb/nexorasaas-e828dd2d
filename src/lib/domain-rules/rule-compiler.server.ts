/**
 * NEXORA — RULE COMPILER.
 *
 * Transforma DomainRule em RuleImplementationPlan usando SOMENTE emitters
 * conhecidos e determinísticos. Nenhum SQL/shell é produzido livremente por
 * LLM: cada categoria tem um emitter revisado.
 */
import type { DomainRule, DomainRulesContract, RuleImplementationPlan } from "./contract";

const ident = (s: string) => String(s).toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 60);

const guardedDo = (sql: string) => `DO $nx$ BEGIN\n${sql}\nEXCEPTION WHEN duplicate_object THEN NULL; END $nx$;`;

function emitDatabase(rule: DomainRule, ctx: { schema: string }): string[] {
  const table = ident(rule.entities[0] ?? "");
  if (!table) return [];
  const field = ident(rule.fields[0] ?? "");
  const q = `${ctx.schema}.${table}`;

  switch (rule.category) {
    case "VALIDATION":
      return field ? [`ALTER TABLE ${q} ALTER COLUMN ${field} SET NOT NULL;`] : [];
    case "UNIQUENESS":
      return field
        ? [guardedDo(`  ALTER TABLE ${q} ADD CONSTRAINT ${table}_${field}_unique UNIQUE (${field});`)]
        : [];
    case "INVARIANT":
      return field
        ? [guardedDo(`  ALTER TABLE ${q} ADD CONSTRAINT ${table}_${field}_non_negative CHECK (${field} >= 0);`)]
        : [];
    case "TEMPORAL": {
      const [start, end] = [ident(rule.fields[0] ?? ""), ident(rule.fields[1] ?? "")];
      if (!start || !end) return [];
      return end === "duration_minutes"
        ? [guardedDo(`  ALTER TABLE ${q} ADD CONSTRAINT ${table}_duration_positive CHECK (duration_minutes > 0);`)]
        : [guardedDo(`  ALTER TABLE ${q} ADD CONSTRAINT ${table}_interval_valid CHECK (${end} > ${start});`)];
    }
    case "CONCURRENCY": {
      const owner = ident(rule.fields.find((f) => f.endsWith("_id")) ?? "");
      const start = ident(rule.fields.find((f) => !f.endsWith("_id")) ?? "scheduled_at");
      if (!owner) return [];
      return [
        `CREATE EXTENSION IF NOT EXISTS btree_gist;`,
        guardedDo(
          `  ALTER TABLE ${q} ADD CONSTRAINT ${table}_${owner}_no_overlap EXCLUDE USING gist (
    ${owner} WITH =,
    tstzrange(${start}, ${start} + make_interval(mins => COALESCE(duration_minutes, 30))) WITH &&
  );`,
        ),
      ];
    }
    case "DEPENDENCY": {
      if (rule.conditions.some((c) => /=\s*'/.test(c))) {
        const state = ident(rule.fields[0] ?? "status");
        const value = /'([^']+)'/.exec(rule.conditions.find((c) => /'/.test(c)) ?? "")?.[1] ?? "";
        if (!value) return [];
        const fn = `${table}_${state}_immutable`;
        return [
          `CREATE OR REPLACE FUNCTION ${ctx.schema}.${fn}() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF OLD.${state} = '${value}' AND NEW.${state} = OLD.${state} THEN
    RAISE EXCEPTION 'RULE_VIOLATION:${rule.name}';
  END IF;
  RETURN NEW;
END $fn$;`,
          `DROP TRIGGER IF EXISTS ${fn}_trg ON ${q};`,
          `CREATE TRIGGER ${fn}_trg BEFORE UPDATE ON ${q} FOR EACH ROW EXECUTE FUNCTION ${ctx.schema}.${fn}();`,
        ];
      }
      const fk = ident(rule.fields[0] ?? "");
      const target = ident(rule.entities[1] ?? "");
      return fk && target
        ? [guardedDo(`  ALTER TABLE ${q} ALTER COLUMN ${fk} SET NOT NULL;`)]
        : [];
    }
    case "STATE_TRANSITION": {
      const state = ident(rule.fields[0] ?? "status");
      const pairs = rule.conditions
        .map((c) => /^(\S+)\s*→\s*(\S+)$/.exec(c.trim()))
        .filter(Boolean)
        .map((m) => `('${ident(m![1]!)}','${ident(m![2]!)}')`);
      if (!pairs.length) return [];
      const fn = `${table}_${state}_transition_guard`;
      return [
        `CREATE OR REPLACE FUNCTION ${ctx.schema}.${fn}() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF NEW.${state} IS DISTINCT FROM OLD.${state}
     AND (OLD.${state}, NEW.${state}) NOT IN (${pairs.join(", ")}) THEN
    RAISE EXCEPTION 'RULE_VIOLATION:${rule.name}';
  END IF;
  RETURN NEW;
END $fn$;`,
        `DROP TRIGGER IF EXISTS ${fn}_trg ON ${q};`,
        `CREATE TRIGGER ${fn}_trg BEFORE UPDATE ON ${q} FOR EACH ROW EXECUTE FUNCTION ${ctx.schema}.${fn}();`,
      ];
    }
    case "AUTHORIZATION": {
      if (/tenant_isolation_enforced|user_isolation_enforced/.test(rule.name)) {
        const col = rule.name.startsWith("tenant") ? "tenant_id" : "user_id";
        return rule.entities.map(
          (e) =>
            `ALTER TABLE ${ctx.schema}.${ident(e)} ENABLE ROW LEVEL SECURITY;`,
        ).concat(
          rule.entities.map(
            (e) =>
              `DROP POLICY IF EXISTS ${ident(e)}_isolation ON ${ctx.schema}.${ident(e)};\nCREATE POLICY ${ident(e)}_isolation ON ${ctx.schema}.${ident(e)} FOR ALL TO authenticated USING (${col} = auth.uid()) WITH CHECK (${col} = auth.uid());`,
          ),
        );
      }
      return [`ALTER TABLE ${q} ENABLE ROW LEVEL SECURITY;`];
    }
    default:
      return [];
  }
}

function emitBackend(rule: DomainRule): string[] {
  switch (rule.category) {
    case "CALCULATION":
      return [`guard:${rule.name}: recalcular ${rule.fields[0] ?? "total"} no servidor antes de persistir`];
    case "SIDE_EFFECT":
      return [`transaction:${rule.name}: efeitos aplicados atomicamente com rollback em falha`];
    case "AUTHORIZATION":
      return [`middleware:${rule.name}: exigir ${rule.actors.join("|") || "sessão"} e escopo ${rule.conditions.join(" && ") || "próprio"}`];
    case "CONCURRENCY":
      return [`transaction:${rule.name}: inserção protegida por constraint (sem SELECT-then-INSERT)`];
    case "STATE_TRANSITION":
      return [`guard:${rule.name}: validar transição antes do update`];
    case "DEPENDENCY":
    case "INVARIANT":
    case "CONSISTENCY":
    case "UNIQUENESS":
    case "TEMPORAL":
    case "VALIDATION":
      return [`guard:${rule.name}: rejeitar operação inválida com erro tratável`];
    default:
      return [`guard:${rule.name}`];
  }
}

export function compileDomainRules(
  contract: DomainRulesContract,
  ctx: { schema: string },
): { plans: RuleImplementationPlan[]; sql: string[]; contract: DomainRulesContract } {
  const plans: RuleImplementationPlan[] = [];
  const sql: string[] = [];

  const rules = contract.rules.map((rule) => {
    const database = rule.enforcement === "FRONTEND" || rule.enforcement === "BACKEND" ? [] : emitDatabase(rule, ctx);
    const backend = rule.enforcement === "DATABASE" ? emitBackend(rule) : emitBackend(rule);
    const frontend = ["VALIDATION", "STATE_TRANSITION", "AUTHORIZATION"].includes(rule.category)
      ? [`ui:${rule.name}: refletir a regra na interface (nunca como única garantia)`]
      : [];
    const implemented = database.length > 0 || backend.length > 0;
    plans.push({
      ruleId: rule.ruleId,
      database,
      backend,
      frontend,
      tests: [],
      implemented,
      reason: implemented ? "emitters determinísticos aplicados" : "nenhum emitter conhecido para esta regra",
    });
    sql.push(...database);
    return { ...rule, status: implemented ? ("COMPILED" as const) : rule.status };
  });

  return { plans, sql, contract: { ...contract, rules } };
}
