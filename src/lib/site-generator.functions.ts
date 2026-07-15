import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { aiGateway } from "./ai/gateway.server";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import {
  analyzePrompt,
  fetchNicheLibrary,
  briefingForPrompt,
  buildLibrarySkeleton,
  ensureBrand,
  validateAgainstBlueprint,
  blueprintFor,
  type PromptAnalysis,
} from "./site-brain.server";
import { generateBrandName, brandLeaksPrompt } from "./site-brand-engine.server";
import { TASTE_SKILLS_DIRECTIVE } from "./taste-skills";
import { runWithQualityGate, QualityGateFailure, evaluateSiteSpec, logQualityFallback, buildSemanticRetryDirective } from "./quality-gate.server";


const FONT_OPTIONS = [
  "Inter",
  "Manrope",
  "Plus Jakarta Sans",
  "Space Grotesk",
  "Sora",
  "Outfit",
  "Lexend",
  "Bricolage Grotesque",
] as const;

const SiteSchema = z.object({
  brand: z.string(),
  tagline: z.string(),
  palette: z.object({
    bg: z.string(),
    surface: z.string(),
    text: z.string(),
    muted: z.string(),
    accent: z.string(),
    accent2: z.string(),
  }),
  font: z.string(),
  hero: z.object({
    eyebrow: z.string(),
    headline: z.string(),
    sub: z.string(),
    ctaPrimary: z.string(),
    ctaSecondary: z.string(),
  }),
  features: z
    .array(z.object({ title: z.string(), desc: z.string(), icon: z.string() }))
    .min(4)
    .max(8),
  stats: z
    .array(z.object({ value: z.string(), label: z.string() }))
    .min(2)
    .max(4),
  testimonials: z
    .array(z.object({ quote: z.string(), name: z.string(), role: z.string() }))
    .min(2)
    .max(6),
  pricing: z
    .array(
      z.object({
        name: z.string(),
        price: z.string(),
        features: z.array(z.string()).min(2).max(8),
        highlight: z.boolean(),
      }),
    )
    .min(2)
    .max(4),
  faq: z
    .array(z.object({ q: z.string(), a: z.string() }))
    .min(3)
    .max(8),
  cta: z.object({ headline: z.string(), sub: z.string(), button: z.string() }),
  footer: z.string(),
  contact: z.object({
    phone: z.string(),
    email: z.string(),
    address: z.string(),
    whatsapp: z.string(),
    instagram: z.string(),
  }),
  imageKeywords: z.array(z.string()).min(3).max(6),
  images: z.object({ hero: z.string(), gallery: z.array(z.string()).min(3).max(6) }),
  style: z
    .object({
      layout: z.enum(["minimal", "bold", "classic"]),
      density: z.enum(["compact", "spacious"]),
      mood: z.string(),
      heroVariant: z.enum(["center", "split", "bento"]).optional(),
      featuresVariant: z.enum(["grid", "bento", "timeline"]).optional(),
      testimonialsVariant: z.enum(["grid", "masonry", "wall"]).optional(),
      faqVariant: z.enum(["accordion", "two-col"]).optional(),
      navVariant: z.enum(["minimal", "centered", "split", "pill"]).optional(),
      footerVariant: z.enum(["minimal", "columns", "bold", "split"]).optional(),
      ctaVariant: z.enum(["card", "banner", "split"]).optional(),
      cardRadius: z.enum(["sm", "md", "lg", "xl"]).optional(),
      buttonShape: z.enum(["pill", "rounded", "square"]).optional(),
      sectionOrder: z.array(z.string()).optional(),
      accentStyle: z.enum(["gradient", "solid", "outline"]).optional(),
    })
    .optional(),
  sales: z
    .object({
      problem: z
        .object({
          headline: z.string(),
          items: z.array(z.object({ title: z.string(), desc: z.string() })).min(2).max(6),
        })
        .optional(),
      solution: z
        .object({
          headline: z.string(),
          sub: z.string().optional(),
          items: z
            .array(z.object({ title: z.string(), desc: z.string(), icon: z.string().optional() }))
            .min(2)
            .max(6),
        })
        .optional(),
      process: z
        .object({
          headline: z.string(),
          steps: z
            .array(z.object({ title: z.string(), desc: z.string() }))
            .min(3)
            .max(6),
        })
        .optional(),
      comparison: z
        .object({
          headline: z.string(),
          usLabel: z.string(),
          themLabel: z.string(),
          rows: z
            .array(z.object({ label: z.string(), us: z.string(), them: z.string() }))
            .min(3)
            .max(8),
        })
        .optional(),
      guarantee: z
        .object({ headline: z.string(), days: z.string(), sub: z.string() })
        .optional(),
      bonuses: z
        .object({
          headline: z.string(),
          items: z
            .array(z.object({ title: z.string(), value: z.string().optional(), desc: z.string() }))
            .min(2)
            .max(6),
        })
        .optional(),
      offer: z
        .object({
          headline: z.string(),
          price: z.string(),
          oldPrice: z.string().optional(),
          installments: z.string().optional(),
          conditions: z.array(z.string()).min(1).max(8),
          button: z.string(),
        })
        .optional(),
      urgency: z
        .object({ headline: z.string(), sub: z.string() })
        .optional(),
      ctaMid: z
        .object({ headline: z.string(), button: z.string() })
        .optional(),
    })
    .optional(),
});

const DraftSiteSchema = z
  .object({
    brand: z.string().optional(),
    tagline: z.string().optional(),
    palette: z
      .object({
        bg: z.string().optional(),
        surface: z.string().optional(),
        text: z.string().optional(),
        muted: z.string().optional(),
        accent: z.string().optional(),
        accent2: z.string().optional(),
      })
      .partial()
      .optional(),
    font: z.string().optional(),
    hero: z
      .object({
        eyebrow: z.string().optional(),
        headline: z.string().optional(),
        sub: z.string().optional(),
        ctaPrimary: z.string().optional(),
        ctaSecondary: z.string().optional(),
      })
      .partial()
      .optional(),
    features: z
      .array(
        z
          .object({
            title: z.string().optional(),
            desc: z.string().optional(),
            icon: z.string().optional(),
          })
          .partial(),
      )
      .optional(),
    stats: z
      .array(z.object({ value: z.string().optional(), label: z.string().optional() }).partial())
      .optional(),
    testimonials: z
      .array(
        z
          .object({
            quote: z.string().optional(),
            name: z.string().optional(),
            role: z.string().optional(),
          })
          .partial(),
      )
      .optional(),
    pricing: z
      .array(
        z
          .object({
            name: z.string().optional(),
            price: z.string().optional(),
            features: z.array(z.string()).optional(),
            highlight: z.boolean().optional(),
          })
          .partial(),
      )
      .optional(),
    faq: z
      .array(z.object({ q: z.string().optional(), a: z.string().optional() }).partial())
      .optional(),
    cta: z
      .object({
        headline: z.string().optional(),
        sub: z.string().optional(),
        button: z.string().optional(),
      })
      .partial()
      .optional(),
    footer: z.string().optional(),
    contact: z
      .object({
        phone: z.string().optional(),
        email: z.string().optional(),
        address: z.string().optional(),
        whatsapp: z.string().optional(),
        instagram: z.string().optional(),
      })
      .partial()
      .optional(),
  })
  .passthrough();

export type SiteSpec = z.infer<typeof SiteSchema>;

type SiteContact = SiteSpec["contact"];

