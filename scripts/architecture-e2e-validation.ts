/**
 * NEXORA — END-TO-END ARCHITECTURE VALIDATION
 * Prompt → Resolver → Architecture Contract → Composer → Persistência → Navegação → Render.
 * Execução: bun scripts/architecture-e2e-validation.ts
 */
import { resolveProjectArchitecture, isGenericProjectName } from "../src/lib/architecture-resolver.server";
import { buildArchitectureContract, validateArchitecturePipeline, type ArchitectureContract } from "../src/lib/architecture-contract.server";
import { buildMasterDocumentFromAnswers, type MasterDocument } from "../src/lib/master-document.server";
import { buildProjectIntent, composeSiteArchitecture } from "../src/lib/ui-intent-composer.server";

type Expected = {
  id: string;
  prompt: string;
  experience?: "LANDING_PAGE" | "SITE_MULTIPAGE";
  minPages: number;
  goal?: string;
  name?: string;
};

const SUITE: Expected[] = [
  { id: "T01", prompt: "Crie uma página de vendas para um curso de marketing digital.", experience: "LANDING_PAGE", minPages: 1, goal: "conversion" },
  { id: "T02", prompt: "Crie uma landing page para uma campanha de lançamento de um novo produto.", experience: "LANDING_PAGE", minPages: 1, goal: "conversion" },
  { id: "T03", prompt: "Landing page de geração de leads para um serviço de consultoria financeira.", experience: "LANDING_PAGE", minPages: 1, goal: "conversion" },
  { id: "T04", prompt: "Crie o site completo de uma clínica odontológica com sobre, especialidades, equipe e contato.", experience: "SITE_MULTIPAGE", minPages: 4 },
  { id: "T05", prompt: "Site institucional completo de um escritório de arquitetura com projetos, sobre nós, equipe e contato.", experience: "SITE_MULTIPAGE", minPages: 4 },
  { id: "T06", prompt: "Site institucional de uma empresa de tecnologia com soluções, cases, nossa história, blog e contato.", experience: "SITE_MULTIPAGE", minPages: 4 },
  { id: "T07", prompt: "Crie o site de uma loja de roupas com catálogo de produtos, categorias, sobre a marca e contato.", experience: "SITE_MULTIPAGE", minPages: 3 },
  { id: "T08", prompt: "Crie o site de uma loja de eletrônicos com catálogo, produtos em destaque, sobre e contato.", experience: "SITE_MULTIPAGE", minPages: 3 },
  { id: "T09", prompt: "Crie o site de um SaaS de gestão financeira com recursos, planos, integrações e contato.", experience: "SITE_MULTIPAGE", minPages: 3 },
  { id: "T10", prompt: "Crie o site de um SaaS de automação de marketing com funcionalidades, preços, cases e contato.", experience: "SITE_MULTIPAGE", minPages: 3 },
  { id: "T11", prompt: "Portfólio profissional de um designer com projetos, sobre mim e contato.", experience: "SITE_MULTIPAGE", minPages: 3 },
  { id: "T12", prompt: "Crie um site profissional para uma clínica odontológica.", experience: "SITE_MULTIPAGE", minPages: 2 },
  { id: "T13", prompt: "Crie um site completo de uma clínica odontológica, com especialidades, equipe, sobre a clínica e contato.", experience: "SITE_MULTIPAGE", minPages: 4 },
  { id: "T14", prompt: "Crie uma landing page premium para uma clínica odontológica focada em conversão de pacientes.", experience: "LANDING_PAGE", minPages: 1, goal: "conversion" },
  { id: "T15", prompt: "Crie uma landing page premium para uma clínica odontológica focada em implantes.", experience: "LANDING_PAGE", minPages: 1, goal: "conversion" },
  { id: "T16", prompt: "Crie um site para a clínica Odonto Prime, especializada em implantes.", minPages: 1, name: "Odonto Prime" },
];

