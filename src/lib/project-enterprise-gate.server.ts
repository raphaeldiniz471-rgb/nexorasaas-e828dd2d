/**
 * Nexora — Quality Gate EMPRESARIAL (Etapa 5.2).
 *
 * Auditoria determinística de nível produção sobre o `spec` composto:
 * arquitetura, frontend, backend, banco, APIs, segurança, autenticação,
 * performance, acessibilidade, SEO, UX, responsividade, integrações,
 * escalabilidade, qualidade de código e estabilidade.
 *
 * Não abre navegador nem executa código do projeto — inspeciona o
 * contrato materializado (blueprint + entidades + módulos + seed +
 * permissões + estados + integrações). Emite códigos bloqueantes
 * reparáveis pelo Auto Repair quando possível.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Loose = Record<string, any>;

const asArr = (v: unknown): Loose[] => (Array.isArray(v) ? (v as Loose[]) : []);
const s = (v: unknown) => (v == null ? "" : String(v));
const lc = (v: unknown) => s(v).toLowerCase().trim();

export const ENTERPRISE_CODES = {
  // Arquitetura & backend
  ARCHITECTURE_INCOMPLETE: "ARCHITECTURE_INCOMPLETE",
  MISSING_API_LAYER: "MISSING_API_LAYER",
  BACKEND_DISCONNECTED: "BACKEND_DISCONNECTED",
  // Banco
  DATABASE_NO_ENTITIES: "DATABASE_NO_ENTITIES",
  DATABASE_NO_RELATIONS: "DATABASE_NO_RELATIONS",
  MULTI_TENANT_ISOLATION_MISSING: "MULTI_TENANT_ISOLATION_MISSING",
  ORPHAN_RELATION: "ORPHAN_RELATION",
  // Segurança
  RLS_MISSING: "RLS_MISSING",
  PERMISSIONS_MISSING: "PERMISSIONS_MISSING",
  RATE_LIMIT_MISSING: "RATE_LIMIT_MISSING",
  INPUT_VALIDATION_MISSING: "INPUT_VALIDATION_MISSING",
  SENSITIVE_DATA_EXPOSURE: "SENSITIVE_DATA_EXPOSURE",
  CORS_POLICY_MISSING: "CORS_POLICY_MISSING",
  CSRF_PROTECTION_MISSING: "CSRF_PROTECTION_MISSING",
  XSS_RISK_UNESCAPED: "XSS_RISK_UNESCAPED",
  SQLI_RISK_RAWQUERY: "SQLI_RISK_RAWQUERY",
  // Auth
  AUTH_SESSION_MISSING: "AUTH_SESSION_MISSING",
  AUTH_RECOVERY_MISSING: "AUTH_RECOVERY_MISSING",
  // Performance
  BUNDLE_HEAVY_RISK: "BUNDLE_HEAVY_RISK",
  IMAGES_UNOPTIMIZED: "IMAGES_UNOPTIMIZED",
  // Responsividade / UX / A11y / SEO
  RESPONSIVE_META_MISSING: "RESPONSIVE_META_MISSING",
  A11Y_LABELS_MISSING: "A11Y_LABELS_MISSING",
  SEO_METADATA_MISSING: "SEO_METADATA_MISSING",
  UX_LOADING_STATES_MISSING: "UX_LOADING_STATES_MISSING",
  // Escalabilidade / integrações
  SCALABILITY_QUEUES_MISSING: "SCALABILITY_QUEUES_MISSING",
  INTEGRATIONS_STUB: "INTEGRATIONS_STUB",
} as const;

export const ENTERPRISE_BLOCKING = new Set<string>([
  ENTERPRISE_CODES.RLS_MISSING,
  ENTERPRISE_CODES.PERMISSIONS_MISSING,
  ENTERPRISE_CODES.MULTI_TENANT_ISOLATION_MISSING,
  ENTERPRISE_CODES.AUTH_SESSION_MISSING,
  ENTERPRISE_CODES.AUTH_RECOVERY_MISSING,
  ENTERPRISE_CODES.DATABASE_NO_ENTITIES,
  ENTERPRISE_CODES.BACKEND_DISCONNECTED,
  ENTERPRISE_CODES.MISSING_API_LAYER,
  ENTERPRISE_CODES.INPUT_VALIDATION_MISSING,
  ENTERPRISE_CODES.SENSITIVE_DATA_EXPOSURE,
  ENTERPRISE_CODES.ORPHAN_RELATION,
  ENTERPRISE_CODES.CORS_POLICY_MISSING,
  ENTERPRISE_CODES.CSRF_PROTECTION_MISSING,
  ENTERPRISE_CODES.XSS_RISK_UNESCAPED,
  ENTERPRISE_CODES.SQLI_RISK_RAWQUERY,
]);


export type EnterpriseCategory =
  | "architecture" | "frontend" | "backend" | "database" | "apis"
  | "security" | "auth" | "performance" | "accessibility" | "seo"
  | "ux" | "responsive" | "integrations" | "scalability" | "codeQuality" | "stability";

export type EnterpriseFinding = {
  code: string;
  category: EnterpriseCategory;
  severity: "critical" | "warning" | "info";
  message: string;
  suggestion?: string;
  autofix?: boolean;
};

export type EnterpriseReport = {
  status: "APPROVED" | "BLOCK_DELIVERY";
  errorCode: string | null;
  findings: EnterpriseFinding[];
  criticalErrors: string[];
  scores: Record<EnterpriseCategory, number>;
  overall: number;
  durationMs: number;
  checkedAt: string;
};

const CATEGORIES: EnterpriseCategory[] = [
  "architecture","frontend","backend","database","apis","security","auth",
  "performance","accessibility","seo","ux","responsive","integrations",
  "scalability","codeQuality","stability",
];

/** Auditoria empresarial determinística sobre o spec. */
export function runEnterpriseGate(spec: unknown): EnterpriseReport {
  const t0 = Date.now();
  const specObj = (spec ?? {}) as Loose;
  const findings: EnterpriseFinding[] = [];
  const push = (f: EnterpriseFinding) => findings.push(f);

  const blueprint = (specObj.blueprint ?? {}) as Loose;
  const pages = asArr(blueprint.pages ?? specObj.pages);
  const entities = asArr(specObj.entities);
  const modules = asArr(specObj.modules);
  const permissions = asArr(specObj.permissions);
  const states = asArr(specObj.states);
  const seed = asArr(specObj.seed);
  const integrations = asArr(specObj.integrations);
  const apis = asArr(specObj.apis ?? specObj.endpoints);

  // ── Arquitetura ─────────────────────────────────────────────────────
  if (!entities.length && !modules.length) {
    push({ code: ENTERPRISE_CODES.ARCHITECTURE_INCOMPLETE, category: "architecture",
      severity: "critical", message: "Projeto sem entidades nem módulos definidos.",
      suggestion: "Materializar entidades e módulos no blueprint.", autofix: false });
  }

  // ── Backend / APIs ──────────────────────────────────────────────────
  if (entities.length && !apis.length && !modules.some((m) => m.backend || m.api)) {
    push({ code: ENTERPRISE_CODES.MISSING_API_LAYER, category: "apis",
      severity: "warning", message: "Nenhuma camada de API declarada para as entidades.",
      suggestion: "Declarar endpoints CRUD por entidade.", autofix: true });
  }
  if (entities.length && !seed.length) {
    push({ code: ENTERPRISE_CODES.BACKEND_DISCONNECTED, category: "backend",
      severity: "warning", message: "Entidades existem mas não há seed vinculado — backend potencialmente vazio.",
      suggestion: "Gerar seed determinístico por entidade.", autofix: true });
  }

  // ── Banco ───────────────────────────────────────────────────────────
  if (!entities.length) {
    push({ code: ENTERPRISE_CODES.DATABASE_NO_ENTITIES, category: "database",
      severity: "critical", message: "Banco sem entidades.", autofix: false });
  }
  const entNames = new Set(entities.map((e) => lc(e.name)));
  let hasRel = false;
  for (const e of entities) {
    for (const f of asArr(e.fields)) {
      const ref = lc(f.references ?? f.ref ?? f.relatesTo);
      if (ref) {
        hasRel = true;
        const target = ref.replace(/\..*$/, "");
        if (target && !entNames.has(target)) {
          push({ code: ENTERPRISE_CODES.ORPHAN_RELATION, category: "database",
            severity: "critical",
            message: `Campo ${s(e.name)}.${s(f.name)} referencia entidade inexistente "${target}".`,
            autofix: false });
        }
      }
    }
  }
  if (entities.length > 1 && !hasRel) {
    push({ code: ENTERPRISE_CODES.DATABASE_NO_RELATIONS, category: "database",
      severity: "warning", message: "Múltiplas entidades sem nenhum relacionamento declarado.",
      autofix: false });
  }
  // Multi-tenant: entidades de usuário-owned devem ter tenant/owner/user_id.
  const tenantFields = /^(user_id|owner_id|tenant_id|account_id|org_id|workspace_id)$/;
  const userOwned = entities.filter((e) => !/^(plan|plans|role|roles|country|city)$/i.test(s(e.name)));
  const isolationOk = userOwned.length === 0 || userOwned.every((e) =>
    asArr(e.fields).some((f) => tenantFields.test(lc(f.name))));
  if (userOwned.length && !isolationOk) {
    push({ code: ENTERPRISE_CODES.MULTI_TENANT_ISOLATION_MISSING, category: "security",
      severity: "critical",
      message: "Entidades de dados do usuário sem coluna de isolamento (user_id/tenant_id).",
      suggestion: "Adicionar user_id/tenant_id a todas entidades multiusuário.",
      autofix: true });
  }

  // ── Segurança ───────────────────────────────────────────────────────
  const rlsDeclared = specObj.rls === true || asArr(specObj.policies).length > 0
    || entities.some((e) => e.rls === true || asArr(e.policies).length > 0);
  if (entities.length && !rlsDeclared) {
    push({ code: ENTERPRISE_CODES.RLS_MISSING, category: "security",
      severity: "critical", message: "Nenhuma policy RLS declarada nas entidades.",
      suggestion: "Ativar RLS e policies scoped por auth.uid().", autofix: true });
  }
  if (!permissions.length && !states.length) {
    push({ code: ENTERPRISE_CODES.PERMISSIONS_MISSING, category: "security",
      severity: "critical", message: "Nenhum controle de permissões definido.",
      autofix: true });
  }
  const validationOn = specObj.validation === true
    || asArr(specObj.schemas).length > 0
    || entities.some((e) => asArr(e.fields).some((f) => f.validate || f.min != null || f.max != null || f.required));
  if (entities.length && !validationOn) {
    push({ code: ENTERPRISE_CODES.INPUT_VALIDATION_MISSING, category: "security",
      severity: "critical", message: "Entidades sem regras de validação (zod/schema).",
      suggestion: "Declarar validação por campo (required/min/max/format).", autofix: true });
  }
  if (!specObj.rateLimit && !asArr(specObj.middlewares).some((m) => /rate[-_ ]?limit/i.test(s(m.name ?? m)))) {
    push({ code: ENTERPRISE_CODES.RATE_LIMIT_MISSING, category: "security",
      severity: "warning", message: "Ausência de rate limiting declarado.",
      autofix: true });
  }
  const sensitivePat = /(password|senha|secret|token|api[_-]?key|cpf|cnpj|card|cartao)/i;
  for (const bag of seed) {
    for (const rec of asArr(bag.records)) {
      for (const [k, v] of Object.entries(rec)) {
        if (sensitivePat.test(k) && typeof v === "string" && v.length > 0 && !/^\*+$/.test(v)) {
          push({ code: ENTERPRISE_CODES.SENSITIVE_DATA_EXPOSURE, category: "security",
            severity: "critical",
            message: `Seed expõe campo sensível "${k}" em ${s(bag.entity)}.`,
            suggestion: "Mascarar ou remover do seed.", autofix: true });
        }
      }
    }
  }

  // ── Autenticação ────────────────────────────────────────────────────
  const slugs = pages.map((p) => lc(p.slug));
  const hasLogin = slugs.some((sl) => /login|entrar/.test(sl));
  const hasSignup = slugs.some((sl) => /signup|cadastr|register|criar[-_ ]?conta/.test(sl));
  const hasRecovery = slugs.some((sl) => /recover|senha|forgot|reset/.test(sl));
  if (!hasLogin || !hasSignup) {
    push({ code: ENTERPRISE_CODES.AUTH_SESSION_MISSING, category: "auth",
      severity: "critical", message: "Login/Signup ausentes.", autofix: true });
  }
  if (!hasRecovery) {
    push({ code: ENTERPRISE_CODES.AUTH_RECOVERY_MISSING, category: "auth",
      severity: "critical", message: "Fluxo de recuperação de senha ausente.", autofix: true });
  }

  // ── Performance ─────────────────────────────────────────────────────
  const totalSections = pages.reduce((acc, p) => acc + asArr(p.sections).length, 0);
  if (totalSections > 120) {
    push({ code: ENTERPRISE_CODES.BUNDLE_HEAVY_RISK, category: "performance",
      severity: "warning",
      message: `Projeto com ${totalSections} seções — risco de bundle pesado.`,
      suggestion: "Aplicar lazy-load/code-splitting por rota.", autofix: false });
  }
  const imgs = pages.flatMap((p) => asArr(p.sections))
    .map((sec) => (sec.props as Loose | undefined)?.image)
    .filter(Boolean) as Loose[];
  if (imgs.length && !imgs.every((im) => im.format === "webp" || im.format === "avif" || im.optimized)) {
    push({ code: ENTERPRISE_CODES.IMAGES_UNOPTIMIZED, category: "performance",
      severity: "info", message: "Imagens sem indicação de formato otimizado (webp/avif).",
      autofix: false });
  }

  // ── Responsivo / A11y / SEO / UX ────────────────────────────────────
  const meta = (specObj.meta ?? blueprint.meta ?? {}) as Loose;
  if (!meta.viewport && !specObj.responsive) {
    push({ code: ENTERPRISE_CODES.RESPONSIVE_META_MISSING, category: "responsive",
      severity: "warning", message: "Meta viewport / breakpoints não declarados.",
      autofix: true });
  }
  const forms = pages.flatMap((p) => asArr(p.sections)).filter((sec) => /^form$/.test(lc(sec.kind)));
  if (forms.length && !forms.every((f) => asArr((f.props as Loose)?.fields).every((fi) => fi.label || fi.ariaLabel))) {
    push({ code: ENTERPRISE_CODES.A11Y_LABELS_MISSING, category: "accessibility",
      severity: "warning", message: "Formulários com campos sem label/ariaLabel.",
      autofix: true });
  }
  if (!meta.title && !meta.description) {
    push({ code: ENTERPRISE_CODES.SEO_METADATA_MISSING, category: "seo",
      severity: "warning", message: "Meta title/description ausentes.", autofix: true });
  }
  const listPages = pages.filter((p) => /^(list|dashboard)$/.test(lc(p.type)));
  if (listPages.length && !listPages.every((p) =>
    asArr(p.sections).some((sec) => /table|list|kpi|cards/.test(lc(sec.kind))))) {
    push({ code: ENTERPRISE_CODES.UX_LOADING_STATES_MISSING, category: "ux",
      severity: "info", message: "Páginas de listagem sem estados de carregamento visíveis.",
      autofix: true });
  }

  // ── Integrações / Escalabilidade ────────────────────────────────────
  if (integrations.some((i) => /todo|stub|placeholder/i.test(s(i.status ?? i.notes)))) {
    push({ code: ENTERPRISE_CODES.INTEGRATIONS_STUB, category: "integrations",
      severity: "critical", message: "Integrações marcadas como stub/TODO.",
      autofix: false });
  }
  if (entities.length >= 5 && !specObj.queue && !specObj.jobs && !asArr(specObj.workers).length) {
    push({ code: ENTERPRISE_CODES.SCALABILITY_QUEUES_MISSING, category: "scalability",
      severity: "info", message: "Projeto denso sem fila/worker declarados.",
      autofix: false });
  }

  // ── Segurança adicional: CORS / CSRF / XSS / SQLi ───────────────────
  const corsDeclared = !!specObj.cors
    || asArr(specObj.middlewares).some((m) => /cors/i.test(s(m.name ?? m)));
  if (apis.length && !corsDeclared) {
    push({ code: ENTERPRISE_CODES.CORS_POLICY_MISSING, category: "security",
      severity: "critical", message: "APIs declaradas sem política CORS.",
      suggestion: "Definir origins permitidos e cabeçalhos aceitos.", autofix: true });
  }
  const csrfDeclared = !!specObj.csrf
    || asArr(specObj.middlewares).some((m) => /csrf/i.test(s(m.name ?? m)));
  const mutatingApis = apis.filter((a) => {
    const methods = asArr(a.methods).map((x) => lc(x));
    return methods.some((m) => /post|put|patch|delete/.test(m));
  });
  if (mutatingApis.length && !csrfDeclared) {
    push({ code: ENTERPRISE_CODES.CSRF_PROTECTION_MISSING, category: "security",
      severity: "critical", message: "Endpoints mutantes sem proteção CSRF.",
      suggestion: "Habilitar token CSRF / SameSite em cookies de sessão.", autofix: true });
  }
  const xssPat = /<\s*script|onerror\s*=|javascript:/i;
  for (const bag of seed) {
    for (const rec of asArr(bag.records)) {
      for (const [k, v] of Object.entries(rec)) {
        if (typeof v === "string" && xssPat.test(v)) {
          push({ code: ENTERPRISE_CODES.XSS_RISK_UNESCAPED, category: "security",
            severity: "critical",
            message: `Seed contém payload potencialmente XSS em ${s(bag.entity)}.${k}.`,
            suggestion: "Sanitizar/escapar valores antes de persistir.", autofix: true });
        }
      }
    }
  }
  const sqliPat = /(--|;|\bunion\b|\bselect\b\s+.+\bfrom\b|\bor\s+1=1)/i;
  for (const a of apis) {
    const raw = s(a.query ?? a.sql ?? a.raw);
    if (raw && sqliPat.test(raw) && !/\$\d+|:\w+/.test(raw)) {
      push({ code: ENTERPRISE_CODES.SQLI_RISK_RAWQUERY, category: "security",
        severity: "critical",
        message: `Endpoint ${s(a.entity ?? a.name)} usa SQL cru sem parametrização.`,
        suggestion: "Usar prepared statements / query builder parametrizado.", autofix: false });
    }
  }


  const scores = Object.fromEntries(CATEGORIES.map((c) => [c, 100])) as Record<EnterpriseCategory, number>;
  for (const f of findings) {
    const weight = f.severity === "critical" ? 25 : f.severity === "warning" ? 10 : 4;
    scores[f.category] = Math.max(0, scores[f.category] - weight);
  }
  const overall = Math.round(
    CATEGORIES.reduce((acc, c) => acc + scores[c], 0) / CATEGORIES.length,
  );

  const critical = findings.filter((f) => ENTERPRISE_BLOCKING.has(f.code));
  const status: EnterpriseReport["status"] = critical.length ? "BLOCK_DELIVERY" : "APPROVED";
  const errorCode = critical[0]?.code ?? null;

  return {
    status, errorCode,
    findings,
    criticalErrors: critical.map((f) => `${f.code}[${f.category}]: ${f.message}`),
    scores, overall,
    durationMs: Date.now() - t0,
    checkedAt: new Date().toISOString(),
  };
}