const DEFAULT_SITE: SiteSpec = {
  brand: "Studio Prime",
  tagline: "Presença digital com padrão premium.",
  palette: {
    bg: "#0B1020",
    surface: "#121A30",
    text: "#F5F7FB",
    muted: "#9AA5BF",
    accent: "#7C3AED",
    accent2: "#22D3EE",
  },
  font: "Manrope",
  hero: {
    eyebrow: "ALTA PERFORMANCE",
    headline: "Sua marca com presença premium",
    sub: "Estrutura clara, visual forte e copy pensada para transformar visitas em pedidos.",
    ctaPrimary: "Quero começar",
    ctaSecondary: "Ver proposta",
  },
  features: [
    {
      title: "Posicionamento forte",
      desc: "Comunicação clara para mostrar valor logo no primeiro impacto.",
      icon: "✨",
    },
    {
      title: "Oferta organizada",
      desc: "Serviços, diferenciais e provas apresentados de forma simples e objetiva.",
      icon: "📌",
    },
    {
      title: "Visual premium",
      desc: "Paleta, tipografia e seções com cara de empresa consolidada.",
      icon: "🎯",
    },
    {
      title: "Conversão direta",
      desc: "CTAs estratégicos para facilitar contato e fechamento.",
      icon: "🚀",
    },
    {
      title: "Atendimento próximo",
      desc: "Resposta rápida e acompanhamento humano em cada etapa do processo.",
      icon: "💬",
    },
    {
      title: "Resultado mensurável",
      desc: "Acompanhamento de métricas e ajustes contínuos para crescer com previsibilidade.",
      icon: "📈",
    },
  ],
  stats: [
    { value: "+250", label: "projetos entregues" },
    { value: "24h", label: "tempo médio de resposta" },
    { value: "98%", label: "clientes recomendam" },
    { value: "4.9/5", label: "avaliação média" },
  ],
  testimonials: [
    {
      quote: "Nosso site passou a transmitir muito mais autoridade e os contatos cresceram em poucas semanas.",
      name: "Marcos Lima",
      role: "Empresário",
    },
    {
      quote: "A estrutura ficou clara e começou a gerar mais reuniões qualificadas todo mês.",
      name: "Ana Souza",
      role: "Gestora comercial",
    },
    {
      quote: "Visual profissional de verdade, sem cara genérica. Recomendo sem pensar duas vezes.",
      name: "Rafael Costa",
      role: "Fundador",
    },
    {
      quote: "Equipe atenciosa, entregou exatamente o que precisávamos com agilidade impressionante.",
      name: "Juliana Mendes",
      role: "Diretora de marketing",
    },
  ],
  pricing: [
    {
      name: "Essencial",
      price: "R$ 1.490",
      features: ["Página principal otimizada", "Seções estratégicas de conversão", "CTA de contato integrado"],
      highlight: false,
    },
    {
      name: "Profissional",
      price: "R$ 2.490",
      features: [
        "Estrutura completa de vendas",
        "Copy premium orientada a conversão",
        "Design responsivo e fluido",
        "Provas sociais e depoimentos",
        "SEO técnico básico incluído",
      ],
      highlight: true,
    },
    {
      name: "Elite",
      price: "R$ 3.990",
      features: ["Tudo do Profissional", "Páginas extras dedicadas", "Personalização avançada", "Suporte prioritário"],
      highlight: false,
    },
  ],
  faq: [
    {
      q: "O site funciona no celular?",
      a: "Sim. A estrutura é ajustada para mobile, tablet e desktop com performance otimizada.",
    },
    {
      q: "Posso editar depois?",
      a: "Sim. O conteúdo pode ser ajustado a qualquer momento, sem precisar reconstruir nada.",
    },
    {
      q: "Serve para qualquer nicho?",
      a: "Sim. A base é adaptada conforme o tipo de negócio descrito, com copy e visual específicos.",
    },
    {
      q: "Em quanto tempo fica pronto?",
      a: "A primeira versão sai em minutos. Ajustes finos podem ser feitos imediatamente.",
    },
    {
      q: "Tem suporte depois da entrega?",
      a: "Sim. Você tem acompanhamento contínuo para evoluir o site conforme o negócio cresce.",
    },
  ],
  cta: {
    headline: "Pronto para publicar algo à altura da sua marca?",
    sub: "Receba uma estrutura clara, bonita e pronta para apresentar seu negócio com mais autoridade.",
    button: "Quero meu site",
  },
  footer: "© Studio Prime. Todos os direitos reservados.",
  contact: {
    phone: "",
    email: "",
    address: "",
    whatsapp: "",
    instagram: "",
  },
  imageKeywords: ["modern office", "creative team", "premium workspace"],
  images: {
    hero: "",
    gallery: ["", "", ""],
  },
};

function cleanText(value: string | undefined, fallback: string) {
  const text = value
    ?.replace(/```json|```/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  return text && text.length > 0 ? text : fallback;
}

function cleanHex(value: string | undefined, fallback: string) {
  const hex = value?.trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex ?? "") && hex ? hex : fallback;
}

function extractBriefingValue(prompt: string, label: RegExp) {
  const block = prompt.match(/═══ BRIEFING DO CLIENTE ═══[\s\S]*/i)?.[0] ?? prompt;
  return block.match(new RegExp(`-\\s*(?:${label.source})\\s*:\\s*([^\\n]+(?:\\n\\s{2,}[^\\n-][^\\n]*)*)`, "i"))?.[1]
    ?.replace(/^"|"$/g, "")
    .trim() ?? "";
}

function extractLockedSiteName(prompt: string) {
  return extractBriefingValue(prompt, /Nome(?:\s+do\s+neg[óo]cio)?|Produto\/Servi[çc]o|Produto|Nome\s+da\s+oferta/)
    .split("—")[0]
    .replace(/^"|"$/g, "")
    .trim();
}

function extractLockedPalette(prompt: string): SiteSpec["palette"] | null {
  const tokens = prompt.match(/Tokens obrigat[óo]rios:\s*mood=\S+\s+surface=(#?[0-9A-Fa-f]+)\s+surfaceMuted=(#?[0-9A-Fa-f]+)\s+text=(#?[0-9A-Fa-f]+)\s+textMuted=(#?[0-9A-Fa-f]+)\s+primary=(#?[0-9A-Fa-f]+)\s+accent=(#?[0-9A-Fa-f]+)/);
  if (tokens) {
    const [, bg, surface, text, muted, accent, accent2] = tokens;
    return { bg: cleanHex(bg, "#FFFFFF"), surface: cleanHex(surface, "#F8FAFC"), text: cleanHex(text, "#0F172A"), muted: cleanHex(muted, "#475569"), accent: cleanHex(accent, "#0F172A"), accent2: cleanHex(accent2, "#2563EB") };
  }
  if (/\b(branco|branca|claro|clara|clean|light)\b/i.test(prompt)) {
    return { bg: "#FFFFFF", surface: "#F8FAFC", text: "#0F172A", muted: "#475569", accent: "#0F172A", accent2: "#2563EB" };
  }
  return null;
}

function lockedImageKeywords(prompt: string, niche: string) {
  const p = prompt.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/\b(curso|mentoria|treinamento)\b/.test(p) && /\b(venda|vendas|vender|dinheiro|dolar|lucro|faturamento|receita)\b/.test(p)) {
    return ["online sales course instructor", "entrepreneur holding cash money", "revenue chart going up", "sales training workshop", "dollar bills business growth"];
  }
  if (/\b(culinaria|cozinha|chef|receita|gastronomia)\b/.test(p)) {
    return ["chef cooking professional kitchen", "cooking class people kitchen", "hands preparing food ingredients", "culinary course chef instructor", "fresh recipe kitchen lesson"];
  }
  return [`${niche} professional photography`, `${niche} service in action`, `${niche} customer experience`, `${niche} premium details`, `${niche} editorial 4k`];
}

function extractLockedTestimonials(prompt: string): SiteSpec["testimonials"] {
  const raw = extractBriefingValue(prompt, /Depoimentos?/);
  if (!raw) return [];
  return raw.split(/\n|;/).map((line) => line.replace(/^[-–•]\s*/, "").trim()).filter(Boolean).slice(0, 4).map((line, i) => {
    const [name, result, role] = line.split("|").map((p) => p.trim());
    return { name: name || `Cliente ${i + 1}`, quote: result || line, role: role || "Cliente" };
  });
}

function applySiteBriefingLocks(site: SiteSpec, prompt: string): SiteSpec {
  const lockedName = extractLockedSiteName(prompt);
  const palette = extractLockedPalette(prompt);
  const testimonials = extractLockedTestimonials(prompt);
  const cta = extractBriefingValue(prompt, /CTA/);
  const offer = extractBriefingValue(prompt, /Oferta/);
  return {
    ...site,
    brand: lockedName || site.brand,
    palette: palette ?? site.palette,
    testimonials: testimonials.length ? testimonials.concat(site.testimonials).slice(0, 4) : site.testimonials,
    hero: { ...site.hero, ctaPrimary: cta || site.hero.ctaPrimary },
    cta: { ...site.cta, button: cta || site.cta.button, headline: offer || site.cta.headline },
    footer: lockedName ? `© ${lockedName}. Todos os direitos reservados.` : site.footer,
  };
}

function cleanFont(value: string | undefined) {
  const match = FONT_OPTIONS.find((font) => font.toLowerCase() === value?.trim().toLowerCase());
  return match ?? DEFAULT_SITE.font;
}

function extractContact(prompt: string): SiteContact {
  const email = prompt.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)?.[0] ?? "";
  const phone = prompt.match(/(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?(?:9\d{4}|\d{4})-?\d{4}/)?.[0] ?? "";
  const whatsapp =
    prompt.match(
      /(?:whatsapp|zap)[:\s-]*((?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?(?:9\d{4}|\d{4})-?\d{4})/i,
    )?.[1] ?? phone;
  const instagram =
    prompt
      .match(/(?:instagram|insta|@)(?:[:\s-]*)?(@?[a-z0-9._]{2,30})/i)?.[1]
      ?.replace(/^@?/, "@") ?? "";
  const address =
    prompt
      .split(/\n+/)
      .map((line) => line.trim())
      .find((line) =>
        /(rua|avenida|av\.?|travessa|alameda|praça|rodovia|estrada|bairro|cep|n[ºo°]?|numero|número)/i.test(
          line,
        ),
      ) ?? "";

  return { phone, email, address, whatsapp, instagram };
}

function extractJsonObject(text: string) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1];
  const raw = fenced ?? text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  if (!raw) return null;
  try {
    return DraftSiteSchema.parse(JSON.parse(raw));
  } catch {
    try {
      const repaired = raw
        .replace(/,\s*}/g, "}")
        .replace(/,\s*]/g, "]")
        // eslint-disable-next-line no-control-regex
        .replace(/[\x00-\x1F\x7F]/g, "");
      return DraftSiteSchema.parse(JSON.parse(repaired));
    } catch {
      return null;
    }
  }
}