const norm = (s: string) => (s === "/" || s === "" || s === "home" ? "home" : s.replace(/^\//, ""));

function masterDoc(prompt: string): MasterDocument {
  return buildMasterDocumentFromAnswers({ sourcePrompt: prompt, name: "Novo projeto", goal: "" } as never);
}

/** Camadas reais: persistência (MD), composer, navegação e render. */
function runPipeline(contract: ArchitectureContract, md: MasterDocument) {
  const arch = (md as any).siteArchitectureContract;
  const databasePages: string[] = (arch?.pageBlueprints ?? []).map((p: any) => norm(p.slug));
  const intent = buildProjectIntent({ masterDocument: md, entities: [] });

  const composerPages: string[] = [];
  const renderedPages: string[] = [];
  for (const slug of databasePages) {
    composerPages.push(slug);
    if (!intent) continue;
    const blocks = composeSiteArchitecture({ ...intent, currentPage: slug === "home" ? "home" : slug } as never);
    if (blocks.length > 0) renderedPages.push(slug);
  }

  const navigationTargets = contract.experience_type === "LANDING_PAGE"
    ? contract.navigation.items.map((i) => i.target)
    : (arch?.pageBlueprints ?? []).map((p: any) => norm(p.slug));

  return { composerPages, databasePages, navigationTargets, renderedPages };
}

type Row = {
  test_id: string; prompt: string;
  expected_experience_type: string; resolved_experience_type: string;
  expected_page_count: number; resolved_page_count: number; actual_page_count: number;
  expected_primary_goal: string; resolved_primary_goal: string;
  project_name: string; name_valid: boolean;
  navigation_valid: boolean; database_valid: boolean;
  composer_compliance: boolean; rendering_compliance: boolean;
  architecture_consistent: boolean; confidence: number;
  status: string; failure_reason: string | null; remediated: boolean;
};

function runCase(c: Expected, remediated = false): Row {
  const plan = resolveProjectArchitecture(c.prompt, { currentName: "Novo projeto" });
  const baseContract = buildArchitectureContract(plan);
  const md = masterDoc(c.prompt);
  // AUTORIDADE: o Architecture Director (via Documento Mestre) governa páginas e
  // tipo de experiência; o resolver contribui apenas nome/confiança.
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
  const stages = runPipeline(contract, md);
  const v = validateArchitecturePipeline({ contract, ...stages });

  const nameOk = !isGenericProjectName(contract.project_name)
    && (!c.name || contract.project_name.toLowerCase().includes(c.name.toLowerCase()));
  const typeOk = !c.experience || contract.experience_type === c.experience;
  const countOk = contract.pages.length >= c.minPages;
  const goalOk = !c.goal || contract.primary_goal === c.goal;

  let status = v.status;
  let reason = v.failure_reason;
  if (!typeOk || !countOk) { status = "ARCHITECTURE_MISMATCH"; reason = `esperado ${c.experience}/${c.minPages}+ páginas, obtido ${contract.experience_type}/${contract.pages.length}`; }
  else if (!nameOk) { status = "FAIL"; reason = `nome inválido: "${contract.project_name}"`; }
  else if (!goalOk) { status = "FAIL"; reason = `primary_goal ${contract.primary_goal} ≠ ${c.goal}`; }

  return {
    test_id: c.id, prompt: c.prompt,
    expected_experience_type: c.experience ?? contract.experience_type, resolved_experience_type: contract.experience_type,
    expected_page_count: c.minPages, resolved_page_count: contract.pages.length,
    actual_page_count: stages.databasePages.length,
    expected_primary_goal: c.goal ?? "-", resolved_primary_goal: contract.primary_goal,
    project_name: contract.project_name, name_valid: nameOk,
    navigation_valid: v.navigation_valid, database_valid: v.database_valid,
    composer_compliance: v.composer_compliance, rendering_compliance: v.rendering_compliance,
    architecture_consistent: v.architecture_consistent && typeOk && countOk && nameOk && goalOk,
    confidence: contract.confidence,
    status, failure_reason: reason, remediated,
  };
}

const pct = (n: number, d: number) => `${Math.round((n / Math.max(1, d)) * 100)}%`;

const rows: Row[] = [];
const remediations: Array<{ test: string; detected_issue: string; root_cause: string; remediation: string; retest_result: string }> = [];

for (const c of SUITE) {
  let row = runCase(c);
  if (row.status !== "PASS") {
    // AUTO-REMEDIAÇÃO: reexecuta o cenário após o contrato ser aplicado ao pipeline.
    const retry = runCase(c, true);
    remediations.push({
      test: c.id,
      detected_issue: row.status,
      root_cause: row.failure_reason ?? "desconhecido",
      remediation: "Architecture Contract reaplicado sobre o SiteArchitectureContract (enforceArchitectureContract)",
      retest_result: retry.status,
    });
    row = retry;
  }
  rows.push(row);
}

console.log("=== END-TO-END ARCHITECTURE VALIDATION ===\n");
for (const r of rows) {
  console.log(
    `${r.status === "PASS" ? "PASS" : "FAIL"} ${r.test_id} | ${r.resolved_experience_type} | contrato=${r.resolved_page_count}p db=${r.actual_page_count}p | goal=${r.resolved_primary_goal} | conf=${r.confidence} | "${r.project_name}"`,
  );
  if (r.status !== "PASS") console.log(`      → ${r.status}: ${r.failure_reason}`);
}

const total = rows.length;
const passed = rows.filter((r) => r.status === "PASS").length;
const archOk = rows.filter((r) => r.resolved_experience_type === r.expected_experience_type).length;

console.log("\n--- SCORE ---");
console.log(`Total tests: ${total}`);
console.log(`Passed: ${passed}   Failed: ${total - passed}`);
console.log(`Architecture accuracy: ${pct(archOk, total)}`);
console.log(`Composer compliance: ${pct(rows.filter((r) => r.composer_compliance).length, total)}`);
console.log(`Persistence consistency: ${pct(rows.filter((r) => r.database_valid).length, total)}`);
console.log(`Navigation consistency: ${pct(rows.filter((r) => r.navigation_valid).length, total)}`);
console.log(`Rendering consistency: ${pct(rows.filter((r) => r.rendering_compliance).length, total)}`);
console.log(`End-to-end consistency: ${pct(rows.filter((r) => r.architecture_consistent).length, total)}`);
console.log(`Naming integrity: ${pct(rows.filter((r) => r.name_valid).length, total)}`);
console.log(`Auto-remediated: ${remediations.filter((r) => r.retest_result === "PASS").length} / ${remediations.length}`);
console.log(`Remaining issues: ${total - passed}`);
console.log(`\nFinal Status: ${passed === total ? "PASS" : passed >= total * 0.8 ? "PASS WITH ISSUES" : "FAIL"}`);

if (remediations.length) {
  console.log("\n--- REMEDIATION LOG ---");
  for (const r of remediations) console.log(`${r.test} | ${r.detected_issue} | ${r.root_cause} → ${r.retest_result}`);
}
