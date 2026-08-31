/**
 * NEXORA — CONTRATO SEMÂNTICO ÚNICO (client-safe, puro).
 *
 * FONTE DA VERDADE compartilhada entre:
 *   - `SystemRenderEngine` (Preview)
 *   - `SemanticCodegen`   (código real)
 *
 * Adicionar um novo `kind` exige alteração explícita aqui (KNOWN_SECTION_KINDS
 * + resolveSemanticRole). Sem isso o Preview bloqueia e o Codegen falha —
 * nunca placeholder silencioso.
 */

/* ============================================================
 * KINDS — fonte única (o renderer re-exporta daqui)
 * ============================================================ */
export const KNOWN_SECTION_KINDS = [
  // KPIs / métricas
  "kpi-grid", "kpis", "kpi", "stats", "metrics",
  // Gráficos
  "chart-line", "chart-area", "chart-bar", "chart-column", "chart-hist",
  "chart-donut", "chart-pie",
  // Feed / log
  "activity-feed", "notifications", "logs", "audit",
  // Boards / fluxos
  "kanban", "crm-pipeline",
  // Tempo
  "calendar", "agenda", "timeline",
  // Mídia
  "gallery", "media", "files",
  // CRUD
  "form", "detail", "profile", "cards", "tabs", "wizard", "stepper",
  // Geo
  "map", "heatmap",
  // Conversa
  "chat", "comments",
  // Marketing / comércio / sistema
  "hero", "banner", "benefits", "features", "how-it-works", "testimonials", "faq", "cta", "cta-final", "plans", "footer",
  "product-grid", "category-grid", "store-home", "marketplace-home", "sellers", "customer-area", "reviews", "search", "filters",
  "settings-form", "settings", "api", "integrations",
  // Chrome de página CRUD
  "page-header", "pagination", "auth-split",
  // Tabelas / domínios derivados
  "table", "advanced-table", "list",
  "orders", "products", "customers", "employees", "inventory",
  "contracts", "finance", "billing", "pricing", "subscriptions",
  "funnels", "automation", "reports", "analytics", "marketplace",
  "cart", "checkout", "dashboard",
  // passos (aliases usados pelo renderer)
  "steps", "process",
  // aliases editoriais (papéis de conversão vindos da composição semântica)
  "contextual-intro", "statement", "value", "offer", "conversion",
] as const;

export type KnownSectionKind = (typeof KNOWN_SECTION_KINDS)[number];

export const KNOWN_KINDS_SET: ReadonlySet<string> = new Set(KNOWN_SECTION_KINDS);

export const TABLE_KIND_RE =
  /^(table|advanced-table|list|orders|products|customers|employees|inventory|contracts|finance|billing|pricing|subscriptions|funnels|automation|reports|analytics|marketplace|cart|checkout|dashboard)$/;

/** Papéis semânticos: cada papel tem UM compilador explícito no Codegen. */
export const SEMANTIC_ROLES = [
  "page-header", "filters", "auth", "kpi", "chart", "activity-feed", "kanban",
  "calendar", "timeline", "gallery", "form", "detail", "cards", "settings",
  "content", "steps", "tabs", "map", "chat", "table", "noop",
] as const;
export type SemanticRole = (typeof SEMANTIC_ROLES)[number];

/**
 * Resolve `kind` → papel semântico. Espelha, na mesma ordem, o dispatcher do
 * `SectionRenderer`. `hasEntity` reproduz a decisão do renderer para kinds que
 * mudam de papel conforme exista entidade ligada (`pricing`).
 */
export function resolveSemanticRole(kindRaw: string, hasEntity: boolean): SemanticRole | null {
  const kind = String(kindRaw ?? "").toLowerCase().trim();
  if (!kind || !KNOWN_KINDS_SET.has(kind)) return null;

  if (kind === "page-header") return "page-header";
  if (kind === "pagination") return "noop";
  if (kind === "auth-split") return "auth";
  if (kind === "filters") return "filters";
  if (/^kpi/.test(kind) || kind === "stats" || kind === "metrics") return "kpi";
  if (/^chart-/.test(kind)) return "chart";
  if (kind === "activity-feed" || kind === "notifications" || kind === "logs" || kind === "audit") return "activity-feed";
  if (kind === "kanban" || kind === "crm-pipeline") return "kanban";
  if (kind === "calendar" || kind === "agenda") return "calendar";
  if (kind === "timeline") return "timeline";
  if (kind === "gallery" || kind === "media" || kind === "files") return "gallery";
  if (kind === "form") return "form";
  if (kind === "detail" || kind === "profile") return "detail";
  if (kind === "cards") return "cards";
  if (kind === "settings-form" || kind === "settings" || kind === "api" || kind === "integrations") return "settings";
  if (["hero", "banner", "benefits", "features", "testimonials", "faq", "cta", "cta-final", "footer", "store-home", "marketplace-home", "search"].includes(kind))
    return "content";
  if (kind === "how-it-works" || kind === "steps" || kind === "process") return "steps";
  if (["contextual-intro", "statement", "value", "conversion"].includes(kind)) return "content";
  if (kind === "offer") return "cards";
  if (kind === "plans" || (kind === "pricing" && !hasEntity)) return "cards";
  if (["product-grid", "category-grid", "sellers", "customer-area", "reviews"].includes(kind)) return "cards";
  if (kind === "tabs") return "tabs";
  if (kind === "wizard" || kind === "stepper") return "steps";
  if (kind === "map" || kind === "heatmap") return "map";
  if (kind === "chat" || kind === "comments") return "chat";
  if (hasEntity || TABLE_KIND_RE.test(kind)) return "table";
  return null;
}

