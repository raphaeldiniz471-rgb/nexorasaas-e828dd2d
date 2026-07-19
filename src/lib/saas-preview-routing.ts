type PreviewPage = { slug?: string; title?: string; type?: string; sections?: unknown[] };

export function normalizePreviewIdentifier(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[?#].*$/, "")
    .replace(/^\/+|\/+$/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");
}

const SAAS_TYPES = new Set(["saas", "software", "plataforma", "web-app", "webapp", "micro-saas"]);
const LANDING_ALIASES = new Set(["", "home", "inicio", "index", "landing", "landing-page", "pagina-inicial", "marketing", "publica"]);
const PRIVATE_PAGE_ALIASES = new Set(["login", "signup", "cadastro", "register", "recovery", "recuperar-senha", "dashboard", "painel", "app"]);
const AUTH_PAGE_ALIASES = new Set(["login", "signup", "cadastro", "register", "recovery", "recuperar-senha", "entrar"]);
const PRODUCT_PAGE_ALIASES = new Set(["dashboard", "painel", "app"]);

export function resolvePreviewExperienceType(systemType: unknown, manifestSystemType: unknown): string {
  const persisted = normalizePreviewIdentifier(systemType);
  const manifest = normalizePreviewIdentifier(manifestSystemType);
  if (SAAS_TYPES.has(manifest) || SAAS_TYPES.has(persisted)) return "saas";
  const resolved = manifest || persisted;
  return resolved === "web" || resolved === "institutional" || resolved === "institucional" ? "landing" : resolved;
}

export function isSaasPreviewExperience(experienceType: unknown): boolean {
  return SAAS_TYPES.has(normalizePreviewIdentifier(experienceType));
}

export function isExplicitPublicLandingPage(page: PreviewPage): boolean {
  const slug = normalizePreviewIdentifier(page.slug);
  const title = normalizePreviewIdentifier(page.title);
  const type = normalizePreviewIdentifier(page.type);
  return LANDING_ALIASES.has(slug) || LANDING_ALIASES.has(title) || ["landing", "marketing", "public", "publica"].includes(type);
}

export function findSaasLandingPage<T extends PreviewPage>(pages: T[]): T | undefined {
  const explicit = pages.find(isExplicitPublicLandingPage);
  if (explicit) return explicit;

  return pages.find((page) => {
    const slug = normalizePreviewIdentifier(page.slug);
    const type = normalizePreviewIdentifier(page.type);
    return !PRIVATE_PAGE_ALIASES.has(slug) && !["auth", "product", "dashboard", "private", "privada"].includes(type);
  });
}

export function hasSaasPageArchitecture(pages: PreviewPage[]): boolean {
  const hasLanding = pages.some(isExplicitPublicLandingPage);
  const hasAuth = pages.some((page) => AUTH_PAGE_ALIASES.has(normalizePreviewIdentifier(page.slug)) || normalizePreviewIdentifier(page.type) === "auth");
  const hasProduct = pages.some((page) => PRODUCT_PAGE_ALIASES.has(normalizePreviewIdentifier(page.slug)) || ["dashboard", "product", "private", "privada"].includes(normalizePreviewIdentifier(page.type)));
  return hasLanding && (hasAuth || hasProduct);
}