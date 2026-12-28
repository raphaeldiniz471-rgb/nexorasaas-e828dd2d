/** Categorias aceitas pela restrição do banco (ai_builder_projects_category_chk). */
export const PROJECT_CATEGORIES = [
  "web", "landing", "ecommerce", "saas", "dashboard", "marketplace", "internal", "application", "website",
] as const;
export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number];

const ALIASES: Record<string, ProjectCategory> = {
  store: "ecommerce", loja: "ecommerce", shop: "ecommerce", "e-commerce": "ecommerce",
  app: "application", aplicativo: "application", apps: "application",
  site: "website", institucional: "website", lp: "landing",
  system: "saas", sistema: "saas", painel: "dashboard",
};

/** Normaliza qualquer valor para uma categoria válida; nunca lança. */
export function normalizeProjectCategory(v: unknown, fallback: ProjectCategory | null = null): ProjectCategory | null {
  if (typeof v !== "string") return fallback;
  const k = v.trim().toLowerCase();
  if (!k) return fallback;
  if ((PROJECT_CATEGORIES as readonly string[]).includes(k)) return k as ProjectCategory;
  return ALIASES[k] ?? fallback;
}
