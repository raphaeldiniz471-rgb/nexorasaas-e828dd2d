/**
 * NEXORA — CENÁRIOS DE COMPOSIÇÃO (A–L + variações de hero)
 * Gera, para cada cenário, o plano de blocos real do compositor + HTML de wireframe
 * e um diff automático (matriz de similaridade) que prova Home Diversity.
 *
 * Execução: bun scripts/composition-scenarios.ts
 * Saída: /tmp/composition-audit/*.html + /tmp/composition-audit/report.json
 */
import fs from "fs";
import path from "path";
import { extractRequirements, buildSiteArchitecture } from "../src/lib/requirement-extraction.server";
import { websiteHomePlan, composeSiteArchitecture, validateHomeComposition, type ProjectIntent } from "../src/lib/ui-intent-composer.server";

const OUT = "/tmp/composition-audit";

export type Scenario = { id: string; label: string; prompt: string; page?: string };

export const SCENARIOS: Scenario[] = [
  { id: "A", label: "Landing — barbearia", prompt: "Crie uma landing page para uma barbearia." },
  { id: "B", label: "Institucional — barbearia", prompt: "Crie um site institucional para uma barbearia com Home, Sobre, Serviços, Galeria e Contato." },
  { id: "C", label: "Restaurante", prompt: "Crie um restaurante com Home, Cardápio, Reservas, Sobre e Localização." },
  { id: "D", label: "Portfólio", prompt: "Crie um portfólio profissional com projetos individuais, Sobre e Contato." },
  { id: "E", label: "SaaS", prompt: "Crie um SaaS com página de produto, recursos, preços, integrações e login." },
  { id: "F", label: "Negativa de landing", prompt: "Não quero uma landing page. Quero um site institucional completo." },
  { id: "G", label: "Institucional sem hero tradicional", prompt: "Crie um site institucional completo e não utilize hero tradicional." },
  { id: "H", label: "Conflito de páginas", prompt: "Crie exatamente 6 páginas: Home, Sobre, Serviços, Equipe, Portfólio e Contato. Não substitua nenhuma dessas páginas." },
  { id: "I", label: "CTA só no Contato", prompt: "Crie um site institucional com Home, Sobre, Serviços e Contato. O CTA principal deve aparecer somente na página Contato." },
  { id: "J", label: "Blog proibido", prompt: "Crie um site institucional com Home, Sobre e Contato. Não crie uma página de blog." },
  { id: "K", label: "Catálogo", prompt: "Crie um site com catálogo de produtos e vitrine." },
  { id: "L", label: "Requisito global", prompt: "Crie um site institucional com Home, Sobre, Serviços e Contato. Utilize identidade visual premium em todas as páginas." },
  // Variações de hero
  { id: "H1", label: "Hero proibido — institucional", prompt: "Crie um site institucional completo. Não quero hero." },
  { id: "H2", label: "Hero proibido — restaurante", prompt: "Crie um site de restaurante com cardápio e reservas. Não use hero." },
  { id: "H3", label: "Hero proibido — portfólio", prompt: "Crie um portfólio de projetos de arquitetura sem hero tradicional." },
  { id: "H4", label: "Hero proibido — SaaS", prompt: "Crie um site de SaaS com plataforma de gestão e planos, sem hero tradicional." },
  { id: "H5", label: "Hero permitido — blog", prompt: "Crie um site de blog editorial com artigos e categorias." },
  { id: "H6", label: "Hero permitido — ecommerce", prompt: "Crie uma loja online com produtos, categorias e checkout." },
];

