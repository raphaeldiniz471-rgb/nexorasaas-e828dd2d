/**
 * NEXORA — SITE AUTO MASTER.
 *
 * Sites tradicionais (institucional, landing, portfólio, blog, página de vendas,
 * e-commerce simples) NÃO passam pelo Discovery Wizard: o Documento Mestre é
 * preenchido automaticamente a partir do prompt do usuário, inferindo o que
 * faltar pelo contexto do nicho e boas práticas.
 *
 * O restante do pipeline oficial permanece inalterado.
 */
import { extractAnswersFromPrompt } from "./prompt-prefill";
import type { MasterAnswers } from "./master-document.server";

type SiteKind = "landing" | "institucional" | "portfolio" | "blog" | "ecommerce" | "vendas";

const KIND_RX: [SiteKind, RegExp][] = [
  ["ecommerce", /\b(e-?commerce|loja\s+(online|virtual)|carrinho|checkout|cat[áa]logo\s+de\s+produtos?)\b/i],
  ["blog", /\bblog|artigos?|not[íi]cias?\b/i],
  ["portfolio", /\bportf[óo]lio|meus\s+trabalhos|cases?\b/i],
  ["vendas", /\bp[áa]gina\s+de\s+vendas?|carta\s+de\s+vendas?|vsl|infoproduto|e-?book\b/i],
  ["landing", /\blanding\s*page|landing|one\s*page|onepage|hotsite|captura\s+de\s+leads?\b/i],
  ["institucional", /\bsite|website|institucional|empresa|cl[íi]nica|advogad|restaurante|academia|barbearia|sal[ãa]o\b/i],
];

/** Identifica o subtipo do site a partir do prompt. */
export function detectSiteKind(prompt: string): SiteKind {
  for (const [kind, rx] of KIND_RX) if (rx.test(prompt || "")) return kind;
  return "institucional";
}

const PAGES_BY_KIND: Record<SiteKind, string[]> = {
  landing: ["Início", "Sobre", "Serviços", "Depoimentos", "FAQ", "Contato"],
  institucional: ["Início", "Sobre", "Serviços", "Depoimentos", "FAQ", "Contato"],
  portfolio: ["Início", "Sobre", "Projetos", "Depoimentos", "Contato"],
  blog: ["Início", "Blog", "Sobre", "Contato"],
  ecommerce: ["Início", "Produtos", "Sobre", "Contato"],
  vendas: ["Início", "Benefícios", "Depoimentos", "Oferta", "FAQ"],
};

const MODULES_BY_KIND: Record<SiteKind, string[]> = {
  landing: ["Landing page", "Formulário de contato", "SEO"],
  institucional: ["Páginas institucionais", "Formulário de contato", "SEO"],
  portfolio: ["Galeria de projetos", "Formulário de contato", "SEO"],
  blog: ["Blog", "Formulário de contato", "SEO"],
  ecommerce: ["Catálogo de produtos", "Carrinho", "Formulário de contato", "SEO"],
  vendas: ["Página de vendas", "Formulário de contato", "SEO"],
};

const TYPE_LABEL: Record<SiteKind, string> = {
  landing: "web",
  institucional: "web",
  portfolio: "web",
  blog: "web",
  ecommerce: "ecommerce",
  vendas: "web",
};

// Rótulo amigável usado APENAS como fallback do nome da marca (nunca "web").
const NAME_LABEL: Record<SiteKind, string> = {
  landing: "Landing page",
  institucional: "Site institucional",
  portfolio: "Portfólio",
  blog: "Blog",
  ecommerce: "Loja online",
  vendas: "Página de vendas",
};

function firstSentence(prompt: string, max = 180): string {
  const t = (prompt || "").replace(/\s+/g, " ").trim();
  const cut = t.split(/[.!?\n]/)[0] ?? t;
  return (cut || t).slice(0, max);
}

/**
 * Nome de marca por nicho quando o prompt não traz um nome próprio.
 * Determinístico pelo prompt: alterna entre a forma simples e a "Premium".
 */
