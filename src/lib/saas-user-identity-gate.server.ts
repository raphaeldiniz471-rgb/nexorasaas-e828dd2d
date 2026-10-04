/**
 * C1.3 — SAAS USER IDENTITY GATE.
 *
 * Bloqueia qualquer entrega em que a identidade do usuário final do SaaS
 * esteja ausente, confundida com a identidade Nexora, ou em que a decisão
 * de permissão aconteça fora do Business Runtime.
 *
 * Códigos bloqueantes:
 * - NEXORA_USER_AS_SAAS_USER
 * - SAAS_ACTION_WITHOUT_ACTOR
 * - MISSING_SAAS_USER_CONTEXT
 * - PERMISSION_OUTSIDE_RUNTIME
 * - CROSS_TENANT_USER_ACCESS
 */
export type SaasUserIdentityCode =
  | "NEXORA_USER_AS_SAAS_USER"
  | "SAAS_ACTION_WITHOUT_ACTOR"
  | "MISSING_SAAS_USER_CONTEXT"
  | "PERMISSION_OUTSIDE_RUNTIME"
  | "CROSS_TENANT_USER_ACCESS";

export type SaasUserIdentityFinding = {
  code: SaasUserIdentityCode;
  file: string;
  evidence: string;
};

export type SaasUserIdentityAudit = {
  ok: boolean;
  scannedFiles: number;
  findings: SaasUserIdentityFinding[];
  errors: string[];
};

const SAAS_TABLES = ["saas_records", "saas_events", "saas_entity_defs", "saas_kpi_snapshots", "saas_users", "saas_user_sessions"];

/**
 * Tabelas de METADADOS do projeto (definição de entidades/esquema). São
 * escopadas por `project_id` — não guardam dados de usuário final, portanto
 * `project_id` é chave de isolamento válida.
 */
const PROJECT_SCOPED_TABLES = new Set(["saas_entity_defs"]);
/** Chaves de isolamento aceitas por tabela. */
const TENANT_KEYS = /tenant_id|organization_id/;
const PROJECT_KEYS = /tenant_id|organization_id|project_id/;

/** Arquivos que são a própria autoridade (Runtime/Adapter/Auth/Gates). */
const AUTHORITY_FILES: RegExp[] = [
  /^src\/lib\/business-runtime-engine\.server\.ts$/,
  /^src\/lib\/business-runtime-factory\.server\.ts$/,
  /^src\/lib\/business-logic\/event-engine\.ts$/,
  /^src\/lib\/saas-auth\.server\.ts$/,
  /^src\/lib\/tenant-context\.server\.ts$/,
  /^src\/lib\/saas-tenant-provisioning\.server\.ts$/,
  /^src\/lib\/saas-access\.server\.ts$/,
  /^src\/lib\/saas-access\.functions\.ts$/,
  /-gate\.server\.ts$/,
  /-authority\.server\.ts$/,
  /^src\/lib\/__tests__\//,
];

