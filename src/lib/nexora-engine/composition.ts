/**
 * ETAPA 8 — COMPOSITION ENGINE.
 * PAGE → SECTION → COMPONENT → CONTENT → STYLE.
 * A mesma função (ex.: SERVIÇOS) pode virar cards, lista editorial, tabela,
 * showcase, bento ou accordion — a escolha depende do contexto, não de sorteio.
 */
import type { ArchitecturePlan, AssetPlan, Briefing, ComponentNode, CompositionTree, CopyBrief, DesignSystem, PageTree, SectionNode, Strategy } from "./types";
import { fnv1a } from "./seed";
import { enforceVariantRhythm } from "./diversity";

export const VARIANTS: Record<string, string[]> = {
  hero: ["split-media", "centered-statement", "full-bleed", "editorial-overlap"],
  highlights: ["strip", "stat-band"],
  services: ["cards", "editorial-list", "table", "showcase", "bento", "accordion"],
  benefits: ["icon-grid", "alternating", "ribbon"],
  gallery: ["mosaic", "grid", "masonry"],
  about: ["split", "editorial"],
  process: ["steps", "timeline", "numbered"],
  testimonials: ["cards", "feature-quote", "grid"],
  team: ["cards", "portrait-row"],
  pricing: ["cards", "table"],
  faq: ["accordion", "two-col"],
  location: ["split", "band"],
  contact: ["split-form", "panel"],
  cta: ["banner", "split", "centered"],
  footer: ["columns", "minimal"],
};

function chooseVariant(type: string, seed: string, bias: number): string {
  const list = VARIANTS[type] ?? ["default"];
  return list[(fnv1a(`${seed}|${type}`) + bias) % list.length]!;
}

function serviceItems(b: Briefing, c: CopyBrief): Array<Record<string, string>> {
  const source = b.services.length ? b.services : b.products;
  if (source.length) {
    return source.slice(0, 8).map((name) => ({
      title: name,
      text: `${name} executado dentro do padrão da casa, com escopo combinado antes de começar.`,
    }));
  }
  // Sem dados reais: estrutura neutra, sem inventar oferta específica.
  return c.benefits.slice(0, 3).map((x) => ({ title: x.h, text: x.p }));
}

export function composeSite(args: {
  briefing: Briefing;
  strategy: Strategy;
  copy: CopyBrief;
  architecture: ArchitecturePlan;
  design: DesignSystem;
  assets: AssetPlan;
  seed: string;
}): CompositionTree {
  const { briefing: b, copy: c, strategy: s, architecture, assets, seed } = args;
  const pages: PageTree[] = architecture.pages.map((page) => {
    const rawVariants = page.sections.map((sec, i) => chooseVariant(sec.type, `${seed}|${page.slug}`, i));
    const variants = enforceVariantRhythm(rawVariants, (i) => VARIANTS[page.sections[i]!.type] ?? ["default"]);

    const sections: SectionNode[] = page.sections.map((sec, i) => {
      const media = assets.bySection[sec.id] ?? [];
      const components: ComponentNode[] = [];
      const title = c.sectionTitles[sec.type] ?? sec.purpose;

      const base = (type: string, content: Record<string, unknown>, data: Array<Record<string, string>> = []): ComponentNode => ({
        id: `${sec.id}-${type}`,
        type,
        variant: variants[i]!,
        purpose: sec.purpose,
        content,
        data,
        style: { density: sec.density },
        responsive: { mobile: "stack", tablet: "2-col", desktop: variants[i] === "editorial-list" ? "list" : "grid" },
        visualIntent: sec.visual_role,
      });

      switch (sec.type) {
        case "hero":
          components.push(
            base("hero", {
              eyebrow: b.location ? `${b.niche} · ${b.location}` : b.niche,
              headline: c.headline,
              sub: c.subheadline,
              ctaPrimary: c.ctaPrimary,
              ctaSecondary: c.ctaSecondary,
              hint: c.microcopy.ctaHint,
              image: media[0] ?? "",
            }),
          );
          break;
        case "highlights":
          components.push(base("highlights", { title }, c.hooks.slice(0, 3).map((h) => ({ title: h, text: "" }))));
          break;
        case "services":
          components.push(base("services", { title, lead: c.arguments[0] ?? "" }, serviceItems(b, c)));
          break;
        case "benefits":
          components.push(base("benefits", { title, image: media[0] ?? "" }, c.benefits.map((x) => ({ title: x.h, text: x.p }))));
          break;
        case "gallery":
          components.push(base("gallery", { title, hint: c.microcopy.galleryHint }, media.map((m) => ({ image: m }))));
          break;
        case "about":
          components.push(
            base("about", {
              title,
              text: `${c.concept === "prova antes da promessa" ? "" : ""}${s.valueProposition}. ${c.subheadline}`,
              image: media[0] ?? "",
            }),
          );
          break;
        case "process":
          components.push(
            base("process", { title }, [
              { title: "Contato", text: `Você fala com a equipe e explica o que precisa.` },
              { title: "Combinado", text: `Escopo, prazo e expectativa alinhados antes de começar.` },
              { title: "Execução", text: `O trabalho acontece no padrão combinado.` },
            ]),
          );
          break;
        case "testimonials":
          components.push(
            base(
              "testimonials",
              { title, demo: b.factsMissing.includes("testimonials") },
              b.factsMissing.includes("testimonials") ? [] : [],
            ),
          );
          break;
        case "team":
          components.push(base("team", { title }, media.map((m, k) => ({ image: m, title: `Profissional ${k + 1}`, text: "" }))));
          break;
        case "pricing":
          components.push(base("pricing", { title }, serviceItems(b, c).slice(0, 3)));
          break;
        case "faq":
          components.push(base("faq", { title }, c.objections.map((o) => ({ title: o.q, text: o.a }))));
          break;
        case "location":
          components.push(base("location", { title, address: b.address ?? "", hours: b.hours ?? "", city: b.location ?? "", image: media[0] ?? "" }));
          break;
        case "contact":
          components.push(
            base("contact", {
              title,
              hint: c.microcopy.formHint,
              whatsapp: b.contacts.whatsapp ?? "",
              phone: b.contacts.phone ?? "",
              email: b.contacts.email ?? "",
              instagram: b.contacts.instagram ?? "",
            }),
          );
          break;
        case "cta":
          components.push(base("cta", { title, lead: s.whyTheyAct, cta: c.ctaPrimary, image: media[0] ?? "" }));
          break;
        case "footer":
          components.push(base("footer", { brand: b.businessName ?? "", city: b.location ?? "" }));
          break;
        default:
          components.push(base(sec.type, { title }));
      }

      return {
        id: sec.id,
        type: sec.type,
        purpose: sec.purpose,
        reason: sec.reason,
        conversionRole: sec.conversion_role,
        visualRole: sec.visual_role,
        variant: variants[i]!,
        density: sec.density,
        components,
        media,
      };
    });

    return { slug: page.slug, name: page.name, purpose: page.purpose, sections };
  });

  return {
    version: "NGE_COMPOSITION_V1",
    pages,
    variantsUsed: pages.flatMap((p) => p.sections.map((s2) => `${s2.type}:${s2.variant}`)),
  };
}
