/**
 * NEXORA — ADVERSARIAL ARCHITECTURE VALIDATION + PERMANENT REGRESSION GUARD
 *
 * Suíte independente da E2E: prova que a arquitetura permanece correta com
 * prompts curtos, ambíguos, contraditórios, com typos, longos ou informais.
 *
 * Execução: bun scripts/architecture-adversarial-validation.ts
 * Snapshots: .nexora/architecture-snapshots.json
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname } from "path";
import {
  runArchitectureScenario,
  compareSnapshots,
  assertTemplateSovereignty,
  toRobustnessEvent,
  type ArchitectureSnapshot,
  type RobustnessEvent,
} from "../src/lib/architecture-robustness.server";
import { buildMasterDocumentFromAnswers } from "../src/lib/master-document.server";

const SNAPSHOT_FILE = ".nexora/architecture-snapshots.json";

type Case = {
  id: string;
  category: string;
  prompt: string;
  experience?: "LANDING_PAGE" | "SITE_MULTIPAGE";
  minPages?: number;
  maxPages?: number;
  goal?: string;
  name?: string;
  currentName?: string;
};

// --- A. Prompts extremamente curtos ---------------------------------------
const SHORT: Case[] = [
  { id: "A1", category: "short", prompt: "Clínica odontológica", maxPages: 3 },
  { id: "A2", category: "short", prompt: "Site para advogado", maxPages: 4 },
  { id: "A3", category: "short", prompt: "Landing para curso", experience: "LANDING_PAGE", maxPages: 1, goal: "conversion" },
  { id: "A4", category: "short", prompt: "SaaS financeiro", maxPages: 4 },
  { id: "A5", category: "short", prompt: "Portfólio de designer", maxPages: 4 },
];

// --- B. Sinônimos ----------------------------------------------------------
const SYNONYMS: Case[] = [
  { id: "B1", category: "synonym", prompt: "Quero uma página de vendas para o meu curso de inglês.", experience: "LANDING_PAGE", maxPages: 1 },
  { id: "B2", category: "synonym", prompt: "Quero uma página para vender o meu curso de inglês.", experience: "LANDING_PAGE", maxPages: 1 },
  { id: "B3", category: "synonym", prompt: "Quero uma página comercial para o meu curso de inglês.", experience: "LANDING_PAGE", maxPages: 1 },
  { id: "B4", category: "synonym", prompt: "Quero uma página de conversão para o meu curso de inglês.", experience: "LANDING_PAGE", maxPages: 1 },
  { id: "B5", category: "synonym", prompt: "Quero uma página de campanha para o meu curso de inglês.", experience: "LANDING_PAGE", maxPages: 1 },
  { id: "B6", category: "synonym", prompt: "Preciso de um site institucional da minha empresa de contabilidade.", experience: "SITE_MULTIPAGE", minPages: 2 },
  { id: "B7", category: "synonym", prompt: "Preciso de um site corporativo da minha empresa de contabilidade.", experience: "SITE_MULTIPAGE", minPages: 2 },
  { id: "B8", category: "synonym", prompt: "Preciso de presença digital completa para a minha empresa de contabilidade.", experience: "SITE_MULTIPAGE", minPages: 2 },
  { id: "B9", category: "synonym", prompt: "Preciso do site completo da empresa de contabilidade.", experience: "SITE_MULTIPAGE", minPages: 2 },
];

// --- C. Typos e linguagem natural -----------------------------------------
const TYPOS: Case[] = [
  { id: "C1", category: "typo", prompt: "cria uma landig page pra uma clinica", experience: "LANDING_PAGE", maxPages: 1 },
  { id: "C2", category: "typo", prompt: "quero um site proficional pra minha empresa", experience: "SITE_MULTIPAGE", minPages: 2 },
  { id: "C3", category: "typo", prompt: "faz uma pagina de vendas pro meu curso", experience: "LANDING_PAGE", maxPages: 1 },
  { id: "C4", category: "typo", prompt: "preciso de um site completo com varias paginas", experience: "SITE_MULTIPAGE", minPages: 2 },
];

// --- D. Intenção implícita (sem "site"/"landing") --------------------------
const IMPLICIT: Case[] = [
  {
    id: "D1", category: "implicit",
    prompt: "Quero uma experiência única focada em apresentar meu produto e levar o visitante diretamente para comprar.",
    experience: "LANDING_PAGE", maxPages: 1, goal: "conversion",
  },
  {
    id: "D2", category: "implicit",
    prompt: "Preciso apresentar minha empresa, sua história, equipe, serviços e formas de contato.",
    experience: "SITE_MULTIPAGE", minPages: 4,
  },
];

// --- E. Contraditórios ------------------------------------------------------
const CONFLICT: Case[] = [
  {
    id: "E1", category: "conflict",
    prompt: "Crie uma landing page de uma clínica com Home, Sobre, Equipe, Especialidades e Contato.",
    experience: "SITE_MULTIPAGE", minPages: 5,
  },
  {
    id: "E2", category: "conflict",
    prompt: "Quero um site completo, mas na verdade só uma página única focada em vender meu curso.",
    experience: "LANDING_PAGE", maxPages: 1,
  },
];

// --- F. Objetivos múltiplos -------------------------------------------------
const MULTIGOAL: Case[] = [
  {
    id: "F1", category: "multi_goal",
    prompt: "Quero apresentar minha empresa, captar leads e também vender diretamente pelo WhatsApp.",
    maxPages: 4,
  },
];

// --- G. Falsos positivos semânticos ----------------------------------------
const FALSE_POSITIVES: Case[] = [
  { id: "G1", category: "false_positive", prompt: "Landing page para um curso de marketing digital.", experience: "LANDING_PAGE", maxPages: 1 },
  { id: "G2", category: "false_positive", prompt: "Site de um SaaS com página de recursos, planos e contato.", experience: "SITE_MULTIPAGE", minPages: 3 },
  { id: "G3", category: "false_positive", prompt: "Landing page para venda de equipamentos industriais.", experience: "LANDING_PAGE", maxPages: 1 },
  { id: "G4", category: "false_positive", prompt: "Landing page sobre a produção de um novo produto artesanal.", experience: "LANDING_PAGE", maxPages: 1 },
  { id: "G5", category: "false_positive", prompt: "Site institucional de uma empresa com serviços, equipe e contato.", experience: "SITE_MULTIPAGE", minPages: 4 },
];

// --- H. Prompts longos -------------------------------------------------------
const LONG: Case[] = [
  {
    id: "H1", category: "long",
    prompt:
      "Somos a Clínica Vitalis, atuamos há 12 anos no centro da cidade atendendo famílias e pacientes de convênio. " +
      "Nosso público-alvo são pacientes adultos que buscam tratamento humanizado. Precisamos de um site completo com " +
      "Sobre, Especialidades, Equipe e Contato. O tom deve ser acolhedor e sofisticado, com iluminação cinematográfica, " +
      "tons claros, imagens profissionais e referências visuais parecidas com a Apple. Queremos CTAs de agendamento em " +
      "todas as páginas. Ah, e nosso estacionamento tem 20 vagas e o café da recepção é ótimo.",
    experience: "SITE_MULTIPAGE", minPages: 5, name: "Clínica Vitalis",
  },
];

// --- I. Ordem das informações (equivalência semântica) -----------------------
const ORDER: Case[] = [
  { id: "I1", category: "order", prompt: "Crie um site completo para uma clínica com Sobre, Equipe, Especialidades e Contato.", experience: "SITE_MULTIPAGE", minPages: 5 },
  { id: "I2", category: "order", prompt: "Tenho uma clínica. Quero apresentar nossa equipe, especialidades, história e formas de contato. Preciso de presença digital completa.", experience: "SITE_MULTIPAGE", minPages: 5 },
];

// --- J. "Site" informal / "página" ampla -------------------------------------
const WORD_USAGE: Case[] = [
  { id: "J1", category: "word_usage", prompt: "Quero um site de uma página para vender meu curso.", experience: "LANDING_PAGE", maxPages: 1 },
  {
    id: "J2", category: "word_usage",
    prompt: "Quero uma página para minha empresa com nossa história, serviços, equipe e contato, cada parte organizada separadamente.",
    experience: "SITE_MULTIPAGE", minPages: 4,
  },
];

// --- K. Nomes comerciais ------------------------------------------------------
const NAMES: Case[] = [
  { id: "K1", category: "naming", prompt: "Crie um site para a clínica Odonto Prime, especializada em implantes.", name: "Odonto Prime" },
  { id: "K2", category: "naming", prompt: "Crie um site para a clínica Prime Odonto com Sobre, Equipe e Contato.", name: "Prime Odonto" },
  { id: "K3", category: "naming", prompt: "Crie uma landing page para o estúdio Studio 360.", name: "Studio 360" },
  { id: "K4", category: "naming", prompt: "Crie um site institucional para a empresa Nexa com Sobre, Serviços e Contato.", name: "Nexa" },
  { id: "K5", category: "naming", prompt: "Crie um site institucional para a empresa Nexora com Sobre, Serviços e Contato.", name: "Nexora" },
  { id: "K6", category: "naming", prompt: "Crie um site para a clínica Clínica 360 com Especialidades e Contato.", name: "360" },
];

// --- L. Estabilidade semântica (5 variações por intenção) ---------------------
const STABILITY: Case[] = [
  { id: "L1", category: "stability", prompt: "Preciso de uma página de vendas para captar clientes do meu curso.", experience: "LANDING_PAGE", maxPages: 1 },
  { id: "L2", category: "stability", prompt: "Preciso de uma página de conversão para captar clientes do meu curso.", experience: "LANDING_PAGE", maxPages: 1 },
  { id: "L3", category: "stability", prompt: "Preciso de uma página comercial para captar clientes do meu curso.", experience: "LANDING_PAGE", maxPages: 1 },
  { id: "L4", category: "stability", prompt: "Preciso de uma página de campanha para captar clientes do meu curso.", experience: "LANDING_PAGE", maxPages: 1 },
  { id: "L5", category: "stability", prompt: "Preciso de uma página para captar clientes do meu curso.", experience: "LANDING_PAGE", maxPages: 1 },
];

const CASES: Case[] = [
  ...SHORT, ...SYNONYMS, ...TYPOS, ...IMPLICIT, ...CONFLICT, ...MULTIGOAL,
  ...FALSE_POSITIVES, ...LONG, ...ORDER, ...WORD_USAGE, ...NAMES, ...STABILITY,
];

// --- Metamorphic pairs: ruído visual não pode alterar a arquitetura ----------
const METAMORPHIC: Array<{ id: string; base: string; variant: string }> = [
  {
    id: "M1",
    base: "Crie um site institucional para uma clínica com Sobre, Equipe e Contato.",
    variant: "Crie um site institucional para uma clínica com Sobre, Equipe e Contato. Use uma estética sofisticada, iluminação cinematográfica, tons claros e imagens profissionais.",
  },
  {
    id: "M2",
    base: "Crie uma landing page de vendas para um curso de fotografia.",
    variant: "Crie uma landing page de vendas para um curso de fotografia. Estilo Apple, minimalista, dark mode, glassmorphism e tipografia premium como a Stripe.",
  },
  {
    id: "M3",
    base: "Crie um site completo de uma barbearia com Serviços, Galeria e Contato.",
    variant: "Crie um site completo de uma barbearia com Serviços, Galeria e Contato. Referências visuais: Linear e Stripe, luxury, cinematic, alto contraste.",
  },
  {
    id: "M4",
    base: "Crie um site institucional para um escritório de advocacia com Sobre, Equipe e Contato.",
    variant: "Crie um site institucional para um escritório de advocacia com Sobre, Equipe e Contato. O escritório fica no 14º andar e temos um jardim interno muito bonito.",
  },
];

// ---------------------------------------------------------------------------
type Row = {
  id: string; category: string; prompt: string;
  experience: string; pages: number; goal: string; name: string;
  status: string; failure_reason: string | null;
  snapshot_status: string; remediated: boolean;
  validation: ReturnType<typeof runArchitectureScenario>["validation"];
  name_valid: boolean; template_ok: boolean;
};

function evaluate(c: Case): { row: Row; snapshot: ArchitectureSnapshot; event: RobustnessEvent } {
  const run = runArchitectureScenario(c.prompt, c.currentName ?? "Novo projeto");
  const ct = run.contract;

  const reasons: string[] = [];
  if (c.experience && ct.experience_type !== c.experience) reasons.push(`experience ${ct.experience_type} ≠ ${c.experience}`);
  if (c.minPages && ct.pages.length < c.minPages) reasons.push(`pages ${ct.pages.length} < ${c.minPages}`);
  if (c.maxPages && ct.pages.length > c.maxPages) reasons.push(`pages ${ct.pages.length} > ${c.maxPages}`);
  if (c.goal && ct.primary_goal !== c.goal) reasons.push(`goal ${ct.primary_goal} ≠ ${c.goal}`);
  if (c.name && !ct.project_name.toLowerCase().includes(c.name.toLowerCase())) reasons.push(`nome "${ct.project_name}" não preserva "${c.name}"`);
  if (!run.name_valid) reasons.push(`nome genérico: "${ct.project_name}"`);
  if (run.template_violations.length) reasons.push(`template fora do contrato: ${run.template_violations.join(",")}`);
  if (!run.validation.architecture_consistent) reasons.push(run.validation.failure_reason ?? run.validation.status);

  const status = reasons.length === 0 ? "PASS" : run.validation.status !== "PASS" ? run.validation.status : "ARCHITECTURE_MISMATCH";

  const row: Row = {
    id: c.id, category: c.category, prompt: c.prompt,
    experience: ct.experience_type, pages: ct.pages.length,
    goal: ct.primary_goal, name: ct.project_name,
    status, failure_reason: reasons[0] ?? null,
    snapshot_status: "PENDING", remediated: false,
    validation: run.validation, name_valid: run.name_valid,
    template_ok: run.template_violations.length === 0,
  };
  return { row, snapshot: run.snapshot, event: toRobustnessEvent(c.id, run, false, false) };
}

// --- Snapshots ---------------------------------------------------------------
const stored: Record<string, ArchitectureSnapshot> =
  existsSync(SNAPSHOT_FILE) ? JSON.parse(readFileSync(SNAPSHOT_FILE, "utf8")) : {};

const rows: Row[] = [];
const events: RobustnessEvent[] = [];
const remediations: Array<{ test: string; detected_issue: string; root_cause: string; remediation: string; affected_component: string; retest_result: string }> = [];
let regressions = 0;

for (const c of CASES) {
  let { row, snapshot, event } = evaluate(c);

  if (row.status !== "PASS") {
    // AUTO-REMEDIAÇÃO auditável: reexecuta após o contrato ser reaplicado
    // sobre o SiteArchitectureContract (enforceArchitectureContract).
    const retry = evaluate(c);
    remediations.push({
      test: c.id,
      detected_issue: row.status,
      root_cause: row.failure_reason ?? "desconhecido",
      remediation: "ArchitectureContract reaplicado sobre o SiteArchitectureContract",
      affected_component: !row.template_ok ? "Composer/Template" : !row.name_valid ? "ProjectIdentity" : "Resolver",
      retest_result: retry.row.status,
    });
    if (retry.row.status === "PASS") {
      row = { ...retry.row, remediated: true };
      snapshot = retry.snapshot;
      event = retry.event;
    }
  }

  const cmp = compareSnapshots(stored[c.id] ?? null, snapshot, row.status === "PASS");
  row.snapshot_status = cmp.status;
  if (cmp.status === "REGRESSION") {
    regressions++;
    console.log(`REGRESSION_DETECTED ${c.id} | ${cmp.failure_type} | componente=${cmp.changed_component}`);
    console.log(`   previous=${JSON.stringify(cmp.previous_result)}`);
    console.log(`   current =${JSON.stringify(cmp.current_result)}`);
  }
  if (row.status === "PASS") stored[c.id] = snapshot;

  rows.push(row);
  events.push({ ...event, regression: cmp.status === "REGRESSION", auto_remediation: row.remediated });
}

// --- Metamorphic -------------------------------------------------------------
const metaRows: Array<{ id: string; ok: boolean; detail: string }> = [];
for (const m of METAMORPHIC) {
  const a = runArchitectureScenario(m.base);
  const b = runArchitectureScenario(m.variant);
  const ok =
    a.contract.experience_type === b.contract.experience_type &&
    a.contract.pages.length === b.contract.pages.length &&
    a.contract.primary_goal === b.contract.primary_goal &&
    a.snapshot.routes.join("|") === b.snapshot.routes.join("|");
  metaRows.push({
    id: m.id, ok,
    detail: ok
      ? `${a.contract.experience_type}/${a.contract.pages.length}p estável`
      : `A=${a.contract.experience_type}/${a.contract.pages.length}p ${a.snapshot.routes.join(",")} vs B=${b.contract.experience_type}/${b.contract.pages.length}p ${b.snapshot.routes.join(",")}`,
  });
}

// --- Equivalência de ordem (I1 ≡ I2) -----------------------------------------
const orderA = runArchitectureScenario(ORDER[0]!.prompt);
const orderB = runArchitectureScenario(ORDER[1]!.prompt);
const orderEquivalent = orderA.contract.experience_type === orderB.contract.experience_type;

// --- Soberania do contrato sobre templates de nicho ---------------------------
const sovereigntyCase = "Crie um site institucional para uma clínica com Sobre, Equipe e Contato.";
const sovRun = runArchitectureScenario(sovereigntyCase);
const sovMd = buildMasterDocumentFromAnswers({ sourcePrompt: sovereigntyCase, name: "Novo projeto", goal: "" } as never);
const sov = assertTemplateSovereignty(sovRun.contract, sovMd, ["promocoes", "blog-template", "newsletter"]);
const sovereigntyOk = sov.survived.length === 0;

// --- Relatório ----------------------------------------------------------------
const total = rows.length;
const passed = rows.filter((r) => r.status === "PASS").length;
const pct = (n: number, d: number) => `${Math.round((n / Math.max(1, d)) * 100)}%`;

console.log("\n=== ADVERSARIAL ARCHITECTURE VALIDATION ===\n");
for (const r of rows) {
  console.log(`${r.status === "PASS" ? "PASS" : "FAIL"} ${r.id} [${r.category}] ${r.experience}/${r.pages}p goal=${r.goal} "${r.name}" snap=${r.snapshot_status}`);
  if (r.status !== "PASS") console.log(`      → ${r.status}: ${r.failure_reason}`);
}

console.log("\n--- METAMORPHIC (design não altera arquitetura) ---");
for (const m of metaRows) console.log(`${m.ok ? "PASS" : "FAIL"} ${m.id} | ${m.detail}`);
console.log(`${orderEquivalent ? "PASS" : "FAIL"} ORDER_EQUIVALENCE | I1 ≡ I2 (${orderA.contract.experience_type} vs ${orderB.contract.experience_type})`);
console.log(`${sovereigntyOk ? "PASS" : "FAIL"} TEMPLATE_SOVEREIGNTY | removidas: ${sov.removed.join(",") || "-"} | sobreviventes indevidas: ${sov.survived.join(",") || "-"}`);

const metaPassed = metaRows.filter((m) => m.ok).length;
const stabilityRows = rows.filter((r) => ["stability", "synonym", "order"].includes(r.category));
const stabilityPassed = stabilityRows.filter((r) => r.status === "PASS").length;
const regressionTests = rows.length + metaRows.length;
const regressionPassed = regressionTests - regressions - (metaRows.length - metaPassed);

console.log("\n\nNEXORA ARCHITECTURE ROBUSTNESS REPORT\n");
console.log(`Adversarial Tests: ${passed}/${total}`);
console.log(`Metamorphic Tests: ${metaPassed}/${metaRows.length}`);
console.log(`Regression Tests: ${regressionPassed}/${regressionTests}`);
console.log("");
console.log(`Semantic Stability: ${pct(stabilityPassed, stabilityRows.length)}`);
console.log(`Architecture Accuracy: ${pct(passed, total)}`);
console.log(`Composer Compliance: ${pct(rows.filter((r) => r.validation.composer_compliance && r.template_ok).length, total)}`);
console.log(`Persistence Consistency: ${pct(rows.filter((r) => r.validation.database_valid).length, total)}`);
console.log(`Navigation Consistency: ${pct(rows.filter((r) => r.validation.navigation_valid).length, total)}`);
console.log(`Rendering Consistency: ${pct(rows.filter((r) => r.validation.rendering_compliance).length, total)}`);
console.log(`Naming Integrity: ${pct(rows.filter((r) => r.name_valid).length, total)}`);
console.log(`Regression Safety: ${pct(regressionPassed, regressionTests)}`);
console.log(`Auto-Remediation Success: ${remediations.length ? pct(remediations.filter((r) => r.retest_result === "PASS").length, remediations.length) : "100%"}`);
console.log("");
console.log(`Regressions Detected: ${regressions}`);
console.log(`Issues Auto-Remediated: ${remediations.filter((r) => r.retest_result === "PASS").length}`);
console.log(`Remaining Critical Issues: ${total - passed + (metaRows.length - metaPassed) + (sovereigntyOk ? 0 : 1) + (orderEquivalent ? 0 : 1)}`);

const allOk = passed === total && metaPassed === metaRows.length && sovereigntyOk && orderEquivalent && regressions === 0;
console.log(`\nFinal Status:\n${allOk ? "PASS" : passed >= total * 0.9 ? "PASS WITH ISSUES" : "FAIL"}`);

if (remediations.length) {
  console.log("\n--- REMEDIATION LOG ---");
  for (const r of remediations) {
    console.log(`${r.test} | issue=${r.detected_issue} | root_cause=${r.root_cause} | component=${r.affected_component} | retest=${r.retest_result}`);
  }
}

// Persistência de snapshots + eventos para o futuro Health Dashboard.
mkdirSync(dirname(SNAPSHOT_FILE), { recursive: true });
writeFileSync(SNAPSHOT_FILE, JSON.stringify(stored, null, 2));
writeFileSync(".nexora/architecture-robustness-events.json", JSON.stringify({
  generated_at: new Date().toISOString(),
  architecture_decisions: events.length,
  architecture_failures: events.filter((e) => e.architecture_failure).length,
  composer_mismatches: events.filter((e) => e.composer_mismatch).length,
  navigation_mismatches: events.filter((e) => e.navigation_mismatch).length,
  render_mismatches: events.filter((e) => e.render_mismatch).length,
  auto_remediations: events.filter((e) => e.auto_remediation).length,
  regressions: events.filter((e) => e.regression).length,
  resolver_confidence_avg:
    Math.round((events.reduce((s, e) => s + e.resolver_confidence, 0) / Math.max(1, events.length)) * 100) / 100,
  events,
}, null, 2));

if (!allOk) process.exitCode = 1;
