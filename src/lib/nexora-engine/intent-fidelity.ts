/**
 * NEXORA — INTENT FIDELITY VALIDATOR (anti "fake compliance").
 *
 * Não valida se a palavra apareceu nem se o componente existe: valida se a
 * INTENÇÃO gerou consequência real no HTML final (composição, escala, imagem
 * dominante, contraste, ordem mobile, CTA alcançável, dados do cliente).
 *
 * Falha → REPAIR determinístico (sem IA) → revalidação. Limite de rodadas.
 */
import type { ArtDirection } from "./art-direction";
import { artDirectionCss } from "./art-direction";
import type { MobilePlan } from "./mobile-composition";
import { mobileCompositionCss, mobileStickyCtaHtml } from "./mobile-composition";
import { auditVisualOrganization } from "../site-responsive-composition";

export type FidelityDimension =
  | "content"
  | "visual"
  | "structural"
  | "intent"
  | "ux"
  | "responsive"
  | "functional"
  | "quality";

export type FidelityIssue = {
  /** Requisito rastreável (REQ-AD-01, REQ-MB-02...). */
  req: string;
  dimension: FidelityDimension;
  severity: "critical" | "warning";
  /** O que foi pedido. */
  expected: string;
  /** Por que falhou (causa provável). */
  cause: string;
  /** Componente/camada responsável. */
  owner: string;
  repair: "art-direction-css" | "mobile-composition" | "fix-dead-links" | "none";
};

export type FidelityReport = {
  version: "NGE_INTENT_FIDELITY_V1";
  ok: boolean;
  scores: Record<FidelityDimension, number> & { total: number };
  issues: FidelityIssue[];
  checked: string[];
};

export type FidelityInput = {
  html: string;
  art: ArtDirection;
  mobile: MobilePlan;
  /** Fatos literais informados pelo cliente (nome, preço, telefone...). */
  facts: Array<{ key: string; value: string }>;
  /** Tipos de seção que precisam existir. */
  sections: string[];
  ctaHref: string;
};

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
/** Comparação tolerante a formatação (R$50 = R$ 50), nunca a conteúdo. */
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/r\$\s+/g, "r$")
    .replace(/\s+/g, " ");

