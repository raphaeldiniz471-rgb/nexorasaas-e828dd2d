/**
 * NEXORA — ART DIRECTION ENGINE (direção de arte CONSEQUENTE).
 *
 * Palavra do cliente ("premium", "cinematográfico", "minimalista", "editorial",
 * "assimétrico", "dark", "dourado", "sofisticado") NÃO vira tag: vira DECISÃO
 * concreta de escala, densidade, whitespace, tipografia, hero, galeria,
 * contraste, cards, botões e movimento — e depois é VERIFICADA no HTML final.
 *
 * Camada 100% determinística (zero IA externa, zero Math.random).
 */
import type { DesignSystem } from "./types";

export type ArtDirectionTrait =
  | "premium"
  | "luxury"
  | "cinematic"
  | "minimal"
  | "editorial"
  | "asymmetric"
  | "dark"
  | "bold"
  | "warm"
  | "tech"
  | "organic";

export type ArtDirection = {
  version: "NGE_ART_DIRECTION_V1";
  /** Termos que o cliente realmente escreveu (evidência). */
  evidence: string[];
  traits: ArtDirectionTrait[];
  /** Presença visual da imagem do hero. */
  heroMedia: "dominant" | "balanced" | "supporting";
  heroVariant: string | null;
  galleryVariant: string | null;
  servicesVariant: string | null;
  /** Multiplicadores aplicados ao design system. */
  whitespace: number;
  typeScale: number;
  density: DesignSystem["density"] | null;
  contrast: "high" | "normal";
  motion: DesignSystem["motion"]["profile"] | null;
  grid: DesignSystem["grid"]["strategy"] | null;
  cardStyle: DesignSystem["card"]["style"] | null;
  buttonStyle: DesignSystem["button"]["style"] | null;
  /** Decisões legíveis — vão para o log, a diretiva e o validador. */
  decisions: string[];
};

const RX: Array<[ArtDirectionTrait, RegExp]> = [
  ["premium", /premium|sofisticad|refinad|elegante|alto padr[ãa]o|high[- ]?end/i],
  ["luxury", /luxo|luxuos|exclusiv|luxury|top de linha/i],
  ["cinematic", /cinematogr[áa]f|cinematic|filme|dram[áa]tic|impacto visual|full[- ]?bleed|tela cheia/i],
  ["minimal", /minimalist|minimal|clean|limpo|sem excesso|poucos elementos/i],
  ["editorial", /editorial|revista|magazine|tipogr[áa]fic/i],
  ["asymmetric", /assim[ée]tric|asymmetric|desalinhad|quebra de grid|composi[çc][ãa]o livre/i],
  ["dark", /dark|escuro|preto|black|noturn|grafite/i],
  ["bold", /ousad|impactante|forte|marcante|agressiv|bold/i],
  ["warm", /acolhedor|quente|aconchegant|caseir|artesanal/i],
  ["tech", /tecnol[óo]gic|futurist|tech|saas|startup|digital/i],
  ["organic", /org[âa]nic|natural|artesanal|rústic|rustic/i],
];

