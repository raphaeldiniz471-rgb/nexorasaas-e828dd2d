/**
 * Nexora — Project Completeness Auditor.
 *
 * Última barreira de qualidade antes da materialização/preview de um SaaS.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
import { assertNoSyntheticRecords } from "./zero-fake-data-gate.server";
import { classifyEntities } from "./entity-semantics";

type Loose = Record<string, any>;

const asArr = (v: unknown): Loose[] => (Array.isArray(v) ? (v as Loose[]) : []);
const s = (v: unknown) => (v == null ? "" : String(v));
const lc = (v: unknown) => s(v).toLowerCase().trim();

const KNOWN_SECTION_KINDS = new Set<string>([
  "kpi-grid","kpis","kpi","stats","metrics",
  "chart-line","chart-area","chart-bar","chart-column","chart-hist","chart-donut","chart-pie",
  "activity-feed","notifications","logs","audit",
  "kanban","crm-pipeline",
  "calendar","agenda","timeline",
  "gallery","media","files",
  "form","detail","profile","cards","tabs","wizard","stepper",
  "map","heatmap",
  "chat","comments",
  "hero","banner","benefits","features","how-it-works","testimonials","faq","cta","cta-final","plans","footer",
  "product-grid","category-grid","store-home","marketplace-home","sellers","customer-area","reviews","search","filters",
  "settings-form","settings","api","integrations",
  "page-header","pagination","auth-split",
  "table","advanced-table","list",
  "orders","products","customers","employees","inventory","contracts","finance","billing","pricing","subscriptions",
  "funnels","automation","reports","analytics","marketplace","cart","checkout","dashboard",
]);

const TABLE_KIND_RE = /^(table|advanced-table|list|orders|products|customers|employees|inventory|contracts|finance|billing|pricing|subscriptions|funnels|automation|reports|analytics|marketplace|cart|checkout|dashboard|kanban|cards)$/;
const CRUD_KIND_RE = /^(form|detail|profile|settings-form|configuration-panel|preferences-form|property-editor|admin-configuration)$/;
const ANALYTICS_KIND_RE = /^(chart|graph|kpi|metric|analytics|report|visualization|stats|metrics|kpi-grid|chart-line|chart-area|chart-bar|chart-column|chart-hist|chart-donut|chart-pie)$/;

const PLACEHOLDER_RE = /\b(lorem ipsum|todo|to[-\s]?do|fixme|placeholder|xxx+|coming soon|em breve|stub|mock|fake|dummy|sample text|exemplo aqui)\b/i;

export type Severity = "critical" | "high" | "medium" | "low";

export type CompletenessFinding = {
  code: string;
  message: string;
  severity: Severity;
  file?: string;
  component?: string;
  entity?: string;
  page?: string;
  cause?: string;
  suggestion?: string;
  autofix?: boolean;
};

export type CompletenessReport = {
  status: "APPROVED" | "BLOCK_DELIVERY";
  errorCode: string | null;
  criticalErrors: string[];
  findings: CompletenessFinding[];
  rootCauses?: string[];
  derivedCount?: number;
  score: number;
  checkedAt: string;
};

export const COMPLETENESS_CODES = {
  INVALID_SECTION_KIND: "INVALID_SECTION_KIND",
  UNSUPPORTED_SECTION: "UNSUPPORTED_SECTION",
  EMPTY_PAGE: "EMPTY_PAGE",
  EMPTY_TAB: "EMPTY_TAB",
  TABLE_WITHOUT_ENTITY: "TABLE_WITHOUT_ENTITY",
  ENTITY_WITHOUT_CRUD: "ENTITY_WITHOUT_CRUD",
  ENTITY_WITHOUT_SEED: "ENTITY_WITHOUT_SEED",
  ENTITY_WITHOUT_FIELDS: "ENTITY_WITHOUT_FIELDS",
  BROKEN_ROUTE: "BROKEN_ROUTE",
  BROKEN_MENU: "BROKEN_MENU",
  BUTTON_WITHOUT_ACTION: "BUTTON_WITHOUT_ACTION",
  CHART_WITHOUT_DATA: "CHART_WITHOUT_DATA",
  DASHBOARD_EMPTY_WIDGET: "DASHBOARD_EMPTY_WIDGET",
  PLACEHOLDER_CONTENT: "PLACEHOLDER_CONTENT",
  TODO_STUB_MOCK: "TODO_STUB_MOCK",
  BLUEPRINT_MANIFEST_MISMATCH: "BLUEPRINT_MANIFEST_MISMATCH",
  MISSING_EMPTY_STATE: "MISSING_EMPTY_STATE",
  MISSING_PERMISSIONS: "MISSING_PERMISSIONS",
  ORPHAN_RELATION: "ORPHAN_RELATION",
  DATABASE_INCONSISTENT: "DATABASE_INCONSISTENT",
  MISSING_AUTH_PAGE: "MISSING_AUTH_PAGE",
  CRUD_MISSING_SEARCH: "CRUD_MISSING_SEARCH",
  CRUD_MISSING_PAGINATION: "CRUD_MISSING_PAGINATION",
  CRUD_MISSING_FILTERS: "CRUD_MISSING_FILTERS",
  CRUD_MISSING_DELETE_CONFIRM: "CRUD_MISSING_DELETE_CONFIRM",
  DUPLICATE_SECTION: "DUPLICATE_SECTION",
  MISSING_DASHBOARD: "MISSING_DASHBOARD",
  SYNTHETIC_SEED_DETECTED: "SYNTHETIC_SEED_DETECTED",
  MISSING_ENTITIES: "MISSING_ENTITIES",
  MISSING_API_LAYER: "MISSING_API_LAYER",
} as const;

const BLOCKING: ReadonlySet<string> = new Set([
  COMPLETENESS_CODES.INVALID_SECTION_KIND,
  COMPLETENESS_CODES.UNSUPPORTED_SECTION,
  COMPLETENESS_CODES.EMPTY_PAGE,
  COMPLETENESS_CODES.TABLE_WITHOUT_ENTITY,
  COMPLETENESS_CODES.ENTITY_WITHOUT_CRUD,
  COMPLETENESS_CODES.ENTITY_WITHOUT_FIELDS,
  COMPLETENESS_CODES.BROKEN_ROUTE,
  COMPLETENESS_CODES.CHART_WITHOUT_DATA,
  COMPLETENESS_CODES.DASHBOARD_EMPTY_WIDGET,
  COMPLETENESS_CODES.TODO_STUB_MOCK,
  COMPLETENESS_CODES.BLUEPRINT_MANIFEST_MISMATCH,
  COMPLETENESS_CODES.ORPHAN_RELATION,
  COMPLETENESS_CODES.DATABASE_INCONSISTENT,
  COMPLETENESS_CODES.MISSING_AUTH_PAGE,
  COMPLETENESS_CODES.MISSING_DASHBOARD,
  COMPLETENESS_CODES.SYNTHETIC_SEED_DETECTED,
  COMPLETENESS_CODES.MISSING_ENTITIES,
]);

const REPAIR_SUGGESTION: Record<string, string> = {
  [COMPLETENESS_CODES.INVALID_SECTION_KIND]: "Substituir por kind válido em KNOWN_SECTION_KINDS ou registrar novo componente no SectionRenderer.",
  [COMPLETENESS_CODES.UNSUPPORTED_SECTION]: "Registrar o kind em system-render-engine.tsx.",
  [COMPLETENESS_CODES.EMPTY_PAGE]: "Adicionar seções mínimas.",
  [COMPLETENESS_CODES.ENTITY_WITHOUT_CRUD]: "Gerar página CRUD via ui-composer.",
  [COMPLETENESS_CODES.MISSING_ENTITIES]: "Definir ao menos uma entidade em spec.entities.",
  [COMPLETENESS_CODES.DATABASE_INCONSISTENT]: "Garantir que toda entidade referenciada exista em spec.entities.",
  [COMPLETENESS_CODES.MISSING_AUTH_PAGE]: "Adicionar página de auth (login/signup/recovery).",
};

function findingOf(code: string, extra: Partial<CompletenessFinding>): CompletenessFinding {
  return {
    code,
    message: extra.message ?? code,
    severity: (extra.severity ?? (BLOCKING.has(code) ? "critical" : "medium")) as Severity,
    suggestion: extra.suggestion ?? REPAIR_SUGGESTION[code],
    autofix: extra.autofix ?? false,
    file: extra.file,
    component: extra.component,
    entity: extra.entity,
    page: extra.page,
    cause: extra.cause,
  };
}

export type CompletenessOptions = {
  intent?: string;
};

export function auditProjectCompleteness(spec: unknown, options: CompletenessOptions = {}): CompletenessReport {
  const findings: CompletenessFinding[] = [];
  const specObj = (spec ?? {}) as Loose;
  const rootCauses: string[] = [];

  const intent = lc(options.intent ?? specObj.projectIntent ?? specObj.intent ?? specObj.systemType ?? "");
  const isApplication = intent === "application";
  const isWebsite = intent === "website";

  const entities = asArr(specObj.entities);
  const classifications = classifyEntities(entities);
  
  const blueprintPages = asArr((specObj.blueprint as Loose | undefined)?.pages);
  const specPages = asArr(specObj.pages);
  const pages = blueprintPages.length ? blueprintPages : specPages;

  const backend = (specObj.applicationBackend ?? specObj.backend ?? {}) as Loose;
  const serverFunctions = asArr(backend.serverFunctions ?? backend.functions);

  // 0) Estrutura obrigatória
  if (!entities.length && !isWebsite) {
    findings.push(findingOf(COMPLETENESS_CODES.MISSING_ENTITIES, { message: "Nenhuma entidade definida" }));
  }

  // 1) Validação de Páginas e Seções
  for (const page of pages) {
    const slug = lc(page.slug);
    const sections = asArr(page.sections);
    
    if (sections.length === 0 && !isApplication) {
      findings.push(findingOf(COMPLETENESS_CODES.EMPTY_PAGE, { page: slug, message: `Página "${slug}" está vazia` }));
    }

    for (const sec of sections) {
      const kind = lc(sec.kind);
      if (!kind) continue;
      
      if (!KNOWN_SECTION_KINDS.has(kind)) {
        const severity: Severity = isApplication ? "medium" : "critical";
        findings.push(findingOf(COMPLETENESS_CODES.INVALID_SECTION_KIND, {
          page: slug, component: kind, severity, message: `Kind inválido "${kind}" na página "${slug}"`,
        }));
      }

      if (ANALYTICS_KIND_RE.test(kind)) {
        const props = (sec.props ?? {}) as Loose;
        const items = asArr(props.items);
        const hasMetric = items.some(item => {
          const itemVal = typeof item === 'string' ? item : s((item as any)?.label || (item as any)?.value);
          return itemVal.length > 0;
        });
        const hasSource = s(sec.entity || props.entity || props.dataSource || props.source).length > 0;

        if (kind.includes('chart') && !hasSource) {
          findings.push(findingOf(COMPLETENESS_CODES.CHART_WITHOUT_DATA, { page: slug, component: kind, message: "Gráfico sem fonte de dados definida" }));
        }
        if (kind.includes('kpi') && !hasMetric && items.length > 0) {
          findings.push(findingOf(COMPLETENESS_CODES.DASHBOARD_EMPTY_WIDGET, { page: slug, component: kind, message: "Widget de KPI vazio" }));
        }
      }
    }
  }

  // 2) Autenticação
  const auth = (specObj.authentication ?? {}) as Loose;
    if (auth.required && !isWebsite) {
    const hasLogin = pages.some(p => /login|entrar|sign[-_ ]?in/.test(lc(p.slug)));
    const hasSignup = pages.some(p => /signup|cadastro|register/.test(lc(p.slug)) || p.sections?.some((s: any) => lc(s.kind) === 'auth-split'));
    if (!hasLogin || !hasSignup) {

      findings.push(findingOf(COMPLETENESS_CODES.MISSING_AUTH_PAGE, { message: "Camada de autenticação incompleta (Login/Signup)" }));
    }
    if (auth.recovery) {
      const hasRecovery = pages.some(p => /recovery|recuperar|password/.test(lc(p.slug)));
      if (!hasRecovery) {
        findings.push(findingOf(COMPLETENESS_CODES.MISSING_AUTH_PAGE, { message: "Página de recuperação de senha (recovery) obrigatória não encontrada" }));
      }
    }
  }

  // 3) Análise de Evidências por Entidade
  for (const classification of classifications) {
    const name = classification.name;
    const entSpec = entities.find(e => lc(e.name) === name) || {};
    
    let hasVisualCrud = false;
    let hasAnalyticsUsage = false;
    let hasProgrammaticEvidence = false;
    let hasSectionBinding = false;

    for (const page of pages) {
      const sections = asArr(page.sections);
      for (const sec of sections) {
        const kind = lc(sec.kind);
        const props = (sec.props ?? {}) as Loose;
        
        const boundEntity = lc(sec.entity ?? props.entity ?? props.dataSource ?? props.source ?? "");
        const isBound = boundEntity === name || boundEntity.includes(name);

        if (isBound) {
          hasSectionBinding = true;
          if (TABLE_KIND_RE.test(kind) || CRUD_KIND_RE.test(kind)) hasVisualCrud = true;
          if (ANALYTICS_KIND_RE.test(kind)) hasAnalyticsUsage = true;
        }
      }
    }

    if (isApplication) {
      const hasRelatedFunction = serverFunctions.some(fn => {
        const fnName = lc(fn.name ?? fn.id ?? "");
        const fnDesc = lc(fn.description ?? "");
        return fnName.includes(name) || fnDesc.includes(name);
      });
      if (hasRelatedFunction) hasProgrammaticEvidence = true;
    }

    let finalRequiresCrud = classification.requiresCrudScreen;

    if (hasAnalyticsUsage && !hasVisualCrud && !entSpec.mutable) finalRequiresCrud = false;
    if (classification.semantic === "CONFIG_ENTITY" && hasSectionBinding) finalRequiresCrud = false; 
    if (isApplication && hasProgrammaticEvidence && !hasVisualCrud) finalRequiresCrud = false;

    if (!isWebsite && finalRequiresCrud && !hasVisualCrud) {
      findings.push(findingOf(COMPLETENESS_CODES.ENTITY_WITHOUT_CRUD, { 
        entity: name, 
        message: `Entidade "${name}" (${classification.semantic}) requer interface de gerenciamento (CRUD) não encontrada.` 
      }));
    }
  }

  // 4) API Layer Validation (Applications only)
  if (isApplication) {
    const db = (specObj.applicationDatabase ?? specObj.applicationDb ?? specObj.database ?? {}) as Loose;
    const dbTables = asArr(db.tables);

    if (entities.length > 0 && !dbTables.length) {
      findings.push(findingOf(COMPLETENESS_CODES.DATABASE_INCONSISTENT, {
        message: `Entidades definidas mas nenhuma tabela materializada no Database Policy (Tables: ${dbTables.length})`,
        severity: "critical",
      }));
    }

    if (entities.length > 0 && !serverFunctions.length) {
      findings.push(findingOf(COMPLETENESS_CODES.MISSING_API_LAYER, {
        message: "Aplicação funcional sem camada de API/Server Functions",
        severity: "critical",
      }));
    }
  }

  // 5) Causa Raiz
  if (findings.length > 0) {
    const codes = new Set(findings.map(f => f.code));
    if (codes.has(COMPLETENESS_CODES.MISSING_ENTITIES)) rootCauses.push(COMPLETENESS_CODES.MISSING_ENTITIES);
    else if (codes.has(COMPLETENESS_CODES.DATABASE_INCONSISTENT)) rootCauses.push(COMPLETENESS_CODES.DATABASE_INCONSISTENT);
  }

  const critical = findings.filter((f) => BLOCKING.has(f.code) && f.severity === "critical");
  const status = critical.length ? "BLOCK_DELIVERY" : "APPROVED";
  const errorCode = critical[0]?.code ?? (rootCauses.length ? rootCauses[0] : null);

  return {
    status,
    errorCode,
    criticalErrors: critical.map((f) => f.message),
    findings,
    rootCauses,
    score: Math.max(0, 100 - findings.length * 5),
    checkedAt: new Date().toISOString(),
  };
}

export function formatCompletenessReport(r: CompletenessReport): string {
  return `[Completeness] ${r.status} score=${r.score} findings=${r.findings.length}`;
}