export function auditIntentFidelity(input: FidelityInput): FidelityReport {
  const { html, art, mobile } = input;
  const text = norm(html);
  const issues: FidelityIssue[] = [];
  const checked: string[] = [];
  const add = (i: FidelityIssue) => issues.push(i);

  // ---------- CONTENT: dado do cliente aparece literalmente ----------
  // Só vale checagem literal para conteúdo que o cliente escreveu (nome,
  // serviços, preços, contato, endereço, horários). Chaves de direção
  // (tom, intenção, nicho) são decisões, não texto a exibir.
  const ABSTRACT_KEYS = /^(tone|desiredaction|niche|positioning|audience|goal|style|mood|intent)/i;
  input.facts.forEach((f, i) => {
    checked.push(`REQ-CT-${String(i + 1).padStart(2, "0")}`);
    if (ABSTRACT_KEYS.test(String(f.key ?? ""))) return;
    // Valores compostos ("Corte=R$ 50, Barba=R$ 40") são verificados por item.
    const tokens = String(f.value)
      .split(/[,;|]|\s*=\s*/)
      .map((t) => norm(t).trim())
      .filter((t) => t.length >= 3);
    const v = tokens.find((t) => !text.includes(t)) ?? "";
    if (v) {
      add({
        req: `REQ-CT-${String(i + 1).padStart(2, "0")}`,
        dimension: "content",
        severity: "critical",
        expected: `${f.key} = ${f.value}`,
        cause: "dado informado pelo cliente não apareceu no HTML final",
        owner: "content-contract/builder",
        repair: "none",
      });
    }
  });

  // ---------- STRUCTURAL: seção planejada existe de fato ----------
  input.sections.forEach((type, i) => {
    checked.push(`REQ-ST-${String(i + 1).padStart(2, "0")}`);
    if (!new RegExp(`data-(section|rich-section)="${type}"`, "i").test(html)) {
      add({
        req: `REQ-ST-${String(i + 1).padStart(2, "0")}`,
        dimension: "structural",
        severity: "critical",
        expected: `seção ${type} presente`,
        cause: "seção planejada não foi renderizada",
        owner: "composition/builder",
        repair: "none",
      });
    }
  });

  // ---------- VISUAL: direção de arte com consequência real ----------
  const artCss = artDirectionCss(art);
  if (art.traits.length && artCss) {
    checked.push("REQ-AD-01");
    if (!/id="nexora-art-direction"/.test(html)) {
      add({
        req: "REQ-AD-01",
        dimension: "visual",
        severity: "critical",
        expected: `direção de arte aplicada (${art.traits.join(", ")})`,
        cause: "CSS consequente da direção de arte ausente no documento",
        owner: "art-direction/builder",
        repair: "art-direction-css",
      });
    }
  }
  if (art.heroMedia === "dominant") {
    checked.push("REQ-AD-02");
    const heroHasImg = /<section[^>]*data-section="hero"[\s\S]*?<img/i.test(html);
    const heroFull = /\.hero \.hero-media\{position:absolute/.test(html);
    // Sem nenhuma imagem disponível na página não há o que tornar dominante:
    // é limite do material recebido, não falha de execução.
    const pageHasImages = /<img/i.test(html);
    if (!heroHasImg || !heroFull) {
      add({
        req: "REQ-AD-02",
        dimension: "visual",
        severity: pageHasImages ? "critical" : "warning",
        expected: "hero cinematográfico: imagem dominante em tela cheia com texto sobre a composição",
        cause: heroHasImg ? "imagem do hero não recebeu presença dominante" : "hero sem imagem",
        owner: "art-direction/hero",
        repair: "art-direction-css",
      });
    }
  }

  // ---------- INTENT: ação comercial alcançável e repetida onde importa ----------
  checked.push("REQ-IN-01");
  const ctaCount = input.ctaHref ? html.split(input.ctaHref).length - 1 : 0;
  if (ctaCount < 2) {
    add({
      req: "REQ-IN-01",
      dimension: "intent",
      severity: ctaCount === 0 ? "critical" : "warning",
      expected: "ação principal presente no topo e no fechamento da página",
      cause: "destino da ação principal aparece menos de duas vezes",
      owner: "cta/builder",
      repair: "mobile-composition",
    });
  }

  // ---------- UX ----------
  checked.push("REQ-UX-01");
  if (!/min-height:\s*4[89]px|min-height:\s*5\d px|min-height:50px/.test(html)) {
    add({
      req: "REQ-UX-01",
      dimension: "ux",
      severity: "warning",
      expected: "área de toque mínima de 48px nos botões",
      cause: "nenhuma regra de altura mínima de toque encontrada",
      owner: "builder/mobile",
      repair: "mobile-composition",
    });
  }

  // ---------- RESPONSIVE: mobile é composição própria ----------
  checked.push("REQ-MB-01");
  if (!/id="nexora-mobile-composition"/.test(html)) {
    add({
      req: "REQ-MB-01",
      dimension: "responsive",
      severity: "critical",
      expected: `ordem própria no celular: ${mobile.order.join(" → ")}`,
      cause: "camada de composição mobile ausente — o celular herdaria o desktop",
      owner: "mobile-composition/builder",
      repair: "mobile-composition",
    });
  }
  checked.push("REQ-MB-02");
  if (mobile.stickyCta && !/data-nx-mobile-cta="true"/.test(html)) {
    add({
      req: "REQ-MB-02",
      dimension: "responsive",
      severity: "critical",
      expected: `CTA fixo no celular ("${mobile.stickyCta.label}")`,
      cause: "barra de ação fixa do celular não foi inserida",
      owner: "mobile-composition/builder",
      repair: "mobile-composition",
    });
  }
  checked.push("REQ-MB-03");
  if (!/@media\s*\(\s*max-width:\s*640px/.test(html)) {
    add({
      req: "REQ-MB-03",
      dimension: "responsive",
      severity: "critical",
      expected: "regras específicas para telas pequenas",
      cause: "nenhuma media query de celular encontrada",
      owner: "builder",
      repair: "mobile-composition",
    });
  }

  // ---------- FUNCTIONAL: nada morto ----------
  checked.push("REQ-FN-01");
  const dead = (html.match(/href="#"/g) ?? []).length;
  if (dead) {
    add({
      req: "REQ-FN-01",
      dimension: "functional",
      severity: "critical",
      expected: "todos os botões levam a um destino real",
      cause: `${dead} link(s) sem destino`,
      owner: "builder/cta",
      repair: "fix-dead-links",
    });
  }

  // ---------- QUALITY: parece pronto para apresentar? ----------
  const sectionCount = (html.match(/<section/g) ?? []).length;
  const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  const imgs = (html.match(/<img/g) ?? []).length;
  const noAlt = (html.match(/<img(?![^>]*alt=)/g) ?? []).length;
  checked.push("REQ-QL-01", "REQ-QL-02");
  if (sectionCount < 6 || words < 320) {
    add({
      req: "REQ-QL-01",
      dimension: "quality",
      severity: "warning",
      expected: "página com corpo suficiente para ser apresentada a um cliente",
      cause: `apenas ${sectionCount} seções e ${words} palavras`,
      owner: "architecture/copy",
      repair: "none",
    });
  }
  if (noAlt) {
    add({
      req: "REQ-QL-02",
      dimension: "quality",
      severity: "warning",
      expected: "toda imagem com descrição acessível",
      cause: `${noAlt} imagem(ns) sem alt`,
      owner: "builder",
      repair: "none",
    });
  }
  // O HTML canônico recebe a autoridade geométrica final antes desta auditoria.
  // Quando presente, ela precisa provar trilho de leitura e experiências
  // distintas — não basta conter uma media query qualquer.
  if (/nexora-responsive-composition-v\d+/.test(html)) {
    checked.push("REQ-QL-03");
    const organization = auditVisualOrganization(html);
    if (!organization.ok) {
      add({
        req: "REQ-QL-03",
        dimension: "quality",
        severity: "critical",
        expected: "organização profissional com leitura confortável no computador e no celular",
        cause: organization.issues.join("; "),
        owner: "responsive-composition",
        repair: "none",
      });
    }
  }

  const per = (d: FidelityDimension, base = 100) => {
    const list = issues.filter((i) => i.dimension === d);
    return clamp(base - list.filter((i) => i.severity === "critical").length * 34 - list.filter((i) => i.severity === "warning").length * 12);
  };
  const scores = {
    content: per("content"),
    visual: per("visual"),
    structural: per("structural"),
    intent: per("intent"),
    ux: per("ux"),
    responsive: per("responsive"),
    functional: per("functional"),
    quality: per("quality"),
    total: 0,
  };
  scores.total = clamp(
    scores.content * 0.2 +
      scores.structural * 0.16 +
      scores.visual * 0.16 +
      scores.intent * 0.12 +
      scores.responsive * 0.14 +
      scores.ux * 0.08 +
      scores.functional * 0.08 +
      scores.quality * 0.06,
  );

  return {
    version: "NGE_INTENT_FIDELITY_V1",
    ok: !issues.some((i) => i.severity === "critical"),
    scores,
    issues,
    checked,
  };
}

function inject(html: string, snippet: string): string {
  if (!snippet) return html;
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, `${snippet}</head>`);
  return `${snippet}${html}`;
}

function injectBody(html: string, snippet: string): string {
  if (!snippet) return html;
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, `${snippet}</body>`);
  return `${html}${snippet}`;
}

