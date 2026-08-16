/**
 * NEXORA — ARCHITECTURE CONTRACT
 *
 * Fonte de verdade arquitetural única entre:
 * Resolver → Page Architecture → Composer → Persistência → Navegação → Render.
 *
 * Não substitui Design Directive / Section Layout Engine / Composer:
 * decide QUAL experiência criar; o design continua decidindo COMO.
 */
import type { ArchitecturePlan } from "./architecture-resolver.server";
import type { PageBlueprint, SiteArchitectureContract } from "./requirement-extraction.server";

export type ContractPage = {
  page_id: string;
  name: string;
  slug: string;
  purpose: string;
  primary_goal: string;
  navigation_label: string;
};

export type ArchitectureContract = {
  project_name: string;
  experience_type: "LANDING_PAGE" | "SITE_MULTIPAGE";
  primary_goal: string;
  confidence: number;
  pages: ContractPage[];
  navigation: { mode: "anchors" | "routes"; items: Array<{ label: string; target: string }> };
  content_strategy: string;
  conversion_strategy: string;
  design_direction: { business_context: string; audience: string | null; brand_context: string | null };
  rationale: string[];
};

const normSlug = (slug: string) => {
  const s = String(slug || "").replace(/^\//, "").trim();
  return s === "" || s === "home" ? "home" : s;
};

/** Confiança semântica derivada da distância entre sinais landing e multipage. */
export function decisionConfidence(plan: ArchitecturePlan): number {
  const { landing, multipage } = plan.intent.signals;
  const total = landing + multipage;
  if (total === 0) return 0.5;
  const conf = Math.abs(landing - multipage) / total;
  return Math.round(Math.min(0.99, 0.5 + conf / 2) * 100) / 100;
}

/** Objetivo canônico do contrato (o detalhe semântico permanece no plano). */
export function canonicalGoal(goal: string): string {
  if (/convers|lead|sale|venda|captur/i.test(goal)) return "conversion";
  if (/institu|presence|presen/i.test(goal)) return "institutional";
  return goal || "institutional";
}

export function buildArchitectureContract(plan: ArchitecturePlan): ArchitectureContract {
  return {
    project_name: plan.project_name,
    experience_type: plan.experience_type,
    primary_goal: canonicalGoal(plan.primary_goal),
    confidence: decisionConfidence(plan),
    pages: plan.pages.map((p, i) => ({
      page_id: `P${String(i + 1).padStart(3, "0")}`,
      name: p.name,
      slug: normSlug(p.slug),
      purpose: p.purpose,
      primary_goal: p.purpose === "conversion" ? "conversion" : canonicalGoal(plan.primary_goal),
      navigation_label: p.slug === "/" ? "Início" : p.name,
    })),
    navigation: plan.navigation_structure,
    content_strategy: plan.experience_type === "LANDING_PAGE"
      ? "narrativa única de conversão em uma página"
      : "conteúdo distribuído por páginas com propósito próprio",
    conversion_strategy: plan.conversion_goal,
    design_direction: {
      business_context: plan.business_context,
      audience: plan.audience,
      brand_context: plan.brand_context,
    },
    rationale: plan.intent.signals.reasons,
  };
}

/**
 * Aplica o contrato ao SiteArchitectureContract existente (persistência oficial),
 * sem criar uma segunda fonte de verdade: o contrato apenas força coerência.
 */
export function enforceArchitectureContract(
  contract: ArchitectureContract,
  arch: SiteArchitectureContract,
): { arch: SiteArchitectureContract; remediations: string[] } {
  const remediations: string[] = [];
  let blueprints = arch.pageBlueprints.slice();

  if (contract.experience_type === "LANDING_PAGE") {
    if (blueprints.length > 1) {
      const home = blueprints.find((p) => normSlug(p.slug) === "home") ?? blueprints[0];
      blueprints = [{ ...home, slug: "home", priority: 1 }];
      remediations.push("COMPOSER_COMPLIANCE: LANDING_PAGE reduzida a 1 página");
    }
  } else {
    const have = new Set(blueprints.map((p) => normSlug(p.slug)));
    for (const page of contract.pages) {
      if (have.has(page.slug)) continue;
      blueprints.push({
        id: `AC-${page.page_id}`,
        slug: page.slug,
        name: page.name,
        purpose: page.purpose,
        pageType: page.purpose,
        priority: blueprints.length + 1,
        sections: [],
        navigationRole: page.slug === "home" ? "primary" : "secondary",
        primaryGoal: page.primary_goal,
        requirements: [],
      } satisfies PageBlueprint);
      have.add(page.slug);
      remediations.push(`ARCHITECTURE_CONSISTENCY: página "${page.slug}" do contrato materializada`);
    }
    // O contrato é fonte de verdade: páginas fora do contrato não são materializadas.
    const contractSlugs = new Set(contract.pages.map((p) => p.slug));
    const pruned = blueprints.filter((p) => contractSlugs.has(normSlug(p.slug)) || normSlug(p.slug) === "home");
    if (pruned.length !== blueprints.length) {
      remediations.push(`ARCHITECTURE_CONSISTENCY: ${blueprints.length - pruned.length} página(s) fora do contrato removida(s)`);
      blueprints = pruned;
    }
    blueprints = blueprints
      .slice()
      .sort((a, b) => {
        const ia = contract.pages.findIndex((p) => p.slug === normSlug(a.slug));
        const ib = contract.pages.findIndex((p) => p.slug === normSlug(b.slug));
        return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
      })
      .map((p, i) => ({ ...p, priority: i + 1 }));

    if (!have.has("home")) {
      blueprints.unshift({
        id: "AC-HOME", slug: "home", name: "Home", purpose: "overview_and_conversion",
        pageType: "home", priority: 1, sections: [], navigationRole: "primary",
        primaryGoal: contract.primary_goal, requirements: [],
      });
      remediations.push("ARCHITECTURE_CONSISTENCY: Home obrigatória criada");
    }
  }

  return {
    arch: { ...arch, pageBlueprints: blueprints, pageCount: blueprints.length },
    remediations,
  };
}

export type StageInput = {
  contract: ArchitectureContract;
  composerPages: string[];
  databasePages: string[];
  navigationTargets: string[];
  renderedPages: string[];
};

export type StageStatus =
  | "PASS" | "FAIL" | "ARCHITECTURE_MISMATCH" | "COMPOSER_MISMATCH"
  | "PERSISTENCE_MISMATCH" | "NAVIGATION_MISMATCH" | "RENDER_MISMATCH";

export type StageValidation = {
  status: StageStatus;
  failure_reason: string | null;
  composer_compliance: boolean;
  database_valid: boolean;
  navigation_valid: boolean;
  rendering_compliance: boolean;
  architecture_consistent: boolean;
};

const sameSet = (a: string[], b: string[]) => {
  const A = new Set(a.map(normSlug));
  const B = new Set(b.map(normSlug));
  return A.size === B.size && [...A].every((x) => B.has(x));
};

/** Compara Intenção → Resolver → Contrato → Composer → DB → Navegação → Render. */
export function validateArchitecturePipeline(input: StageInput): StageValidation {
  const planned = input.contract.pages.map((p) => p.slug);
  const expectedCount = input.contract.experience_type === "LANDING_PAGE" ? 1 : planned.length;

  const composer_compliance =
    input.composerPages.length === expectedCount && sameSet(planned, input.composerPages);
  const database_valid = sameSet(planned, input.databasePages);
  const navTargets = input.navigationTargets.filter((t) => !t.startsWith("#"));
  const navigation_valid = input.contract.experience_type === "LANDING_PAGE"
    ? input.navigationTargets.length > 0 && navTargets.every((t) => normSlug(t) === "home")
    : navTargets.length > 0 && navTargets.every((t) => planned.includes(normSlug(t)));
  const rendering_compliance = sameSet(planned, input.renderedPages);
  const architecture_consistent =
    composer_compliance && database_valid && navigation_valid && rendering_compliance;

  let status: StageStatus = "PASS";
  let failure_reason: string | null = null;
  if (!composer_compliance) {
    status = "COMPOSER_MISMATCH";
    failure_reason = `composer=${input.composerPages.length} páginas (${input.composerPages.join(",")}) vs contrato=${expectedCount} (${planned.join(",")})`;
  } else if (!database_valid) {
    status = "PERSISTENCE_MISMATCH";
    failure_reason = `db=${input.databasePages.join(",")} vs contrato=${planned.join(",")}`;
  } else if (!navigation_valid) {
    status = "NAVIGATION_MISMATCH";
    failure_reason = `navegação aponta para páginas inexistentes: ${navTargets.join(",")}`;
  } else if (!rendering_compliance) {
    status = "RENDER_MISMATCH";
    failure_reason = `render=${input.renderedPages.join(",")} vs contrato=${planned.join(",")}`;
  }

  return {
    status, failure_reason, composer_compliance, database_valid,
    navigation_valid, rendering_compliance, architecture_consistent,
  };
}

export const ArchitectureContractEngine = {
  buildArchitectureContract,
  enforceArchitectureContract,
  validateArchitecturePipeline,
  decisionConfidence,
};
