/**
 * NEXORA — MASTER DOCUMENT + ARCHITECTURE ENGINE V1
 * Bateria de testes: bias de Landing Page + fidelidade do prompt.
 * Execução: bunx tsx src/lib/architecture-engine-tests.ts (ou via bun).
 */
import { extractRequirements, buildSiteArchitecture, auditRequirementCoverage } from "./requirement-extraction.server";

type Case = { id: string; prompt: string; expect: string; mustHavePages?: string[] };

const CASES: Case[] = [
  { id: "A", prompt: "Crie uma landing page para uma barbearia.", expect: "landing" },
  { id: "B", prompt: "Crie um site institucional para uma barbearia com Home, Sobre, Serviços, Galeria e Contato.", expect: "institutional", mustHavePages: ["home", "sobre", "servicos", "galeria", "contato"] },
  { id: "C", prompt: "Crie um restaurante com Home, Cardápio, Reservas, Sobre e Localização.", expect: "restaurant", mustHavePages: ["cardapio", "reservas", "localizacao"] },
  { id: "D", prompt: "Crie um portfólio profissional com projetos individuais, Sobre e Contato.", expect: "portfolio", mustHavePages: ["portfolio", "sobre", "contato"] },
  { id: "E", prompt: "Crie um SaaS com página de produto, recursos, preços, integrações e login.", expect: "saas", mustHavePages: ["recursos", "precos", "integracoes", "login"] },
  { id: "F", prompt: "Não quero uma landing page. Quero um site institucional completo.", expect: "institutional" },
];

const FIDELITY = `Quero um site institucional com 5 páginas: Home, Sobre, Serviços, Equipe e Contato.
Não quero landing page e não quero blog.
As cores devem ser preto e dourado, tipografia serifada.
O CTA principal deve ser agendar pelo WhatsApp.
Precisa ser responsivo, com bom SEO e integração com Supabase.`;

export function runArchitectureTests() {
  let pass = 0;
  const results: string[] = [];
  for (const c of CASES) {
    const ex = extractRequirements(c.prompt);
    const arch = buildSiteArchitecture(ex, {});
    const slugs = arch.pageBlueprints.map((p) => p.slug);
    const typeOk = arch.websiteType === c.expect;
    const pagesOk = (c.mustHavePages ?? []).every((p) => slugs.includes(p));
    const noLanding = c.id === "F" ? arch.websiteType !== "landing" && arch.prohibited.includes("landing") : true;
    const ok = typeOk && pagesOk && noLanding;
    if (ok) pass++;
    results.push(`TESTE ${c.id}: ${ok ? "PASS" : "FAIL"} — websiteType=${arch.websiteType} pages=[${slugs.join(",")}]`);
  }

  const ex = extractRequirements(FIDELITY);
  const arch = buildSiteArchitecture(ex, {});
  const cov = auditRequirementCoverage(ex.requirements, arch);
  const kinds = new Set(ex.requirements.map((r) => r.type));
  const negatives = ex.requirements.filter((r) => r.polarity === "negative").length;
  const fidelity = Math.round(
    (Math.min(kinds.size, 7) / 7) * 60 +
    (negatives > 0 ? 20 : 0) +
    (arch.pageCount === 5 ? 20 : 0),
  );
  const bias = arch.websiteType === "landing" ? 100 : Math.max(0, 10 - (cov.blocking.length * 5));
  const quality = Math.round(
    (ex.requirements.length ? 30 : 0) +
    (arch.pageBlueprints.length ? 30 : 0) +
    (cov.ok ? 20 : 0) +
    (ex.goalOriginal ? 20 : 0),
  );

  results.push(`FIDELITY=${fidelity}/100 BIAS=${bias}/100 MD_QUALITY=${quality}/100 requisitos=${ex.requirements.length} negativos=${negatives} coverageOk=${cov.ok}`);
  results.push(`ARQUITETURA: ${CASES.length === pass ? "6/6 PASS" : `${pass}/${CASES.length} PASS`}`);
  return { pass, total: CASES.length, fidelity, bias, quality, results };
}

if (typeof process !== "undefined" && process.argv?.[1]?.includes("architecture-engine-tests")) {
  const r = runArchitectureTests();
  console.log(r.results.join("\n"));
}