const NICHE_NAME_FALLBACK: [RegExp, [string, string]][] = [
  [/\bbarbearia|barbeiro|barber(shop)?\b/i, ["Barbearia", "Barbearia Premium"]],
  [/\bsal[ãa]o|est[ée]tica|beleza\b/i, ["Salão de Beleza", "Studio de Beleza"]],
  [/\brestaurante|pizzaria|cafeteria|gourmet\b/i, ["Restaurante", "Restaurante Premium"]],
  [/\bacademia|gym|fitness\b/i, ["Academia", "Studio Fitness"]],
  [/\bcl[íi]nica|dentista|odontolog|medic\b/i, ["Clínica", "Clínica Premium"]],
  [/\bpet\s*shop|petshop|veterin\b/i, ["Pet Shop", "Pet Care Premium"]],
];

function nicheNameFallback(prompt: string): string | null {
  const text = prompt || "";
  for (const [rx, options] of NICHE_NAME_FALLBACK) {
    if (rx.test(text)) {
      const seed = [...text].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
      return options[seed % options.length]!;
    }
  }
  return null;
}

function inferName(prompt: string, fallback: string): string {
  // Melhoria do motor de extração: identifica nomes naturalmente
  const m = (prompt || "").match(/(?:chamad[ao]|nome[:\s]+|empresa\s+|para\s+a\s+|site\s+para\s+a?\s+|marca\s+|projeto\s+|profissional\s+|produto\s+|serviço\s+)["“]?([A-ZÁÉÍÓÚÂÊÔÃÕÇ][\w\sÁÉÍÓÚÂÊÔÃÕÇáéíóúâêôãõç&.-]{2,40})["”]?/i);
  return (m?.[1] || "").trim() || nicheNameFallback(prompt) || fallback;
}


/**
 * Monta as respostas do Documento Mestre para sites, 100% a partir do prompt.
 * Nunca interrompe a criação: o que faltar é inferido pelo nicho.
 */
export function buildSiteMasterAnswers(prompt: string): MasterAnswers {
  const kind = detectSiteKind(prompt);
  const pre = extractAnswersFromPrompt(prompt).patch as Partial<MasterAnswers>;

  const roles = ["Administrador"];
  const answers: MasterAnswers = {
    ...pre,
    // SOBERANIA DO PROMPT: texto integral, sem resumo ou reescrita.
    sourcePrompt: prompt,
    name: (pre.name as string) || inferName(prompt, NAME_LABEL[kind]),
    sloganMode: "ai",
    description: (pre.description as string) || firstSentence(prompt, 400),
    goal: (pre.goal as string) || `Converter visitantes em contatos qualificados através de uma presença digital profissional.`,
    problem: (pre.problem as string) || "Ausência de presença online profissional que gere credibilidade e contatos.",
    audience: (pre.audience as string) || "Clientes potenciais do negócio na região de atuação.",
    languages: pre.languages?.length ? pre.languages : ["Português"],
    countries: pre.countries?.length ? pre.countries : ["Brasil"],
    business: (pre.business as string) || "gratuito",
    systemType: TYPE_LABEL[kind],
    modules: Array.from(new Set([...(pre.modules ?? []), ...MODULES_BY_KIND[kind]])),
    customModules: firstSentence(prompt, 300),
    roles,
    rolePerms: { Administrador: ["Visualizar", "Criar", "Editar", "Excluir"] },
    roleAuthConfigs: {
      Administrador: {
        method: "E-mail e Senha",
        aiPassword: true,
        changeOnFirst: true,
        recovery: true,
        twofa: false,
      },
    },
    dashboards: [],
    dashboardKpis: {},
    logins: pre.logins?.length ? pre.logins : ["E-mail e senha"],
    loginFeatures: pre.loginFeatures ?? [],
    hasLanding: true,
    landingPages: Array.from(new Set([...(pre.landingPages ?? []), ...PAGES_BY_KIND[kind]])),
    landingExtras: pre.landingExtras?.length
      ? pre.landingExtras
      : ["Formulário de contato", "Depoimentos", "FAQ", "CTA fixo", "SEO otimizado", "Responsividade"],
    designStyles: pre.designStyles?.length ? pre.designStyles : ["Moderno", "Premium"],
    palette: (pre.palette as string) || "Definida pela IA (nicho)",
    typography: (pre.typography as string) || "Definida pela IA (nicho)",
    designExtras: pre.designExtras?.length ? pre.designExtras : ["Animações suaves", "Imagens do nicho"],
    automations: pre.automations ?? [],
    dbFeatures: pre.dbFeatures ?? [],
    aiFeatures: pre.aiFeatures ?? [],
    integrations: pre.integrations ?? [],
    integrationConfigs: pre.integrationConfigs ?? {},
  };
  return answers;
}