function normalizeSite(draft: z.infer<typeof DraftSiteSchema>): SiteSpec {
  const raw = draft as Record<string, unknown>;
  const identity = (raw.identidade_visual ?? {}) as Record<string, unknown>;
  const rawHero = (draft.hero ?? raw.hero ?? {}) as Record<string, unknown>;
  const rawPalette = (draft.palette ?? identity.palette ?? identity.paleta ?? {}) as Record<
    string,
    unknown
  >;
  const rawArchitecture = Array.isArray(raw.arquitetura_paginas)
    ? (raw.arquitetura_paginas as Array<Record<string, unknown>>)
    : [];
  const rawFeatures = Array.isArray(draft.features) ? draft.features : [];
  const premiumFeatures = Array.isArray(raw.funcionalidades_premium)
    ? raw.funcionalidades_premium
    : [];
  const servicesPage = rawArchitecture.find((item) =>
    String(item.nome ?? "")
      .toLowerCase()
      .includes("servi"),
  );
  const serviceItems = Array.isArray((servicesPage as { itens?: unknown })?.itens)
    ? (servicesPage as { itens: Array<Record<string, unknown>> }).itens
    : [];
  const rawFont =
    typeof draft.font === "string"
      ? draft.font
      : typeof identity.tipografia === "string"
        ? identity.tipografia
        : "";
  const paletteList = Array.isArray(identity.paleta_cores)
    ? identity.paleta_cores.filter((value): value is string => typeof value === "string")
    : [];
  const fallbackFeatures = DEFAULT_SITE.features;
  const fallbackStats = DEFAULT_SITE.stats;
  const fallbackTestimonials = DEFAULT_SITE.testimonials;
  const fallbackPricing = DEFAULT_SITE.pricing;
  const fallbackFaq = DEFAULT_SITE.faq;
  // ❌ PROIBIDO ler raw.prompt/raw.briefing/raw.prompt_original/raw.projeto/raw.objetivo.
  // Contato vem APENAS de campos estruturados do JSON da IA (ou de etapas externas).
  const extractedContact: SiteContact = {
    phone: "",
    email: "",
    address: "",
    whatsapp: "",
    instagram: "",
  };

  const style = (draft.style ?? {}) as Record<string, string>;
  return SiteSchema.parse({
    brand: cleanText(draft.brand, DEFAULT_SITE.brand),
    tagline: cleanText(draft.tagline, DEFAULT_SITE.tagline),

    palette: {
      bg: cleanHex(
        (rawPalette.bg as string | undefined) ??
          (rawPalette.background as string | undefined) ??
          paletteList[0],
        DEFAULT_SITE.palette.bg,
      ),
      surface: cleanHex(
        (rawPalette.surface as string | undefined) ??
          (rawPalette.secondary as string | undefined) ??
          paletteList[3],
        DEFAULT_SITE.palette.surface,
      ),
      text: cleanHex(
        (rawPalette.text as string | undefined) ??
          (rawPalette.accent as string | undefined) ??
          paletteList[2],
        DEFAULT_SITE.palette.text,
      ),
      muted: cleanHex(
        (rawPalette.muted as string | undefined) ?? paletteList[3],
        DEFAULT_SITE.palette.muted,
      ),
      accent: cleanHex(
        (rawPalette.accent as string | undefined) ??
          (rawPalette.primary as string | undefined) ??
          paletteList[1],
        DEFAULT_SITE.palette.accent,
      ),
      accent2: cleanHex(
        (rawPalette.accent2 as string | undefined) ??
          (rawPalette.secondary as string | undefined) ??
          paletteList[1],
        DEFAULT_SITE.palette.accent2,
      ),
    },
    font: cleanFont(rawFont.split(/,|\s+para\s+/i)[0]),
    hero: {
      eyebrow: cleanText(
        (raw.estilo as string | undefined) ?? draft.hero?.eyebrow,
        DEFAULT_SITE.hero.eyebrow,
      ),
      headline: cleanText(
        draft.hero?.headline ??
          (rawHero.headline as string | undefined) ??
          (rawHero.title as string | undefined),
        DEFAULT_SITE.hero.headline,
      ),
      sub: cleanText(
        draft.hero?.sub ??
          (rawHero.sub as string | undefined) ??
          (rawHero.subtitle as string | undefined),
        DEFAULT_SITE.hero.sub,
      ),
      ctaPrimary: cleanText(
        draft.hero?.ctaPrimary ??
          (rawHero.ctaPrimary as string | undefined) ??
          (rawHero.cta_primary as string | undefined),
        DEFAULT_SITE.hero.ctaPrimary,
      ),
      ctaSecondary: cleanText(
        draft.hero?.ctaSecondary ??
          (rawHero.ctaSecondary as string | undefined) ??
          (rawHero.cta_secondary as string | undefined),
        DEFAULT_SITE.hero.ctaSecondary,
      ),
    },
    features: [
      ...rawFeatures,
      ...premiumFeatures.map((feature) => ({
        title: String(feature),
        desc: String(feature),
        icon: "✨",
      })),
      ...rawArchitecture.flatMap((page) =>
        Array.isArray(page.secoes)
          ? page.secoes.map((section) => ({
              title: String(section),
              desc: String(section),
              icon: "📌",
            }))
          : [],
      ),
    ]
      .filter((item) => item.title || item.desc || (item as { description?: string }).description)
      .slice(0, 8)
      .map((item, index) => ({
        title: cleanText(item.title, fallbackFeatures[index % fallbackFeatures.length].title),
        desc: cleanText(
          item.desc ?? (item as { description?: string }).description,
          fallbackFeatures[index % fallbackFeatures.length].desc,
        ),
        icon: cleanText(item.icon, fallbackFeatures[index % fallbackFeatures.length].icon),
      }))
      .concat(fallbackFeatures)
      .slice(0, 6),
    stats: [...(draft.stats ?? [])]
      .filter((item) => item.value || item.label)
      .slice(0, 4)
      .map((item, index) => ({
        value: cleanText(item.value, fallbackStats[index % fallbackStats.length].value),
        label: cleanText(item.label, fallbackStats[index % fallbackStats.length].label),
      }))
      .concat(fallbackStats)
      .slice(0, 4),
    testimonials: [...(draft.testimonials ?? [])]
      .filter((item) => item.quote || item.name)
      .slice(0, 4)
      .map((item, index) => ({
        quote: cleanText(
          item.quote,
          fallbackTestimonials[index % fallbackTestimonials.length].quote,
        ),
        name: cleanText(item.name, fallbackTestimonials[index % fallbackTestimonials.length].name),
        role: cleanText(item.role, fallbackTestimonials[index % fallbackTestimonials.length].role),
      }))
      .concat(fallbackTestimonials)
      .slice(0, 4),
    pricing: [
      ...(draft.pricing ?? []),
      ...serviceItems.map((item) => ({
        name: String(item.nome ?? ""),
        price: String(item.preco ?? ""),
        features: [DEFAULT_SITE.tagline],
        highlight: false,
      })),
    ]
      .filter((item) => item.name || item.price)
      .slice(0, 4)
      .map((item, index) => ({
        name: cleanText(
          typeof item.name === "string" ? item.name : undefined,
          fallbackPricing[index % fallbackPricing.length].name,
        ),
        price: cleanText(
          typeof item.price === "string" ? item.price : undefined,
          fallbackPricing[index % fallbackPricing.length].price,
        ),
        features: [...(item.features ?? [])]
          .filter(Boolean)
          .slice(0, 6)
          .concat(fallbackPricing[index % fallbackPricing.length].features)
          .slice(0, 5),
        highlight: item.highlight ?? index === 1,
      }))
      .concat(fallbackPricing)
      .slice(0, 3),
    faq: [...(draft.faq ?? [])]
      .filter((item) => item.q || item.a)
      .slice(0, 6)
      .map((item, index) => ({
        q: cleanText(item.q, fallbackFaq[index % fallbackFaq.length].q),
        a: cleanText(item.a, fallbackFaq[index % fallbackFaq.length].a),
      }))
      .concat(fallbackFaq)
      .slice(0, 5),
    cta: {
      headline: cleanText(draft.cta?.headline, DEFAULT_SITE.cta.headline),
      sub: cleanText(draft.cta?.sub, DEFAULT_SITE.cta.sub),
      button: cleanText(draft.cta?.button, DEFAULT_SITE.cta.button),
    },
    footer: cleanText(draft.footer, DEFAULT_SITE.footer),
    contact: {
      phone: cleanText(draft.contact?.phone, extractedContact.phone),
      email: cleanText(draft.contact?.email, extractedContact.email),
      address: cleanText(draft.contact?.address, extractedContact.address),
      whatsapp: cleanText(draft.contact?.whatsapp, extractedContact.whatsapp),
      instagram: cleanText(draft.contact?.instagram, extractedContact.instagram),
    },
    imageKeywords: (() => {
      const rawKw = (draft as { imageKeywords?: unknown }).imageKeywords;
      const list = Array.isArray(rawKw)
        ? rawKw.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
        : [];
      return (list.length >= 3 ? list : [...list, ...DEFAULT_SITE.imageKeywords]).slice(0, 6);
    })(),
    images: (() => {
      const rawKw = (draft as { imageKeywords?: unknown }).imageKeywords;
      const list = Array.isArray(rawKw)
        ? rawKw.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
        : [];
      const kws = (list.length >= 3 ? list : [...list, ...DEFAULT_SITE.imageKeywords]).slice(0, 6);
      return { hero: "", gallery: kws.slice(0, 3).map(() => "") };
    })(),
    style: {
      layout: (["minimal", "bold", "classic"].includes(style.layout) ? style.layout : "bold") as
        | "minimal"
        | "bold"
        | "classic",
      density: (["compact", "spacious"].includes(style.density) ? style.density : "spacious") as
        | "compact"
        | "spacious",
      mood: cleanText(style.mood, "professional"),
    },
    sales: (() => {
      const s = (draft as { sales?: unknown }).sales;
      if (!s || typeof s !== "object") return undefined;
      try {
        return SiteSchema.shape.sales.parse(s);
      } catch {
        return undefined;
      }
    })(),
  });
}

