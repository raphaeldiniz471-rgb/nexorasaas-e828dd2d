/**
 * Nexora — Cérebro de Copywriting Inteligente e Exclusivo para Landing Pages.
 *
 * Pega o briefing da Discovery (concatenado ao prompt) como FONTE DE VERDADE
 * e reescreve TODA a copy da landing: hero, subtítulos, títulos de seções,
 * bullets, CTAs. Arquitetura de seções varia por seed (mulberry32), tom de
 * voz adapta o vocabulário, validação de similaridade evita templates.
 *
 * Regras:
 * - NUNCA inventar funcionalidade/benefício/diferencial que não esteja no briefing.
 * - NUNCA reutilizar copy entre projetos: seed = hash(briefing + nome + prompt).
 * - Dois SaaS do mesmo nicho com briefings distintos geram landings totalmente distintas.
 * - Wizard (user_answers_source_of_truth) sempre vence.
 */

type Section = { kind: string; title?: string; props?: Record<string, unknown> };

// ---------------------------------------------------------------------------
// RNG determinístico
// ---------------------------------------------------------------------------
function hashSeed(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T,>(arr: T[], rnd: () => number): T => arr[Math.floor(rnd() * arr.length)];
const shuffle = <T,>(arr: T[], rnd: () => number): T[] => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ---------------------------------------------------------------------------
// Parser do briefing
// ---------------------------------------------------------------------------
export type Briefing = {
  name: string;
  slogan: string;
  description: string;
  problem: string;
  goal: string;
  audience: string;
  business: string;
  modules: string[];
  customModules: string;
  differentials: string[]; // derivado de customModules + módulos + design
  designStyles: string[];
  palette: string;
  typography: string;
  automations: string[];
  aiFeatures: string[];
  integrations: string[];
  tone: string; // inferido: premium|corporativo|tecnológico|minimalista|jovem|luxuoso|inovador|institucional|descontraído|técnico|moderno
  niche: string;
};

const EMPTY_BRIEFING: Briefing = {
  name: "", slogan: "", description: "", problem: "", goal: "", audience: "",
  business: "", modules: [], customModules: "", differentials: [],
  designStyles: [], palette: "", typography: "", automations: [],
  aiFeatures: [], integrations: [], tone: "moderno", niche: "",
};

function extractLine(block: string, label: string): string {
  const re = new RegExp(`^-\\s*${label.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\$&")}:\\s*(.+)$`, "im");
  const m = block.match(re);
  return (m?.[1] ?? "").trim();
}
function extractList(block: string, label: string): string[] {
  const v = extractLine(block, label);
  if (!v) return [];
  return v.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
}

export function parseBriefing(prompt: string, fallbackNiche?: string | null): Briefing | null {
  const m = prompt.match(/=====\s*BRIEFING NEXORA[\s\S]*?=====\s*FIM DO BRIEFING\s*=====/i);
  if (!m) return null;
  const block = m[0];
  const b: Briefing = { ...EMPTY_BRIEFING, niche: fallbackNiche ?? "" };
  b.name = extractLine(block, "Nome");
  b.slogan = extractLine(block, "Slogan");
  b.description = extractLine(block, "Descrição");
  b.problem = extractLine(block, "Problema");
  b.goal = extractLine(block, "Objetivo");
  b.audience = extractLine(block, "Público-alvo");
  b.business = extractLine(block, "Modelo de negócio");
  b.modules = extractList(block, "Módulos");
  b.customModules = extractLine(block, "Funcionalidades exclusivas");
  b.designStyles = extractList(block, "Estilos");
  b.palette = extractLine(block, "Paleta");
  b.typography = extractLine(block, "Tipografia");
  b.automations = extractList(block, "Fluxos");
  b.aiFeatures = extractList(block, "Recursos IA");
  b.integrations = extractList(block, "Serviços");

  // Diferenciais = customModules (linha livre) + intersecção com automations/IA
  const diffs: string[] = [];
  if (b.customModules) diffs.push(...b.customModules.split(/[.;\n]/).map((s) => s.trim()).filter((s) => s.length > 3));
  for (const a of b.aiFeatures) diffs.push(`IA: ${a}`);
  for (const a of b.automations.slice(0, 3)) diffs.push(`Automação: ${a}`);
  b.differentials = Array.from(new Set(diffs)).slice(0, 6);

  // Tom de voz — infere do conjunto de estilos
  b.tone = inferTone(b.designStyles);
  return b;
}

function inferTone(styles: string[]): string {
  const s = styles.map((x) => x.toLowerCase()).join(" | ");
  if (/premium|luxo|sofistic|elegante/.test(s)) return "premium";
  if (/corporat|instituc|serio/.test(s)) return "corporativo";
  if (/tech|tecnol|futur|dark|neon/.test(s)) return "tecnológico";
  if (/minimal|clean|limpo/.test(s)) return "minimalista";
  if (/jovem|vibrante|colorido|casual|descontra/.test(s)) return "jovem";
  if (/inovad|disruptiv/.test(s)) return "inovador";
  return "moderno";
}

// ---------------------------------------------------------------------------
// Vocabulário por tom
// ---------------------------------------------------------------------------
type ToneKit = {
  ctas: string[];
  heroPrefix: string[];
  benefitsTitle: (name: string, audience: string) => string[];
  featuresTitle: (name: string) => string[];
  howTitle: string[];
  testimonialsTitle: string[];
  pricingTitle: string[];
  faqTitle: string[];
  ctaSectionTitle: (name: string, audience: string) => string[];
};

function toneKit(tone: string): ToneKit {
  const kits: Record<string, ToneKit> = {
    premium: {
      ctas: ["Solicitar acesso", "Agendar apresentação", "Falar com um especialista", "Quero conhecer", "Reservar minha vaga"],
      heroPrefix: ["", "Exclusivo para quem exige mais — ", "Uma nova era começa aqui: ", "Feito para líderes: "],
      benefitsTitle: (n, a) => [`Por que ${a || "empresas exigentes"} escolhem ${n || "esta plataforma"}`, `Uma experiência à altura da sua operação`, `Padrão premium do início ao fim`],
      featuresTitle: () => ["Recursos pensados para performance", "Tudo o que você precisa, sem compromissos", "Ferramentas de nível executivo"],
      howTitle: ["Onboarding dedicado em 3 etapas", "Do primeiro contato ao pleno uso", "Uma jornada guiada para você começar"],
      testimonialsTitle: ["Quem já opera em outro nível", "Histórias de quem escolheu o padrão premium"],
      pricingTitle: ["Investimento sob medida", "Planos para operações sérias"],
      faqTitle: ["Perguntas frequentes", "Antes de decidir, esclareça"],
      ctaSectionTitle: (n, a) => [`Eleve o padrão da sua ${a || "operação"}`, `Descubra o que ${n || "esta plataforma"} pode fazer por você`],
    },
    corporativo: {
      ctas: ["Agendar demonstração", "Falar com vendas", "Solicitar proposta", "Contatar consultor"],
      heroPrefix: ["", "Solução corporativa para ", "Confiança de quem entende de gestão — "],
      benefitsTitle: (_n, a) => [`Governança e controle para ${a || "sua empresa"}`, `Segurança, escala e conformidade`, `A base que a sua operação precisa`],
      featuresTitle: () => ["Módulos que sustentam a operação", "Recursos essenciais para o seu departamento", "Ferramentas de gestão profissional"],
      howTitle: ["Implantação estruturada em 3 etapas", "Do kick-off ao go-live", "Metodologia de adoção corporativa"],
      testimonialsTitle: ["Empresas que confiam na plataforma", "Casos de sucesso reais"],
      pricingTitle: ["Planos corporativos", "Modelos comerciais flexíveis"],
      faqTitle: ["Dúvidas frequentes", "Perguntas comuns antes da contratação"],
      ctaSectionTitle: (_n, _a) => ["Vamos conversar sobre a sua operação", "Solicite uma proposta personalizada"],
    },
    "tecnológico": {
      ctas: ["Testar gratuitamente", "Ver demo interativa", "Criar minha conta", "Começar em segundos", "Acessar plataforma"],
      heroPrefix: ["", "Automação real para ", "Tecnologia de ponta em ", "IA aplicada a "],
      benefitsTitle: (_n, _a) => ["Automação de verdade, do início ao fim", "Poder de dados na palma da mão", "Uma stack pronta para escalar"],
      featuresTitle: () => ["Stack completa em uma única plataforma", "Recursos técnicos que resolvem", "Feito para times que constroem"],
      howTitle: ["Implantação em minutos", "Do sign-up ao primeiro insight", "Setup rápido, resultado imediato"],
      testimonialsTitle: ["Times técnicos que já rodam com a gente", "Casos reais de automação em produção"],
      pricingTitle: ["Preços transparentes", "Planos que escalam com sua base"],
      faqTitle: ["FAQ", "Dúvidas técnicas frequentes"],
      ctaSectionTitle: (n, _a) => [`Faça sua stack rodar com ${n || "a plataforma"}`, "Comece agora, otimize depois"],
    },
    minimalista: {
      ctas: ["Começar", "Testar agora", "Experimentar", "Criar conta"],
      heroPrefix: ["", "Simples. Direto ao ponto. ", "O essencial para "],
      benefitsTitle: (_n, _a) => ["Simples de usar. Poderoso de verdade.", "Só o que importa", "Faz o essencial. Muito bem feito."],
      featuresTitle: () => ["Ferramentas essenciais", "Recursos que resolvem", "O necessário, sem excesso"],
      howTitle: ["Três passos. Só isso.", "Fácil de começar", "Do zero ao pronto rapidinho"],
      testimonialsTitle: ["O que dizem", "Depoimentos reais"],
      pricingTitle: ["Preços claros", "Planos simples"],
      faqTitle: ["Dúvidas", "Perguntas frequentes"],
      ctaSectionTitle: (_n, _a) => ["Vamos começar?", "Pronto para experimentar?"],
    },
    jovem: {
      ctas: ["Bora começar!", "Criar minha conta agora", "Testar de graça", "Quero experimentar", "Partiu!"],
      heroPrefix: ["", "Chegou a hora de ", "Sabe aquela dor de cabeça com ", "Sem enrolação: "],
      benefitsTitle: (_n, _a) => ["Descomplica sua rotina", "Menos trampo, mais resultado", "Feito pra quem quer resolver"],
      featuresTitle: () => ["Tudo que você precisa em um só lugar", "Recursos que funcionam de verdade", "Sem complicação, sem mimimi"],
      howTitle: ["Em 3 passos você tá voando", "Fácil pra caramba", "Setup em minutos"],
      testimonialsTitle: ["Galera que já usa", "Quem tá curtindo"],
      pricingTitle: ["Preços que cabem no bolso", "Planos sem pegadinha"],
      faqTitle: ["Dúvidas frequentes", "As perguntas que sempre chegam"],
      ctaSectionTitle: (_n, _a) => ["Vem com a gente!", "Bora modernizar essa história"],
    },
    inovador: {
      ctas: ["Descobrir como funciona", "Explorar a plataforma", "Ser um dos primeiros", "Testar grátis", "Começar a transformar"],
      heroPrefix: ["", "Redefina o modo como ", "A nova forma de ", "Uma abordagem inédita para "],
      benefitsTitle: (_n, _a) => ["Reinventando a maneira de trabalhar", "Uma nova forma de operar", "O futuro já chegou"],
      featuresTitle: () => ["Tecnologia que abre caminhos novos", "Recursos que redefinem o padrão", "Poder para quem quer inovar"],
      howTitle: ["Uma jornada em 3 movimentos", "Comece a transformação hoje", "Do primeiro passo à revolução"],
      testimonialsTitle: ["Quem já vive o futuro", "Empresas que ousaram primeiro"],
      pricingTitle: ["Planos para inovadores", "Investimento que abre caminho"],
      faqTitle: ["Perguntas frequentes", "Tire suas dúvidas"],
      ctaSectionTitle: (n, _a) => [`Comece a reinventar com ${n || "a plataforma"}`, "Seja parte da próxima geração"],
    },
    moderno: {
      ctas: ["Criar minha conta", "Testar gratuitamente", "Começar agora", "Experimentar grátis", "Conhecer a plataforma"],
      heroPrefix: ["", "Descubra o jeito novo de ", "Chegou a hora de ", "Uma forma moderna de "],
      benefitsTitle: (_n, a) => [`Tudo o que ${a || "sua empresa"} precisa em um só lugar`, "Modernize sua gestão", "O seu negócio no controle"],
      featuresTitle: () => ["Recursos que fazem diferença", "Ferramentas que simplificam", "Poder para o dia a dia"],
      howTitle: ["Comece em minutos", "Simples de começar", "Setup rápido e sem complicação"],
      testimonialsTitle: ["Quem já usa recomenda", "O que dizem nossos clientes"],
      pricingTitle: ["Planos que crescem com você", "Preços justos, sem surpresa"],
      faqTitle: ["Perguntas frequentes", "Tire suas dúvidas"],
      ctaSectionTitle: (_n, _a) => ["Comece agora, é rápido", "Transforme seu negócio hoje"],
    },
  };
  return kits[tone] ?? kits.moderno;
}

// ---------------------------------------------------------------------------
// Geração de copy exclusiva
// ---------------------------------------------------------------------------
function firstSentence(s: string, max = 140): string {
  const t = (s ?? "").trim();
  if (!t) return "";
  const cut = t.split(/(?<=[.!?])\s/)[0] ?? t;
  return cut.length > max ? cut.slice(0, max - 1) + "…" : cut;
}

function buildHeroHeadline(b: Briefing, rnd: () => number): string {
  const name = b.name.trim();
  const problem = firstSentence(b.problem, 90);
  const goal = firstSentence(b.goal, 90);
  const audience = b.audience.trim();
  const kit = toneKit(b.tone);
  const prefix = pick(kit.heroPrefix, rnd);

  const forms: string[] = [];
  if (goal && audience) forms.push(`${prefix}${goal} para ${audience}`.replace(/\s+/g, " "));
  if (problem && audience) forms.push(`${prefix}Chega de ${problem.toLowerCase()} — feito para ${audience}`.replace(/\s+/g, " "));
  if (goal) forms.push(`${prefix}${goal}`.trim());
  if (name && audience) forms.push(`${prefix}${name}: a plataforma que ${audience} estava esperando`.replace(/\s+/g, " "));
  if (b.description) forms.push(`${prefix}${firstSentence(b.description, 110)}`.trim());
  if (!forms.length) forms.push(`${prefix}Uma plataforma feita sob medida para o seu negócio`.trim());
  return pick(forms, rnd).replace(/\s+/g, " ").trim();
}

function buildHeroSub(b: Briefing, rnd: () => number): string {
  const parts: string[] = [];
  if (b.problem) parts.push(`Resolvemos ${b.problem.toLowerCase()}`.replace(/\.$/, ""));
  if (b.goal && !b.problem) parts.push(b.goal);
  if (b.differentials.length) parts.push(`com ${b.differentials.slice(0, 2).join(" e ").toLowerCase()}`);
  if (!parts.length && b.description) parts.push(firstSentence(b.description, 160));
  const candidates = [
    parts.join(" ") + ".",
    `${b.description ? firstSentence(b.description, 120) : ""} ${b.audience ? `Pensado para ${b.audience.toLowerCase()}.` : ""}`.trim(),
    `${b.goal ? b.goal + "." : ""} ${b.differentials[0] ? "Diferencial: " + b.differentials[0] + "." : ""}`.trim(),
  ].filter((s) => s.length > 20);
  return (candidates.length ? pick(candidates, rnd) : "Modernize sua operação com uma plataforma feita sob medida.").replace(/\s+/g, " ");
}

function buildBenefitsItems(b: Briefing, rnd: () => number): string[] {
  const base: string[] = [];
  if (b.problem) base.push(`Resolva de vez: ${firstSentence(b.problem, 70)}`);
  if (b.goal) base.push(`Alcance: ${firstSentence(b.goal, 70)}`);
  for (const d of b.differentials) base.push(d);
  for (const m of b.modules.slice(0, 4)) base.push(`Módulo integrado de ${m.toLowerCase()}`);
  if (b.aiFeatures.length) base.push(`Inteligência Artificial: ${b.aiFeatures.slice(0, 2).join(", ").toLowerCase()}`);
  if (b.automations.length) base.push(`Automação de ${b.automations.slice(0, 2).join(" e ").toLowerCase()}`);
  const uniq = Array.from(new Set(base.map((s) => s.replace(/\s+/g, " ").trim()))).filter((s) => s.length > 6);
  return shuffle(uniq, rnd).slice(0, 6);
}

function buildFeaturesItems(b: Briefing, rnd: () => number): string[] {
  const items: string[] = [];
  for (const m of b.modules) {
    const audience = b.audience ? ` para ${b.audience.toLowerCase()}` : "";
    items.push(`${m}${audience}`.replace(/\s+/g, " ").trim());
  }
  for (const ai of b.aiFeatures) items.push(`IA — ${ai}`);
  for (const au of b.automations) items.push(`Automação — ${au}`);
  for (const it of b.integrations.slice(0, 4)) items.push(`Integração com ${it}`);
  const uniq = Array.from(new Set(items.map((s) => s.trim()))).filter(Boolean);
  return shuffle(uniq, rnd).slice(0, 8);
}

// ---------------------------------------------------------------------------
// Arquiteturas de landing (variação por seed)
// ---------------------------------------------------------------------------
const ARCHITECTURES: string[][] = [
  ["hero", "benefits", "features", "pricing", "faq", "cta"],
  ["hero", "problem", "solution", "features", "testimonials", "cta"],
  ["hero", "stats", "benefits", "features", "integrations", "cta"],
  ["hero", "story", "features", "how-it-works", "testimonials", "cta"],
  ["hero", "transformation", "features", "how-it-works", "cta"],
  ["hero", "differentiators", "features", "pricing", "faq", "cta"],
  ["hero", "benefits", "how-it-works", "integrations", "testimonials", "cta"],
  ["hero", "problem", "solution", "features", "comparison", "cta"],
  ["hero", "video", "features", "testimonials", "faq", "cta"],
  ["hero", "benefits", "features", "how-it-works", "pricing", "faq", "cta"],
];

// ---------------------------------------------------------------------------
// Similaridade — evita templates
// ---------------------------------------------------------------------------
function jaccard(a: string, b: string): number {
  const toks = (s: string) => new Set(s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((x) => x.length > 3));
  const A = toks(a); const B = toks(b);
  const inter = new Set([...A].filter((x) => B.has(x))).size;
  const uni = new Set([...A, ...B]).size || 1;
  return inter / uni;
}
const TEMPLATE_FINGERPRINTS = [
  "Uma plataforma feita sob medida para o seu negócio",
  "Modernize sua gestão sem planilhas e sem retrabalho",
  "Descubra o jeito novo de gerir sua empresa",
  "Tudo o que o seu negócio precisa em um só lugar",
  "O seu negócio no controle",
];
function isTooTemplate(headline: string, sub: string): boolean {
  const combined = `${headline} ${sub}`;
  return TEMPLATE_FINGERPRINTS.some((f) => jaccard(f, combined) > 0.55);
}

// ---------------------------------------------------------------------------
// Ponto de entrada — reescreve seções da landing no spec
// ---------------------------------------------------------------------------
export function rewriteLandingWithCopywriter(
  spec: Record<string, unknown>,
  prompt: string,
  fallbackNiche?: string | null,
): { rewritten: boolean; reason?: string; briefing?: Briefing; architecture?: string[]; similarityRebuilds?: number } {
  // FONTE DA VERDADE: Documento Mestre persistido (spec.masterDocument).
  // parseBriefing sobre prompt é fallback histórico e só roda quando o
  // Documento Mestre está ausente (projetos legados / testes isolados).
  let briefing: Briefing | null = null;
  let seedExtra = "";
  const md = (spec as { masterDocument?: unknown }).masterDocument;
  if (md && typeof md === "object" && (md as { identity?: unknown }).identity) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { briefingFromMasterDocument } = require("./master-document-accessors") as typeof import("./master-document-accessors");
    briefing = briefingFromMasterDocument(md as never);
    seedExtra = `md::${(md as { identity: { name?: string } }).identity.name ?? ""}`;
  } else {
    briefing = parseBriefing(prompt, fallbackNiche ?? null);
    seedExtra = prompt.slice(0, 400);
  }
  if (!briefing) return { rewritten: false, reason: "sem_briefing" };
  const minimal = briefing.name || briefing.problem || briefing.goal || briefing.description;
  if (!minimal) return { rewritten: false, reason: "briefing_vazio" };

  const bp = (spec as { blueprint?: { pages?: Array<{ slug?: string; sections?: Section[]; type?: string }> } }).blueprint;
  const landing = bp?.pages?.find((p) => {
    const slug = (p.slug ?? "").toLowerCase().replace(/^\/+|\/+$/g, "");
    return p.type === "landing" || slug === "" || slug === "home" || slug === "index" || slug === "landing" || slug === "inicio";
  });
  if (!landing) return { rewritten: false, reason: "sem_landing" };

  // Seed determinística por briefing + prompt (unicidade entre projetos).
  const seedStr = JSON.stringify(briefing) + "::" + prompt.slice(0, 400);
  const rnd = mulberry32(hashSeed(seedStr));

  // 1. Arquitetura variável
  const architecture = pick(ARCHITECTURES, rnd);

  // 2. Copy do hero — com reconstrução por similaridade
  let heroTitle = buildHeroHeadline(briefing, rnd);
  let heroSub = buildHeroSub(briefing, rnd);
  let rebuilds = 0;
  while (isTooTemplate(heroTitle, heroSub) && rebuilds < 3) {
    heroTitle = buildHeroHeadline(briefing, rnd);
    heroSub = buildHeroSub(briefing, rnd);
    rebuilds++;
  }

  const kit = toneKit(briefing.tone);
  const ctaLabel = pick(kit.ctas, rnd);
  const secondaryLabel = pick(["Entrar", "Já tenho conta", "Fazer login", "Acessar"], rnd);
  const benefits = buildBenefitsItems(briefing, rnd);
  const features = buildFeaturesItems(briefing, rnd);

  // 3. Mapeia seções por kind da arquitetura escolhida.
  const originals = landing.sections ?? [];
  const findOriginal = (k: string) => originals.find((s) => s.kind === k);

  const build = (k: string): Section | null => {
    switch (k) {
      case "hero": {
        const orig = findOriginal("hero");
        const props: Record<string, unknown> = { ...(orig?.props ?? {}) };
        props.subtitle = heroSub;
        props.primaryCta = { label: ctaLabel, href: "/signup" };
        props.secondaryCta = { label: secondaryLabel, href: "/login" };
        props.zone = "hero";
        return { kind: "hero", title: heroTitle, props };
      }
      case "benefits":
        return { kind: "benefits",
          title: pick(kit.benefitsTitle(briefing.name, briefing.audience), rnd),
          props: { zone: "problem", items: benefits, ...(findOriginal("benefits")?.props ?? {}), items_override: undefined } };
      case "features":
        return { kind: "features",
          title: pick(kit.featuresTitle(briefing.name), rnd),
          props: { zone: "solution", items: features, ...(findOriginal("features")?.props ?? {}) } };
      case "how-it-works":
        return { kind: "how-it-works",
          title: pick(kit.howTitle, rnd),
          props: { zone: "solution", ...(findOriginal("how-it-works")?.props ?? {}) } };
      case "testimonials": {
        const orig = findOriginal("testimonials");
        return { kind: "testimonials",
          title: pick(kit.testimonialsTitle, rnd),
          props: { zone: "transformation", ...(orig?.props ?? {}) } };
      }
      case "pricing":
        return { kind: "pricing",
          title: pick(kit.pricingTitle, rnd),
          props: { zone: "transformation", ...(findOriginal("pricing")?.props ?? {}) } };
      case "faq":
        return { kind: "faq",
          title: pick(kit.faqTitle, rnd),
          props: { zone: "transformation", ...(findOriginal("faq")?.props ?? {}) } };
      case "cta": {
        const orig = findOriginal("cta");
        return { kind: "cta",
          title: pick(kit.ctaSectionTitle(briefing.name, briefing.audience), rnd),
          props: { ...(orig?.props ?? {}), zone: "final", href: "/signup",
            primaryCta: { label: ctaLabel, href: "/signup" },
            secondaryCta: { label: secondaryLabel, href: "/login" } } };
      }
      case "problem":
        return { kind: "benefits",
          title: briefing.problem ? `O problema: ${firstSentence(briefing.problem, 80)}` : pick(["O que trava a sua operação hoje", "A dor que você conhece bem"], rnd),
          props: { zone: "problem", items: briefing.problem ? [briefing.problem, ...benefits.slice(0, 3)] : benefits.slice(0, 4) } };
      case "solution":
        return { kind: "features",
          title: briefing.goal ? `A solução: ${firstSentence(briefing.goal, 80)}` : pick(["Como resolvemos", "A saída inteligente"], rnd),
          props: { zone: "solution", items: features.slice(0, 6) } };
      case "differentiators":
        return { kind: "benefits",
          title: pick(["O que nos torna diferentes", "Diferenciais que fazem sentido", "Por que somos únicos"], rnd),
          props: { zone: "problem", items: briefing.differentials.length ? briefing.differentials : benefits } };
      case "stats":
        return { kind: "benefits",
          title: pick(["Números que importam", "O impacto real da plataforma"], rnd),
          props: { zone: "problem", items: benefits.slice(0, 4) } };
      case "integrations":
        return { kind: "features",
          title: pick(["Integra com quem você já usa", "Conecta-se ao seu ecossistema"], rnd),
          props: { zone: "solution", items: briefing.integrations.length ? briefing.integrations.map((i) => `Integração com ${i}`) : features.slice(0, 4) } };
      case "story":
        return { kind: "features",
          title: pick(["Nossa história", "Como chegamos até aqui"], rnd),
          props: { zone: "solution", items: [briefing.description || briefing.goal || "Construído para transformar operações."] } };
      case "transformation":
        return { kind: "benefits",
          title: pick(["A transformação que você procura", "O antes e o depois"], rnd),
          props: { zone: "problem", items: benefits.slice(0, 5) } };
      case "comparison":
        return { kind: "benefits",
          title: pick(["Compare por si mesmo", "Antes vs. Depois"], rnd),
          props: { zone: "problem", items: benefits.slice(0, 4) } };
      case "video":
        return { kind: "features",
          title: pick(["Veja em ação", "Uma demonstração vale mais que mil palavras"], rnd),
          props: { zone: "solution", items: features.slice(0, 3) } };
      default: return null;
    }
  };

  const rewritten: Section[] = [];
  for (const k of architecture) {
    const s = build(k);
    if (s) rewritten.push(s);
  }

  // Mantém footer se existia.
  const footer = originals.find((s) => s.kind === "footer");
  if (footer) rewritten.push(footer);
  else rewritten.push({ kind: "footer", title: "" });

  landing.sections = rewritten;

  // Auditoria de Fidelidade da Copy — copy_fidelity (regra permanente).
  const audit = auditCopyFidelity(rewritten, briefing);
  if (!audit.ok) {
    // Reconstrução automática: strip de frases genéricas e menções a outros nichos.
    for (const s of rewritten) {
      if (s.title && audit.genericTitles.has(s.title)) {
        s.title = briefing.goal
          ? firstSentence(briefing.goal, 90)
          : (briefing.name ? `${briefing.name} para ${briefing.audience || briefing.niche || "sua operação"}` : s.title);
      }
      const p = (s.props ?? {}) as Record<string, unknown>;
      if (Array.isArray(p.items)) {
        p.items = (p.items as unknown[])
          .filter((it) => typeof it === "string" && !audit.foreignNicheTerms.some((t) => (it as string).toLowerCase().includes(t)))
          .slice(0, 8);
        if ((p.items as unknown[]).length === 0 && briefing.modules.length) {
          p.items = briefing.modules.slice(0, 4);
        }
      }
      s.props = p;
    }
  }

  return { rewritten: true, briefing, architecture, similarityRebuilds: rebuilds };
}