/** REPAIR determinístico das falhas de intenção que têm correção conhecida. */
export function repairIntentFidelity(input: FidelityInput, report: FidelityReport): { html: string; applied: string[] } {
  let html = input.html;
  const applied: string[] = [];
  const kinds = new Set(report.issues.filter((i) => i.severity === "critical" || i.repair !== "none").map((i) => i.repair));

  if (kinds.has("art-direction-css")) {
    const css = artDirectionCss(input.art);
    if (css && !/id="nexora-art-direction"/.test(html)) {
      html = inject(html, css);
      applied.push("direção de arte reaplicada (hero dominante / respiro / contraste)");
    }
  }
  if (kinds.has("mobile-composition")) {
    if (!/id="nexora-mobile-composition"/.test(html)) {
      html = inject(html, mobileCompositionCss(input.mobile));
      applied.push("composição mobile própria reaplicada (ordem + escala)");
    }
    const sticky = mobileStickyCtaHtml(input.mobile);
    if (sticky && !/data-nx-mobile-cta="true"/.test(html)) {
      html = injectBody(html, sticky);
      applied.push("CTA fixo do celular inserido");
    }
  }
  if (kinds.has("fix-dead-links") && input.ctaHref) {
    html = html.replace(/href="#"/g, `href="${input.ctaHref}"`);
    applied.push("links sem destino apontados para a ação principal");
  }
  return { html, applied };
}

/** VALIDAR → CORRIGIR → VALIDAR NOVAMENTE, com limite de rodadas. */
export function enforceIntentFidelity(
  input: FidelityInput,
  maxRounds = 2,
): { html: string; report: FidelityReport; repairs: string[] } {
  let html = input.html;
  let report = auditIntentFidelity({ ...input, html });
  const repairs: string[] = [];
  for (let round = 1; round <= maxRounds && !report.ok; round++) {
    const fixed = repairIntentFidelity({ ...input, html }, report);
    if (!fixed.applied.length) break;
    html = fixed.html;
    repairs.push(...fixed.applied.map((a) => `[round ${round}] ${a}`));
    report = auditIntentFidelity({ ...input, html });
  }
  return { html, report, repairs };
}
