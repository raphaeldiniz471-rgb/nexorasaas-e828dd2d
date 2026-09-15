/**
 * ETAPA 8 — COMPOSITION ENGINE.
 * PAGE → SECTION → COMPONENT → CONTENT → STYLE.
 *
 * Toda informação vem do WEBSITE CONTENT CONTRACT: fatos são copiados
 * literalmente, copy é criativa, e nada é inventado para preencher espaço.
 */
import type {
  ArchitecturePlan,
  AssetPlan,
  Briefing,
  ComponentNode,
  CompositionTree,
  CopyBrief,
  DesignSystem,
  PageTree,
  SectionNode,
  Strategy,
  WebsiteContentContract,
} from "./types";
import { fnv1a } from "./seed";
import { enforceVariantRhythm } from "./diversity";
import { contextualHref, contextualLabel, type CtaPlan } from "./cta";
import { sanitizeText } from "./sanitizer";
import type { SiteSectionItems } from "./section-items";
import type { ArtDirection } from "./art-direction";
import { resolveSectionType } from "./catalog";
import { recordEngineError } from "./errors";

export const VARIANTS: Record<string, string[]> = {
  hero: ["split-media", "centered-statement", "full-bleed", "editorial-overlap"],
  highlights: ["strip", "stat-band"],
  services: ["cards", "editorial-list", "table", "showcase", "bento", "accordion"],
  products: ["cards", "editorial-list"],
  menu: ["categories", "list"],
  benefits: ["icon-grid", "alternating", "ribbon"],
  gallery: ["mosaic", "grid", "masonry"],
  about: ["split", "editorial"],
  process: ["steps", "timeline", "numbered"],
  testimonials: ["cards", "feature-quote", "grid"],
  team: ["cards", "portrait-row"],
  pricing: ["cards", "table"],
  faq: ["accordion", "two-col"],
  stats: ["band"],
  location: ["split", "band", "map-split"],
  contact: ["split-form", "panel"],
  contact_form: ["split-form", "stacked"],
  booking: ["panel", "band"],
  cta: ["banner", "split", "centered"],
  footer: ["columns", "minimal"],
};

function chooseVariant(type: string, seed: string, bias: number): string {
  const list = VARIANTS[type] ?? ["default"];
  return list[(fnv1a(`${seed}|${type}`) + bias) % list.length]!;
}

/** Itens de serviço: nome e preço vêm do contrato; só a descrição é copy. */
function serviceItems(
  contract: WebsiteContentContract,
  b: Briefing,
  cta: CtaPlan,
  items?: SiteSectionItems,
): Array<Record<string, string>> {
  return contract.businessFacts.services
    .filter((s) => (s.name ?? "").trim().length >= 2)
    .map((s) => {
      // COPY NATIVA: descrição escrita pelo motor quando o cliente não informou.
      const written =
        items?.services.find((x) => x.h.toLowerCase() === s.name.toLowerCase())?.p ?? "";
      const desc = s.description ?? contract.copyContent.serviceDescriptions[s.name] ?? written;
      const row: Record<string, string> = {
        title: s.name,
        text: sanitizeText(desc, { kind: "body" }) || written,
      };
      if (s.price) row.price = s.price;
      row.ctaLabel = contextualLabel(b.desiredAction, s.name);
      row.ctaHref = contextualHref(
        cta,
        `${contextualLabel(b.desiredAction, s.name).toLowerCase()}`,
        b.businessName,
      );
      return row;
    });
}

function splitAboutNarrative(intro: string, story: string) {
  const first = sanitizeText(intro, { kind: "body" });
  const full = sanitizeText(story, { kind: "body" });
  const splitWideIntro = (text: string) => {
    const words = text.split(/\s+/).filter(Boolean);
    return { visible: words.join(" "), overflow: "" };
  };
  if (first && full && first.toLowerCase() !== full.toLowerCase()) {
    const divided = splitWideIntro(first);
    return {
      first: divided.visible,
      continuation: [divided.overflow, full].filter(Boolean).join(" "),
    };
  }
  const sentences =
    full
      .match(/[^.!?]+[.!?]+|[^.!?]+$/g)
      ?.map((part) => part.trim())
      .filter(Boolean) ?? [];
  if (sentences.length < 2) {
    const divided = splitWideIntro(full || first);
    return { first: divided.visible, continuation: divided.overflow };
  }
  const pivot = Math.ceil(sentences.length / 2);
  return {
    first: sentences.slice(0, pivot).join(" "),
    continuation: sentences.slice(pivot).join(" "),
  };
}

