/**
 * QA COMPLETO — dez gates. Uma página não passa só porque o HTML é válido.
 * STRUCTURAL · CONTENT · COPY · FACT · DESIGN · RESPONSIVE · CTA · ASSET ·
 * SEMANTIC · COMPLETENESS
 */
import type { Briefing, CompositionTree, ContentGateReport, DesignSystem, WebsiteContentContract } from "./types";
import { auditHtmlLeaks, validateText } from "./sanitizer";
import { auditFactIntegrity } from "./integrity";
import { auditCrossSections } from "./cross-section";

const textOf = (html: string) =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function runContentGates(args: {
  html: string;
  tree: CompositionTree;
  briefing: Briefing;
  contract: WebsiteContentContract;
  design: DesignSystem;
}): ContentGateReport {
  const { html, tree, briefing: b, contract, design } = args;
  const text = textOf(html);
  const sections = tree.pages[0]?.sections ?? [];
  const gates: ContentGateReport["gates"] = {};
  const g = (name: string, issues: string[]) => (gates[name] = { ok: issues.length === 0, issues });

  // STRUCTURAL
  g("STRUCTURAL_QA", [
    ...(sections.length >= 5 ? [] : [`apenas ${sections.length} seções`]),
    ...((html.match(/<h1/g) ?? []).length === 1 ? [] : ["a página precisa de exatamente um título principal"]),
    ...(/data-section="footer"/.test(html) ? [] : ["rodapé ausente"]),
  ]);

  // CONTENT — nada interno visível, nenhuma seção oca
  const leaks = auditHtmlLeaks(html);
  const hollow = html
    .split(/<section\b/)
    .slice(1)
    .filter((blk) => textOf(blk).length < 60 && !/data-section="(gallery|highlights)"/.test(blk))
    .map((blk) => `seção "${blk.match(/data-section="([^"]+)"/)?.[1] ?? "?"}" sem conteúdo suficiente`);
  g("CONTENT_QA", [...leaks.map((l) => l.reason), ...hollow]);

  // COPY — frases inteiras, específicas, sem clichê
  const copyIssues = [
    ...validateText(contract.copyContent.hero.headline, { kind: "headline" }).map((i) => `headline: ${i.reason}`),
    ...validateText(contract.copyContent.hero.subheadline, { kind: "body" }).map((i) => `subtítulo: ${i.reason}`),
    ...(contract.copyContent.hero.headline === contract.copyContent.hero.subheadline ? ["headline e subtítulo iguais"] : []),
  ];
  g("COPY_QA", copyIssues);

  // FACT — todo fato informado chegou ao HTML
  g(
    "FACT_QA",
    auditFactIntegrity(html, b).map((i) => `"${i.expected}" não aparece na página`),
  );

  // DESIGN
  g("DESIGN_QA", [
    ...(design.color.text === design.color.background ? ["texto e fundo com a mesma cor"] : []),
    ...(/--primary/.test(html) ? [] : ["tokens de cor do projeto não aplicados"]),
  ]);

  // RESPONSIVE
  g("RESPONSIVE_QA", [
    ...(/name="viewport"/.test(html) ? [] : ["meta viewport ausente"]),
    ...(/@media \(max-width:640px\)/.test(html) ? [] : ["sem regras de celular"]),
    ...(/min-height:48px/.test(html) ? [] : ["área de toque insuficiente"]),
    ...(/(?<![a-z-])width:\s*\d{4,}px/.test(html) ? ["largura fixa pode estourar a tela"] : []),
  ]);

  // CTA — existe, aponta para destino real e não é repetido à exaustão
  const ctaCount = (html.match(/class="btn btn-primary"/g) ?? []).length;
  g("CTA_QA", [
    ...(ctaCount ? [] : ["nenhum botão de ação"]),
    ...(ctaCount > 6 ? [`CTA repetido ${ctaCount} vezes`] : []),
    ...(contract.ctaDestinations.channel !== "anchor" && !html.includes(contract.ctaDestinations.base.split("?")[0]!)
      ? ["o CTA não usa o contato informado"]
      : []),
    ...(/href="#"/.test(html) ? ["link sem destino"] : []),
  ]);

  // ASSET
  const imgs = Array.from(html.matchAll(/<img\b[^>]*>/g)).map((m) => m[0]);
  g("ASSET_QA", imgs.filter((i) => !/alt="[^"]+"/.test(i)).length ? ["imagem sem descrição alternativa"] : []);

  // SEMANTIC — nada repetido entre seções
  g(
    "SEMANTIC_QA",
    auditCrossSections(tree).map((i) => i.message),
  );

  // COMPLETENESS — o visitante entende o essencial?
  const has = (rx: RegExp) => rx.test(text);
  const missing: string[] = [];
  if (b.businessName && !has(new RegExp(b.businessName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"))) missing.push("o nome do negócio não aparece");
  if (!sections.some((s) => s.type === "services")) missing.push("a oferta principal não é apresentada");
  if (!sections.some((s) => ["benefits", "highlights", "about"].includes(s.type))) missing.push("não há argumento de valor");
  if (!sections.some((s) => ["contact", "cta", "location"].includes(s.type))) missing.push("não há próximo passo claro");
  if (contract.ctaDestinations.channel === "anchor" && !contract.businessFacts.email) missing.push("nenhum canal de contato disponível");
  if (text.split(" ").length < 220) missing.push("a página tem informação insuficiente");
  g("COMPLETENESS_QA", missing);

  return { version: "NGE_CONTENT_GATE_V1", ok: Object.values(gates).every((x) => x.ok), gates };
}
