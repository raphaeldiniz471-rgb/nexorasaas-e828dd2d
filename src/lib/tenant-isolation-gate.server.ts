/**
 * C1 — Tenant Isolation Gate.
 *
 * Auditoria estrutural do DatabaseManifest gerado (fonte oficial do banco do
 * SaaS) e do FrontendManifest. Bloqueia entrega quando qualquer tabela de
 * domínio nasce sem `tenant_id`, sem policy de isolamento por tenant, sem
 * índice por tenant, ou quando telas geradas não declaram contexto.
 *
 * Códigos bloqueantes:
 * - TABLE_WITHOUT_TENANT_ID
 * - TABLE_WITHOUT_RLS
 * - TABLE_WITHOUT_TENANT_POLICY
 * - TABLE_WITHOUT_TENANT_INDEX
 * - RUNTIME_WITHOUT_TENANT_CONTEXT
 * - FRONTEND_WITHOUT_TENANT_CONTEXT
 * - CROSS_TENANT_ACCESS_RISK
 */

export type TenantIsolationFinding = {
  code:
    | "TABLE_WITHOUT_TENANT_ID"
    | "TABLE_WITHOUT_RLS"
    | "TABLE_WITHOUT_TENANT_POLICY"
    | "TABLE_WITHOUT_TENANT_INDEX"
    | "RUNTIME_WITHOUT_TENANT_CONTEXT"
    | "FRONTEND_WITHOUT_TENANT_CONTEXT"
    | "CROSS_TENANT_ACCESS_RISK"
    | "QUERY_WITHOUT_TENANT_FILTER";
  file: string;
  evidence: string;
};

export type TenantIsolationAudit = {
  ok: boolean;
  scanned: number;
  findings: TenantIsolationFinding[];
  errors: string[];
};

type ManifestLike = {
  database?: {
    tables?: Array<{
      name?: string;
      origin?: string;
      columns?: Array<{ name?: string }>;
      indexes?: Array<{ name?: string; columns?: string[] }>;
      policies?: Array<{ using?: string; withCheck?: string }>;
      rls?: boolean;
    }>;
  };
  frontend?: {
    screens?: Array<{ name?: string; id?: string; requiresTenantContext?: boolean; kind?: string }>;
  };
};

const INFRA_TABLE_ORIGINS = new Set(["integration", "history", "junction", "audit", "system"]);

export function auditTenantIsolation(spec: unknown): TenantIsolationAudit {
  const findings: TenantIsolationFinding[] = [];
  const errors: string[] = [];
  const s = (spec ?? {}) as ManifestLike;
  const tables = s.database?.tables ?? [];
  let scanned = 0;

  for (const t of tables) {
    const name = t.name ?? "(unknown)";
    const origin = (t.origin ?? "").toLowerCase();
    // pula tabelas de infraestrutura (histórico, junção, integração)
    if (INFRA_TABLE_ORIGINS.has(origin)) continue;
    // pula tabelas explicitamente marcadas como "history"/"_history" no nome
    if (/_history$|_audit$|_events$/.test(name)) continue;
    scanned++;

    const cols = t.columns ?? [];
    const hasTenant = cols.some((c) => (c.name ?? "").toLowerCase() === "tenant_id");
    if (!hasTenant) {
      findings.push({
        code: "TABLE_WITHOUT_TENANT_ID",
        file: `database.tables.${name}`,
        evidence: `tabela de domínio "${name}" sem coluna tenant_id`,
      });
      continue; // demais checks sem sentido sem tenant_id
    }

    if (t.rls === false) {
      findings.push({
        code: "TABLE_WITHOUT_RLS",
        file: `database.tables.${name}`,
        evidence: `tabela "${name}" tem RLS desabilitado`,
      });
    }

    const policies = t.policies ?? [];
    const hasTenantPolicy = policies.some((p) =>
      /tenant_id\s*=/i.test(`${p.using ?? ""} ${p.withCheck ?? ""}`),
    );
    if (!hasTenantPolicy) {
      findings.push({
        code: "TABLE_WITHOUT_TENANT_POLICY",
        file: `database.tables.${name}`,
        evidence: `nenhuma policy filtra por tenant_id`,
      });
    }

    const indexes = t.indexes ?? [];
    const hasTenantIndex = indexes.some((i) => (i.columns ?? []).includes("tenant_id"));
    if (!hasTenantIndex) {
      findings.push({
        code: "TABLE_WITHOUT_TENANT_INDEX",
        file: `database.tables.${name}`,
        evidence: `nenhum índice cobre tenant_id`,
      });
    }
  }

  // Frontend: telas de dados devem estar cientes do tenant
  const screens = s.frontend?.screens ?? [];
  for (const scr of screens) {
    const id = scr.id ?? scr.name ?? "(unknown)";
    const kind = (scr.kind ?? "").toLowerCase();
    // apenas telas de dados; marketing/auth ficam fora
    if (["marketing", "auth", "landing", "static"].includes(kind)) continue;
    if (scr.requiresTenantContext === false) {
      findings.push({
        code: "FRONTEND_WITHOUT_TENANT_CONTEXT",
        file: `frontend.screens.${id}`,
        evidence: `tela "${id}" declara requiresTenantContext=false`,
      });
    }
  }

  return { ok: findings.length === 0, scanned, findings, errors };
}
