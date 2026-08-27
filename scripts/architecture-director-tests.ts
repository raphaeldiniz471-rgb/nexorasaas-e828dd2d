/**
 * NEXORA — UNIQUE ARCHITECTURE ENGINE: testes + benchmark de diversidade.
 * Execução: bun scripts/architecture-director-tests.ts
 */
import { deriveUniqueArchitecture, auditStructuralDiversity } from "../src/lib/architecture-director";
import { extractRequirements } from "../src/lib/requirement-extraction.server";

const CASES: Array<{ label: string; prompt: string }> = [
  { label: "restaurante", prompt: "Quero um site para meu restaurante italiano com cardápio, reserva de mesa e fotos do ambiente. Público de casais em jantar romântico." },
  { label: "academia", prompt: "Site para academia com planos e preços, agendamento de aula experimental, galeria da estrutura e depoimentos de alunos." },
  { label: "advocacia", prompt: "Site institucional sério para escritório de advocacia, áreas de atuação, equipe de advogados e formulário de contato para consulta." },
  { label: "saas", prompt: "Landing page de um SaaS de gestão financeira, com demo do painel, preços por plano e cadastro." },
  { label: "fotografo", prompt: "Quero um site minimalista de fotógrafo, quase só galeria de fotos, sem cards e sem preço, contato por WhatsApp." },
  { label: "restaurante-2", prompt: "Restaurante japonês de bairro, delivery, cardápio simples e localização. Sem depoimentos." },
  { label: "academia-2", prompt: "Estúdio de pilates premium, poucas turmas, agendamento individual, narrativa de cuidado e acolhimento." },
  { label: "curto", prompt: "site para minha barbearia" },
  { label: "explicito", prompt: "Quero um site com as páginas: home, sobre, serviços, blog e contato." },
];

let pass = 0;
let fail = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) { pass++; console.log(`  ✅ ${name}`); }
  else { fail++; console.log(`  ❌ ${name} ${detail}`); }
};

const samples = CASES.map((c) => ({
  label: c.label,
  architecture: (() => {
    const ex = extractRequirements(c.prompt);
    return deriveUniqueArchitecture({
      sourcePrompt: c.prompt,
      projectName: c.label,
      explicitPages: ex.explicitPages,
      pageCountRequested: ex.pageCountRequested,
      prohibited: ex.prohibited,
    });
  })(),
}));

console.log("== TESTES SEMÂNTICOS ==");
for (const { label, architecture: a } of samples) {
  console.log(`\n[${label}] ${a.experienceType} · ${a.pages.length} páginas · abertura=${a.opening} · hero=${a.heroStrategy}`);
  console.log(`  páginas: ${a.pageOrder.join(", ")}`);
  console.log(`  home: ${a.pages[0].sections.map((s) => s.kind).join(" > ")}`);
  check(`${label}: toda seção tem razão + sinal`, a.pages.every((p) => p.sections.every((s) => s.reason && s.sourceSignals.length)));
  check(`${label}: fidelidade >= 87`, a.metrics.intentArchitectureFidelity >= 87, `(${a.metrics.intentArchitectureFidelity})`);
  check(`${label}: sem fallback de template`, a.metrics.templateFallbackRate === 0);
}

const explicitos = samples.find((s) => s.label === "explicito")!.architecture;
check("páginas explícitas preservadas", ["sobre", "servicos", "blog", "contato"].every((p) => explicitos.pageOrder.includes(p)), explicitos.pageOrder.join(","));
check("landing explícita não vira multipágina", deriveUniqueArchitecture({ sourcePrompt: "landing page única para lançamento de curso" }).experienceType === "LANDING_PAGE");

const fotografo = samples.find((s) => s.label === "fotografo")!.architecture;
check("restrição 'sem preço' respeitada", !fotografo.pageOrder.includes("precos"));

console.log("\n== BENCHMARK DE DIVERSIDADE ==");
const report = auditStructuralDiversity(samples);
for (const s of report.perSample) console.log(`  ${s.label}: ${s.pages} páginas / ${s.sections} seções / ${s.kinds} kinds`);
console.log(`  similaridade média: ${report.averageSimilarity} · máxima: ${report.maxSimilarity}`);
for (const c of report.convergences) console.log(`  ⚠️ convergência ${c.a} × ${c.b} = ${c.similarity}`);
check("nenhuma convergência estrutural artificial", report.ok);
check("similaridade média < 0.7", report.averageSimilarity < 0.7, String(report.averageSimilarity));

console.log(`\nRESULTADO: ${pass} passaram / ${fail} falharam`);
if (fail > 0) process.exit(1);