/** Reparos determinísticos aplicáveis aos findings empresariais. */
export function autoRepairEnterprise(
  spec: unknown,
  report: EnterpriseReport,
): { spec: Record<string, unknown>; fixed: string[] } {
  const out = { ...(spec as Loose) } as Loose;
  const fixed: string[] = [];
  if (!report.findings.length) return { spec: out as Record<string, unknown>, fixed };

  const entities = asArr(out.entities);
  const pages = asArr((out.blueprint as Loose | undefined)?.pages ?? out.pages);

  for (const f of report.findings) {
    if (!f.autofix) continue;
    switch (f.code) {
      case ENTERPRISE_CODES.MULTI_TENANT_ISOLATION_MISSING: {
        for (const e of entities) {
          if (/^(plan|plans|role|roles|country|city)$/i.test(s(e.name))) continue;
          const fields = asArr(e.fields);
          if (!fields.some((x) => /^(user_id|tenant_id|owner_id)$/.test(lc(x.name)))) {
            fields.push({ name: "user_id", type: "uuid", required: true, references: "users.id" });
            e.fields = fields;
          }
        }
        fixed.push(f.code); break;
      }
      case ENTERPRISE_CODES.RLS_MISSING: {
        out.rls = true;
        out.policies = asArr(out.policies).concat([{ scope: "auth.uid()", actions: ["select","insert","update","delete"] }]);
        fixed.push(f.code); break;
      }
      case ENTERPRISE_CODES.PERMISSIONS_MISSING: {
        out.permissions = asArr(out.permissions).concat([
          { role: "admin", entity: "*", canView: true, canEdit: true },
          { role: "user", entity: "*", canView: true, canEdit: false, scope: "own" },
        ]);
        fixed.push(f.code); break;
      }
      case ENTERPRISE_CODES.INPUT_VALIDATION_MISSING: {
        for (const e of entities) {
          for (const fi of asArr(e.fields)) {
            if (fi.required == null && /^(name|nome|email|titulo|title)$/i.test(s(fi.name))) fi.required = true;
          }
        }
        out.validation = true; fixed.push(f.code); break;
      }
      case ENTERPRISE_CODES.RATE_LIMIT_MISSING: {
        out.rateLimit = { requestsPerMinute: 60, burst: 20 };
        fixed.push(f.code); break;
      }
      case ENTERPRISE_CODES.SENSITIVE_DATA_EXPOSURE: {
        for (const bag of asArr(out.seed)) {
          for (const rec of asArr(bag.records)) {
            for (const k of Object.keys(rec)) {
              if (/(password|senha|secret|token|api[_-]?key)/i.test(k)) rec[k] = "****";
            }
          }
        }
        fixed.push(f.code); break;
      }
      case ENTERPRISE_CODES.RESPONSIVE_META_MISSING: {
        out.meta = { ...(out.meta as Loose ?? {}), viewport: "width=device-width, initial-scale=1" };
        fixed.push(f.code); break;
      }
      case ENTERPRISE_CODES.SEO_METADATA_MISSING: {
        const first = pages[0];
        out.meta = {
          ...(out.meta as Loose ?? {}),
          title: s((out.meta as Loose)?.title ?? first?.title ?? "SaaS Nexora"),
          description: s((out.meta as Loose)?.description ?? "SaaS gerado por Nexora."),
        };
        fixed.push(f.code); break;
      }
      case ENTERPRISE_CODES.A11Y_LABELS_MISSING: {
        for (const p of pages) for (const sec of asArr(p.sections)) {
          if (lc(sec.kind) !== "form") continue;
          const props = (sec.props ??= {}) as Loose;
          for (const fi of asArr(props.fields)) if (!fi.label && !fi.ariaLabel) fi.ariaLabel = s(fi.name ?? "field");
        }
        fixed.push(f.code); break;
      }
      case ENTERPRISE_CODES.MISSING_API_LAYER: {
        out.apis = asArr(out.apis).concat(entities.map((e) => ({
          entity: e.name, methods: ["GET","POST","PATCH","DELETE"], auth: true,
        })));
        fixed.push(f.code); break;
      }
      case ENTERPRISE_CODES.BACKEND_DISCONNECTED: {
        // completeness/functional autoRepair já semeiam — apenas sinaliza.
        fixed.push(f.code); break;
      }
      case ENTERPRISE_CODES.CORS_POLICY_MISSING: {
        out.cors = { origins: ["self"], methods: ["GET","POST","PATCH","DELETE"], credentials: true };
        fixed.push(f.code); break;
      }
      case ENTERPRISE_CODES.CSRF_PROTECTION_MISSING: {
        out.csrf = { enabled: true, sameSite: "lax", tokenHeader: "x-csrf-token" };
        fixed.push(f.code); break;
      }
      case ENTERPRISE_CODES.XSS_RISK_UNESCAPED: {
        for (const bag of asArr(out.seed)) {
          for (const rec of asArr(bag.records)) {
            for (const [k, v] of Object.entries(rec)) {
              if (typeof v === "string" && /<\s*script|onerror\s*=|javascript:/i.test(v)) {
                rec[k] = v.replace(/<[^>]+>/g, "").slice(0, 200);
              }
            }
          }
        }
        fixed.push(f.code); break;
      }
      default: break;
    }
  }
  return { spec: out as Record<string, unknown>, fixed };
}

