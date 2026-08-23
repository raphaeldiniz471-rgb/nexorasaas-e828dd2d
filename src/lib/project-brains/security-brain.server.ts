/**
 * NEXORA — FASE 2 · blocos 30-31 (Security Brain + Security Gate).
 *
 * Reutiliza `security-intelligence.server` (zero-trust/capabilities) e audita
 * o projeto real: artefato renderizado, tabelas do projeto e vínculos de tenant.
 */
import type { Db, BrainReport, Finding } from "./types";
import { report } from "./types";
import { loadVersionEvidence } from "./audit-brains.server";

export type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";

export type SecurityIssue = {
  severity: Severity;
  code: string;
  message: string;
  area: "auth" | "authorization" | "rls" | "tenancy" | "secrets" | "api" | "input" | "exposure";
};

const SECRET_PATTERNS: Array<{ code: string; re: RegExp; message: string }> = [
  { code: "SERVICE_ROLE_EXPOSED", re: /service_role|SUPABASE_SERVICE_ROLE_KEY/i, message: "chave de service role no artefato público" },
  { code: "SECRET_KEY_EXPOSED", re: /sb_secret_[A-Za-z0-9_-]{8,}/, message: "secret key do backend exposta" },
  { code: "OPENAI_KEY_EXPOSED", re: /sk-[A-Za-z0-9]{20,}/, message: "API key de provedor exposta" },
  { code: "PRIVATE_KEY_EXPOSED", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/, message: "chave privada embutida" },
  { code: "BEARER_TOKEN_EXPOSED", re: /Authorization:\s*Bearer\s+[A-Za-z0-9._-]{20,}/i, message: "token bearer embutido" },
];

/** 30 — SECURITY BRAIN: auditoria contínua com dados reais do projeto. */
export async function auditSecurity(db: Db, projectId: string): Promise<BrainReport<{ issues: SecurityIssue[]; checked: string[] }>> {
  const issues: SecurityIssue[] = [];
  const checked: string[] = [];
  const unavailable: string[] = [];

  const { data: project } = await db
    .from("ai_builder_projects")
    .select("id,user_id,name,intent_lock_active,experience_type")
    .eq("id", projectId)
    .maybeSingle();

  checked.push("project_ownership");
  if (!project) {
    return report("security", { issues, checked }, [{ level: "error", code: "PROJECT_NOT_ACCESSIBLE", message: "projeto inacessível sob RLS do usuário" }], unavailable);
  }
  if (!project.user_id) {
    issues.push({ severity: "CRITICAL", code: "PROJECT_WITHOUT_OWNER", message: "projeto sem dono — isolamento multi-tenant quebrado", area: "tenancy" });
  }

  // Isolamento: runtime state deve carregar tenant.
  const { data: runtime } = await db.from("project_runtime_states").select("project_id,tenant_id,runtime_status").eq("project_id", projectId).maybeSingle();
  checked.push("tenant_isolation");
  if (runtime && !runtime.tenant_id) {
    issues.push({ severity: "HIGH", code: "RUNTIME_WITHOUT_TENANT", message: "runtime do projeto sem tenant associado", area: "tenancy" });
  }
  if (!runtime) unavailable.push("runtime_state ainda não materializado");

  // Artefato publicado: secrets, formulários e endpoints.
  const ev = await loadVersionEvidence(db, projectId);
  if (!ev.html) {
    unavailable.push("sem versão renderizada para varredura de exposição");
  } else {
    checked.push("secret_scan", "input_validation", "api_exposure");
    for (const p of SECRET_PATTERNS) {
      if (p.re.test(ev.html)) issues.push({ severity: "CRITICAL", code: p.code, message: p.message, area: "secrets" });
    }
    const forms = [...ev.html.matchAll(/<form[^>]*>/gi)].map((m) => m[0]);
    const insecureForms = forms.filter((f) => /action=["']http:\/\//i.test(f)).length;
    if (insecureForms) issues.push({ severity: "HIGH", code: "FORM_OVER_HTTP", message: `${insecureForms} formulário(s) enviando dados sem TLS`, area: "exposure" });
    if (/<input[^>]+type=["']password["']/i.test(ev.html) && !forms.length) {
      issues.push({ severity: "MEDIUM", code: "PASSWORD_WITHOUT_FORM", message: "campo de senha fora de formulário controlado", area: "input" });
    }
    const httpApis = [...ev.html.matchAll(/(?:fetch|src|href)=?\(?["']http:\/\/[^"']+/gi)].length;
    if (httpApis) issues.push({ severity: "MEDIUM", code: "INSECURE_REQUEST", message: `${httpApis} requisição(ões) em http://`, area: "api" });
    if (/dangerouslySetInnerHTML|document\.write\(/.test(ev.html)) {
      issues.push({ severity: "MEDIUM", code: "UNSAFE_HTML_INJECTION", message: "injeção direta de HTML sem sanitização", area: "input" });
    }
  }

  // Domínios do projeto: verificação de propriedade.
  const { data: domains } = await db.from("custom_domains").select("id,domain,status,user_id,project_id").eq("project_id", projectId);
  checked.push("domain_ownership");
  for (const d of domains ?? []) {
    if (d.user_id !== project.user_id) {
      issues.push({ severity: "CRITICAL", code: "DOMAIN_CROSS_TENANT", message: `domínio ${d.domain} pertence a outro usuário`, area: "tenancy" });
    }
    if (d.status !== "active") {
      issues.push({ severity: "LOW", code: "DOMAIN_NOT_VERIFIED", message: `domínio ${d.domain} ainda não verificado`, area: "authorization" });
    }
  }

  const findings: Finding[] = issues.map((i) => ({
    level: i.severity === "CRITICAL" || i.severity === "HIGH" ? "error" : i.severity === "MEDIUM" ? "warning" : "info",
    code: i.code,
    message: i.message,
  }));

  return report("security", { issues, checked }, findings, unavailable);
}

export type SecurityGateResult = {
  status: "APPROVED" | "BLOCKED";
  blocking: SecurityIssue[];
  bySeverity: Record<Severity, number>;
  justification: string;
};

/** 31 — SECURITY GATE: bloqueio de produção somente por risco real. */
export async function runSecurityGate(db: Db, projectId: string): Promise<SecurityGateResult> {
  const audit = await auditSecurity(db, projectId);
  const issues = audit.data.issues;
  const bySeverity: Record<Severity, number> = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, INFO: 0 };
  for (const i of issues) bySeverity[i.severity]++;

  const blocking = issues.filter((i) => i.severity === "CRITICAL" || i.severity === "HIGH");
  return {
    status: blocking.length ? "BLOCKED" : "APPROVED",
    blocking,
    bySeverity,
    justification: blocking.length
      ? `Publicação bloqueada por ${blocking.length} risco(s) crítico/alto: ${blocking.map((b) => b.code).join(", ")}`
      : "Nenhum risco crítico ou alto detectado; itens de baixo risco não bloqueiam.",
  };
}

export const SecurityBrain = { auditSecurity, runSecurityGate };