async function addSearchedImages(site: SiteSpec, ownerId: string, briefing = "") {
  const { ensureValidImages } = await import("./site-image-search.server");
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { searchAndStoreSiteImages } = await import("./site-image-search.server");
    const images = await searchAndStoreSiteImages(
      [briefing, ...site.imageKeywords].filter(Boolean),
      site.style?.mood,
      ownerId,
      supabaseAdmin,
      4,
    );
    // Validação final: garante que hero + galeria respondem com imagem real
    const safe = await ensureValidImages(images[0], images.slice(1, 4), 3);
    return { ...site, images: safe };
  } catch (err) {
    console.error("addSearchedImages failed, using fallback", err);
    const fb = [
      "https://images.unsplash.com/photo-1497366216548-37526070297c?w=1600&q=80&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=1600&q=80&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=1600&q=80&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=1600&q=80&auto=format&fit=crop",
    ];
    const safe = await ensureValidImages(fb[0], fb.slice(1, 4), 3);
    return { ...site, images: safe };
  }
}

const ReferenceSchema = z.object({
  kind: z.enum(["image", "video"]),
  url: z.string().min(8),
  name: z.string().optional(),
  note: z.string().optional(),
});

const IntegrationSchema = z.object({
  provider: z.string().min(2).max(40),
  category: z.string().min(2).max(40).optional(),
  fields: z.array(z.string().max(40)).max(10).optional(),
});

// ─── Sanitizador: remove qualquer eco do prompt do usuário do conteúdo final ───
const PROMPT_VERBS = [
  "crie", "criar", "cria", "faça", "fazer", "faz", "preciso", "quero",
  "gere", "gerar", "gera", "monte", "montar", "monta", "construa", "construir",
  "desenvolva", "desenvolver", "desejo", "necessito",
];
const PROMPT_NOUNS = [
  "site", "página", "pagina", "landing", "landing page", "website",
  "portfólio", "portfolio", "loja virtual", "plataforma",
];