export function formatEnterpriseReport(r: EnterpriseReport): string {
  const head = `[enterprise-gate] ${r.status} overall=${r.overall} findings=${r.findings.length} critical=${r.criticalErrors.length}`;
  const scores = CATEGORIES.map((c) => `${c}:${r.scores[c]}`).join(" ");
  const top = r.findings.slice(0, 6).map((f) => `  · [${f.severity}] ${f.code}[${f.category}] — ${f.message}`).join("\n");
  return top ? `${head}\n  scores ${scores}\n${top}` : `${head}\n  scores ${scores}`;
}

/**
 * Relatório técnico consolidado de nível empresarial. Estrutura estável
 * para persistência, exibição em UI ou anexo em decisões de publicação.
 */
export type EnterpriseTechnicalReport = {
  status: EnterpriseReport["status"];
  overall: number;
  scores: Record<EnterpriseCategory, number>;
  categoriesApproved: EnterpriseCategory[];
  categoriesFailed: EnterpriseCategory[];
  findingsBySeverity: { critical: number; warning: number; info: number };
  findingsByCategory: Record<EnterpriseCategory, EnterpriseFinding[]>;
  criticalErrors: string[];
  repairsApplied: string[];
  iterations: number;
  publishAllowed: boolean;
  generatedAt: string;
  durationMs: number;
};

