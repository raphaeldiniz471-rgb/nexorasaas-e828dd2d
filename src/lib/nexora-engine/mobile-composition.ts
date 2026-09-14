/**
 * NEXORA — MOBILE COMPOSITION (experiência projetada, não desktop reduzido).
 *
 * O celular recebe: ORDEM PRÓPRIA de seções (derivada da intenção comercial),
 * navegação própria, CTA principal sempre acessível (barra fixa) e escala
 * própria. Compartilha conteúdo, identidade e dados com o desktop.
 */
import type { CompositionTree } from "./types";
import type { CtaPlan } from "./cta";

export type MobilePlan = {
  version: "NGE_MOBILE_V1";
  /** Ordem das seções no celular (tipos), diferente do desktop quando faz sentido. */
  order: string[];
  /** Seções que no celular entram colapsadas/compactas. */
  collapsed: string[];
  stickyCta: { label: string; href: string } | null;
  reasons: string[];
};

/** Peso de cada seção por intenção comercial. Menor = mais acima no celular. */
const INTENT_WEIGHT: Record<string, Record<string, number>> = {
  agendar: { hero: 0, services: 1, pricing: 2, team: 3, benefits: 4, gallery: 5, testimonials: 6, about: 7, process: 8, faq: 9, location: 10, contact: 11, cta: 12, footer: 99 },
  comprar: { hero: 0, services: 1, pricing: 2, benefits: 3, testimonials: 4, gallery: 5, faq: 6, about: 7, process: 8, team: 9, location: 10, contact: 11, cta: 12, footer: 99 },
  contato: { hero: 0, benefits: 1, services: 2, about: 3, testimonials: 4, gallery: 5, team: 6, process: 7, faq: 8, location: 9, contact: 10, cta: 11, footer: 99 },
  informar: { hero: 0, about: 1, services: 2, benefits: 3, gallery: 4, team: 5, process: 6, testimonials: 7, faq: 8, location: 9, contact: 10, cta: 11, footer: 99 },
};

export function buildMobilePlan(args: {
  tree: CompositionTree;
  desiredAction: string;
  cta: CtaPlan;
}): MobilePlan {
  const { tree, desiredAction, cta } = args;
  const page = tree.pages[0];
  const types = (page?.sections ?? []).map((s) => s.type);
  const key = /agend|reserv|marcar/i.test(desiredAction)
    ? "agendar"
    : /compr|assin|pedir|encomend/i.test(desiredAction)
      ? "comprar"
      : /contat|falar|whats|or[çc]ament/i.test(desiredAction)
        ? "contato"
        : "informar";
  const weights = INTENT_WEIGHT[key]!;

  const order = types
    .map((t, i) => ({ t, i, w: weights[t] ?? 50 }))
    .sort((a, b) => (a.w === b.w ? a.i - b.i : a.w - b.w))
    .map((x) => x.t);

  const collapsed = types.filter((t) => t === "faq" || t === "process");
  const reasons = [
    `ordem do celular derivada da intenção "${key}": o que gera ação sobe, o que é contexto desce`,
    "CTA principal fica em barra fixa no rodapé da tela, sempre alcançável pelo polegar",
    collapsed.length ? `no celular ${collapsed.join(" e ")} entram colapsados para não alongar a rolagem` : "",
  ].filter(Boolean);

  return {
    version: "NGE_MOBILE_V1",
    order,
    collapsed,
    stickyCta: cta.primary.label && cta.primary.href ? { label: cta.primary.label, href: cta.primary.href } : null,
    reasons,
  };
}

const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** CSS + markup da composição mobile própria (idempotente por id). */
export function mobileCompositionCss(plan: MobilePlan): string {
  const orders = plan.order
    .map((type, i) => `main>section[data-section="${type}"],main>section#${type}{order:${i + 1}}`)
    .join("\n");
  return `<style id="nexora-mobile-composition" data-order="${esc(plan.order.join(","))}">
@media(max-width:640px){
main{display:flex;flex-direction:column}
${orders}
main>footer,footer.site-footer{order:999}
${plan.stickyCta ? `main{padding-bottom:5.25rem}` : ""}
.nx-mobile-cta{display:flex!important}
}
.nx-mobile-cta{display:none;position:fixed;left:0;right:0;bottom:0;z-index:80;padding:.6rem .9rem calc(.6rem + env(safe-area-inset-bottom));background:color-mix(in srgb,var(--bg) 92%,transparent);backdrop-filter:blur(12px);border-top:1px solid var(--border)}
.nx-mobile-cta a{flex:1;display:inline-flex;align-items:center;justify-content:center;min-height:50px;border-radius:${"var(--radius)"};background:var(--primary);color:var(--on-primary);font-weight:700;text-decoration:none}
</style>`;
}

export function mobileStickyCtaHtml(plan: MobilePlan): string {
  if (!plan.stickyCta) return "";
  const ext = /^https?:/i.test(plan.stickyCta.href) ? ' target="_blank" rel="noopener"' : "";
  return `<div class="nx-mobile-cta" data-nx-mobile-cta="true"><a href="${esc(plan.stickyCta.href)}"${ext}>${esc(plan.stickyCta.label)}</a></div>`;
}

export function mobileDirective(plan: MobilePlan): string {
  return [
    "## COMPOSIÇÃO MOBILE (EXPERIÊNCIA PRÓPRIA, NÃO É DESKTOP REDUZIDO)",
    `- Ordem obrigatória no celular: ${plan.order.join(" → ")}`,
    plan.stickyCta ? `- CTA fixo no celular: "${plan.stickyCta.label}"` : "",
    ...plan.reasons.map((r) => `- ${r}`),
  ]
    .filter(Boolean)
    .join("\n");
}
