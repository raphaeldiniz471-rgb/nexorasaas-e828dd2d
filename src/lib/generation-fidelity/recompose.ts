/**
 * NEXORA V41 — recompose inteligente + safe fallback.
 *
 * Recompose recebe SOMENTE os problemas relevantes (CRITICAL/HIGH primeiro) e
 * preserva as partes válidas do site. Após MAX_FIDELITY_RECOMPOSES, aplicamos o
 * safe fallback: neutralizar/remover o que não tem fundamento.
 * Preferimos um site menor e fiel a um site maior com informação inventada.
 */
import { ADDRESS_RE, CEP_RE, FACT_PATTERNS, PHONE_RE, PRICE_RE, PROMO_RE, stripHtml } from "./rules";
import type { FidelityReport, FidelitySeverity, SemanticContext } from "./types";

const ORDER: Record<FidelitySeverity, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

/** Diretiva de correção enviada ao gerador (sem destruir o que está válido). */
export function fidelityRecomposeDirective(report: FidelityReport, attempt: number): string {
  if (report.passed) return "";
  const relevant = [...report.violations]
    .sort((a, b) => ORDER[a.severity] - ORDER[b.severity])
    .filter((v, i) => v.severity === "CRITICAL" || v.severity === "HIGH" || i < 8);

  return [
    `\n\n═══ V41 — CORREÇÃO DE FIDELIDADE (tentativa ${attempt}/${3}) ═══`,
    "A entrega anterior contradisse o entendimento do pedido. Corrija APENAS os pontos abaixo e PRESERVE todo o resto do site (layout, seções válidas, copy fiel):",
    ...relevant.map((v) => `- [${v.severity}] ${v.message}\n  → ${v.repair}`),
    "REGRA DE OURO: a criatividade é livre na forma; fatos que o usuário não forneceu NÃO podem ser inventados. Um componente disponível não significa que seus dados existem.",
  ].join("\n");
}

const removeMatches = (html: string, re: RegExp, replacement = ""): string =>
  html.replace(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g"), replacement);

/**
 * Preserva a seção e o texto descritivo; remove APENAS os nós factuais
 * (citações, cards de número/estatística) dentro dela.
 * Regra: fato sem origem some — a explicação do negócio permanece.
 */
function stripFactualNodesInSection(html: string, marker: RegExp, factNode: RegExp): string {
  const re = /<section\b[\s\S]*?<\/section>/gi;
  return html.replace(re, (block) =>
    marker.test(stripHtml(block))
      ? block.replace(new RegExp(factNode.source, factNode.flags.includes("g") ? factNode.flags : factNode.flags + "g"), "")
      : block,
  );
}

/**
 * Safe fallback: em caso de dúvida factual, remover/neutralizar o FATO.
 * Nunca preenche automaticamente e nunca apaga a copy descritiva/explicativa.
 */
export function applySafeFallback(html: string, ctx: SemanticContext, report: FidelityReport): { html: string; removed: string[] } {
  let out = html;
  const removed: string[] = [];
  const codes = new Set(report.violations.map((v) => v.code));

  // Em modo demonstração o conteúdo de exemplo é intencional: nada é removido.
  if (ctx.demoContent) return { html: out, removed: [] };

  if (codes.has("INVENTED_TESTIMONIALS") || codes.has("EXTRA_TESTIMONIALS")) {
    // prova social sem dado real não pode existir: a seção inteira sai
    // (é afirmação factual, não texto explicativo do negócio).
    out = out.replace(/<section\b[\s\S]*?<\/section>/gi, (block) =>
      /(depoiment|clientes dizem|testimonial|avalia[çc][õo]es)/i.test(stripHtml(block)) ? "" : block,
    );
    out = out.replace(/<blockquote\b[\s\S]*?<\/blockquote>/gi, "");
    removed.push("testimonials");
  }

  if (codes.has("FORBIDDEN_SECTION_RENDERED") || codes.has("DATA_LESS_COMPONENT")) {
    out = stripFactualNodesInSection(
      out,
      /(nossos n[úu]meros|em n[úu]meros|pr[êe]mios|casos de sucesso|certifica[çc][õo]es)/i,
      /<(li|blockquote|figure)\b[^>]*>[\s\S]*?\d[\s\S]*?<\/\1>/gi,
    );
    removed.push("data-less-facts");
  }

  if (codes.has("INVENTED_PRICE")) {
    out = removeMatches(out, PRICE_RE, "");
    removed.push("prices");
  }
  if (codes.has("INVENTED_ADDRESS")) {
    out = removeMatches(out, ADDRESS_RE, "");
    out = removeMatches(out, CEP_RE, "");
    removed.push("address");
  }
  if (codes.has("INVENTED_PHONE")) {
    out = removeMatches(out, PHONE_RE, "");
    removed.push("phone");
  }
  if (codes.has("INVENTED_PROMOTION")) {
    out = removeMatches(out, PROMO_RE, "");
    removed.push("promotions");
  }
  for (const pat of FACT_PATTERNS) {
    if (codes.has(`INVENTED_${pat.key.toUpperCase()}`)) {
      out = removeMatches(out, pat.re, "");
      removed.push(pat.key);
    }
  }
  if (codes.has("HIDDEN_CONTENT")) {
    out = out.replace(/<([a-z0-9]+)\b[^>]*(?:display\s*:\s*none|visibility\s*:\s*hidden)[^>]*>[\s\S]*?<\/\1>/gi, "");
    removed.push("hidden-content");
  }
  if ((codes.has("BRAND_NAME_MISSING") || codes.has("BRAND_NAME_TRUNCATED")) && ctx.brand.value) {
    out = out.replace(/<title[^>]*>[\s\S]*?<\/title>/i, `<title>${ctx.brand.value}</title>`);
    removed.push("brand-title-fixed");
  }

  // limpeza de espaços/pontuação órfã deixada pelas remoções
  out = out.replace(/>\s*[—–-]\s*</g, "><").replace(/\s{3,}/g, " ");
  return { html: out, removed: [...new Set(removed)] };
}