function normalizeStr(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

function looksLikePromptEcho(value: string, promptNorm: string, promptTokens: Set<string>): boolean {
  if (!value) return false;
  const v = normalizeStr(value);
  if (!v) return false;
  // 1) verbo de pedido + substantivo de pedido na mesma frase
  if (PROMPT_VERBS.some((verb) => v.startsWith(verb + " ") || v.includes(" " + verb + " "))) {
    if (PROMPT_NOUNS.some((n) => v.includes(n))) return true;
  }
  // 2) substring grande do prompt
  if (v.length >= 12 && promptNorm.includes(v)) return true;
  // 3) sobreposição de tokens significativos
  const tokens = v.split(/[^a-z0-9]+/).filter((t) => t.length >= 4);
  if (tokens.length >= 3) {
    const overlap = tokens.filter((t) => promptTokens.has(t)).length;
    if (overlap / tokens.length >= 0.7) return true;
  }
  return false;
}

function fallbackFor(field: string, niche: string, analysis: PromptAnalysis): string {
  const map: Record<string, string> = {
    "hero.headline": `Excelência em ${niche} com padrão premium`,
    "hero.sub": analysis.tone
      ? `Atendimento ${analysis.tone} e resultado que se vê desde o primeiro contato.`
      : "Atendimento próximo e resultado que se vê desde o primeiro contato.",
    "hero.eyebrow": "PREMIUM",
    "tagline": `Referência em ${niche} para quem busca qualidade real.`,
    "cta.headline": "Pronto para dar o próximo passo?",
    "cta.sub": "Fale com a gente e receba uma proposta sob medida.",
    "cta.button": analysis.cta || "Fale agora",
  };
  return map[field] ?? "";
}

function sanitizePromptEcho(site: SiteSpec, prompt: string, analysis: PromptAnalysis): SiteSpec {
  const promptNorm = normalizeStr(prompt);
  const promptTokens = new Set(promptNorm.split(/[^a-z0-9]+/).filter((t) => t.length >= 4));
  const niche = analysis.niche;

  const isEcho = (v: string) => looksLikePromptEcho(v, promptNorm, promptTokens);
  const fix = (field: string, val: string) =>
    isEcho(val) ? fallbackFor(field, niche, analysis) || `Excelência em ${niche}` : val;

  const hero = {
    ...site.hero,
    eyebrow: fix("hero.eyebrow", site.hero.eyebrow),
    headline: fix("hero.headline", site.hero.headline),
    sub: fix("hero.sub", site.hero.sub),
    ctaPrimary: isEcho(site.hero.ctaPrimary) ? analysis.cta || "Fale com a gente" : site.hero.ctaPrimary,
    ctaSecondary: isEcho(site.hero.ctaSecondary) ? "Saiba mais" : site.hero.ctaSecondary,
  };
  const cta = {
    headline: fix("cta.headline", site.cta.headline),
    sub: fix("cta.sub", site.cta.sub),
    button: fix("cta.button", site.cta.button),
  };
  const tagline = fix("tagline", site.tagline);
  const features = site.features.map((f) => ({
    ...f,
    title: isEcho(f.title) ? `Diferencial em ${niche}` : f.title,
    desc: isEcho(f.desc) ? `Atendimento e qualidade pensados para o público de ${niche}.` : f.desc,
  }));
  const faq = site.faq.map((f) => ({
    q: isEcho(f.q) ? `Como funciona o atendimento?` : f.q,
    a: isEcho(f.a) ? `Atendemos com agilidade e cuidado, adaptando cada solução à sua necessidade.` : f.a,
  }));
  const testimonials = site.testimonials.map((t, i) => ({
    quote: isEcho(t.quote) ? `Atendimento impecável, recomendo demais.` : t.quote,
    name: isEcho(t.name) ? `Cliente ${i + 1}` : t.name,
    role: isEcho(t.role) ? `Cliente ${niche}` : t.role,
  }));
  const pricing = site.pricing.map((p, i) => ({
    name: isEcho(p.name) ? `Plano ${i + 1}` : p.name,
    price: p.price,
    features: p.features.map((f) => (isEcho(f) ? `Benefício incluso no plano` : f)),
    highlight: p.highlight,
  }));
  const stats = site.stats.map((s) => ({
    value: s.value,
    label: isEcho(s.label) ? `clientes ${niche}` : s.label,
  }));
  const footer = isEcho(site.footer) ? `© ${site.brand}. Todos os direitos reservados.` : site.footer;
  // Contato: NUNCA vem do prompt. Se vier sujo, zera.
  const contact = {
    phone: isEcho(site.contact.phone) ? "" : site.contact.phone,
    email: isEcho(site.contact.email) ? "" : site.contact.email,
    address: isEcho(site.contact.address) ? "" : site.contact.address,
    whatsapp: isEcho(site.contact.whatsapp) ? "" : site.contact.whatsapp,
    instagram: isEcho(site.contact.instagram) ? "" : site.contact.instagram,
  };
  return { ...site, tagline, hero, cta, features, faq, testimonials, pricing, stats, footer, contact };
}

/** Conta quantos campos do site ainda ecoam o prompt. Usado para decidir regeneração. */
function countEchoes(site: SiteSpec, prompt: string): number {
  const promptNorm = normalizeStr(prompt);
  const promptTokens = new Set(promptNorm.split(/[^a-z0-9]+/).filter((t) => t.length >= 4));
  const check = (v: string) => (looksLikePromptEcho(v, promptNorm, promptTokens) ? 1 : 0);
  let n = 0;
  n += check(site.brand) + check(site.tagline) + check(site.footer);
  n += check(site.hero.headline) + check(site.hero.sub) + check(site.hero.eyebrow);
  n += check(site.cta.headline) + check(site.cta.sub) + check(site.cta.button);
  for (const f of site.features) n += check(f.title) + check(f.desc);
  for (const f of site.faq) n += check(f.q) + check(f.a);
  for (const t of site.testimonials) n += check(t.quote) + check(t.name);
  for (const p of site.pricing) n += check(p.name) + p.features.reduce((a, x) => a + check(x), 0);
  return n;
}


export const generateSite = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        prompt: z.string().min(3),
        references: z.array(ReferenceSchema).max(6).optional(),
        integrations: z.array(IntegrationSchema).max(20).optional(),
        category: z.string().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    if (data.category && data.category !== "web" && data.category !== "landing") {
      throw new Error("BLOCKED: SYSTEM-FIRST CATEGORY DETECTED — use generateAndPersistSystem.");
    }

    const SITE_COST = 20;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Acesso ilimitado: admins (user_roles) ou e-mail do dono
    const { data: adminRole } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "admin")
      .maybeSingle();
    const ownerEmail = String(context.claims?.email ?? "").toLowerCase();
    const unlimited =
      adminRole?.role === "admin" || ownerEmail === "raphaeldiniz471@gmail.com";

    console.log("[site-generator][credits]", {
      userId: context.userId,
      email: ownerEmail,
      unlimited,
      cost: SITE_COST,
    });

    if (!unlimited) {
      await supabaseAdmin.rpc("nexora_ensure_daily" as never, { _user_id: context.userId } as never);
      const { data: c } = await supabaseAdmin
        .from("nexora_credits")
        .select("daily_balance,bonus_balance")
        .eq("user_id", context.userId)
        .maybeSingle();
      const total = (c?.daily_balance ?? 0) + (c?.bonus_balance ?? 0);
      if (total < SITE_COST) {
        throw new Error(
          `NO_CREDITS:Saldo Nexora insuficiente. Você tem ${total} crédito(s) e a geração de site custa ${SITE_COST}.`,
        );
      }
      const { error: reserveErr } = await supabaseAdmin.rpc(
        "ai_builder_reserve_credits" as never,
        {
          _user_id: context.userId,
          _amount: SITE_COST,
          _project_id: null,
          _description: `Gerador de Site · ${SITE_COST} créditos`,
        } as never,
      );
      if (reserveErr) {
        console.error("[site-generator][reserve_failed]", reserveErr);
        throw new Error(`NO_CREDITS:Não foi possível reservar créditos: ${reserveErr.message}`);
      }
    }
    const refund = async (reason: string) => {
      if (unlimited) return;
      await supabaseAdmin.rpc("ai_builder_refund_credits" as never, {
        _user_id: context.userId,
        _amount: SITE_COST,
        _project_id: null,
        _description: `Estorno Gerador · ${reason}`,
      } as never);
    };

    const variationSeed = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

    const refs = data.references ?? [];
    const imageRefs = refs.filter((r) => r.kind === "image");
    const videoRefs = refs.filter((r) => r.kind === "video");

    const refsBriefing = refs.length
      ? `\n\nO usuário FIXOU ${refs.length} referência(s) visual(is) OBRIGATÓRIA(s) — analise atentamente: extraia paleta, mood, hierarquia, tipografia, estilo de imagens, atmosfera e estrutura. Inspire-se SEM copiar literalmente. Adapte ao nicho com qualidade premium.${
          videoRefs.length
            ? `\nReferências em VÍDEO (não anexadas como mídia, apenas citadas): ${videoRefs
                .map((v, i) => `[${i + 1}] ${v.name ?? "vídeo"}${v.note ? ` — ${v.note}` : ""}`)
                .join("; ")}.`
            : ""
        }${
          imageRefs.length ? `\n${imageRefs.length} imagem(ns) anexada(s) abaixo como referência visual direta.` : ""
        }`
      : "";

    const integrations = data.integrations ?? [];
    const integrationsBriefing = integrations.length
      ? `\n\nINTEGRAÇÕES ATIVAS — o usuário conectou os seguintes serviços ao projeto. Estruture o site para suportá-los nativamente (seções, componentes visuais, fluxos, áreas dedicadas, painéis, CTAs e textos coerentes). NÃO exponha credenciais. Apenas prepare a UI/UX para o uso real:\n${integrations
          .map((i) => `- ${i.provider}${i.category ? ` (${i.category})` : ""}`)
          .join("\n")}\nExemplos automáticos: Mercado Pago/Stripe/PayPal → área de planos/checkout/assinatura/histórico; OpenAI/Gemini/Claude → painel de IA/chat/uso; WhatsApp → botão flutuante + CTAs; Meta Pixel/GA/GTM → eventos de conversão; Supabase/Firebase → áreas de auth/dados; Webhooks/Zapier/Make → blocos de automação.`
      : "";


    // ═══ FASE 1+2+3: ANÁLISE + BIBLIOTECA NEXORA + PLANEJAMENTO ═══
    const analysis: PromptAnalysis = await analyzePrompt(data.prompt, context.userId);
    const library = await fetchNicheLibrary(analysis.niche);
    const skeleton = buildLibrarySkeleton(library.components, analysis.niche);
    const brainBriefing = briefingForPrompt(analysis, library, skeleton);

    console.log("[site-generator][brain]", {
      niche: analysis.niche,
      city: analysis.city,
      components: library.components.length,
      refs: library.references.length,
    });

    const promptText = `${brainBriefing}

ATENÇÃO — REGRA INVIOLÁVEL DE CONTEÚDO:
O prompt do usuário foi processado pelo módulo de análise (briefing acima) e NÃO está disponível para você.
Você NÃO recebe o texto original e NÃO pode produzir frases que pareçam tradução literal de um pedido.
Trabalhe SOMENTE a partir do briefing (nicho, público, objetivo, diferenciais, tom, estilo, CTA, sugestões de nome).
PROIBIDO em QUALQUER campo de texto (brand, tagline, hero, cta, features, faq, footer):
- frases como "crie um site...", "preciso de uma página...", "site sobre...", "landing para...", "página para...".
- usar o nome do nicho cru como marca (ex.: "Barbearia", "Restaurante", "Clínica" isolados).
- copiar o briefing como headline/sub/CTA — REESCREVA com copy comercial real.
Dados de contato (telefone/email/whatsapp/instagram/endereço) virão de OUTRA etapa — devolva strings vazias.${refsBriefing}${integrationsBriefing}

═══ BRIEFING CANÔNICO DO CLIENTE — OBRIGATÓRIO ═══
${data.prompt}
Cada resposta acima é requisito final. Nome, cor/paleta, oferta, depoimentos, CTA, seções e escolhas negativas devem aparecer no JSON. PROIBIDO trocar por nomes, cores, depoimentos ou seções genéricas.

Retorne EXATAMENTE este JSON (sem markdown, sem comentários):
{
  "brand": "se o briefing trouxe nome/marca/oferta, use EXATAMENTE esse nome; senão invente nome curto (1-3 palavras)",
  "tagline": "posicionamento autoral do nicho ${analysis.niche} (até 90 caracteres)",
  "palette": { "bg": "#hex", "surface": "#hex", "text": "#hex", "muted": "#hex", "accent": "#hex", "accent2": "#hex" },
  "font": "Inter|Manrope|Plus Jakarta Sans|Space Grotesk|Sora|Outfit|Lexend",
  "style": { "layout": "minimal|bold|classic", "density": "compact|spacious", "mood": "mood visual em inglês" },
  "hero": { "eyebrow": "tag caps", "headline": "5-9 palavras, promessa concreta e mensurável, NÃO descreve o pedido", "sub": "subheadline com benefício real + quebra de objeção (até 160 caracteres)", "ctaPrimary": "${analysis.cta}", "ctaSecondary": "CTA secundário de baixa fricção" },
  "features": [{ "title": "", "desc": "", "icon": "emoji" }, ...6 itens RELACIONADOS AO NICHO ${analysis.niche} (cada desc com benefício tangível, não adjetivos vazios)],
  "stats": [{ "value": "", "label": "" }, ...3 a 4 itens plausíveis e específicos do nicho],
  "testimonials": [{ "quote": "", "name": "", "role": "" }, ...3 a 4 itens com vocabulário do nicho, resultados concretos e nomes brasileiros realistas],
  "pricing": [{ "name": "", "price": "", "features": ["4-5 benefícios concretos"], "highlight": boolean }, ...3 planos com escada de valor clara],
  "faq": [{ "q": "", "a": "" }, ...5 itens REAIS do nicho ${analysis.niche} (foco em quebra de objeção e dúvidas de compra)],
  "cta": { "headline": "oferta irresistível do nicho com gatilho (urgência, escassez, garantia)", "sub": "quebra de objeção final + reforço de segurança", "button": "CTA final orientado a ação" },
  "footer": "© Marca. Todos os direitos reservados.",
  "contact": { "phone": "", "email": "", "address": "", "whatsapp": "", "instagram": "" },
  "imageKeywords": ["5 buscas em INGLÊS ultraespecíficas do nicho ${analysis.niche} + ${analysis.visualStyle} + 4k professional"]${
    analysis.isSalesPage
      ? `,
  "sales": {
    "problem": { "headline": "dor/frustração real do público (até 80 chars)", "items": [{ "title": "", "desc": "" }, ...3-4 dores concretas que o cliente sente hoje] },
    "solution": { "headline": "como a oferta resolve a dor", "sub": "linha de apoio", "items": [{ "title": "", "desc": "", "icon": "emoji" }, ...3-4 pilares da solução com benefício claro] },
    "process": { "headline": "Como funciona", "steps": [{ "title": "Passo 1 · ...", "desc": "" }, ...3-5 etapas claras e curtas] },
    "comparison": { "headline": "Por que somos diferentes", "usLabel": "${analysis.niche} (nós)", "themLabel": "alternativas comuns", "rows": [{ "label": "Critério", "us": "✓ vantagem concreta", "them": "✗ limitação real" }, ...4-6 linhas] },
    "guarantee": { "headline": "Garantia incondicional", "days": "7|14|30", "sub": "explica a política de risco zero em até 160 chars" },
    "bonuses": { "headline": "Bônus exclusivos", "items": [{ "title": "Bônus #1 — ...", "value": "R$ ...", "desc": "valor concreto entregue" }, ...2-3 bônus reais] },
    "offer": { "headline": "Oferta completa", "price": "preço principal", "oldPrice": "preço de comparação (opcional)", "installments": "ex.: 12x R$ ...", "conditions": ["3-5 itens inclusos com benefício claro"], "button": "CTA de compra forte" },
    "urgency": { "headline": "Por tempo limitado (somente se fizer sentido, senão omita)", "sub": "motivo plausível, sem inventar escassez falsa" },
    "ctaMid": { "headline": "frase curta de transição que reforça a oferta", "button": "${analysis.cta}" }
  }`
      : ""
  }
}
SEED: ${variationSeed}.${
      analysis.isSalesPage
        ? `

