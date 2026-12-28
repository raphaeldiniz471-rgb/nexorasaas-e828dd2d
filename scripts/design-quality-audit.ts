/**
 * NEXORA V3.0 — DESIGN QUALITY AUDIT RUNNER
 *
 * Executa a matriz de testes (12 websiteTypes × Home + 2 páginas internas +
 * variações de estilo), calcula DESIGN QUALITY SCORE, PREMIUM PERCEPTION e
 * AI-GENERATED LOOK, mede diferenciação e detecta regressão visual.
 *
 * Execução: bun scripts/design-quality-audit.ts
 */
import fs from "fs";
import { extractRequirements, buildSiteArchitecture } from "../src/lib/requirement-extraction.server";
import { composeSiteArchitecture, type ProjectIntent } from "../src/lib/ui-intent-composer.server";
import { buildDesignDirective } from "../src/lib/design-directive.server";
import { planSectionVisuals } from "../src/lib/section-layout-engine.server";
import { auditDesignQuality, signatureSimilarity, type DesignAuditResult } from "../src/lib/design-quality-audit.server";

const OUT = "/tmp/design-audit";
const BASELINE = `${OUT}/baseline.json`;

type Case = { id: string; label: string; prompt: string; niche: string; pages?: number };

const CASES: Case[] = [
  { id: "T01", label: "institutional", prompt: "Crie um site institucional completo para uma consultoria com Home, Sobre, Serviços, Equipe e Contato.", niche: "consultoria" },
  { id: "T02", label: "corporate", prompt: "Crie um site corporativo para um grupo industrial com Home, Sobre, Áreas de atuação, Governança e Contato.", niche: "corporativo" },
  { id: "T03", label: "restaurant", prompt: "Crie um site de restaurante com Home, Cardápio, Reservas, Sobre e Localização.", niche: "restaurante" },
  { id: "T04", label: "portfolio", prompt: "Crie um portfólio de arquitetura com projetos, Sobre e Contato.", niche: "arquitetura" },
  { id: "T05", label: "catalog", prompt: "Crie um site com catálogo de produtos, vitrine e Contato.", niche: "ecommerce" },
  { id: "T06", label: "ecommerce", prompt: "Crie uma loja online com produtos, categorias, checkout e Contato.", niche: "ecommerce" },
  { id: "T07", label: "blog", prompt: "Crie um site de blog editorial com artigos, categorias e Sobre.", niche: "conteudo" },
  { id: "T08", label: "services", prompt: "Crie um site de serviços para uma clínica com Home, Serviços, Sobre e Contato.", niche: "clinica" },
  { id: "T09", label: "saas", prompt: "Crie um site de SaaS com produto, recursos, preços, integrações e login.", niche: "saas" },
  { id: "T10", label: "dashboard", prompt: "Crie um painel administrativo com visão geral, dados e ações.", niche: "tecnologia" },
  { id: "T11", label: "landing", prompt: "Crie uma landing page para uma barbearia.", niche: "barbearia" },
  { id: "T12", label: "custom", prompt: "Crie um site para um projeto cultural com programação, manifesto e contato.", niche: "cultura" },
  // Variações de estilo / instrução visual do usuário
  { id: "V1", label: "sem hero", prompt: "Crie um site institucional completo para um escritório de advocacia. Não use hero.", niche: "advogado" },
  { id: "V2", label: "dark", prompt: "Crie um site institucional para uma clínica em modo escuro.", niche: "clinica" },
  { id: "V3", label: "light", prompt: "Crie um site de restaurante claro e clean.", niche: "restaurante" },
  { id: "V4", label: "minimal", prompt: "Crie um site minimalista para um estúdio de fotografia.", niche: "fotografia" },
  { id: "V5", label: "editorial", prompt: "Crie um site editorial e tipográfico para uma revista independente.", niche: "conteudo" },
  { id: "V6", label: "luxo", prompt: "Crie um site luxuoso e sofisticado para uma barbearia premium.", niche: "barbearia" },
  { id: "V7", label: "sem arredondado + sem cards", prompt: "Crie um site institucional para uma academia. Não use bordas arredondadas e não use cards.", niche: "academia" },
];

const PALETTES: Record<string, any> = {
  dark: { bg: "#0b0b0d", surface: "#141418", text: "#f4f2ee", muted: "#9a988f", accent: "#c8a457" },
  light: { bg: "#ffffff", surface: "#f6f5f2", text: "#121212", muted: "#5c5c5c", accent: "#1a4fd6" },
  contextual: { bg: "#101114", surface: "#191b20", text: "#eef0f3", muted: "#9aa1ab", accent: "#4f8cff" },
};