// ---------------------------------------------------------------------------
// Auditoria de Fidelidade da Copy (regra copy_fidelity).
// Verifica se cada frase da landing deriva do briefing e bloqueia nichos alheios.
// ---------------------------------------------------------------------------
const NICHE_VOCAB: Record<string, string[]> = {
  academia: ["academia", "treino", "aluno", "personal", "cross"],
  clinica: ["clínica", "paciente", "consulta", "prontuário", "odonto"],
  restaurante: ["restaurante", "cardápio", "garçom", "mesa", "cozinha"],
  mercado: ["mercado", "pdv", "estoque de loja", "gôndola", "supermercado"],
  hotel: ["hotel", "hóspede", "diária", "check-in", "pousada"],
  escola: ["escola", "aluno", "matrícula", "boletim", "professor"],
  pet: ["pet", "petshop", "animal", "veterin", "banho e tosa"],
  ecommerce: ["ecommerce", "carrinho", "checkout", "frete", "marketplace"],
  imobiliaria: ["imobiliária", "imóvel", "corretor", "aluguel", "locação"],
  advocacia: ["advocacia", "processo", "advogado", "cliente jurídico"],
  salao: ["salão", "cabeleireiro", "barbearia", "estética"],
};

function auditCopyFidelity(
  sections: Section[],
  briefing: Briefing,
): { ok: boolean; genericTitles: Set<string>; foreignNicheTerms: string[] } {
  const nicheKey = (briefing.niche || "").toLowerCase();
  const foreign: string[] = [];
  for (const [key, terms] of Object.entries(NICHE_VOCAB)) {
    if (nicheKey.includes(key)) continue;
    for (const t of terms) foreign.push(t.toLowerCase());
  }

  const briefingTokens = new Set<string>(
    [
      briefing.name, briefing.slogan, briefing.description, briefing.problem,
      briefing.goal, briefing.audience, briefing.business, briefing.niche,
      ...briefing.modules, briefing.customModules, ...briefing.differentials,
      ...briefing.automations, ...briefing.aiFeatures, ...briefing.integrations,
    ]
      .join(" ")
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length >= 4),
  );

  const genericTitles = new Set<string>();
  const GENERIC_PATTERNS = [
    /^transforme seu neg[óo]cio$/i,
    /^a solu[çc][ãa]o completa$/i,
    /^por que nos escolher$/i,
    /^bem-vindo$/i,
    /^comece agora mesmo$/i,
  ];

  let ok = true;
  for (const s of sections) {
    const title = (s.title ?? "").trim();
    if (title) {
      const lower = title.toLowerCase();
      if (GENERIC_PATTERNS.some((r) => r.test(title))) {
        genericTitles.add(title); ok = false;
      }
      if (foreign.some((t) => lower.includes(t))) { genericTitles.add(title); ok = false; }
      // deve conter pelo menos um token do briefing (>=4 chars) — títulos muito curtos ficam livres.
      if (title.length > 24) {
        const words = lower.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 4);
        const derived = words.some((w) => briefingTokens.has(w));
        if (!derived) { genericTitles.add(title); ok = false; }
      }
    }
    const items = (s.props as { items?: unknown } | undefined)?.items;
    if (Array.isArray(items)) {
      for (const it of items) {
        if (typeof it !== "string") continue;
        const lower = it.toLowerCase();
        if (foreign.some((t) => lower.includes(t))) { ok = false; }
      }
    }
  }
  return { ok, genericTitles, foreignNicheTerms: foreign };
}
