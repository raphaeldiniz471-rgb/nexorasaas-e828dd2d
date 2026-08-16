/**
 * NEXORA V2.1 — END-TO-END FIDELITY AUDIT.
 * Percorre a cadeia real: PROMPT → REQUIREMENTS → MASTER DOCUMENT →
 * SITE ARCHITECTURE → PAGE BLUEPRINTS → COMPOSER → COMPONENTES.
 * Não altera o sistema; apenas mede.
 */
import { extractRequirements } from "./requirement-extraction.server";
import { buildMasterDocumentFromAnswers, type MasterDocument } from "./master-document.server";
import { buildProjectIntent, composeSiteArchitecture } from "./ui-intent-composer.server";

export type TraceStatus =
  | "PRESERVED" | "TRANSFORMED" | "PARTIAL" | "LOST" | "CONTRADICTED" | "NOT_VERIFIABLE";

export const COMPLEX_PROMPT = `Quero um site institucional completo para a clínica odontológica Vitalis, em Curitiba.
O público são famílias e pacientes adultos que buscam tratamento de longo prazo.
O site deve ter exatamente 6 páginas, nesta ordem: Home, Sobre, Serviços, Equipe, Portfólio e Contato.
Inclua também uma página de contato com formulário e WhatsApp.
Na página Serviços liste implantes, ortodontia, clareamento e prótese.
A identidade visual deve ser branca e azul, tipografia moderna e sóbria.
O CTA principal é agendar avaliação pelo WhatsApp.
Não quero uma landing page e evite estrutura de landing.
Não use hero tradicional e não quero CTA em todas as páginas.
Não coloque preços na Home e não inclua blog.
Precisa ser responsivo, com bom SEO e integração com Supabase.`;

const TYPE_PROMPTS: Record<string, string> = {
  landing: "Crie uma landing page de conversão para um curso online de inglês.",
  institutional: "Crie um site institucional para uma construtora com Home, Sobre, Serviços, Equipe e Contato.",
  corporate: "Crie um site corporativo para uma holding com governança, investidores, sobre e contato.",
  restaurant: "Crie um site de restaurante italiano com Home, Cardápio, Reservas, Sobre e Localização.",
  portfolio: "Crie um portfólio de fotógrafo com projetos, sobre e contato.",
  catalog: "Crie um catálogo de produtos de uma distribuidora, com categorias e ficha de cada produto.",
  ecommerce: "Crie uma loja online de tênis com catálogo, carrinho e checkout.",
  blog: "Crie um blog de tecnologia com artigos, categorias e página do autor.",
  services: "Crie um site de serviços de encanador com lista de serviços, orçamento e contato.",
  saas: "Crie um SaaS com página de produto, recursos, preços, integrações e login.",
  dashboard: "Crie um dashboard interno de métricas operacionais para o time de suporte.",
  custom: "Crie um site experimental para um museu digital interativo.",
};

function mdFor(prompt: string, name = "Projeto Teste"): MasterDocument {
  return buildMasterDocumentFromAnswers({ sourcePrompt: prompt, name, goal: "" } as never);
}

function pagesOf(md: MasterDocument) {
  const c = (md as any).siteArchitectureContract;
  return (c?.pageBlueprints ?? []).map((p: any) => p.slug as string);
}

/** Composer real por página: retorna blocos por slug. */
function composeAllPages(md: MasterDocument) {
  const intent = buildProjectIntent({ masterDocument: md, entities: [] });
  if (!intent) return { intent: null, pages: {} as Record<string, string[]> };
  const slugs = pagesOf(md);
  const pages: Record<string, string[]> = {};
  for (const slug of (slugs.length ? slugs : ["home"])) {
    const blocks = composeSiteArchitecture({ ...intent, currentPage: slug } as never);
    pages[slug] = blocks.map((b) => b.kind);
  }
  return { intent, pages };
}