function intentFor(c: Case, page: string): { intent: ProjectIntent; wt: string; pages: string[] } {
  const ex = extractRequirements(c.prompt);
  const arch = buildSiteArchitecture(ex, {});
  const intent = {
    sourcePrompt: c.prompt, name: "Nexora Demo", slogan: "", goal: "", problem: "", audience: "",
    description: "", business: c.niche, niche: c.niche, modules: [], automations: [], ai: [],
    integrations: [], roles: [], dashboards: [], landingEnabled: true, landingElements: [],
    styles: [], palette: "", typography: "", entities: [], kpis: [],
    linkIntent: { intentDetected: true },
    projectType: arch.websiteType === "landing" ? "landing_page" : arch.websiteType === "saas" ? "saas" : "website",
    siteArchitecture: arch.pageCount > 1 ? "multi_page" : "single_page",
    websiteType: arch.websiteType,
    pageBlueprints: arch.pageBlueprints,
    requirements: ex.requirements,
    currentPage: page,
  } as unknown as ProjectIntent;
  return { intent, wt: arch.websiteType, pages: arch.pageBlueprints.map((p: any) => p.slug) };
}

function run(): { results: DesignAuditResult[]; rows: any[] } {
  const results: DesignAuditResult[] = [];
  const rows: any[] = [];
  for (const c of CASES) {
    const head = intentFor(c, "home");
    const targets = ["home", ...head.pages.filter((p) => p !== "home").slice(0, 2)];
    for (const page of targets) {
      const { intent, wt } = intentFor(c, page);
      const blocks = composeSiteArchitecture(intent);
      const directive = buildDesignDirective({ sourcePrompt: c.prompt, niche: c.niche, websiteType: wt });
      const kinds = blocks.map((b) => b.kind);
      const visuals = planSectionVisuals(kinds, directive);
      const r = auditDesignQuality({
        label: `${c.id} ${c.label}`, websiteType: wt, niche: c.niche, page, kinds, visuals, directive,
        palette: PALETTES[directive.colorMode.value] || PALETTES.contextual,
      });
      results.push(r);
      rows.push({ case: c.id, page, wt, kinds, layouts: visuals.map((v) => v.layout), score: r.designQualityScore, premium: r.premiumPerceptionScore, ai: r.aiGeneratedLookScore, signature: r.signature });
    }
  }
  return { results, rows };
}

const { results, rows } = run();
fs.mkdirSync(OUT, { recursive: true });

const avg = (xs: number[]) => Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 100) / 100;
const design = avg(results.map((r) => r.designQualityScore));
const premium = avg(results.map((r) => r.premiumPerceptionScore));
const ai = avg(results.map((r) => r.aiGeneratedLookScore));

const sigs = results.map((r) => r.signature);
const uniqueSigs = new Set(sigs).size;
let pairs: number[] = [];
for (let i = 0; i < sigs.length; i++) for (let j = i + 1; j < sigs.length; j++) pairs.push(signatureSimilarity(sigs[i], sigs[j]));
const similarity = avg(pairs);

// Regressão visual: compara com baseline anterior (assinaturas por caso/página).
let regressions: string[] = [];
if (fs.existsSync(BASELINE)) {
  const prev = JSON.parse(fs.readFileSync(BASELINE, "utf8")) as Record<string, string>;
  for (const r of rows) {
    const key = `${r.case}:${r.page}`;
    if (prev[key] && prev[key] !== r.signature) regressions.push(`${key}: ${prev[key]} → ${r.signature}`);
  }
}
fs.writeFileSync(BASELINE, JSON.stringify(Object.fromEntries(rows.map((r) => [`${r.case}:${r.page}`, r.signature])), null, 2));

// Issues agregadas
const issueCount: Record<string, number> = {};
for (const r of results) for (const d of r.dimensions) for (const i of d.issues) issueCount[i] = (issueCount[i] || 0) + 1;
const dimAvg: Record<string, string> = {};
for (const name of results[0].dimensions.map((d) => d.name)) {
  const vals = results.map((r) => r.dimensions.find((d) => d.name === name)!.score).filter((s) => typeof s === "number") as number[];
  dimAvg[name] = vals.length ? String(avg(vals)) : "NOT_VERIFIABLE";
}

const report = {
  pages: results.length,
  designQualityScore: design,
  premiumPerceptionScore: premium,
  aiGeneratedLookScore: ai,
  uniqueSignatures: uniqueSigs,
  averageSimilarity: similarity,
  dimensionAverages: dimAvg,
  topIssues: Object.entries(issueCount).sort((a, b) => b[1] - a[1]).slice(0, 12),
  regressions,
  rows,
};
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));

console.log(`páginas=${results.length} design=${design} premium=${premium} ai=${ai}`);
console.log(`assinaturas únicas=${uniqueSigs}/${results.length} similaridade média=${similarity}`);
console.log("dimensões:", dimAvg);
console.log("top issues:", report.topIssues);
console.log("regressões:", regressions.length ? regressions : "nenhuma (ou primeira execução)");
