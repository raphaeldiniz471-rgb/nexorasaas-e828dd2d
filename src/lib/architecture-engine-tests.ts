/**
 * NEXORA V2.2 — ARCHITECTURE FIDELITY + HOME DIVERSIFICATION TESTS (A–L)
 * Execução: bun src/lib/architecture-engine-tests.ts
 */
import { extractRequirements, buildSiteArchitecture, auditRequirementCoverage } from "./requirement-extraction.server";
import { scopeRequirements, isComponentProhibited } from "./requirement-consumption.server";
import { websiteHomePlan, composeSiteArchitecture, validateHomeComposition, type ProjectIntent } from "./ui-intent-composer.server";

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

function intentFrom(prompt: string, nichePages?: Array<{ slug: string; title: string }>): { intent: ProjectIntent; arch: ReturnType<typeof buildSiteArchitecture> } {
  const ex = extractRequirements(prompt);
  const arch = buildSiteArchitecture(ex, { nichePages });
  const intent = {
    sourcePrompt: prompt, name: "Teste", slogan: "", goal: "", problem: "", audience: "",
    description: "", business: "", niche: "", modules: [], automations: [], ai: [],
    integrations: [], roles: [], dashboards: [], landingEnabled: true, landingElements: [],
    styles: [], palette: "", typography: "", entities: [], kpis: [],
    linkIntent: { intentDetected: true } as never,
    projectType: arch.websiteType === "landing" ? "landing_page" : arch.websiteType === "saas" ? "saas" : "website",
    siteArchitecture: arch.pageCount > 1 ? "multi_page" : "single_page",
    websiteType: arch.websiteType,
    pageBlueprints: arch.pageBlueprints,
    requirements: ex.requirements as never,
    currentPage: "home",
  } as unknown as ProjectIntent;
  return { intent, arch };
}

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

  const extra: Array<{ id: string; ok: boolean; detail: string }> = [];

  // G — Institutional sem hero tradicional
  {
    const { intent } = intentFrom("Crie um site institucional completo e não utilize hero tradicional.");
    const blocks = websiteHomePlan(intent);
    const ok = blocks[0]?.kind !== "hero" && blocks.length > 1;
    extra.push({ id: "G", ok, detail: `abertura=${blocks[0]?.kind}` });
  }

  // H — Conflito de páginas (usuário vence, nicho complementa)
  {
    const prompt = "Crie exatamente 6 páginas: Home, Sobre, Serviços, Equipe, Portfólio e Contato. Não substitua nenhuma dessas páginas.";
    const ex = extractRequirements(prompt);
    const arch = buildSiteArchitecture(ex, { nichePages: [{ slug: "agendamento", title: "Agendamento" }] });
    const slugs = arch.pageBlueprints.map((p) => p.slug);
    const required = ["home", "sobre", "servicos", "equipe", "portfolio", "contato"];
    const ok = required.every((r) => slugs.includes(r)) && arch.architectureConflicts.length > 0;
    extra.push({ id: "H", ok, detail: `pages=[${slugs.join(",")}] conflitos=${arch.architectureConflicts.map((c) => c.status).join("|")}` });
  }

  // I — CTA restrito à página Contato
  {
    const prompt = "Crie um site institucional com Home, Sobre, Serviços e Contato. O CTA principal deve aparecer somente na página Contato.";
    const { intent, arch } = intentFrom(prompt);
    const rt = scopeRequirements(intent.requirements as never, arch.pageBlueprints.map((p) => p.slug), prompt);
    const homeCta = !isComponentProhibited("cta", rt, "home").prohibited;
    const contactCta = !isComponentProhibited("cta", rt, "contato").prohibited;
    const home = websiteHomePlan(intent);
    const ok = !homeCta && contactCta && !home.some((b) => b.kind === "cta");
    extra.push({ id: "I", ok, detail: `homeCTA=${home.some((b) => b.kind === "cta")} contatoCTA=${contactCta}` });
  }

  // J — Página proibida (blog) mesmo com sugestão do nicho
  {
    const ex = extractRequirements("Crie um site institucional com Home, Sobre e Contato. Não crie uma página de blog.");
    const arch = buildSiteArchitecture(ex, { nichePages: [{ slug: "blog", title: "Blog" }] });
    const slugs = arch.pageBlueprints.map((p) => p.slug);
    const ok = !slugs.includes("blog");
    extra.push({ id: "J", ok, detail: `pages=[${slugs.join(",")}]` });
  }

  // K — Home diversificada por websiteType
  {
    const prompts: Record<string, string> = {
      institutional: "Crie um site institucional completo para uma consultoria.",
      restaurant: "Crie um site de restaurante com cardápio e reservas.",
      portfolio: "Crie um portfólio de projetos de arquitetura.",
      saas: "Crie um site de SaaS com plataforma de gestão e planos.",
      catalog: "Crie um site com catálogo de produtos e vitrine.",
    };
    const shapes: Record<string, string> = {};
    for (const [k, p] of Object.entries(prompts)) {
      const { intent } = intentFrom(p);
      shapes[k] = websiteHomePlan(intent).map((b) => b.kind).join(">");
    }
    const unique = new Set(Object.values(shapes)).size;
    const generic = Object.entries(shapes).filter(([k, v]) => validateHomeComposition({ ...intentFrom(prompts[k]).intent }, v.split(">").map((kind) => ({ kind, title: "", why: "", evidence: [] }))).genericPattern).length;
    const ok = unique === Object.keys(shapes).length && generic === 0;
    extra.push({ id: "K", ok, detail: Object.entries(shapes).map(([k, v]) => `${k}:${v}`).join(" | ") });
  }

  // L — Requisito global propagado a todas as páginas
  {
    const prompt = "Crie um site institucional com Home, Sobre, Serviços e Contato. Utilize identidade visual premium em todas as páginas.";
    const ex = extractRequirements(prompt);
    const arch = buildSiteArchitecture(ex, {});
    const rt = scopeRequirements(ex.requirements, arch.pageBlueprints.map((p) => p.slug), prompt);
    const ok = rt.global.length > 0;
    extra.push({ id: "L", ok, detail: `globais=${rt.global.length} porPagina=${Object.keys(rt.byPage).length}` });
  }

  for (const e of extra) results.push(`TESTE ${e.id}: ${e.ok ? "PASS" : "FAIL"} — ${e.detail}`);

  const ex = extractRequirements(FIDELITY);
  const arch = buildSiteArchitecture(ex, {});
  const cov = auditRequirementCoverage(ex.requirements, arch);
  const kinds = new Set(ex.requirements.map((r) => r.type));
  const negatives = ex.requirements.filter((r) => r.polarity === "negative").length;
  const fidelity = Math.round(
    (Math.min(kinds.size, 7) / 7) * 60 + (negatives > 0 ? 20 : 0) + (arch.pageCount === 5 ? 20 : 0),
  );
  const bias = arch.websiteType === "landing" ? 100 : Math.max(0, 10 - (cov.blocking.length * 5));
  const quality = Math.round(
    (ex.requirements.length ? 25 : 0) + (arch.pageBlueprints.length ? 25 : 0) +
    (cov.ok ? 20 : 0) + (ex.goalOriginal ? 15 : 0) + (arch.architectureConflicts ? 15 : 0),
  );
  const homeBias = extra.find((e) => e.id === "K")?.ok ? 0 : 40;

  const totalPass = pass + extra.filter((e) => e.ok).length;
  const total = CASES.length + extra.length;
  results.push(`FIDELITY=${fidelity}/100 LANDING_BIAS=${bias}/100 HOME_BIAS=${homeBias}/100 MD_QUALITY=${quality}/100`);
  results.push(`RESULTADO: ${totalPass}/${total} PASS`);
  return { pass: totalPass, total, fidelity, bias, homeBias, quality, results };
}

if (typeof process !== "undefined" && process.argv?.[1]?.includes("architecture-engine-tests")) {
  const r = runArchitectureTests();
  console.log(r.results.join("\n"));
}