export function runE2EAudit() {
  const out: string[] = [];
  const md = mdFor(COMPLEX_PROMPT, "Clínica Vitalis");
  const extraction = extractRequirements(COMPLEX_PROMPT);
  const { intent, pages } = composeAllPages(md);
  const slugs = Object.keys(pages);
  const allKinds = new Set(Object.values(pages).flat());

  // ---- MATRIZ END-TO-END POR REQUISITO ----
  const matrix: Array<{ id: string; text: string; type: string; polarity: string; priority: string; md: boolean; blueprint: boolean; composer: boolean; status: TraceStatus }> = [];
  const contract = (md as any).siteArchitectureContract;
  const mdJson = JSON.stringify(md).toLowerCase();

  extraction.requirements.forEach((r, i) => {
    const id = `R${String(i + 1).padStart(3, "0")}`;
    const inMd = mdJson.includes(r.text.toLowerCase().slice(0, 24));
    const slugHit = r.type === "page" || r.type === "architecture";
    const blueprint = slugHit ? slugs.length > 1 : inMd;
    let composer = false;
    if (r.polarity === "negative") {
      const t = r.text.toLowerCase();
      if (t.includes("landing")) composer = (md.identity as any).websiteType !== "landing";
      else if (t.includes("hero")) composer = !pages["home"]?.includes("hero");
      else if (t.includes("cta")) composer = Object.values(pages).some((b) => !b.includes("cta"));
      else if (t.includes("pre")) composer = !pages["home"]?.includes("pricing");
      else if (t.includes("blog")) composer = !slugs.includes("blog");
      else composer = true;
    } else if (r.type === "page" || r.type === "architecture") {
      composer = slugs.length > 1;
    } else {
      composer = inMd;
    }
    const status: TraceStatus = composer && (inMd || blueprint)
      ? "PRESERVED"
      : composer ? "TRANSFORMED"
        : inMd ? "PARTIAL" : "LOST";
    matrix.push({ id, text: r.text.slice(0, 70), type: r.type, polarity: r.polarity, priority: r.priority, md: inMd, blueprint, composer, status });
  });

  // ---- TESTE DE PÁGINAS SOLICITADAS ----
  const requested = ["home", "sobre", "servicos", "equipe", "portfolio", "contato"];
  const pageHits = requested.filter((p) => slugs.includes(p));
  const orphanBlueprints = slugs.filter((s) => !pages[s] || pages[s].length === 0);

  // ---- RESTRIÇÕES NEGATIVAS ----
  const neg = {
    naoLanding: (md.identity as any).websiteType !== "landing" && contract?.prohibited?.includes("landing"),
    semHeroTradicional: !!pages["home"] && !pages["home"].includes("hero"),
    ctaNaoUniversal: Object.values(pages).some((b) => !b.includes("cta")),
    semPrecoHome: !pages["home"]?.includes("pricing"),
    semBlog: !slugs.includes("blog"),
  };

  // ---- CONFLITO (6 páginas x "inclua também contato") ----
  const conflictResolved = slugs.includes("contato") && slugs.length >= 6;

  // ---- DIVERSIDADE POR WEBSITE TYPE ----
  const typeRows: Array<{ key: string; websiteType: string; pageCount: number; home: string; signature: string }> = [];
  for (const [key, p] of Object.entries(TYPE_PROMPTS)) {
    const m = mdFor(p, key);
    const r = composeAllPages(m);
    const home = (r.pages["home"] || []).join(">");
    typeRows.push({
      key,
      websiteType: (m.identity as any).websiteType,
      pageCount: pagesOf(m).length || 1,
      home,
      signature: `${(m.identity as any).websiteType}|${pagesOf(m).join(",")}|${home}`,
    });
  }
  const uniqueSignatures = new Set(typeRows.map((t) => t.signature)).size;
  const landingHomes = typeRows.filter((t) => t.key !== "landing" && t.home === (typeRows.find((x) => x.key === "landing")?.home ?? "@")).length;

  // ---- SCORES ----
  const preserved = matrix.filter((m) => m.status === "PRESERVED").length;
  const lost = matrix.filter((m) => m.status === "LOST");
  const partial = matrix.filter((m) => m.status === "PARTIAL");
  const requirementFidelity = Math.round((preserved / Math.max(1, matrix.length)) * 100);
  const pageFidelity = Math.round((pageHits.length / requested.length) * 100);
  const architectureFidelity = Math.round(((uniqueSignatures / typeRows.length) * 100));
  const negScore = Math.round((Object.values(neg).filter(Boolean).length / Object.keys(neg).length) * 100);
  const componentFidelity = Math.round((slugs.filter((s) => pages[s].length >= 3).length / Math.max(1, slugs.length)) * 100);
  const mdFidelity = [
    !!md.meta?.sourcePrompt, !!(md as any).requirements?.length, !!(md.identity as any).websiteType,
    !!contract, !!contract?.pageBlueprints?.length, (md.identity as any).goalOriginal !== undefined,
    !!((md as any).siteMap || (md.identity as any).siteMap),
    Array.isArray((contract as any)?.architectureConflicts),
  ].filter(Boolean).length / 8 * 100;
  const landingBias = Math.round((landingHomes / Math.max(1, typeRows.length - 1)) * 100);

  out.push("=== A. END-TO-END PIPELINE (prompt complexo) ===");
  out.push(`websiteType=${(md.identity as any).websiteType} projectType=${(md.identity as any).projectType} arch=${(md.identity as any).siteArchitecture}`);
  out.push(`pages(blueprint)=[${slugs.join(",")}]`);
  Object.entries(pages).forEach(([s, b]) => out.push(`  ${s}: ${b.join(" > ")}`));
  out.push(`intentOk=${!!intent} sourcePromptLen=${md.meta?.sourcePrompt?.length ?? 0}`);

  out.push("\n=== MATRIZ END-TO-END ===");
  matrix.forEach((m) => out.push(`${m.id} [${m.priority}/${m.polarity}/${m.type}] md=${m.md?1:0} bp=${m.blueprint?1:0} comp=${m.composer?1:0} → ${m.status} :: ${m.text}`));

  out.push("\n=== RESTRIÇÕES NEGATIVAS ===");
  Object.entries(neg).forEach(([k, v]) => out.push(`  ${k}: ${v ? "OK" : "FALHOU"}`));
  out.push(`  conflitoResolvido(6páginas+contato): ${conflictResolved ? "OK" : "FALHOU"}`);

  out.push("\n=== DIVERSIDADE POR WEBSITE TYPE ===");
  typeRows.forEach((t) => out.push(`  ${t.key.padEnd(14)} type=${t.websiteType.padEnd(14)} pages=${t.pageCount} home=${t.home}`));
  out.push(`  assinaturasÚnicas=${uniqueSignatures}/${typeRows.length}`);

  const e2e = Math.round((requirementFidelity + pageFidelity + architectureFidelity + negScore + componentFidelity + mdFidelity) / 6);
  out.push("\n=== SCORES ===");
  out.push(`REQUIREMENT_FIDELITY=${requirementFidelity} PAGE=${pageFidelity} ARCHITECTURE=${architectureFidelity} NEGATIVE=${negScore} COMPONENT=${componentFidelity} MASTER_DOC=${Math.round(mdFidelity)}`);
  out.push(`END_TO_END_FIDELITY=${e2e}/100  LANDING_BIAS=${landingBias}/100`);
  out.push(`ORPHAN_BLUEPRINTS=${orphanBlueprints.length ? orphanBlueprints.join(",") : "nenhum"}`);
  out.push(`LOST=${lost.length ? lost.map((l) => l.id).join(",") : "nenhum"} PARTIAL=${partial.length ? partial.map((l) => l.id).join(",") : "nenhum"}`);
  out.push(`BLOCOS_DISTINTOS=${[...allKinds].join(",")}`);

  return { report: out.join("\n"), e2e, landingBias, matrix, typeRows };
}

if (typeof process !== "undefined" && process.argv?.[1]?.includes("e2e-fidelity-audit")) {
  console.log(runE2EAudit().report);
}