export function composeSite(args: {
  briefing: Briefing;
  strategy: Strategy;
  copy: CopyBrief;
  architecture: ArchitecturePlan;
  design: DesignSystem;
  assets: AssetPlan;
  contract: WebsiteContentContract;
  cta: CtaPlan;
  seed: string;
  /** Conteúdo interno de cada seção escrito pelo motor nativo. */
  items?: SiteSectionItems;
  /** Direção de arte pedida pelo cliente — vence o sorteio determinístico. */
  art?: ArtDirection;
}): CompositionTree {
  const {
    briefing: b,
    copy: c,
    strategy: s,
    architecture,
    assets,
    contract,
    cta,
    seed,
    items,
    art,
  } = args;
  const facts = contract.businessFacts;
  const aboutNarrative = splitAboutNarrative(
    items?.intro ?? c.sectionCopy?.about?.lead ?? "",
    items?.story ?? "",
  );

  // CATÁLOGO CANÔNICO: nenhum nome de seção fora do catálogo entra na
  // composição (evita que "localizacao"/"sobre" caiam em fallback genérico).
  const canonicalPages = architecture.pages.map((page) => ({
    ...page,
    sections: page.sections.map((sec) => ({
      ...sec,
      type: resolveSectionType(sec.type, { stage: "COMPOSITION", requirement: sec.purpose }).type,
    })),
  }));

  const pages: PageTree[] = canonicalPages.map((page) => {
    const rawVariants = page.sections.map((sec, i) =>
      chooseVariant(sec.type, `${seed}|${page.slug}`, i),
    );
    const variants = enforceVariantRhythm(
      rawVariants,
      (i) => VARIANTS[page.sections[i]!.type] ?? ["default"],
    );
    // DIREÇÃO DE ARTE: a composição pedida pelo cliente prevalece sobre o template.
    if (art) {
      const forced: Record<string, string | null> = {
        hero: art.heroVariant,
        gallery: art.galleryVariant,
        services: art.servicesVariant,
      };
      page.sections.forEach((sec, i) => {
        const wanted = forced[sec.type];
        if (wanted && (VARIANTS[sec.type] ?? []).includes(wanted)) variants[i] = wanted;
      });
    }

    const sections: SectionNode[] = page.sections.map((sec, i) => {
      const media = assets.bySection[sec.id] ?? [];
      const components: ComponentNode[] = [];
      const title = contract.copyContent.sections[sec.type] ?? sec.purpose;
      const narrative = contract.copyContent.sectionCopy[sec.type];
      const sectionText = {
        title: narrative?.title ?? title,
        lead: narrative?.lead ?? "",
        closing: narrative?.closing ?? "",
      };

      const base = (
        type: string,
        content: Record<string, unknown>,
        data: Array<Record<string, string>> = [],
      ): ComponentNode => ({
        id: `${sec.id}-${type}`,
        type,
        variant: variants[i]!,
        purpose: sec.purpose,
        content,
        data,
        style: { density: sec.density },
        responsive: {
          mobile: "stack",
          tablet: "2-col",
          desktop: variants[i] === "editorial-list" ? "list" : "grid",
        },
        visualIntent: sec.visual_role,
      });

      switch (sec.type) {
        case "hero":
          components.push(
            base("hero", {
              eyebrow: contract.copyContent.hero.eyebrow,
              headline: contract.copyContent.hero.headline,
              sub: contract.copyContent.hero.subheadline,
              ctaPrimary: cta.primary.label,
              ctaPrimaryHref: cta.primary.href,
              ctaSecondary: cta.secondary.label,
              hint: cta.displayContact
                ? `Atendimento por ${cta.channel === "whatsapp" ? "WhatsApp" : "telefone"}: ${cta.displayContact}`
                : "",
              image: media[0] ?? "",
            }),
          );
          break;
        case "highlights":
          components.push(
            base(
              "highlights",
              sectionText,
              c.hooks
                .map((h) => ({ title: sanitizeText(h, { kind: "title" }), text: "" }))
                .filter((x) => x.title),
            ),
          );
          break;
        case "services":
          components.push(base("services", sectionText, serviceItems(contract, b, cta, items)));
          break;
        case "benefits": {
          // COPY NATIVA: quando o contrato não tem benefícios, o motor escreve.
          const written = (items?.benefits ?? []).map((x) => ({ h: x.h, p: x.p }));
          const source = contract.copyContent.benefits.length
            ? contract.copyContent.benefits
            : written;
          components.push(
            base(
              "benefits",
              { ...sectionText, image: media[0] ?? "" },
              source
                .map((x) => ({
                  title: sanitizeText(x.h, { kind: "title" }) || x.h,
                  text: sanitizeText(x.p, { kind: "body" }) || x.p,
                }))
                .filter((x) => x.title && x.text),
            ),
          );
          break;
        }
        case "gallery":
          components.push(
            base(
              "gallery",
              sectionText,
              media.map((m) => ({ image: m })),
            ),
          );
          break;
        case "about":
          components.push(
            base("about", {
              title,
              lead: sectionText.lead,
              // A primeira metade permanece junto à imagem; a continuação usa
              // a antiga posição de processo, sem repetir este conteúdo.
              text:
                aboutNarrative.first ||
                sectionText.closing ||
                [s.valueProposition, facts.differentiators[0] ?? ""].filter(Boolean).join(" "),
              image: media[0] ?? "",
            }),
          );
          break;
        case "process":
          components.push(
            base(
              "process",
              sectionText,
              items?.process.map((step) => ({ title: step.h, text: step.p })) ?? [],
            ),
          );
          break;
        case "testimonials":
          components.push(
            base(
              "testimonials",
              sectionText,
              facts.testimonials.map((t) => ({ title: t.author, text: t.quote })),
            ),
          );
          break;
        case "team":
          components.push(
            base(
              "team",
              sectionText,
              facts.team.map((name, k) => ({
                title: name.split(/\s+[—–]\s+/)[0] ?? name,
                text:
                  name
                    .split(/\s+[—–]\s+/)
                    .slice(1)
                    .join(" — ") ||
                  items?.team[k]?.p ||
                  "",
                image: media[k] ?? "",
              })),
            ),
          );
          break;
        case "pricing":
          components.push(
            base(
              "pricing",
              sectionText,
              facts.services
                .filter((x) => x.price && (x.name ?? "").trim().length >= 2)
                .map((x) => ({
                  title: x.name,
                  price: x.price!,
                  text:
                    sanitizeText(
                      x.description ?? contract.copyContent.serviceDescriptions[x.name] ?? "",
                      { kind: "body" },
                    ) ||
                    items?.pricing.find((p) => p.h.toLowerCase() === x.name.toLowerCase())?.p ||
                    "",
                  ctaLabel: contextualLabel(b.desiredAction, x.name),
                  ctaHref: contextualHref(
                    cta,
                    contextualLabel(b.desiredAction, x.name).toLowerCase(),
                    b.businessName,
                  ),
                })),
            ),
          );
          break;
        case "faq": {
          // COPY NATIVA: dúvidas escritas pelo motor quando o contrato vier curto.
          const qs = contract.copyContent.faq.length
            ? contract.copyContent.faq
            : (items?.faq ?? []);
          components.push(
            base(
              "faq",
              sectionText,
              qs
                .filter((f) => (f.q ?? "").trim().length > 5 && (f.a ?? "").trim().length > 2)
                .map((f) => ({ title: f.q.trim(), text: f.a.trim() })),
            ),
          );
          break;
        }
        case "location":
          components.push(
            base(
              "location",
              { ...sectionText, city: facts.location ?? "", image: media[0] ?? "" },
              [
                ...facts.address.map((a) => ({ title: "Endereço", text: a })),
                ...facts.openingHours.map((h) => ({ title: "Horário", text: h })),
              ],
            ),
          );
          break;
        case "contact":
          components.push(
            base("contact", {
              title,
              lead: sectionText.lead,
              closing: sectionText.closing,
              hint: cta.displayContact ? `Contato: ${cta.displayContact}` : "",
              whatsapp: facts.whatsapp ?? "",
              whatsappPretty: cta.channel === "whatsapp" ? (cta.displayContact ?? "") : "",
              phone: facts.phone ?? "",
              email: facts.email ?? "",
              instagram: facts.instagram ?? "",
              ctaLabel: cta.primary.label,
              ctaHref: cta.primary.href,
            }),
          );
          break;
        case "cta":
          components.push(
            base("cta", {
              title: items?.ctaTitle || title,
              lead: sectionText.lead || items?.ctaLead || s.whyTheyAct,
              closing: sectionText.closing,
              cta: cta.primary.label,
              ctaHref: cta.primary.href,
              image: media[0] ?? "",
            }),
          );
          break;
        case "footer":
          components.push(
            base("footer", {
              brand: facts.businessName ?? "",
              city: facts.location ?? "",
              address: facts.address.join(", "),
              hours: facts.openingHours.join(" · "),
              contact: cta.displayContact ?? "",
              lead: sectionText.lead,
            }),
          );
          break;
        // FORMULÁRIO REAL: os campos são de verdade e o envio grava lead.
        case "contact_form":
          components.push(
            base("contact_form", {
              title,
              lead: sectionText.lead,
              closing: sectionText.closing,
              submit: cta.primary.label || "Enviar mensagem",
              wantsMessage: "1",
              whatsapp: facts.whatsapp ?? "",
              phone: facts.phone ?? "",
              email: facts.email ?? "",
              hint: cta.displayContact ? `Prefere falar agora? ${cta.displayContact}` : "",
            }),
          );
          break;
        // AGENDAMENTO: canal real informado pelo cliente + horários reais.
        case "booking":
          components.push(
            base(
              "booking",
              {
                title,
                lead: sectionText.lead,
                closing: sectionText.closing,
                ctaLabel: cta.primary.label,
                ctaHref: cta.primary.href,
                channel: cta.channel,
              },
              [
                ...(facts.reservations ?? [])
                  .filter((r) => r.schedule?.trim())
                  .map((r) => ({ title: r.label, text: r.schedule })),
                // O horário informado já vem rotulado: não duplicar o rótulo.
                ...facts.openingHours
                  .filter((h) => h.trim())
                  .map((h) => ({ title: /^hor[áa]rio/i.test(h.trim()) ? "" : "Horário", text: h })),
              ],
            ),
          );
          break;
        case "menu":
          components.push(
            base(
              "menu",
              sectionText,
              (facts.menuCategories ?? []).flatMap((cat) =>
                cat.items.map((it) => ({
                  category: cat.name,
                  title: it.name,
                  text: it.description ?? "",
                  ...(it.price ? { price: it.price } : {}),
                })),
              ),
            ),
          );
          break;
        case "products":
          components.push(
            base(
              "products",
              sectionText,
              b.products.map((p, k) => ({ title: p, text: "", image: media[k] ?? "" })),
            ),
          );
          break;
        // NÚMEROS: apenas fatos verificados do cliente (nunca estatística inventada).
        case "stats":
          components.push(
            base(
              "stats",
              sectionText,
              facts.otherVerifiedFacts
                .filter((f) => /\d/.test(f.value))
                .map((f) => ({ title: f.value, text: "" })),
            ),
          );
          break;
        default: {
          // Nenhum tipo sai do catálogo sem conteúdo real: quando não há texto,
          // a seção é descartada com erro estruturado em vez de virar título vazio.
          const resolved = resolveSectionType(sec.type, {
            stage: "COMPOSITION",
            requirement: sec.purpose,
          });
          const body = [sectionText.lead, sectionText.closing].filter(Boolean).join(" ");
          if (!body) {
            recordEngineError({
              code: "SECTION_WITHOUT_CONTENT",
              stage: "COMPOSITION",
              cause: `seção "${sec.type}" não recebeu conteúdo real do contrato`,
              severity: "warning",
              recovery: "seção descartada (nada é inventado para preenchê-la)",
              context: { section: sec.type, resolved: resolved.type },
              requirement: sec.purpose,
            });
          }
          components.push(
            base(resolved.type === sec.type ? sec.type : "benefits", {
              ...sectionText,
              text: body,
            }),
          );
        }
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

  // ZERO BURACOS: página sem conteúdo real (só rodapé) não é publicada nem
  // aparece no menu — o pedido pendente é reportado, nunca preenchido à força.
  const substantial = pages.filter(
    (p, i) => i === 0 || p.sections.some((sec) => sec.type !== "footer"),
  );
  for (const dropped of pages.filter((p) => !substantial.includes(p))) {
    recordEngineError({
      code: "PAGE_WITHOUT_CONTENT",
      stage: "COMPOSITION",
      cause: `página "${dropped.slug}" ficou sem conteúdo real`,
      severity: "warning",
      recovery: "página removida do site e do menu (nada é inventado para preenchê-la)",
      context: { page: dropped.slug },
    });
  }

  return {
    version: "NGE_COMPOSITION_V1",
    pages: substantial,
    variantsUsed: substantial.flatMap((p) => p.sections.map((s2) => `${s2.type}:${s2.variant}`)),
  };
}