/** Útil para validações em testes / gates: retorna kinds inválidos. */
export function validateManifestSections(sections: Array<{ kind?: string }>): string[] {
  const bad: string[] = [];
  for (const s of sections ?? []) {
    const k = (s?.kind ?? "").toLowerCase().trim();
    if (!k || !KNOWN_KINDS_SET.has(k)) bad.push(k || "<empty>");
  }
  return bad;
}

/* ============================================================
 * Contrato semântico normalizado
 * ============================================================ */

export const ACTION_TYPES = [
  "create", "update", "delete", "submit", "navigate", "open", "close",
  "refresh", "transition", "signIn", "signOut", "custom",
] as const;
export type ActionType = (typeof ACTION_TYPES)[number];

export const STATE_NAMES = [
  "loading", "error", "success", "empty", "selected", "form", "modal",
  "filters", "pagination", "query", "session",
] as const;
export type StateName = (typeof STATE_NAMES)[number];

export type SemanticFieldType = "string" | "text" | "number" | "boolean" | "date" | "image" | "url" | "json" | "ref";

export type SemanticField = {
  name: string;
  type: SemanticFieldType;
  label: string;
  required: boolean;
  ref?: string;
};

export type SemanticAction = {
  id: string;
  type: ActionType;
  label: string;
  entity?: string;
  to?: string;
  trigger?: string;
};

export type SemanticQuery = {
  entity: string;
  orderBy?: string;
  limit?: number;
  params: Record<string, string>;
};

export type SemanticForm = {
  entity?: string;
  fields: SemanticField[];
  submitLabel: string;
};

export type SemanticFilters = {
  fields: string[];
  search: boolean;
};

export type SemanticSection = {
  index: number;
  kind: string;
  role: SemanticRole;
  title?: string;
  entity?: string;
  items: string[];
  props: Record<string, unknown>;
  actions: SemanticAction[];
  states: StateName[];
  form?: SemanticForm;
  query?: SemanticQuery;
  filters?: SemanticFilters;
  roles: string[];
};

export type SemanticPage = {
  slug: string;
  title: string;
  route: string;
  type?: string;
  module?: string;
  entity?: string;
  protected: boolean;
  roles: string[];
  sections: SemanticSection[];
};

export type SemanticEntity = {
  name: string;
  label: string;
  fields: SemanticField[];
  states: string[];
};

export type SemanticRelation = { from: string; field: string; to: string };

export type SemanticPermission = {
  role: string;
  entity: string;
  view: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
  transition: boolean;
};

export type SemanticFlow = { entity: string; from: string; to: string; trigger: string };

export type SemanticNavItem = { label: string; route: string; roles: string[] };

export type SemanticSystem = {
  projectName: string;
  systemType: string;
  source: "materialized" | "manifest";
  specVersion: number | null;
  tokens: Record<string, string>;
  pages: SemanticPage[];
  entities: SemanticEntity[];
  relations: SemanticRelation[];
  permissions: SemanticPermission[];
  flows: SemanticFlow[];
  navigation: SemanticNavItem[];
  auth: { enabled: boolean; roles: string[] };
};

/* ============================================================
 * Erros explícitos (nunca sucesso falso)
 * ============================================================ */
export const CODEGEN_ERROR_CODES = [
  "NO_MATERIALIZED_PAGES",
  "INVALID_MANIFEST",
  "UNKNOWN_SECTION_KIND",
  "KIND_WITHOUT_COMPILER",
  "ACTION_WITHOUT_COMPILER",
  "STATE_NOT_SUPPORTED",
  "DUPLICATE_PAGE_SLUG",
  "SECTION_WITHOUT_DATA",
  "IMPOSSIBLE_DEPENDENCY",
  "INVALID_FILE",
  "CODEGEN_INCOMPLETE",
  "CODEGEN_NOT_COMPILING",
  "PREVIEW_CODE_DRIFT",
  "CODEGEN_BUILD_FAILED",
  "CODEGEN_PERSISTENCE_FAILED",
  "API_CONTRACT_MISMATCH",
] as const;
export type CodegenErrorCode = (typeof CODEGEN_ERROR_CODES)[number];

export class CodegenError extends Error {
  readonly code: CodegenErrorCode;
  readonly detail: string;
  constructor(code: CodegenErrorCode, detail: string) {
    super(`${code}: ${detail}`);
    this.name = "CodegenError";
    this.code = code;
    this.detail = detail;
  }
}

/* ============================================================
 * Helpers determinísticos de nomes
 * ============================================================ */
export function slugify(raw: unknown): string {
  const s = String(raw ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return s || "pagina";
}

export function pascalCase(raw: unknown): string {
  const p = slugify(raw)
    .split("-")
    .filter(Boolean)
    .map((x) => x.charAt(0).toUpperCase() + x.slice(1))
    .join("");
  return /^[A-Za-z]/.test(p) ? p : `X${p || "Item"}`;
}

export function camelCase(raw: unknown): string {
  const p = pascalCase(raw);
  return p.charAt(0).toLowerCase() + p.slice(1);
}