export function intentFor(prompt: string, page = "home"): { intent: ProjectIntent; websiteType: string; pages: string[] } {
  const ex = extractRequirements(prompt);
  const arch = buildSiteArchitecture(ex, {});
  const intent = {
    sourcePrompt: prompt, name: "Nexora Demo", slogan: "", goal: "", problem: "", audience: "",
    description: "", business: "", niche: "", modules: [], automations: [], ai: [],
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
  return { intent, websiteType: arch.websiteType, pages: arch.pageBlueprints.map((p) => p.slug) };
}

function html(sc: Scenario, wt: string, pages: string[], blocks: Array<{ kind: string; title?: string; why?: string }>, issues: string[]) {
  const sections = blocks.map((b, idx) => `
    <section class="b b-${b.kind.replace(/[^a-z-]/gi, "")}" data-kind="${b.kind}">
      <span class="idx">${String(idx + 1).padStart(2, "0")}</span>
      <div>
        <h2>${b.kind}</h2>
        <p class="t">${(b.title || "").replace(/</g, "&lt;")}</p>
        <p class="w">${(b.why || "").replace(/</g, "&lt;")}</p>
      </div>
    </section>`).join("");
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<title>${sc.id} — ${sc.label}</title>
<style>
:root{--bg:#0b0b0d;--fg:#f4f2ee;--mut:#8b8a87;--acc:#c8a457;--line:#26262a}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.45 ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto}
header{padding:28px 32px;border-bottom:1px solid var(--line)}
h1{margin:0 0 6px;font-size:20px;letter-spacing:.02em}
.meta{color:var(--mut);font-size:12px}
.tag{display:inline-block;border:1px solid var(--acc);color:var(--acc);border-radius:999px;padding:2px 10px;margin-right:6px;font-size:11px}
main{padding:24px 32px;display:flex;flex-direction:column;gap:12px}
.b{display:flex;gap:16px;align-items:flex-start;border:1px solid var(--line);border-left:3px solid var(--acc);border-radius:10px;padding:16px 18px;background:#111114}
.idx{color:var(--mut);font-variant-numeric:tabular-nums;font-size:12px;padding-top:3px}
h2{margin:0;font-size:15px;color:var(--acc);text-transform:uppercase;letter-spacing:.08em}
.t{margin:6px 0 2px;font-size:15px}
.w{margin:0;color:var(--mut);font-size:12px}
footer{padding:18px 32px;border-top:1px solid var(--line);color:var(--mut);font-size:12px}
.bad{color:#e06a5c}
</style></head><body>
<header>
  <h1>${sc.id} — ${sc.label}</h1>
  <div class="meta"><span class="tag">websiteType: ${wt}</span><span class="tag">blocos: ${blocks.length}</span>
  <span class="tag">páginas: ${pages.join(", ") || "—"}</span></div>
  <div class="meta" style="margin-top:8px">prompt: ${sc.prompt.replace(/</g, "&lt;")}</div>
</header>
<main>${sections}</main>
<footer>assinatura: <b>${blocks.map((b) => b.kind).join(" &gt; ")}</b>${issues.length ? ` · <span class="bad">issues: ${issues.join(", ")}</span>` : " · sem issues"}</footer>
</body></html>`;
}

function jaccard(a: string[], b: string[]) {
  const A = new Set(a), B = new Set(b);
  const inter = [...A].filter((x) => B.has(x)).length;
  const uni = new Set([...a, ...b]).size;
  return uni ? +(inter / uni).toFixed(3) : 0;
}

export function runScenarios() {
  fs.mkdirSync(OUT, { recursive: true });
  const rows = SCENARIOS.map((sc) => {
    const { intent, websiteType, pages } = intentFor(sc.prompt, sc.page || "home");
    const blocks = (sc.page && sc.page !== "home" ? composeSiteArchitecture(intent) : websiteHomePlan(intent)) as any[];
    const v = validateHomeComposition(intent, blocks as any);
    const signature = blocks.map((b) => b.kind);
    fs.writeFileSync(path.join(OUT, `${sc.id}.html`), html(sc, websiteType, pages, blocks, v.issues));
    return {
      id: sc.id, label: sc.label, websiteType, pages, signature,
      opening: signature[0], blockCount: signature.length,
      genericPattern: v.genericPattern, issues: v.issues,
      heroPresent: signature.includes("hero"),
      heroRequestedOff: /não\s+(quero\s+)?(usar\s+|utilize\s+)?hero|sem hero/i.test(sc.prompt),
    };
  });

  const matrix: Record<string, Record<string, number>> = {};
  for (const a of rows) {
    matrix[a.id] = {};
    for (const b of rows) matrix[a.id][b.id] = jaccard(a.signature, b.signature);
  }

  const uniqueSignatures = new Set(rows.map((r) => r.signature.join(">"))).size;
  const uniqueOpenings = new Set(rows.map((r) => r.opening)).size;
  const heroViolations = rows.filter((r) => r.heroRequestedOff && r.heroPresent).map((r) => r.id);
  const generic = rows.filter((r) => r.genericPattern).map((r) => r.id);
  const pairs = rows.flatMap((a, i) => rows.slice(i + 1).map((b) => matrix[a.id][b.id]));
  const avgSimilarity = +(pairs.reduce((s, x) => s + x, 0) / (pairs.length || 1)).toFixed(3);
  const duplicates = rows
    .flatMap((a, i) => rows.slice(i + 1).filter((b) => a.signature.join(">") === b.signature.join(">")).map((b) => `${a.id}=${b.id}`));

  const report = {
    generatedAt: new Date().toISOString(),
    scenarios: rows.length,
    uniqueSignatures,
    uniqueOpenings,
    diversityScore: Math.round((uniqueSignatures / rows.length) * 100),
    avgSimilarity,
    heroViolations,
    genericPatternScenarios: generic,
    duplicateSignatures: duplicates,
    rows,
    matrix,
  };
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 2));
  return report;
}

if (typeof process !== "undefined" && process.argv?.[1]?.includes("composition-scenarios")) {
  const r = runScenarios();
  console.log(`cenários=${r.scenarios} assinaturasÚnicas=${r.uniqueSignatures} aberturasÚnicas=${r.uniqueOpenings}`);
  console.log(`diversityScore=${r.diversityScore}/100 similaridadeMédia=${r.avgSimilarity}`);
  console.log(`heroViolations=[${r.heroViolations.join(",")}] genérico=[${r.genericPatternScenarios.join(",")}] duplicadas=[${r.duplicateSignatures.join(",")}]`);
  for (const row of r.rows) console.log(`${row.id.padEnd(3)} ${row.websiteType.padEnd(14)} ${row.signature.join(">")}`);
}