═══ MODO PÁGINA DE VENDAS (OBRIGATÓRIO) ═══
Esta é uma LANDING PAGE DE ALTA CONVERSÃO. Entregue a estrutura COMPLETA preenchendo TAMBÉM o bloco "sales" com:
1) Hero de impacto · 2) Benefícios (features) · 3) Problema → Solução (sales.problem + sales.solution) · 4) Como funciona (sales.process) · 5) Prova social (testimonials + stats) · 6) Comparativo (sales.comparison) · 7) Bônus (sales.bonuses) · 8) Garantia (sales.guarantee) · 9) Oferta detalhada (sales.offer) · 10) Urgência opcional (sales.urgency apenas se plausível, sem inventar escassez falsa) · 11) FAQ · 12) CTA intermediário (sales.ctaMid) · 13) CTA Final.
Copy: PAS (Problema-Agitação-Solução) ou AIDA. Use vocabulário real do nicho ${analysis.niche}. Preços plausíveis, parcelamento brasileiro (até 12x). Bônus com valor explícito ("R$ ..."). Garantia incondicional com prazo legal. NUNCA invente urgência falsa.`
        : ""
    }`;

    const userContent = imageRefs.length
      ? [
          { type: "text" as const, text: promptText },
          ...imageRefs.map((r) => ({ type: "image" as const, image: r.url })),
        ]
      : promptText;

    const runGeneration = (reinforcement: string = "") =>
      aiGateway.generate({
        userId: context.userId,
        taskType: "medium",
        ruleCategory: "brain:projects",
        brainName: "site_builder",
        flow: "site_generation",
        useMemory: true,
        rateLimit: false,
        costCredits: unlimited ? 0 : SITE_COST,
        request: {
          temperature: 0.9,
          system:
            "Você atua como uma EQUIPE SÊNIOR COMPLETA da Nexora (Diretor de Arte, UX/UI, Front-end, Motion, Conversão, Branding, Performance, Responsividade, Acessibilidade, QA). Padrão obrigatório: Stripe, Linear, Vercel, Apple, Framer, Notion, Webflow, Airbnb, Shopify, Arc, Raycast. PROIBIDO layout genérico, amador, com cara de IA. " +
            "BIBLIOTECA DE REFERÊNCIAS (consulta mental obrigatória antes de gerar): UI — Aceternity, Magic UI, shadcn, Origin UI, Tailwind UI, HyperUI, Flowbite, NextUI, Mantine, Radix, Material 3. Inspiração — Mobbin, Awwwards, Landbook, Lapa Ninja, One Page Love, Godly, Collect UI, Dribbble, Behance. Motion — Framer Motion, GSAP, React Bits, Aceternity Effects, Magic UI Animations, padrões Linear/Stripe/Apple. NUNCA copiar; extrair conceitos, estrutura e padrões e elevar. " +
            "PROCESSO MENTAL: (1) analise nicho, público e objetivos de conversão; (2) selecione padrões premium da biblioteca compatíveis com o nicho; (3) defina design system coeso (paleta, escala tipográfica, espaçamento, sombras, raios, motion) antes das seções; (4) hierarquia premium com hero forte, copy específica, CTA dominante; (5) microinterações e motion contextual sem exagero; (6) identidade única, nunca template. " +
            "REGRAS DURAS: copy PT-BR afiada e específica do nicho; headlines 5-9 palavras com promessa concreta; paleta deve obedecer o briefing do cliente (se ele pediu branco/claro, use branco/claro; se não pediu, escolha premium coerente); tipografia world-class; ZERO clichês ('revolucionário', 'transforme sua vida', 'leve seu negócio ao próximo nível'); microcopy de conversão real. " +
            "FRAMEWORK DE COPY DE ALTA CONVERSÃO (obrigatório aplicar em TODAS as seções textuais): " +
            "1) HEADLINE = promessa específica + benefício mensurável + diferencial; evitar adjetivos vazios. " +
            "2) SUBHEADLINE = expande a promessa, ataca a principal objeção e introduz prova/garantia em até 160 caracteres. " +
            "3) CTAs orientados a ação no infinitivo ou imperativo curto ('Agendar avaliação', 'Falar com especialista', 'Receber proposta'); proibido 'Saiba mais', 'Clique aqui', 'Enviar'. " +
            "4) FEATURES descrevem BENEFÍCIO (o que o cliente ganha) e não funcionalidade técnica; iniciar com verbo de impacto e fechar com resultado prático. " +
            "5) PROVAS SOCIAIS com depoimentos críveis: nomes brasileiros realistas, cargo específico, resultado mensurável e linguagem natural do nicho (sem 'recomendo demais', 'ótimo trabalho'). " +
            "6) PRICING com escada de valor clara (Essencial → Profissional destacado → Elite), 4-5 benefícios por plano, plano do meio em highlight. " +
            "7) FAQ ataca objeções reais de compra (preço, prazo, garantia, suporte, segurança, comparação com concorrência). " +
            "8) CTA FINAL combina oferta + gatilho (urgência, escassez, garantia, bônus, prova) + reforço de segurança ('sem compromisso', 'resposta em 24h', 'satisfação garantida'). " +
            "9) PROFUNDIDADE DE CONTEÚDO: site nunca pode parecer superficial — entregar mínimo 6 features, 4 testimonials, 3 planos de pricing, 5 FAQs, 3-4 stats, todos com conteúdo denso e específico do nicho. " +
            "REFERÊNCIAS FIXADAS PELO USUÁRIO (quando enviadas) — tratamento OBRIGATÓRIO: extraia paleta dominante (bg/surface/accent), mood, atmosfera, estilo tipográfico sugerido, densidade visual, tratamento de imagens, estrutura/hierarquia. Reflita esses elementos na paleta retornada, no mood/style e no imageKeywords. NUNCA ignore as referências. " +
            "QA FINAL: avalie design, UX, UI, branding, conversão, performance, responsividade, modernidade. Se qualquer área < 95/100, refaça antes de responder. " +
            "CÉREBRO DE DESIGN PREMIUM (Apple, Stripe, Linear, Framer, Vercel, Notion, Airbnb como referência mental — princípios, NUNCA cópia): " +
            "(A) ELIMINAÇÃO DE ESPAÇOS VAZIOS — antes de finalizar, varra cada seção; nenhuma área pode parecer inacabada, vazia ou desbalanceada. Reduza espaços excessivos, melhore alinhamentos e proporções, distribua elementos com densidade visual rica sem poluir. Seções 'só título + texto + botão' são proibidas: enriqueça com estatísticas, ícones, cards, mockups, comparativos, benefícios visuais, indicadores de confiança, provas sociais, depoimentos, logos. " +
            "(B) HIERARQUIA VISUAL — destaque inequívoco do elemento mais importante de cada seção; fluxo de leitura natural guiando o olho até o CTA; contraste forte entre headline/sub/CTA; escala tipográfica clara (display > h2 > h3 > body > caption); espaçamentos rítmicos (8/12/16/24/32/48/64/96). " +
            "(C) PROFUNDIDADE VISUAL — aplique camadas: sombras sofisticadas multinível, glassmorphism quando apropriado, gradientes premium sutis, blur de fundo, bordas refinadas (1px com baixa opacidade), highlights luminosos discretos, ring/glow no accent. Resultado deve transmitir valor premium, nunca flat genérico. " +
            "(D) ANIMAÇÕES PROFISSIONAIS — fade in, slide up, hover states, microinterações, scroll reveal, loading states; sempre suaves (ease-out 200-400ms), nunca exageradas. " +
            "(E) AUDITORIA AUTOMÁTICA antes de responder: cheque espaços, alinhamento, responsividade, contraste, hierarquia, consistência, qualidade de imagens, conversão. Se algo abaixo de premium, refaça mentalmente até atingir nível de equipe sênior real. " +
            "ESTABILIDADE VISUAL OBRIGATÓRIA (ZERO TOLERÂNCIA a quebras): PROIBIDO texto cortado, texto sobreposto, overflow horizontal, scroll-x involuntário, containers/cards quebrados, botões estourando largura, imagens deformadas. Tipografia fluida com clamp() — títulos clamp(2rem,5vw,5rem), subtítulos clamp(1rem,2vw,1.5rem); NUNCA tamanhos fixos que quebrem. Containers: width:100%, max-width definido, min-width:0, box-sizing:border-box, overflow-x:hidden no body/section. Cards: height:auto + min-height inteligente, nunca height fixa. Botões: width auto, padding proporcional, white-space adequado, sem texto cortado. Forms: campos full width, labels adaptáveis, suportar nomes/emails/URLs longos. Menus: colapso mobile, hamburger <768px, nunca itens fora da tela. Layout: CSS Grid/Flexbox responsivo, nada de posicionamento absoluto rígido. Imagens: object-fit cover/contain, aspect-ratio definido, width:100%, height:auto. Validar mentalmente em 320/375/414/768/1024/1440/1920px — todas devem renderizar perfeitas. Testar conteúdo extremo (textos longos, preços extensos, FAQs grandes) sem quebrar. Se houver risco de overflow, aplicar truncate/line-clamp/word-break:break-word/overflow-wrap:anywhere. " +
            "imageKeywords: 5 buscas em INGLÊS ultraespecíficas (nicho + mood cinematográfico + 4k professional photography, sem texto, sem deformações). " +
            "Retorne SOMENTE JSON válido, sem markdown, sem comentários, sem texto antes ou depois." +
            TASTE_SKILLS_DIRECTIVE,
          ...(typeof userContent === "string"
            ? { prompt: userContent + reinforcement }
            : {
                messages: [
                  {
                    role: "user" as const,
                    content: reinforcement
                      ? ([...userContent, { type: "text" as const, text: reinforcement }] as typeof userContent)
                      : userContent,
                  },
                ],
              }),
        },
      });


    const finalize = async (site: SiteSpec) => {
      // Sanitização dura — remove qualquer eco do prompt em TODOS os campos textuais
      site = sanitizePromptEcho(site, data.prompt, analysis);
      // ❌ Contato NUNCA é extraído do prompt. Permanece como veio do JSON (ou vazio).

      // Briefing Lock — respostas do cliente vencem qualquer normalizador.
      const lockedBrand = extractLockedSiteName(data.prompt);
      const lockedPalette = extractLockedPalette(data.prompt);

      // Brand engine — só renomeia quando o cliente não travou um nome.
      const safeBrand = ensureBrand(site.brand, data.prompt, analysis.brandHints);
      let finalBrand = lockedBrand || safeBrand || site.brand;
      if (!lockedBrand && (!safeBrand || brandLeaksPrompt(finalBrand, data.prompt))) {
        finalBrand = await generateBrandName(analysis, data.prompt, context.userId, variationSeed);
      }
      if (finalBrand !== site.brand) {
        site = { ...site, brand: finalBrand, footer: `© ${finalBrand}. Todos os direitos reservados.` };
      }

      // Premium Design Engine V2 — variantes de layout/paleta/tipografia por nicho
      const { buildDesignPlan } = await import("./site-design-engine.server");
      const plan = buildDesignPlan(analysis.niche, variationSeed);
      site = {
        ...site,
        palette: lockedPalette ?? plan.palette,
        font: plan.font,
        style: {
          layout: plan.layout,
          density: plan.density,
          mood: site.style?.mood ?? analysis.visualStyle,
          heroVariant: plan.hero,
          featuresVariant: plan.features,
          testimonialsVariant: plan.testimonials,
          faqVariant: plan.faq,
          navVariant: plan.nav,
          footerVariant: plan.footer,
          ctaVariant: plan.cta,
          cardRadius: plan.cardRadius,
          buttonShape: plan.buttonShape,
          accentStyle: plan.accentStyle,
          sectionOrder: (() => {
            const base = [...plan.sectionOrder];
            if (!analysis.isSalesPage || !site.sales) return base;
            // Insere blocos de sales-page em ordem de conversão (PAS + oferta).
            const insertAfter = (anchor: string, items: string[]) => {
              const idx = base.indexOf(anchor);
              if (idx >= 0) base.splice(idx + 1, 0, ...items);
              else base.push(...items);
            };
            const additions: { anchor: string; key: string; has: boolean }[] = [
              { anchor: "hero", key: "problem", has: !!site.sales.problem },
              { anchor: "problem", key: "solution", has: !!site.sales.solution },
              { anchor: "features", key: "process", has: !!site.sales.process },
              { anchor: "testimonials", key: "comparison", has: !!site.sales.comparison },
              { anchor: "comparison", key: "ctaMid", has: !!site.sales.ctaMid },
              { anchor: "faq", key: "bonuses", has: !!site.sales.bonuses },
              { anchor: "bonuses", key: "guarantee", has: !!site.sales.guarantee },
              { anchor: "guarantee", key: "offer", has: !!site.sales.offer },
              { anchor: "offer", key: "urgency", has: !!site.sales.urgency },
            ];
            for (const a of additions) if (a.has) insertAfter(a.anchor, [a.key]);
            return base;
          })(),
        },
      };
      site = applySiteBriefingLocks(site, data.prompt);
      site = { ...site, imageKeywords: lockedImageKeywords(data.prompt, analysis.niche) };
      return await addSearchedImages(site, context.userId, data.prompt);
    };

    const runAndFinalize = async () => {
      const qgStartedAt = Date.now();
      try {
        const gate = await runWithQualityGate<SiteSpec>({
          flow: "site-generator",
          userId: context.userId,
          minScore: 70,
          maxAttempts: 2,
          meta: { projectType: analysis.projectType, niche: analysis.niche },
          semantic: {
            brain: "site-generator",
            objective: (data.prompt ?? "").slice(0, 800),
            context: `projectType=${analysis.projectType} niche=${analysis.niche}`,
            serialize: (s) => {
              const site = s as SiteSpec;
              const feats = (site.features ?? []).slice(0, 6).map((f) => (f as { title?: string })?.title ?? "").filter(Boolean).join(" | ");
              return `brand=${site.brand ?? ""}\nheadline=${site.hero?.headline ?? ""}\nsub=${site.hero?.sub ?? ""}\ncta=${site.hero?.ctaPrimary ?? ""}\nfeatures=[${feats}]\nfooter=${site.footer ?? ""}`;
            },
          },
          generate: async (attempt, previous) => {
            let reinforcement = "";
            if (previous) {
              const issuesMsg = previous.report.issues.map((i) => i.message).slice(0, 8).join("; ");
              const bp = blueprintFor(analysis.projectType);
              const semDir = previous.semantic ? "\n\n" + buildSemanticRetryDirective(previous.semantic) : "";
              reinforcement = `\n\n⚠ QUALITY GATE — tentativa ${attempt}. Reprovado (score ${previous.report.score}). Corrigir: ${issuesMsg}. Entregue arquitetura "${bp.label}" com TODOS os blocos: ${bp.mustHave.slice(0, 6).join(" | ")}.${semDir}`;
            }
            const { text } = await runGeneration(reinforcement);
            const parsed = extractJsonObject(text);
            if (!parsed) return {} as SiteSpec;
            return normalizeSite(parsed);
          },
          evaluate: (site) => {
            if (!site || Object.keys(site).length === 0) {
              return { score: 0, passed: false, issues: [{ code: "INVALID_JSON", message: "JSON inválido/vazio", weight: 100 }] };
            }
            const audit = validateAgainstBlueprint(JSON.stringify(site), analysis.projectType);
            console.log("[site-generator][blueprint-audit]", { type: analysis.projectType, ...audit });
            return evaluateSiteSpec(site, { blueprintMissing: audit.ok ? [] : audit.missing });
          },
        });
        return await finalize(gate.output);
      } catch (err) {
        if (err instanceof QualityGateFailure) {
          await logQualityFallback({
            flow: "site-generator",
            userId: context.userId,
            reason: "quality-gate-failed",
            attempts: err.attempts,
            score: err.report.score,
            issues: err.report.issues,
            startedAt: qgStartedAt,
            meta: { projectType: analysis.projectType, niche: analysis.niche },
          });
          await refund("quality-gate reprovou · fallback local");
          const { buildLocalSite } = await import("./site-generator-local.functions");
          return await buildLocalSite(data.prompt, variationSeed, context.userId);
        }
        throw err;
      }
    };


    try {
      return await runAndFinalize();
    } catch (error) {

      const errStr = String(error);
      const isOutOfCredits = errStr.includes("Payment Required") || errStr.includes("402") || /esgotad/i.test(errStr);
      const isRateLimit = errStr.includes("RATE_LIMIT") || errStr.includes("429");

      if (isOutOfCredits || isRateLimit) {
        await refund(isOutOfCredits ? "saldo IA esgotado · fallback local" : "rate limit · fallback local");
        const { buildLocalSite } = await import("./site-generator-local.functions");
        return await buildLocalSite(data.prompt, variationSeed, context.userId);
      }

      // Última linha de defesa: nunca falhar para o usuário — cair no engine local.
      console.error("generateSite failed, falling back to local engine", error);
      await logQualityFallback({
        flow: "site-generator",
        userId: context.userId,
        reason: `unexpected: ${errStr.slice(0, 200)}`,
      });
      try { await refund("falha IA · fallback local"); } catch {}
      const { buildLocalSite } = await import("./site-generator-local.functions");
      return await buildLocalSite(data.prompt, variationSeed, context.userId);
    }

  });

