/**
 * NEXORA — FRONTEND SOURCE STATIC AUDIT (Bloco 2, Etapa 1).
 *
 * Auditoria READ-ONLY leve: recebe um snapshot do spec e devolve os
 * caminhos oficiais/legacy/paralelos por que a UI foi materializada.
 * Não escaneia o filesystem (Worker runtime não suporta), apenas
 * classifica o estado corrente do spec.
 */

export type FrontendSourceClassification =
  | "OFFICIAL_MANIFEST"   // veio de FrontendManifest com trace
  | "ROLE_EXPERIENCE"     // veio de RoleExperienceManifest
  | "COMPOSER_LEGACY"     // sintetizada pelo composer (fallback)
  | "PARALLEL"            // sem trace nem manifest correspondente
  | "MARKETING_AUTH";     // camadas M/A obrigatórias

export type FrontendSourceEntry = {
  slug: string;
  title: string;
  classification: FrontendSourceClassification;
  origin?: string;
  role?: string;
};

export type FrontendSourceAuditReport = {
  hasManifest: boolean;
  hasRoleExperience: boolean;
  mode: "manifest" | "legacy" | "absent";
  entries: FrontendSourceEntry[];
  summary: Record<FrontendSourceClassification, number>;
};

const MA_SLUGS = new Set(["", "home", "planos", "pricing", "signup", "login", "cadastro", "entrar", "recuperar-senha", "reset"]);

export function runFrontendSourceAudit(spec: {
  frontend?: { screens?: Array<{ route: string }> } | null;
  roleExperiences?: Array<unknown> | null;
  blueprint?: { pages?: Array<{ slug?: string; title?: string; meta?: { role?: string; origin?: string; sourceRoleExperience?: string; trace?: unknown } }> } | null;
}): FrontendSourceAuditReport {
  const pages = spec.blueprint?.pages ?? [];
  const hasManifest = !!spec.frontend;
  const hasRoleExperience = !!spec.roleExperiences?.length;
  const manifestRoutes = new Set(
    (spec.frontend?.screens ?? []).map((s) => (s.route || "").toLowerCase().replace(/^\/+|\/+$/g, "") || "home"),
  );

  const entries: FrontendSourceEntry[] = pages.map((p) => {
    const slug = (p.slug ?? "").toLowerCase();
    const key = slug || "home";
    let classification: FrontendSourceClassification = "PARALLEL";
    if (MA_SLUGS.has(slug)) classification = "MARKETING_AUTH";
    else if (p.meta?.sourceRoleExperience) classification = "ROLE_EXPERIENCE";
    else if (manifestRoutes.has(key) || p.meta?.trace) classification = "OFFICIAL_MANIFEST";
    else if (hasManifest) classification = "PARALLEL";
    else classification = "COMPOSER_LEGACY";

    const out: FrontendSourceEntry = { slug: key, title: p.title ?? "", classification };
    if (p.meta?.origin) out.origin = p.meta.origin;
    if (p.meta?.role) out.role = p.meta.role;
    return out;
  });

  const summary: Record<FrontendSourceClassification, number> = {
    OFFICIAL_MANIFEST: 0,
    ROLE_EXPERIENCE: 0,
    COMPOSER_LEGACY: 0,
    PARALLEL: 0,
    MARKETING_AUTH: 0,
  };
  for (const e of entries) summary[e.classification]++;

  return {
    hasManifest,
    hasRoleExperience,
    mode: hasManifest ? "manifest" : (pages.length ? "legacy" : "absent"),
    entries,
    summary,
  };
}
