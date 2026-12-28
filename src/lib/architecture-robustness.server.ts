/**
 * NEXORA — ADVERSARIAL ARCHITECTURE ROBUSTNESS + PERMANENT REGRESSION GUARD
 *
 * Camada exclusivamente arquitetural: NÃO altera Design Directive,
 * Section Layout Engine, composição visual, imagens ou auditorias de design.
 *
 * Fonte de verdade continua sendo o ArchitectureContract; aqui apenas
 * observamos, comparamos com snapshots e detectamos regressões.
 */
import { resolveProjectArchitecture, isGenericProjectName } from "./architecture-resolver.server";
import {
  buildArchitectureContract,
  enforceArchitectureContract,
  validateArchitecturePipeline,
  type ArchitectureContract,
  type StageValidation,
} from "./architecture-contract.server";
import { buildMasterDocumentFromAnswers, type MasterDocument } from "./master-document.server";
import { buildProjectIntent, composeSiteArchitecture } from "./ui-intent-composer.server";

export type ArchitectureSnapshot = {
  experience_type: string;
  primary_goal: string;
  page_count: number;
  routes: string[];
};

export type SnapshotComparison = {
  status: "IDENTICAL" | "EXPECTED_CHANGE" | "REGRESSION";
  previous_result: ArchitectureSnapshot | null;
  current_result: ArchitectureSnapshot;
  changed_component: string | null;
  failure_type: string | null;
};

export type PipelineStages = {
  composerPages: string[];
  databasePages: string[];
  navigationTargets: string[];
  renderedPages: string[];
};

export type RobustnessEvent = {
  scenario: string;
  architecture_decision: string;
  resolver_confidence: number;
  architecture_failure: boolean;
  composer_mismatch: boolean;
  navigation_mismatch: boolean;
  render_mismatch: boolean;
  auto_remediation: boolean;
  regression: boolean;
};

