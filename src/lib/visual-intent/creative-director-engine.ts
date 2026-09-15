/**
 * NEXORA — CREATIVE DIRECTOR ENGINE.
 *
 * Converte INTENÇÃO em DIREÇÃO CRIATIVA (linguagem visual, arquitetura,
 * ritmo, hierarquia, tipografia, cor, imagem, densidade, componentes, motion,
 * estratégia de conversão). Cada decisão carrega why + evidência do prompt.
 */
import { findConstraint, isUnderdetermined, resolve, type Layer } from "./constraint-priority";
import { pickBySeed } from "./component-variants";
import { pickByFacet, facetSeed } from "./semantic-seed";
import type { CreativeDirection, Evidence, PromptInterpretation } from "./types";
import { isForbidden, isRequired } from "./visual-constraints";

const FAMILIES = {
  editorial: [
    "Playfair Display",
    "Fraunces",
    "Instrument Serif",
    "Newsreader",
    "Cormorant Garamond",
    "DM Serif Display",
    "Libre Baskerville",
    "Lora",
    "Bodoni Moda",
    "Marcellus",
  ],
  geometric: [
    "Sora",
    "Space Grotesk",
    "Outfit",
    "Manrope",
    "Syne",
    "Poppins",
    "Urbanist",
    "Bricolage Grotesque",
    "Clash Display",
    "Epilogue",
  ],
  humanist: [
    "Nunito Sans",
    "Karla",
    "Work Sans",
    "Figtree",
    "Rubik",
    "Mulish",
    "Cabin",
    "Hind",
    "Assistant",
    "Public Sans",
  ],
  technical: [
    "JetBrains Mono",
    "Archivo",
    "Chakra Petch",
    "IBM Plex Sans",
    "Space Mono",
    "Roboto Mono",
    "Anton",
    "Barlow Condensed",
    "Oxanium",
    "Michroma",
  ],
} as const;