/** Extrai a direção de arte do pedido INTEGRAL do cliente. */
export function extractArtDirection(prompt: string, sessionContext?: string): ArtDirection {
  const text = `${prompt ?? ""}\n${sessionContext ?? ""}`;
  const traits: ArtDirectionTrait[] = [];
  const evidence: string[] = [];
  for (const [trait, rx] of RX) {
    const hit = text.match(rx);
    if (hit) {
      traits.push(trait);
      evidence.push(hit[0]);
    }
  }

  const has = (t: ArtDirectionTrait) => traits.includes(t);
  const decisions: string[] = [];

  const cinematic = has("cinematic");
  const premium = has("premium") || has("luxury");
  const minimal = has("minimal");
  const editorial = has("editorial");
  const asymmetric = has("asymmetric");
  const bold = has("bold");

  const heroMedia: ArtDirection["heroMedia"] = cinematic ? "dominant" : minimal ? "supporting" : "balanced";
  const heroVariant = cinematic
    ? "full-bleed"
    : editorial || asymmetric
      ? "editorial-overlap"
      : minimal
        ? "centered-statement"
        : null;
  const galleryVariant = asymmetric || editorial ? "mosaic" : minimal ? "grid" : null;
  const servicesVariant = editorial ? "editorial-list" : asymmetric ? "bento" : minimal ? "editorial-list" : null;

  const whitespace = premium ? 1.28 : minimal ? 1.18 : bold ? 0.94 : 1;
  const typeScale = cinematic ? 1.22 : premium ? 1.12 : minimal ? 1.06 : bold ? 1.16 : 1;
  const density: ArtDirection["density"] = premium || minimal ? "spacious" : bold ? "compact" : null;
  const contrast: ArtDirection["contrast"] = cinematic || bold || has("dark") ? "high" : "normal";
  const motion: ArtDirection["motion"] = premium || minimal ? "subtle" : bold ? "expressive" : null;
  const grid: ArtDirection["grid"] = asymmetric ? "asymmetric" : editorial ? "editorial" : null;
  const cardStyle: ArtDirection["cardStyle"] = minimal ? "flat" : premium ? "bordered" : null;
  const buttonStyle: ArtDirection["buttonStyle"] = premium ? "outline" : bold ? "solid" : null;

  if (cinematic) decisions.push("hero em full-bleed com imagem dominante, overlay profundo e H1 sobre a imagem");
  if (premium) decisions.push("respiro vertical ampliado, tipografia display maior e acabamento discreto (sem sombras pesadas)");
  if (minimal) decisions.push("menos elementos por seção, cards planos e hierarquia por espaço, não por moldura");
  if (editorial) decisions.push("listas editoriais em vez de cards repetidos e grid tipográfico");
  if (asymmetric) decisions.push("distribuição assimétrica de massas: hero desalinhado, galeria em mosaico e bento nos serviços");
  if (bold) decisions.push("escala tipográfica agressiva, contraste alto e movimento expressivo");
  if (contrast === "high") decisions.push("contraste elevado entre texto e fundo em todas as seções");

  return {
    version: "NGE_ART_DIRECTION_V1",
    evidence: Array.from(new Set(evidence)),
    traits,
    heroMedia,
    heroVariant,
    galleryVariant,
    servicesVariant,
    whitespace,
    typeScale,
    density,
    contrast,
    motion,
    grid,
    cardStyle,
    buttonStyle,
    decisions,
  };
}

const rem = (value: string, factor: number) => {
  const m = value.match(/^([\d.]+)rem$/);
  if (!m) return value;
  return `${(parseFloat(m[1]!) * factor).toFixed(3)}rem`;
};

/** Aplica a direção de arte SOBRE o design system gerado (consequência real). */
export function applyArtDirection(ds: DesignSystem, ad: ArtDirection): DesignSystem {
  const out: DesignSystem = {
    ...ds,
    typography: {
      ...ds.typography,
      headingScale: ds.typography.headingScale.map((v) => rem(v, ad.typeScale)),
    },
    spacing: { ...ds.spacing, sectionY: rem(ds.spacing.sectionY, ad.whitespace) },
    density: ad.density ?? ds.density,
    motion: ad.motion ? { ...ds.motion, profile: ad.motion } : ds.motion,
    grid: ad.grid ? { ...ds.grid, strategy: ad.grid, columns: ad.grid === "bento" ? 6 : 12 } : ds.grid,
    card: ad.cardStyle ? { ...ds.card, style: ad.cardStyle } : ds.card,
    button: ad.buttonStyle ? { ...ds.button, style: ad.buttonStyle } : ds.button,
    imageTreatment: { ...ds.imageTreatment },
  };
  if (ad.traits.includes("cinematic")) {
    out.imageTreatment.overlay =
      ds.mode === "dark"
        ? "linear-gradient(180deg, hsl(0 0% 0% / .25), hsl(0 0% 0% / .82))"
        : "linear-gradient(180deg, hsl(0 0% 0% / .18), hsl(0 0% 0% / .68))";
    out.imageTreatment.filter = "saturate(0.95) contrast(1.12)";
    out.imageTreatment.ratio = "16/10";
  }
  if (ad.contrast === "high") out.typography = { ...out.typography, letterSpacing: "-0.025em" };
  out.fingerprint = `${ds.fingerprint}-${ad.traits.join("").slice(0, 12) || "base"}`;
  return out;
}

/**
 * CSS CONSEQUENTE da direção de arte. Fica DEPOIS do CSS base do builder para
 * que a intenção do cliente prevaleça sobre o template padrão.
 */