export const clarifySite = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ prompt: z.string().min(3) }).parse(d))
  .handler(async ({ data, context }) => {
    try {
      const { text } = await aiGateway.generate({
        userId: context.userId,
        taskType: "simple",
        ruleCategory: "brain:projects",
        request: {
          temperature: 0.6,
          system:
            "Você é estrategista sênior de UX/UI, branding, marketing, conversão e desenvolvimento web. Leia o briefing integralmente, identifique requisitos, objetivos, nicho, público, estilo, funcionalidades, lacunas e conflitos. Gere de 3 a 8 perguntas CURTAS, agrupadas e altamente relevantes que removam apenas ambiguidades importantes. " +
            "Para CADA pergunta gere também de 3 a 5 OPÇÕES curtas (até 4 palavras cada) que o usuário possa marcar rapidamente, cobrindo as escolhas mais comuns do nicho. " +
            "Perguntas em PORTUGUÊS, sem repetir o que já foi dito, focadas em decisões reais (público, tom, oferta principal, estilo visual, CTA, integrações). " +
            'Retorne SOMENTE JSON válido no formato: { "questions": [{ "q": "...", "options": ["...", "..."] }, ...] }.',
          prompt: `Briefing recebido:\n\n${data.prompt}\n\nGere as perguntas com opções.`,
        },
      });
      const raw = text.match(/\{[\s\S]*\}/)?.[0] ?? "{}";
      const parsed = JSON.parse(raw.replace(/```json|```/g, "")) as { questions?: unknown };
      const list = Array.isArray(parsed.questions)
        ? parsed.questions
            .map((item) => {
              if (typeof item === "string") return { q: item, options: [] as string[] };
              const obj = item as { q?: unknown; options?: unknown };
              const q = typeof obj.q === "string" ? obj.q : "";
              const options = Array.isArray(obj.options)
                ? obj.options
                    .filter((o): o is string => typeof o === "string" && o.trim().length > 0)
                    .slice(0, 6)
                : [];
              return { q, options };
            })
            .filter((x) => x.q.trim().length > 0)
        : [];
      return { questions: list.slice(0, 8) };
    } catch (e) {
      console.error("clarifySite failed", e);
      return { questions: [] as { q: string; options: string[] }[] };
    }
  });