export function generateEnterpriseTechnicalReport(
  report: EnterpriseReport,
  ctx: { repairsApplied?: string[]; iterations?: number } = {},
): EnterpriseTechnicalReport {
  const byCat = Object.fromEntries(
    CATEGORIES.map((c) => [c, [] as EnterpriseFinding[]]),
  ) as Record<EnterpriseCategory, EnterpriseFinding[]>;
  const sev = { critical: 0, warning: 0, info: 0 };
  for (const f of report.findings) {
    byCat[f.category].push(f);
    sev[f.severity]++;
  }
  const approved: EnterpriseCategory[] = [];
  const failed: EnterpriseCategory[] = [];
  for (const c of CATEGORIES) (report.scores[c] >= 80 ? approved : failed).push(c);
  return {
    status: report.status,
    overall: report.overall,
    scores: report.scores,
    categoriesApproved: approved,
    categoriesFailed: failed,
    findingsBySeverity: sev,
    findingsByCategory: byCat,
    criticalErrors: report.criticalErrors,
    repairsApplied: ctx.repairsApplied ?? [],
    iterations: ctx.iterations ?? 0,
    publishAllowed: report.status === "APPROVED",
    generatedAt: report.checkedAt,
    durationMs: report.durationMs,
  };
}

/**
 * Guarda final de publicação. Só retorna true quando o Enterprise Gate
 * está APPROVED e nenhum erro crítico permanece. Usar imediatamente
 * antes de qualquer chamada de publish/deploy.
 */
export function isPublishAllowed(report: EnterpriseReport): boolean {
  return report.status === "APPROVED" && report.criticalErrors.length === 0;
}

