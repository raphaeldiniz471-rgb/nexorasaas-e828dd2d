/**
 * Validação do Intelligent Project & Site Architecture Resolver.
 * Execução: bun scripts/architecture-resolver-tests.ts
 */
import { resolveProjectArchitecture, auditRenderedArchitecture } from "../src/lib/architecture-resolver.server";

type Case = { prompt: string; expect: "LANDING_PAGE" | "SITE_MULTIPAGE"; nameNotGeneric?: boolean };

const CASES: Case[] = [
  { prompt: "Quero um site para minha barbearia", expect: "LANDING_PAGE" },
  { prompt: "Preciso de um site institucional completo para a Clínica Vitalis, com especialidades, equipe, convênios e contato", expect: "SITE_MULTIPAGE" },
  { prompt: "Landing page para vender meu curso de inglês com captação de leads", expect: "LANDING_PAGE" },
  { prompt: "Site da agência Nova Rota com serviços, cases, nossa história, blog e contato", expect: "SITE_MULTIPAGE" },
  { prompt: "Página de vendas para campanha de tráfego pago do meu ebook", expect: "LANDING_PAGE" },
  { prompt: "Restaurante Alma Mineira: quero cardápio, sobre nós, galeria de fotos e reservas em páginas separadas", expect: "SITE_MULTIPAGE" },
  { prompt: "Um site simples só com uma página para meu estúdio de tatuagem", expect: "LANDING_PAGE" },
  { prompt: "Escritório de advocacia Lima & Prado, presença digital completa com áreas de atuação, equipe, artigos e contato", expect: "SITE_MULTIPAGE" },
];

let pass = 0;
for (const c of CASES) {
  const plan = resolveProjectArchitecture(c.prompt, { currentName: "Novo site" });
  const okType = plan.experience_type === c.expect;
  const okName = !/^novo (site|projeto)$/i.test(plan.project_name);
  const okAudit = plan.audit.ok;
  const okPages = c.expect === "LANDING_PAGE" ? plan.pages.length === 1 : plan.pages.length >= 3;
  const ok = okType && okName && okAudit && okPages;
  if (ok) pass++;
  console.log(
    `${ok ? "PASS" : "FAIL"} | ${plan.experience_type} | ${plan.pages.length}p | "${plan.project_name}" | ${plan.pages.map((p) => p.slug).join(",")}`,
  );
  if (!ok) console.log("   detalhe:", { okType, okName, okAudit, okPages, issues: plan.audit.issues, reasons: plan.intent.signals.reasons });
}

const sample = resolveProjectArchitecture("Site institucional completo da Clínica Vitalis com especialidades, equipe e contato");
const render = auditRenderedArchitecture(sample, sample.pages.map((p) => p.slug));
console.log("\nARCHITECTURE_RENDER_MATCH_CHECK:", render.ok ? "OK" : `FALHOU (missing: ${render.missing.join(",")})`);
console.log(`\nRESULTADO: ${pass}/${CASES.length} cenários aprovados`);