export function artDirectionCss(ad: ArtDirection): string {
  const parts: string[] = [];
  if (ad.heroMedia === "dominant") {
    parts.push(
      `.hero .hero-grid{grid-template-columns:minmax(0,1fr)!important;gap:0}`,
      `.hero{position:relative;padding:0!important;min-height:78vh;display:grid;align-items:end;isolation:isolate}`,
      `.hero .hero-media{position:absolute;inset:0;z-index:-1;margin:0}`,
      `.hero .hero-media img{width:100%;height:100%;max-height:none;min-height:78vh;object-fit:cover;border-radius:0;box-shadow:none}`,
      `.hero .hero-media::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,hsl(0 0% 0% / .25),hsl(0 0% 0% / .85))}`,
      `.hero .hero-copy{position:relative;padding:clamp(3rem,10vh,7rem) 0;color:#fff;max-width:min(58ch,92%)}`,
      `.hero .hero-copy :is(h1,p,.eyebrow,.lead,.hint){color:#fff}`,
      `.hero .hero-copy h1{font-size:clamp(2.4rem,7.2vw,5rem);line-height:1.02}`,
      `@media(max-width:640px){.hero{min-height:72vh}.hero .hero-media img{min-height:72vh}.hero .hero-copy{padding:2.5rem 0}}`,
    );
  }
  if (ad.heroMedia === "supporting") parts.push(`.hero-media img{max-height:420px}`);
  if (ad.traits.includes("premium") || ad.traits.includes("luxury")) {
    parts.push(
      `.sec-head{margin-bottom:calc(var(--gap)*2.1)}`,
      `.card{box-shadow:none}`,
      `h1,h2{text-wrap:balance}`,
      `.eyebrow{letter-spacing:.26em}`,
    );
  }
  if (ad.traits.includes("minimal")) {
    parts.push(`.card{border-color:color-mix(in srgb,var(--border) 60%,transparent)}`, `.sec{padding:calc(var(--section-y)*1.1) 0}`);
  }
  if (ad.traits.includes("asymmetric")) {
    parts.push(
      `@media(min-width:1025px){.hero .hero-grid{grid-template-columns:1.35fr .65fr}`,
      `.grid.cards>.card:nth-child(3n+1){grid-column:span 2}`,
      `.mosaic{grid-template-columns:repeat(6,1fr)}.mosaic .g-0{grid-column:span 3;grid-row:span 2}.mosaic .g-1{grid-column:span 3}.mosaic .g-2{grid-column:span 2}.mosaic .g-3{grid-column:span 4}}`,
    );
  }
  if (ad.traits.includes("editorial")) {
    parts.push(`.sec-head h2{font-size:clamp(1.9rem,4.6vw,3rem)}`, `.ed-list li{grid-template-columns:minmax(0,1fr)}`);
  }
  if (ad.contrast === "high") {
    parts.push(`.lead,.hint,.muted{color:color-mix(in srgb,var(--text) 82%,var(--muted))}`);
  }
  if (!parts.length) return "";
  return `<style id="nexora-art-direction" data-traits="${ad.traits.join(" ")}">${parts.join("\n")}</style>`;
}

/** Diretiva textual — o que a direção de arte OBRIGA (para a LLM e o log). */
export function artDirectionDirective(ad: ArtDirection): string {
  if (!ad.traits.length) return "";
  return [
    "## DIREÇÃO DE ARTE PEDIDA PELO CLIENTE (CONSEQUÊNCIAS OBRIGATÓRIAS)",
    `- Termos do cliente: ${ad.evidence.join(", ")}`,
    `- Presença da imagem do hero: ${ad.heroMedia}`,
    ad.heroVariant ? `- Composição do hero: ${ad.heroVariant}` : "",
    ad.galleryVariant ? `- Composição da galeria: ${ad.galleryVariant}` : "",
    ad.servicesVariant ? `- Composição dos serviços: ${ad.servicesVariant}` : "",
    `- Respiro vertical ×${ad.whitespace} | escala tipográfica ×${ad.typeScale} | contraste ${ad.contrast}`,
    ...ad.decisions.map((d) => `- ${d}`),
    "- Estas consequências são verificadas no HTML final: palavra sem consequência visual é reprovada.",
  ]
    .filter(Boolean)
    .join("\n");
}
