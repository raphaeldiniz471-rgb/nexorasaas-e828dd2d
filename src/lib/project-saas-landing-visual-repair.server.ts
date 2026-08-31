/**
 * Nexora — SAAS_LANDING_VISUAL_REPAIR (determinístico, sem IA externa)
 *
 * Antes de bloquear a entrega por LOW_VISUAL_QUALITY, o pipeline tenta reparar
 * nativamente os defeitos recuperáveis da landing SaaS:
 *  - Hero sem CTA primário → CTA gerado a partir do contexto do projeto.
 *  - Hero sem imagem → imagem curada do nicho.
 *  - Menos de 3 imagens distintas → imagens do nicho distribuídas nas seções
 *    visuais (benefícios, funcionalidades, prova social, cta...).
 *
 * O bloqueio só permanece se o reparo não for possível (ex.: hero ausente).
 */
import { pickNicheImages } from "./site-image-search.server";
import type { LandingSection } from "./project-saas-landing-visual-auditor";

const IMAGE_CAPABLE = [
  "hero", "benefits", "features", "how-it-works", "howitworks",
  "testimonials", "gallery", "about", "cta", "showcase", "pricing",
];

type Ctx = { niche?: string | null; projectName?: string | null; seed?: string | number };

function props(section: LandingSection): Record<string, unknown> {
  if (!section.props || typeof section.props !== "object") section.props = {};
  return section.props as Record<string, unknown>;
}

function nichePool(ctx: Ctx): string[] {
  const out: string[] = [];
  for (let v = 0; v < 6; v++) {
    const picked = pickNicheImages(ctx.niche ?? "saas", `${ctx.seed ?? "nexora"}-${v}`);
    for (const url of [picked.hero, picked.benefits, picked.features]) {
      if (typeof url === "string" && url && !out.includes(url)) out.push(url);
    }
    if (out.length >= 8) break;
  }
  return out;
}

export function repairSaaSLandingVisual(
  sections: LandingSection[],
  ctx: Ctx = {},
): { repaired: boolean; notes: string[] } {
  const notes: string[] = [];
  if (!Array.isArray(sections) || sections.length === 0) return { repaired: false, notes };

  const pool = nichePool(ctx);
  const used = new Set<string>();
  for (const s of sections) {
    const img = props(s)["image"];
    if (typeof img === "string" && img) used.add(img);
  }
  const nextImage = (): string | undefined => pool.find((u) => !used.has(u)) ?? pool[0];

  let repaired = false;

  // 0. Rótulos técnicos → títulos comerciais.
  const LABEL_FIX: Record<string, string> = {
    "home": "Bem-vindo",
    "hero": "Transforme seu negócio hoje",
    "benefits": "Por que escolher a gente",
    "benefícios": "Por que escolher a gente",
    "features": "Tudo o que você precisa em um só lugar",
    "funcionalidades": "Tudo o que você precisa em um só lugar",
    "serviços": "O que fazemos por você",
    "how it works": "Como funciona na prática",
    "how-it-works": "Como funciona na prática",
    "pricing": "Planos para cada momento",
    "preços": "Planos para cada momento",
    "faq": "Dúvidas frequentes",
    "perguntas": "Dúvidas frequentes",
    "cta": "Pronto para começar?",
  };
  for (const s of sections) {
    const key = (s.title ?? "").trim().toLowerCase();
    if (!key) continue;
    const fix = LABEL_FIX[key];
    if (fix) {
      s.title = fix;
      notes.push(`TECHNICAL_LABEL_REPAIRED:${key}`);
      repaired = true;
    }
  }


  // 1. Hero: CTA primário + imagem.
  const hero = sections.find((s) => (s.kind || "").toLowerCase() === "hero");
  if (hero) {
    const p = props(hero);
    const cta = p["primaryCta"] as { label?: string; href?: string } | undefined;
    if (!cta?.label || !cta?.href) {
      p["primaryCta"] = {
        label: cta?.label || "Começar agora",
        href: cta?.href || "#contato",
      };
      notes.push("HERO_CTA_REPAIRED");
      repaired = true;
    }
    if (typeof p["image"] !== "string" || !(p["image"] as string)) {
      const url = nextImage();
      if (url) {
        p["image"] = url;
        used.add(url);
        notes.push("HERO_IMAGE_REPAIRED");
        repaired = true;
      }
    }
  }

  // 2. Mínimo de 3 imagens distintas nas seções visuais.
  if (used.size < 3) {
    for (const s of sections) {
      if (used.size >= 3) break;
      const kind = (s.kind || "").toLowerCase();
      if (!IMAGE_CAPABLE.includes(kind)) continue;
      const p = props(s);
      if (typeof p["image"] === "string" && p["image"]) continue;
      const url = nextImage();
      if (!url) break;
      p["image"] = url;
      used.add(url);
      notes.push(`SECTION_IMAGE_REPAIRED:${kind}`);
      repaired = true;
    }
  }

  return { repaired, notes };
}
