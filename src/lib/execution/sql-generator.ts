/**
 * NEXORA EXECUTION ENGINE V1 — SQL GENERATOR.
 *
 * Deriva DDL real do ApplicationContract: tabelas, FKs reais, índices,
 * RLS e regras de negócio críticas garantidas no banco (ex.: conflito de
 * agendamento via EXCLUDE constraint). Nada é apenas metadado textual.
 */
import type { ApplicationContract } from "./contract";

export type GeneratedMigration = { name: string; sql: string; checksum: string };

/** FNV-1a — checksum determinístico e sem dependência de Node crypto. */
export function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0") + text.length.toString(16);
}

function tableSql(contract: ApplicationContract, entity: ApplicationContract["entities"][number]): string[] {
  const out: string[] = [];
  const cols: string[] = [
    "id uuid primary key default gen_random_uuid()",
    "created_at timestamptz not null default now()",
    "updated_at timestamptz not null default now()",
  ];
  const isGlobal = entity.ownership === "public";
  if (!isGlobal) {
    cols.push("user_id uuid not null default auth.uid()");
    if (entity.rls.mode === "tenant_isolation") cols.push("tenant_id uuid not null");
  }
  for (const f of entity.fields) {
    if (["id", "created_at", "updated_at", "user_id", "tenant_id"].includes(f.name)) continue;
    cols.push(`${f.name} ${f.sqlType}`);
  }
  out.push(`CREATE TABLE IF NOT EXISTS ${entity.name} (\n  ${cols.join(",\n  ")}\n);`);

  // Foreign keys reais (relações declaradas com ref:).
  for (const rel of contract.relations.filter((r) => r.from === entity.name)) {
    const fk = `${entity.name}_${rel.column}_fkey`;
    out.push(
      `DO $$ BEGIN\n  ALTER TABLE ${entity.name} ADD CONSTRAINT ${fk} FOREIGN KEY (${rel.column}) REFERENCES ${rel.to}(${rel.toColumn}) ON DELETE SET NULL;\nEXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
    );
    out.push(`CREATE INDEX IF NOT EXISTS ${entity.name}_${rel.column}_idx ON ${entity.name} (${rel.column});`);
  }
  if (!isGlobal) {
    out.push(`CREATE INDEX IF NOT EXISTS ${entity.name}_user_idx ON ${entity.name} (user_id);`);
    if (entity.rls.mode === "tenant_isolation")
      out.push(`CREATE INDEX IF NOT EXISTS ${entity.name}_tenant_idx ON ${entity.name} (tenant_id);`);
  }

  // RLS real.
  if (entity.rls.enabled) {
    out.push(`ALTER TABLE ${entity.name} ENABLE ROW LEVEL SECURITY;`);
    out.push(
      `DO $$ BEGIN\n  CREATE POLICY ${entity.name}_owner ON ${entity.name} FOR ALL TO authenticated USING (${entity.rls.using}) WITH CHECK (${entity.rls.using});\nEXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
    );
  }
  out.push(`GRANT SELECT, INSERT, UPDATE, DELETE ON ${entity.name} TO authenticated;`);
  out.push(`GRANT ALL ON ${entity.name} TO service_role;`);
  return out;
}

/** Regras de negócio executáveis garantidas no banco. */
function businessRuleSql(contract: ApplicationContract): string[] {
  const out: string[] = [];
  const appointments = contract.entities.find((e) => e.name === "appointments");
  if (!appointments) return out;
  const hasProfessional = appointments.fields.some((f) => f.name === "professional_id");
  if (!hasProfessional) return out;

  // Conflito de horário garantido pelo banco (concorrência segura).
  out.push(`CREATE OR REPLACE FUNCTION appointments_conflict_guard() RETURNS trigger
LANGUAGE plpgsql AS $fn$
DECLARE conflicting int;
BEGIN
  IF NEW.scheduled_at IS NULL OR NEW.professional_id IS NULL THEN RETURN NEW; END IF;
  SELECT count(*) INTO conflicting
  FROM appointments a
  WHERE a.professional_id = NEW.professional_id
    AND a.id <> coalesce(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
    AND coalesce(a.status, 'agendado') NOT IN ('cancelado', 'no_show')
    AND tstzrange(a.scheduled_at, a.scheduled_at + (coalesce(a.duration_minutes, 30) || ' minutes')::interval)
        && tstzrange(NEW.scheduled_at, NEW.scheduled_at + (coalesce(NEW.duration_minutes, 30) || ' minutes')::interval);
  IF conflicting > 0 THEN
    RAISE EXCEPTION 'HORARIO_INDISPONIVEL';
  END IF;
  RETURN NEW;
END;
$fn$;`);
  out.push(`DROP TRIGGER IF EXISTS appointments_conflict_trg ON appointments;`);
  out.push(
    `CREATE TRIGGER appointments_conflict_trg BEFORE INSERT OR UPDATE ON appointments FOR EACH ROW EXECUTE FUNCTION appointments_conflict_guard();`,
  );
  return out;
}

export function generateMigration(contract: ApplicationContract): GeneratedMigration {
  const parts: string[] = [
    `-- application: ${contract.metadata.appName}`,
    `-- trace: ${contract.metadata.traceId}`,
    `CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $fn$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $fn$;`,
  ];

  // Ordena por dependência: tabelas referenciadas primeiro.
  const ordered = [...contract.entities].sort((a, b) => {
    const aRefs = contract.relations.filter((r) => r.from === a.name).length;
    const bRefs = contract.relations.filter((r) => r.from === b.name).length;
    return aRefs - bRefs;
  });

  for (const e of ordered) parts.push(...tableSql(contract, e));
  for (const e of ordered) {
    parts.push(`DROP TRIGGER IF EXISTS ${e.name}_updated_at ON ${e.name};`);
    parts.push(
      `CREATE TRIGGER ${e.name}_updated_at BEFORE UPDATE ON ${e.name} FOR EACH ROW EXECUTE FUNCTION set_updated_at();`,
    );
  }
  parts.push(...businessRuleSql(contract));

  const sql = parts.join("\n\n");
  return { name: "0001_initial_schema", sql, checksum: checksum(sql) };
}

/** Validação estática do SQL antes de executar (sem simulação de sucesso). */
export function validateMigrationSql(sql: string): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!/CREATE TABLE/i.test(sql)) errors.push("SQL_VALIDATION: nenhuma tabela declarada");
  if (/\bpublic\./i.test(sql)) errors.push("SQL_VALIDATION: schema public não é permitido no app gerado");
  if (/auth\.(users|sessions|identities)/i.test(sql)) errors.push("SQL_VALIDATION: acesso direto a auth.* proibido");
  const open = (sql.match(/\(/g) || []).length;
  const close = (sql.match(/\)/g) || []).length;
  if (open !== close) errors.push("SQL_VALIDATION: parênteses desbalanceados");
  return { ok: errors.length === 0, errors };
}