export const normalizeRoute = (slug: string) => {
  const s = String(slug || "").replace(/^\//, "").trim();
  return s === "" || s === "home" ? "/" : `/${s}`;
};

/** Snapshot estrutural determinístico de um cenário aprovado. */
export function architectureSnapshot(contract: ArchitectureContract): ArchitectureSnapshot {
  return {
    experience_type: contract.experience_type,
    primary_goal: contract.primary_goal,
    page_count: contract.pages.length,
    routes: contract.pages.map((p) => normalizeRoute(p.slug)),
  };
}

/**
 * Comparação snapshot anterior × atual.
 * Só é EXPECTED_CHANGE quando o novo resultado continua satisfazendo a
 * expectativa declarada do cenário; caso contrário é REGRESSION.
 */
export function compareSnapshots(
  previous: ArchitectureSnapshot | null,
  current: ArchitectureSnapshot,
  expectationSatisfied: boolean,
  changedComponent = "ArchitectureResolver",
): SnapshotComparison {
  if (!previous) {
    return {
      status: expectationSatisfied ? "IDENTICAL" : "REGRESSION",
      previous_result: null,
      current_result: current,
      changed_component: expectationSatisfied ? null : changedComponent,
      failure_type: expectationSatisfied ? null : "NEW_SCENARIO_FAILED_EXPECTATION",
    };
  }

  const same =
    previous.experience_type === current.experience_type &&
    previous.primary_goal === current.primary_goal &&
    previous.page_count === current.page_count &&
    previous.routes.join("|") === current.routes.join("|");

  if (same) {
    return { status: "IDENTICAL", previous_result: previous, current_result: current, changed_component: null, failure_type: null };
  }

  const failure_type =
    previous.experience_type !== current.experience_type ? "EXPERIENCE_TYPE_DRIFT"
      : previous.page_count !== current.page_count ? "PAGE_COUNT_DRIFT"
        : previous.primary_goal !== current.primary_goal ? "PRIMARY_GOAL_DRIFT"
          : "ROUTE_DRIFT";

  return {
    status: expectationSatisfied ? "EXPECTED_CHANGE" : "REGRESSION",
    previous_result: previous,
    current_result: current,
    changed_component: changedComponent,
    failure_type: expectationSatisfied ? null : failure_type,
  };
}

/** Executa Composer → Persistência → Navegação → Render sobre o contrato. */
export function runArchitecturePipeline(contract: ArchitectureContract, md: MasterDocument): PipelineStages {
  const arch = (md as any).siteArchitectureContract;
  const databasePages: string[] = (arch?.pageBlueprints ?? []).map((p: any) => normalizeRoute(p.slug));
  const intent = buildProjectIntent({ masterDocument: md, entities: [] });

  const composerPages: string[] = [];
  const renderedPages: string[] = [];
  for (const route of databasePages) {
    composerPages.push(route);
    if (!intent) continue;
    const page = route === "/" ? "home" : route.slice(1);
    const blocks = composeSiteArchitecture({ ...intent, currentPage: page } as never);
    if (blocks.length > 0) renderedPages.push(route);
  }

  const navigationTargets = contract.experience_type === "LANDING_PAGE"
    ? contract.navigation.items.map((i) => i.target)
    : databasePages;

  return { composerPages, databasePages, navigationTargets, renderedPages };
}

export type ScenarioRun = {
  contract: ArchitectureContract;
  stages: PipelineStages;
  validation: StageValidation;
  snapshot: ArchitectureSnapshot;
  name_valid: boolean;
  template_violations: string[];
};

/** Executa o cenário completo: Prompt → Resolver → Contrato → MD → Pipeline. */
export function runArchitectureScenario(prompt: string, currentName = "Novo projeto"): ScenarioRun {
  const plan = resolveProjectArchitecture(prompt, { currentName });
  const baseContract = buildArchitectureContract(plan);
  const md = buildMasterDocumentFromAnswers({ sourcePrompt: prompt, name: currentName, goal: "" } as never);

  // AUTORIDADE: Architecture Director (via Documento Mestre). O resolver contribui
  // apenas nome/objetivo/confiança — não decide mais páginas nem tipo de experiência.
  const mdArch: any = (md as any)?.siteArchitectureContract;
  const director = mdArch?.architectureDirector;
  const contract: ArchitectureContract = director
    ? {
        ...baseContract,
        experience_type: director.experienceType,
        navigation: {
          mode: ((mdArch.pageBlueprints ?? []).length > 1 ? "routes" : "anchors") as "routes" | "anchors",
          items: (mdArch.pageBlueprints ?? []).map((p: any) => ({
            label: p.name,
            target: p.slug === "home" ? "/" : `/${p.slug}`,
          })),
        },
        pages: (mdArch.pageBlueprints ?? []).map((p: any, i: number) => ({
          page_id: `P${i + 1}`,
          name: p.name,
          slug: p.slug,
          purpose: p.primaryGoal === "informação" ? "information" : "conversion",
          primary_goal: p.primaryGoal,
          navigation_label: p.name,
          justification: p.purpose,
        })),
      }
    : baseContract;
  const stages = runArchitecturePipeline(contract, md);
  const validation = validateArchitecturePipeline({ contract, ...stages });

  const contractRoutes = new Set(contract.pages.map((p) => normalizeRoute(p.slug)));
  const template_violations = stages.databasePages.filter((r) => !contractRoutes.has(r));

  return {
    contract,
    stages,
    validation,
    snapshot: architectureSnapshot(contract),
    name_valid: !isGenericProjectName(contract.project_name),
    template_violations,
  };
}

/**
 * Non-regression do Composer: nenhum template de nicho pode inserir páginas
 * fora do ArchitectureContract. Retorna as páginas removidas pela soberania.
 */
export function assertTemplateSovereignty(
  contract: ArchitectureContract,
  md: MasterDocument,
  injectedTemplatePages: string[],
): { removed: string[]; survived: string[] } {
  const arch = (md as any).siteArchitectureContract;
  const polluted = {
    ...arch,
    pageBlueprints: [
      ...(arch?.pageBlueprints ?? []),
      ...injectedTemplatePages.map((slug, i) => ({
        id: `TPL-${i}`, slug, name: slug, purpose: "content", pageType: "content",
        priority: 900 + i, sections: [], navigationRole: "secondary",
        primaryGoal: "content", requirements: [],
      })),
    ],
  };
  const { arch: enforced } = enforceArchitectureContract(contract, polluted as never);
  const surviving = new Set(enforced.pageBlueprints.map((p: any) => normalizeRoute(p.slug)));
  const survived = injectedTemplatePages.map(normalizeRoute).filter((s) => surviving.has(s));
  const removed = injectedTemplatePages.map(normalizeRoute).filter((s) => !surviving.has(s));
  return { removed, survived };
}

/** Dados prontos para o futuro SaaS Health Dashboard (sem segunda fonte de verdade). */
export function toRobustnessEvent(scenario: string, run: ScenarioRun, regression: boolean, remediated: boolean): RobustnessEvent {
  return {
    scenario,
    architecture_decision: run.contract.experience_type,
    resolver_confidence: run.contract.confidence,
    architecture_failure: !run.validation.architecture_consistent,
    composer_mismatch: !run.validation.composer_compliance,
    navigation_mismatch: !run.validation.navigation_valid,
    render_mismatch: !run.validation.rendering_compliance,
    auto_remediation: remediated,
    regression,
  };
}

export const ArchitectureRobustness = {
  architectureSnapshot,
  compareSnapshots,
  runArchitectureScenario,
  runArchitecturePipeline,
  assertTemplateSovereignty,
  toRobustnessEvent,
};