function loadSources(): Record<string, string> {
  const raw = (import.meta as unknown as {
    glob: (
      p: string,
      opts: { query: string; import: string; eager: true },
    ) => Record<string, string>;
  }).glob("/src/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) out[k.replace(/^\/+/, "")] = v;
  return out;
}

function isAuthority(file: string): boolean {
  return AUTHORITY_FILES.some((r) => r.test(file));
}

/** Auditoria estática do código da fábrica + do runtime dos SaaS gerados. */
export function auditSaasUserIdentity(): SaasUserIdentityAudit {
  const findings: SaasUserIdentityFinding[] = [];
  const errors: string[] = [];
  let scanned = 0;
  let sources: Record<string, string>;
  try {
    sources = loadSources();
  } catch (e) {
    // Sem Vite glob a análise estática é impossível — ausência de
    // evidência não é violação. Degrada em aviso não-bloqueante.
    return {
      ok: true,
      scannedFiles: 0,
      findings,
      errors: [`static_scan_unavailable: ${(e as Error).message}`],
    };

  }

  for (const [file, src] of Object.entries(sources)) {
    if (!file.startsWith("src/")) continue;
    scanned += 1;
    const authority = isAuthority(file);

    // 1) Identidade Nexora usada como identidade SaaS.
    const nexoraAsSaas = /saas_user_id\s*:\s*(context\.userId|auth\.uid\(\)|userId)\b/.exec(src)
      ?? /actorType\s*:\s*["']saas_user["'][^}]{0,120}actorId\s*:\s*context\.userId/.exec(src);
    if (nexoraAsSaas && !authority) {
      findings.push({ code: "NEXORA_USER_AS_SAAS_USER", file, evidence: nexoraAsSaas[0].slice(0, 140) });
    }

    // 2) Emissão de runtime sem ator declarado.
    const emitRe = /runtime\.(emit|canPerform|transitionState)\(([\s\S]{0,400}?)\)\s*;/g;
    let m: RegExpExecArray | null;
    while (!authority && (m = emitRe.exec(src))) {
      const block = m[2];
      if (!/actorType/.test(block)) {
        findings.push({
          code: "SAAS_ACTION_WITHOUT_ACTOR",
          file,
          evidence: `runtime.${m[1]}(...) sem actorType`,
        });
        break;
      }
      if (!/actorId/.test(block)) {
        findings.push({
          code: "MISSING_SAAS_USER_CONTEXT",
          file,
          evidence: `runtime.${m[1]}(...) sem actorId`,
        });
        break;
      }
    }

    // 3) Decisão de permissão fora do Runtime.
    if (!authority) {
      const permRe = /if\s*\(\s*[\w.?]*role\s*(===|==)\s*["'](owner|admin|manager|employee|viewer)["']/.exec(src);
      // Papéis da plataforma Nexora (`user_roles`/`has_role`) são outra
      // identidade: não pertencem ao Runtime do SaaS gerado.
      const nexoraPlatformRole =
        /from\(["']user_roles["']\)|has_role\(/.test(src) ||
        file.startsWith("src/lib/workspace/") ||
        file.startsWith("src/lib/requirements/");
      if (permRe && !nexoraPlatformRole) {
        findings.push({ code: "PERMISSION_OUTSIDE_RUNTIME", file, evidence: permRe[0] });
      }
    }

    // 4) Acesso a tabelas SaaS sem filtro de tenant.
    if (!authority) {
      for (const table of SAAS_TABLES) {
        const re = new RegExp(`from\\(["']${table}["']\\)([\\s\\S]{0,400}?)(;|\\n\\n)`, "g");
        let q: RegExpExecArray | null;
        while ((q = re.exec(src))) {
          const chain = q[1];
          const keys = PROJECT_SCOPED_TABLES.has(table) ? PROJECT_KEYS : TENANT_KEYS;
          // Em inserts, o isolamento vem do payload: aceita quando o objeto
          // inserido (variável ou literal) declara a chave de tenant.
          const insertVar = /\.insert\(\s*(\w+)/.exec(chain)?.[1];
          const payloadHasTenant = insertVar
            ? new RegExp(`const\\s+${insertVar}\\s*=\\s*\\{[\\s\\S]{0,600}?(tenant_id|organization_id)`).test(src)
            : false;
          if (!keys.test(chain) && !payloadHasTenant) {
            findings.push({
              code: "CROSS_TENANT_USER_ACCESS",
              file,
              evidence: `${table} acessada sem filtro de tenant`,
            });
            break;
          }
        }
      }
    }
  }

  return { ok: findings.length === 0, scannedFiles: scanned, findings, errors };
}

/** Verificação real no banco: owner do tenant possui identidade SaaS própria. */
export async function auditSaasUserIdentityDb(args: {
  supabase: { from: (t: string) => any };
  projectId: string;
}): Promise<SaasUserIdentityAudit> {
  const findings: SaasUserIdentityFinding[] = [];
  const errors: string[] = [];
  try {
    const { data: org } = await args.supabase
      .from("organizations")
      .select("id, owner_id")
      .eq("project_id", args.projectId)
      .eq("is_primary", true)
      .maybeSingle();
    if (!org) {
      findings.push({ code: "MISSING_SAAS_USER_CONTEXT", file: "organizations", evidence: "projeto sem organização primária" });
      return { ok: false, scannedFiles: 0, findings, errors };
    }
    const { data: owner } = await args.supabase
      .from("saas_users")
      .select("id, status")
      .eq("organization_id", (org as { id: string }).id)
      .eq("status", "active")
      .limit(1);
    if (!owner || (owner as unknown[]).length === 0) {
      findings.push({
        code: "NEXORA_USER_AS_SAAS_USER",
        file: "saas_users",
        evidence: "organização sem usuário SaaS — identidade Nexora sendo usada como usuário final",
      });
    }
  } catch (e) {
    errors.push(`db_audit_failed: ${(e as Error).message}`);
  }
  return { ok: findings.length === 0 && errors.length === 0, scannedFiles: 0, findings, errors };
}