export function runCreativeDirector(intent: PromptInterpretation, seed: string): CreativeDirection {
  const reasons: CreativeDirection["reasons"] = [];
  const evFor = (field: string): Evidence[] =>
    intent.evidence.filter((e) => e.field === field || e.field.startsWith(field));
  const say = (
    decision: string,
    why: string,
    field: string,
    layer: Layer = "nexora_intelligence",
  ) => {
    reasons.push({ decision: `${decision} [${layer}]`, why, evidence: evFor(field) });
  };

  const s = intent.styles;
  const free = isUnderdetermined(intent);
  const vc = intent.visualConstraints;
  const forb = (dim: Parameters<typeof isForbidden>[1], v: string) => isForbidden(vc, dim, v);
  const reqd = (dim: Parameters<typeof isRequired>[1], v: string) => isRequired(vc, dim, v);

  // ── LINGUAGEM VISUAL ────────────────────────────────────────────────────
  const visualLanguage =
    s.length > 0
      ? `${s.join(" + ")} com acabamento ${intent.positioning === "luxury" ? "de altíssimo padrão" : intent.positioning === "premium" ? "premium" : "profissional"}`
      : free
        ? pickBySeed(
            [
              "editorial contemporâneo com tipografia protagonista",
              "moderno sóbrio com grandes áreas de respiro",
              "expressivo com contraste alto e composição assimétrica",
              "quieto e preciso, foco total no conteúdo",
            ],
            facetSeed(intent, seed, "language"),
            "language",
          )
        : "contemporâneo sóbrio, foco em clareza e conversão";
  say(
    "linguagem visual",
    visualLanguage,
    "styles",
    s.length ? "user_explicit" : "nexora_intelligence",
  );

  // DENSIDADE: prompt genérico não cai em "medium" universal — deriva do briefing.
  const density: CreativeDirection["density"] =
    intent.density !== "medium"
      ? intent.density
      : free
        ? pickByFacet(["ultra-low", "low", "medium", "high"] as const, intent, seed, "density")
        : intent.density;

  // ── RITMO E COMPOSIÇÃO ──────────────────────────────────────────────────
  const rhythm: CreativeDirection["rhythm"] =
    reqd("motion", "strong-motion") || reqd("composition", "dense-grid")
      ? "staccato"
      : s.includes("brutalista")
        ? "staccato"
        : s.includes("cinematografico") || s.includes("imersivo")
          ? "cinematic"
          : s.includes("editorial") || s.includes("organico")
            ? "flowing"
            : free
              ? pickByFacet(
                  ["steady", "flowing", "staccato", "cinematic"] as const,
                  intent,
                  seed,
                  "rhythm",
                )
              : "steady";

  const composition: CreativeDirection["composition"] =
    reqd("composition", "asymmetric") || reqd("composition", "dense-grid")
      ? reqd("composition", "dense-grid") && !reqd("composition", "asymmetric")
        ? "grid"
        : "asymmetric"
      : forb("composition", "centered") && s.includes("editorial")
        ? "editorial"
        : s.includes("editorial") && !forb("composition", "editorial")
          ? "editorial"
          : s.includes("imersivo") || s.includes("cinematografico")
            ? "immersive"
            : s.includes("brutalista") || s.includes("artistico")
              ? "asymmetric"
              : intent.contentVolume === "rich"
                ? "grid"
                : free
                  ? pickByFacet(
                      ["asymmetric", "editorial", "stacked", "grid", "centered"] as const,
                      intent,
                      seed,
                      "composition",
                    )
                  : "stacked";
  say("ritmo/composição", `${rhythm} · ${composition}`, "styles");

  // ── HIERARQUIA ──────────────────────────────────────────────────────────
  const hierarchy: CreativeDirection["hierarchy"] = findConstraint(
    intent,
    "require",
    "typography-first",
  )
    ? "type-dominant"
    : intent.imagery.requested &&
        (s.includes("cinematografico") || intent.features.includes("galeria"))
      ? "image-dominant"
      : intent.features.includes("catalogo") || intent.features.includes("checkout")
        ? "product-dominant"
        : s.includes("editorial") || findConstraint(intent, "forbid", "images")
          ? "type-dominant"
          : "balanced";
  say(
    "hierarquia",
    hierarchy,
    "imagery",
    findConstraint(intent, "require", "typography-first") ? "user_explicit" : "nexora_intelligence",
  );

  // ── TIPOGRAFIA ──────────────────────────────────────────────────────────
  // VARIAÇÃO DETERMINÍSTICA: a entropia vem do seed da geração (nunca de Math.random),
  // então projetos diferentes divergem e a mesma geração é sempre reproduzível.
  const typoSeed = facetSeed(intent, `${seed}|typo`, "typography");

  const family = resolve<string>([
    intent.typography.requested
      ? {
          value: intent.typography.requested,
          layer: "user_explicit",
          why: "fonte pedida no prompt",
        }
      : null,
    forb("typography", "serif")
      ? {
          value: pickBySeed(
            FAMILIES[intent.typography.feel === "editorial" ? "geometric" : intent.typography.feel],
            typoSeed,
            "font-nonserif",
          ),
          layer: "user_explicit" as const,
          why: "usuário proibiu tipografia serifada",
        }
      : reqd("typography", "serif")
        ? {
            value: pickBySeed(FAMILIES.editorial, typoSeed, "font-serif"),
            layer: "user_explicit" as const,
            why: "usuário exigiu tipografia serifada",
          }
        : null,
    {
      value: pickBySeed(FAMILIES[intent.typography.feel], typoSeed, "font"),

      layer: "nexora_intelligence",
      why: `família ${intent.typography.feel} coerente com a personalidade lida`,
    },
  ]);
  const headingScale: CreativeDirection["typography"]["headingScale"] =
    hierarchy === "type-dominant" || rhythm === "staccato"
      ? "display"
      : density === "high"
        ? "compact"
        : free
          ? pickByFacet(["display", "large", "compact"] as const, intent, seed, "scale")
          : "large";
  say("tipografia", `${family.value} · escala ${headingScale}`, "typography", family.layer);

  // ── COR ─────────────────────────────────────────────────────────────────
  const mode = resolve<CreativeDirection["colors"]["mode"]>([
    intent.colors.explicitBackground
      ? {
          value: intent.colors.explicitBackground,
          layer: "user_explicit",
          why: "fundo definido pelo usuário",
        }
      : null,
    intent.colors.mode !== "auto"
      ? { value: intent.colors.mode, layer: "project_goal", why: "atmosfera pedida no prompt" }
      : null,
    {
      value:
        s.includes("futurista") || s.includes("cinematografico") || intent.positioning === "luxury"
          ? "dark"
          : "light",
      layer: "nexora_intelligence",
      why: "modo coerente com estilo e posicionamento",
    },
  ]);
  const accents = intent.colors.requested.length
    ? intent.colors.requested
    : [
        pickBySeed(
          ["#1D4ED8", "#0F9D58", "#C9A227", "#DC2626", "#7C3AED", "#0EA5A5"],
          facetSeed(intent, seed, "language"),
          "accent",
        ),
      ];
  say(
    "cor",
    `modo ${mode.value} · acentos ${accents.join(", ")}`,
    "colors.requested",
    intent.colors.requested.length ? "user_explicit" : mode.layer,
  );

  // ── IMAGEM ──────────────────────────────────────────────────────────────
  const noImages = !!findConstraint(intent, "forbid", "images");
  const imageTreatment = noImages
    ? "sem fotografia — composição por tipografia, cor e espaço"
    : [
        intent.imagery.treatment.length
          ? intent.imagery.treatment.join(", ")
          : pickByFacet(
              [
                "fotografia autoral com luz natural e enquadramento próximo",
                "imagem documental, contraste alto e recorte largo",
                "registro em estúdio com fundo controlado e cor sólida",
                "captação ambiente, planos abertos e profundidade",
              ] as const,
              intent,
              seed,
              "imagery",
            ),
        intent.imagery.subjects.length ? `assuntos: ${intent.imagery.subjects.join(", ")}` : "",
      ]
        .filter(Boolean)
        .join(" · ");
  const textToImageRatio = noImages
    ? 1
    : hierarchy === "image-dominant"
      ? 0.35
      : hierarchy === "type-dominant"
        ? 0.8
        : 0.6;
  say("imagem", imageTreatment, "imagery", noImages ? "user_explicit" : "nexora_intelligence");

  // ── COMPONENTES ─────────────────────────────────────────────────────────
  const cardsForbidden = !!findConstraint(intent, "forbid", "cards");
  const cards =
    cardsForbidden || forb("shape", "rounded")
      ? false
      : s.includes("editorial") || s.includes("brutalista")
        ? false
        : intent.contentVolume === "rich" ||
          intent.features.includes("catalogo") ||
          intent.features.includes("precos");
  const gradientForbidden = !!findConstraint(intent, "forbid", "gradient");
  const componentStyle: CreativeDirection["componentStyle"] = {
    cards,
    borders: s.includes("brutalista") ? "solid" : cards ? "hairline" : "none",
    radius:
      reqd("shape", "sharp") || forb("shape", "rounded") || forb("shape", "pill")
        ? "none"
        : reqd("shape", "rounded")
          ? "lg"
          : s.includes("brutalista")
            ? "none"
            : intent.positioning === "luxury"
              ? "sm"
              : s.includes("divertido")
                ? "xl"
                : free
                  ? pickByFacet(["none", "sm", "md", "lg"] as const, intent, seed, "shape")
                  : "md",
    buttons:
      reqd("shape", "sharp") || forb("shape", "pill") || forb("shape", "rounded")
        ? "square"
        : reqd("shape", "pill") || s.includes("divertido")
          ? "pill"
          : s.includes("brutalista")
            ? "square"
            : "rounded",
    accent:
      gradientForbidden || forb("color", "gradient")
        ? s.includes("editorial")
          ? "underline"
          : "solid"
        : s.includes("futurista")
          ? "gradient"
          : s.includes("editorial")
            ? "underline"
            : "solid",
  };
  say(
    "componentes",
    `cards=${cards} · raio=${componentStyle.radius} · acento=${componentStyle.accent}`,
    "constraints",
    cardsForbidden || gradientForbidden ? "user_explicit" : "nexora_intelligence",
  );

  // ── MOTION E COMPORTAMENTO ──────────────────────────────────────────────
  const motion = intent.motion;
  const behavior = [
    ...intent.interactions,
    motion === "none"
      ? "sem transições"
      : motion === "cinematic"
        ? "transições longas e contínuas"
        : "microtransições curtas",
  ];
  say(
    "motion",
    `${motion} · ${behavior.join(", ")}`,
    "interactions",
    motion === "none" ? "user_explicit" : "nexora_intelligence",
  );

  // ── CONVERSÃO ───────────────────────────────────────────────────────────
  const intensity: CreativeDirection["ctaStrategy"]["intensity"] =
    intent.emotions.includes("urgencia") || intent.cta.strategy === "purchase"
      ? "aggressive"
      : intent.positioning === "luxury" || s.includes("editorial")
        ? "soft"
        : "balanced";
  const DEFAULT_LABEL: Record<string, string> = {
    booking: "Agendar horário",
    reservation: "Reservar",
    purchase: "Comprar agora",
    signup: "Criar conta",
    lead: "Pedir orçamento",
    contact: "Falar no WhatsApp",
    discovery: "Conhecer",
  };
  const ctaLabel = intent.cta.label ?? DEFAULT_LABEL[intent.cta.strategy] ?? "Começar";
  say(
    "conversão",
    `${intent.cta.strategy} · ${intensity} · "${ctaLabel}"`,
    "features",
    intent.cta.label ? "user_explicit" : "project_goal",
  );

  const architecture =
    intent.navigation === "sectioned"
      ? "experiência distribuída em áreas navegáveis"
      : intent.contentVolume === "sparse"
        ? "narrativa curta e vertical, poucas paradas"
        : "narrativa progressiva com blocos de profundidade crescente";
  say("arquitetura da experiência", architecture, "structureHints");

  return {
    visualLanguage,
    architecture,
    rhythm,
    composition,
    hierarchy,
    typography: { headingScale, family: family.value, feel: intent.typography.feel },
    colors: {
      mode: mode.value,
      accents,
      surfaceStrategy:
        mode.value === "dark"
          ? "camadas escuras com separação por luminosidade"
          : density === "ultra-low"
            ? "superfície única com respiro extremo"
            : "superfícies claras alternadas por tom",
    },
    imageTreatment,
    textToImageRatio,
    density,
    componentStyle,
    behavior,
    motion,
    ctaStrategy: { strategy: intent.cta.strategy, intensity, label: ctaLabel },
    reasons,
  };
}
