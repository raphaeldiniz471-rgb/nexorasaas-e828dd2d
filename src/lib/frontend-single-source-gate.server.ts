/**
 * NEXORA — FRONTEND SINGLE SOURCE GATE (Bloco 2).
 *
 * Bloqueia entrega/regeneração quando `spec.frontend` (FrontendManifest)
 * existe mas a interface materializada (`spec.blueprint.pages`,
 * `spec.navigation`, dashboards) não é coerente com ele. É o par estrutural
 * do EXECUTABLE_RULE_SINGLE_SOURCE_GATE: FrontendManifest passa a ser a
 * única fonte oficial de páginas/menus/widgets/layout — UI Composer só
 * materializa, Renderer só interpreta.
 *
 * Modo LEGACY (sem manifest) apenas registra e libera; projetos novos
 * SEMPRE carregam manifest e sofrem enforcement.
 */
import type { FrontendManifest } from "./frontend-engine.server";

export type FrontendSingleSourceReport = {
  ok: boolean;
  mode: "manifest" | "legacy" | "absent";
  errors: string[];
  warnings: string[];
  signature: string | null;
  coverage: {
    manifestScreens: number;
    materializedPages: number;
    manifestNav: number;
    materializedNav: number;
    missingPages: string[];
    missingNav: string[];
    pagesWithoutTrace: number;
  };
};

export type FrontendGateInput = {
  frontend?: FrontendManifest | null;
  frontendSource?: "manifest" | "legacy";
  blueprint?: { pages?: Array<{ slug?: string; meta?: { trace?: unknown; origin?: string } | undefined }> } | null;
  navigation?: Array<{ route?: string; label?: string }> | null;
};

export const norm = (s: string) => (s || "").toLowerCase().replace(/^\/+|\/+$/g, "") || "home";

function collectManifestPages(fe: FrontendManifest): string[] {
  const set = new Set<string>();
  for (const s of fe.screens ?? []) set.add(norm(s.route));
  for (const items of Object.values(fe.navigation?.sidebar ?? {})) {
    for (const it of items) set.add(norm(it.route));
  }
  return [...set];
}

function collectManifestNav(fe: FrontendManifest): string[] {
  const set = new Set<string>();
  for (const items of Object.values(fe.navigation?.sidebar ?? {})) {
    for (const it of items) set.add(norm(it.route));
  }
  return [...set];
}

export function auditFrontendSingleSource(spec: FrontendGateInput): FrontendSingleSourceReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const base = {
    manifestScreens: 0,
    materializedPages: 0,
    manifestNav: 0,
    materializedNav: 0,
    missingPages: [] as string[],
    missingNav: [] as string[],
    pagesWithoutTrace: 0,
  };

  if (!spec.frontend) {
    return {
      ok: true,
      mode: spec.blueprint?.pages?.length ? "legacy" : "absent",
      errors,
      warnings: spec.blueprint?.pages?.length
        ? ["frontend_manifest_absent: modo LEGACY ativo (projeto antigo)"]
        : [],
      signature: null,
      coverage: base,
    };
  }

  const fe = spec.frontend;
  const pages = spec.blueprint?.pages ?? [];
  const nav = spec.navigation ?? [];
  const materializedPagesSet = new Set(pages.map((p) => norm(p.slug ?? "")));
  const roleExperiences = (spec as any).roleExperiences || [];
  for (const re of roleExperiences) {
    for (const p of re.pages ?? []) materializedPagesSet.add(norm(p.route));
  }
  const materializedNavSet = new Set(nav.map((n) => norm(n.route ?? n.label ?? "")));


  const manifestPages = collectManifestPages(fe);
  const manifestNav = collectManifestNav(fe);

  // Marketing/Auth são materializados pelo composer (fora do manifest oficial).
  // Só cobramos coerência para rotas do PRODUCT (não landing/auth).
  const isProductRoute = (slug: string) => {
    const s = norm(slug);
    // Hardening: Garantir que as rotas materializadas de monitoramento/auditoria sejam consideradas PRODUCT.
    if (s.includes("dashboard/") || s.includes("crm/")) return true;
    return !["home", "", "planos", "pricing", "signup", "login", "cadastro",
      "entrar", "recuperar-senha", "reset"].includes(s);
  };

  const missingPages = manifestPages.filter((p) => isProductRoute(p) && !materializedPagesSet.has(p));
  const missingNav = manifestNav.filter((p) => isProductRoute(p) && !materializedNavSet.has(p));

  if (missingPages.length) {
    errors.push(`frontend_manifest_pages_missing: [${missingPages.slice(0, 6).join(", ")}]`);
  }
  if (missingNav.length) {
    warnings.push(`frontend_manifest_nav_missing: [${missingNav.slice(0, 6).join(", ")}]`);
  }

  // Trace opcional (soft): páginas sem meta.trace/origin viram warning.
  let pagesWithoutTrace = 0;
  for (const p of pages) {
    if (!p.meta) pagesWithoutTrace++;
    else if (!p.meta.trace && !p.meta.origin) pagesWithoutTrace++;
  }
  if (pagesWithoutTrace > 0 && spec.frontendSource === "manifest") {
    warnings.push(`frontend_pages_without_trace: ${pagesWithoutTrace}`);
  }

  if (spec.frontendSource === "legacy") {
    errors.push("frontend_source_legacy: manifest presente mas spec.frontendSource='legacy'");
  }

  return {
    ok: errors.length === 0,
    mode: "manifest",
    errors,
    warnings,
    signature: fe.signature ?? null,
    coverage: {
      manifestScreens: (fe.screens ?? []).length,
      materializedPages: pages.length,
      manifestNav: manifestNav.length,
      materializedNav: nav.length,
      missingPages,
      missingNav,
      pagesWithoutTrace,
    },
  };
}

export class FrontendSingleSourceViolation extends Error {
  readonly code = "FRONTEND_SINGLE_SOURCE_VIOLATION";
  readonly stage: string;
  readonly report: FrontendSingleSourceReport;
  constructor(stage: string, report: FrontendSingleSourceReport) {
    super(`[${stage}] frontend single-source violation: ${report.errors.join(" | ")}`);
    this.stage = stage;
    this.report = report;
  }
}

/** Enforcement por-estágio (composer, quality, living regen). */
export function assertFrontendSingleSource(
  spec: FrontendGateInput,
  stage: string,
): FrontendSingleSourceReport {
  const report = auditFrontendSingleSource(spec);
  if (!report.ok) throw new FrontendSingleSourceViolation(stage, report);
  return report;
}
