/**
 * NEXORA — INTELLIGENT PROJECT & SITE ARCHITECTURE RESOLVER
 *
 * Fluxo: USER PROMPT → INTENT ANALYSIS → PROJECT IDENTITY → ARCHITECTURE RESOLVER
 *        → PAGE ARCHITECTURE PLANNER → (Design Directive → Section Layout Engine → Composer)
 *
 * Este módulo NÃO substitui Design Directive, Section Layout Engine, Composer,
 * persistência ou auditorias existentes: ele resolve a ARQUITETURA antes da
 * composição e entrega contexto explícito para as camadas seguintes.
 */

export type ExperienceType = "LANDING_PAGE" | "SITE_MULTIPAGE";

export type IntentAnalysis = {
  business_type: string | null;
  industry: string | null;
  business_context: string;
  requested_experience: string | null;
  primary_goal: string;
  secondary_goals: string[];
  conflict: { detected: boolean; dominant_intent: string; resolution_strategy: string };

  conversion_goal: string;
  products: string[];
  services: string[];
  audience: string | null;
  brand_context: string | null;
  complexity: "simple" | "intermediate" | "complex";
  content_scope: "narrow" | "standard" | "broad";
  requested_pages: string[];
  implied_pages: string[];
  navigation_requirements: "anchors" | "routes";
  signals: { landing: number; multipage: number; reasons: string[] };
};

export type PlannedPage = {
  slug: string;
  name: string;
  purpose: string;
  navigationRole: "primary" | "secondary" | "utility";
  justification: string;
};

export type ArchitecturePlan = {
  project_name: string;
  project_name_source: "explicit_user" | "generated";
  experience_type: ExperienceType;
  primary_goal: string;
  conversion_goal: string;
  architecture_version: number;
  navigation_structure: { mode: "anchors" | "routes"; items: Array<{ label: string; target: string }> };
  pages: PlannedPage[];
  business_context: string;
  brand_context: string | null;
  audience: string | null;
  intent: IntentAnalysis;
  audit: { ok: boolean; checks: Record<string, boolean>; issues: string[]; remediations: string[] };
};

const deaccent = (t: string) =>
  String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const GENERIC_NAMES = new Set([
  "novo projeto", "novo site", "projeto 1", "untitled", "sem nome", "default", "n", "novo", "projeto",
]);

export function isGenericProjectName(name: string | null | undefined): boolean {
  const n = deaccent(name ?? "").trim();
  return !n || GENERIC_NAMES.has(n) || n.length < 3;
}

const slugify = (t: string) =>
  deaccent(t).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

const titleCase = (t: string) =>
  t.split(/\s+/).filter(Boolean)
    .map((w) => (w.length <= 2 && /^(de|da|do|e)$/i.test(w) ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1)))
    .join(" ");

// ---------------------------------------------------------------------------
// 3. INTENT ANALYSIS (semântica, nunca palavra isolada)
// ---------------------------------------------------------------------------

const INDUSTRY_MAP: Array<[string, string[]]> = [
  ["clinica", ["clinica", "odonto", "dentist", "medic", "paciente", "consultorio", "estetica", "psicolog", "fisioterap"]],
  ["barbearia", ["barbearia", "barber", "salao", "cabelereir", "cabeleireir"]],
  ["restaurante", ["restaurante", "cardapio", "pizzaria", "hamburgueria", "bistro", "cafeteria", "bar "]],
  ["academia", ["academia", "fitness", "crossfit", "personal trainer", "pilates"]],
  ["agencia", ["agencia", "marketing", "publicidade", "branding", "social media"]],
  ["advocacia", ["advocacia", "advogad", "juridic", "escritorio de advocacia"]],
  ["imobiliaria", ["imobiliaria", "imovel", "imoveis", "corretor"]],
  ["pet", ["pet", "veterinar", "banho e tosa"]],
  ["educacao", ["curso", "escola", "faculdade", "mentoria", "treinamento", "aula"]],
  ["ecommerce", ["loja", "ecommerce", "e-commerce", "produtos", "catalogo"]],
  ["saas", ["saas", "plataforma", "software", "sistema de gestao", "aplicativo"]],
  ["construcao", ["construtora", "arquitetura", "engenharia", "reforma", "obra"]],
  ["consultoria", ["consultoria", "consultor", "assessoria", "contabilidade"]],
];

const LANDING_SIGNALS: Array<[RegExp, number, string]> = [
  [/\blanding\s*page\b|\bone\s*page\b|p[áa]gina\s+[úu]nica|single\s*page/i, 6, "pedido explícito de página única"],
  [/\blanding\b(?!\s*page)/i, 5, "termo 'landing' isolado indica experiência única"],
  [/p[áa]gina\s+de\s+vendas|p[áa]gina\s+de\s+captura|p[áa]gina\s+comercial|p[áa]gina\s+de\s+convers[ãa]o|p[áa]gina\s+de\s+campanha|p[áa]gina\s+para\s+(vender|captar)/i, 5, "página de vendas/conversão"],
  [/\bcampanha\b|an[úu]ncio|tr[áa]fego\s+pago|google\s*ads|meta\s*ads|lan[çc]amento/i, 4, "campanha/tráfego pago"],
  [/\bvender\b|\bvenda\b|\boferta\b|convers[ãa]o|captar\s+leads?|gera[çr]\w*\s+de\s+leads?|capta[çc][ãa]o\s+de\s+leads?/i, 3, "objetivo dominante de conversão"],
  [/\bcomprar\b|\bcheckout\b|\bcarrinho\b|\badquirir\b|levar\s+o\s+visitante/i, 3, "jornada direta de compra"],
  [/experi[êe]ncia\s+[úu]nica|foco\s+(total\s+)?(em|na)\s+convers[ãa]o|direto\s+ao\s+ponto/i, 4, "experiência única focada"],
  [/somente\s+uma\s+p[áa]gina|apenas\s+uma\s+p[áa]gina|\b1\s+p[áa]gina\b|uma\s+p[áa]gina\b|de\s+uma\s+p[áa]gina/i, 6, "quantidade explícita: 1 página"],
];

const MULTIPAGE_SIGNALS: Array<[RegExp, number, string]> = [
  [/site\s+(institucional|corporativo|completo|profissional|empresarial|da\s+empresa)|institucional\s+completo/i, 6, "site institucional/completo"],
  [/v[áa]rias\s+p[áa]ginas|multi\s*p[áa]gina|multip[áa]gina|p[áa]ginas\s+separadas|cada\s+parte\s+(organizada\s+)?separadamente|se[çc][õo]es\s+separadas/i, 6, "várias páginas"],
  [/presen[çc]a\s+digital\s+completa|apresentar\s+(todos\s+os|nossos)\s+servi[çc]os|nossa\s+hist[óo]ria|sua\s+hist[óo]ria/i, 4, "presença digital completa"],
  [/\bequipe\b|\bsobre\s+n[óo]s\b|nossa\s+equipe|corpo\s+cl[íi]nico/i, 2, "conteúdo institucional (equipe/sobre)"],
  [/\bblog\b|\bcases?\b|portf[óo]lio|depoimentos|\bfaq\b|especialidades|servi[çc]os\s+e\s+/i, 2, "escopo de conteúdo amplo"],
  [/\b([4-9]|1\d)\s+p[áa]ginas\b|quatro\s+p[áa]ginas|cinco\s+p[áa]ginas|seis\s+p[áa]ginas|sete\s+p[áa]ginas/i, 6, "quantidade explícita de páginas"],
];

/**
 * Normalização semântica: remove acentos e corrige erros comuns de digitação /
 * linguagem informal ANTES da leitura de sinais. Não afeta extração de marca
 * (que continua lendo o texto original, com capitalização preservada).
 */
const TYPO_MAP: Array<[RegExp, string]> = [
  [/\blandig\b|\blandng\b|\blaning\b/gi, "landing"],
  [/\bproficional\b|\bprofisional\b|\bprofissonal\b/gi, "profissional"],
  [/\binstitucinal\b|\binstitucionl\b/gi, "institucional"],
  [/\bpra\b|\bpro\b/gi, "para"],
  [/\bvarias\b/gi, "várias"],
  [/\bcompletoo?\b/gi, "completo"],
  [/\bempreza\b/gi, "empresa"],
  [/\bcliníca\b|\bclinca\b/gi, "clinica"],
  [/\bpagina(s)?\b/gi, "página$1"],
  [/\bservico(s)?\b/gi, "serviço$1"],
];

export function normalizeSemanticText(prompt: string): string {
  let t = String(prompt || "");
  for (const [rx, to] of TYPO_MAP) t = t.replace(rx, to);
  return t;
}


const PAGE_TERMS: Array<{ slug: string; name: string; purpose: string; terms: RegExp }> = [
  { slug: "sobre", name: "Sobre", purpose: "trust", terms: /\bsobre\b|quem somos|nossa hist[óo]ria|\bhist[óo]ria\b|miss[ãa]o|valores/i },
  { slug: "servicos", name: "Serviços", purpose: "services", terms: /\bservi[çc]os?\b|solu[çc][õo]es|o que fazemos/i },
  { slug: "especialidades", name: "Especialidades", purpose: "services", terms: /especialidades|tratamentos/i },
  { slug: "equipe", name: "Equipe", purpose: "trust", terms: /\bequipe\b|\btime\b|especialistas|corpo cl[íi]nico|profissionais/i },
  { slug: "portfolio", name: "Portfólio", purpose: "proof", terms: /portf[óo]lio|portifolio|meus trabalhos|projetos realizados/i },
  { slug: "cases", name: "Cases", purpose: "proof", terms: /\bcases?\b|resultados|estudos de caso/i },
  { slug: "depoimentos", name: "Depoimentos", purpose: "proof", terms: /depoimentos|avalia[çc][õo]es de clientes/i },
  { slug: "galeria", name: "Galeria", purpose: "proof", terms: /\bgaleria\b|\bfotos\b/i },
  { slug: "cardapio", name: "Cardápio", purpose: "catalog", terms: /card[áa]pio|\bmenu\b/i },
  { slug: "catalogo", name: "Catálogo", purpose: "catalog", terms: /cat[áa]logo|vitrine de produtos/i },
  { slug: "precos", name: "Preços", purpose: "pricing", terms: /\bpre[çc]os\b|\bplanos\b|pricing|tabela de valores/i },
  { slug: "recursos", name: "Recursos", purpose: "features", terms: /\brecursos\b|funcionalidades|features/i },
  { slug: "integracoes", name: "Integrações", purpose: "features", terms: /integra[çc][õo]es/i },
  { slug: "faq", name: "FAQ", purpose: "support", terms: /\bfaq\b|perguntas frequentes|d[úu]vidas frequentes/i },
  { slug: "blog", name: "Blog", purpose: "content", terms: /\bblog\b|artigos|conte[úu]dos/i },
  { slug: "agendamento", name: "Agendamento", purpose: "conversion", terms: /agendamento|agendar|marcar (hor[áa]rio|consulta)|reservas?/i },
  { slug: "contato", name: "Contato", purpose: "conversion", terms: /\bcontato\b|fale conosco|formas de contato|onde estamos|localiza[çc][ãa]o/i },
];

function detectIndustry(flat: string): string | null {
  // Termos como "curso" não podem casar dentro de "recursos": exige fronteira de palavra.
  // Termos com espaço final (ex.: "bar ") são palavras fechadas: "bar" NUNCA pode
  // casar dentro de "barbearia" — era a causa de barbearia virar restaurante.
  const hit = (term: string) => {
    const t = term.trim();
    const closed = /\s$/.test(term);
    return new RegExp(`(^|[^a-z0-9])${t}${closed ? "([^a-z0-9]|$)" : ""}`, "i").test(flat);
  };
  for (const [industry, terms] of INDUSTRY_MAP) {
    if (terms.some(hit)) return industry;
  }
  return null;
}

function detectConversionGoal(prompt: string, industry: string | null): string {
  if (/whats\s*app|whatsapp/i.test(prompt)) return "whatsapp";
  if (/agendar|agendamento|marcar (hor[áa]rio|consulta)|reserva/i.test(prompt)) return "appointment";
  if (/or[çc]amento|proposta|consultor/i.test(prompt)) return "quote_request";
  if (/comprar|checkout|vender|venda|carrinho/i.test(prompt)) return "purchase";
  if (/lead|newsletter|cadastro|formul[áa]rio/i.test(prompt)) return "lead_capture";
  if (industry === "clinica" || industry === "barbearia" || industry === "pet") return "appointment";
  return "contact";
}

export function analyzeIntent(sourcePrompt: string): IntentAnalysis {
  const raw = String(sourcePrompt || "").trim();
  // Leitura de sinais sempre sobre o texto normalizado (typos/informalidade).
  const prompt = normalizeSemanticText(raw);
  const flat = deaccent(prompt);
  const reasons: string[] = [];
  let landing = 0;
  let multipage = 0;

  for (const [rx, weight, why] of LANDING_SIGNALS) {
    if (rx.test(prompt) || rx.test(flat)) { landing += weight; reasons.push(`LANDING(+${weight}): ${why}`); }
  }
  for (const [rx, weight, why] of MULTIPAGE_SIGNALS) {
    if (rx.test(prompt) || rx.test(flat)) { multipage += weight; reasons.push(`MULTIPAGE(+${weight}): ${why}`); }
  }

  const requested_pages: string[] = [];
  const implied_pages: string[] = [];
  for (const p of PAGE_TERMS) {
    if (p.terms.test(prompt) || p.terms.test(flat)) requested_pages.push(p.slug);
  }
  if (requested_pages.length >= 3) {
    multipage += 4;
    reasons.push("MULTIPAGE(+4): 3+ áreas de conteúdo distintas mencionadas");
  }


  const industry = detectIndustry(flat);
  const services = (prompt.match(/servi[çc]os?\s+de\s+([^.,;]+)/i)?.[1] || "")
    .split(/\s*(?:,|\se\s)\s*/).map((s) => s.trim()).filter(Boolean).slice(0, 8);
  const products = (prompt.match(/produtos?\s+de\s+([^.,;]+)/i)?.[1] || "")
    .split(/\s*(?:,|\se\s)\s*/).map((s) => s.trim()).filter(Boolean).slice(0, 8);

  const wordCount = prompt.split(/\s+/).filter(Boolean).length;
  const complexity: IntentAnalysis["complexity"] =
    requested_pages.length >= 5 || wordCount > 120 ? "complex"
      : requested_pages.length >= 3 || wordCount > 45 ? "intermediate"
        : "simple";

  const content_scope: IntentAnalysis["content_scope"] =
    complexity === "complex" ? "broad" : complexity === "intermediate" ? "standard" : "narrow";

  const primary_goal =
    landing > multipage ? (/lead|captar|captura|newsletter/i.test(prompt) ? "lead_generation" : "conversion")
      : /institucional|presen[çc]a digital|hist[óo]ria|apresentar/i.test(prompt) ? "institutional_presence"
        : "business_presence";

  const audience = prompt.match(/p[úu]blico[- ]alvo[:\s]+([^.;]+)/i)?.[1]?.trim()
    || prompt.match(/para\s+(pacientes|clientes|empresas|jovens|mulheres|homens|atletas|pais)[^.;]*/i)?.[0]?.trim()
    || null;

  // Objetivos secundários: preservados mesmo quando não determinam a arquitetura.
  const secondary_goals: string[] = [];
  const addGoal = (rx: RegExp, goal: string) => {
    if (rx.test(prompt) && !secondary_goals.includes(goal)) secondary_goals.push(goal);
  };
  addGoal(/whats\s*app/i, "whatsapp");
  addGoal(/captar\s+leads?|lead|newsletter|cadastro/i, "lead_capture");
  addGoal(/vender|venda|comprar|checkout/i, "purchase");
  addGoal(/apresentar|institucional|hist[óo]ria|quem somos/i, "institutional_presence");
  addGoal(/agendar|agendamento|consulta|reserva/i, "appointment");
  const secondary = secondary_goals.filter((g) => g !== primary_goal);

  // Conflito arquitetural: sinais fortes de landing e de multipágina no mesmo prompt.
  const conflict_detected = landing >= 4 && multipage >= 4;
  const dominant_intent = multipage > landing ? "SITE_MULTIPAGE" : landing > multipage ? "LANDING_PAGE" : "TIE";
  if (conflict_detected) {
    reasons.push(`CONFLICT: landing=${landing} vs multipage=${multipage} → dominante ${dominant_intent}`);
  }

  return {
    business_type: industry,
    industry,
    business_context: prompt.slice(0, 600),
    requested_experience: /landing/i.test(prompt) ? "landing" : /site/i.test(prompt) ? "site" : null,
    primary_goal,
    secondary_goals: secondary,
    conversion_goal: detectConversionGoal(prompt, industry),
    products,
    services,
    audience,
    brand_context: extractBrandName(raw),
    complexity,
    content_scope,
    requested_pages,
    implied_pages,
    navigation_requirements: multipage > landing ? "routes" : "anchors",
    conflict: {
      detected: conflict_detected,
      dominant_intent,
      resolution_strategy: conflict_detected
        ? (multipage > landing
            ? "estrutura enumerada de páginas prevalece sobre o termo isolado"
            : "objetivo de conversão único prevalece sobre menções institucionais")
        : "sem conflito",
    },
    signals: { landing, multipage, reasons },
  };
}


// ---------------------------------------------------------------------------
// 2. PROJECT IDENTITY RESOLVER
// ---------------------------------------------------------------------------

const BRAND_LABEL =
  "empresa|marca|cl[íi]nica|barbearia|academia|restaurante|escrit[óo]rio(?:\\s+de\\s+advocacia)?|ag[êe]ncia|loja|studio|est[úu]dio|consultoria|petshop|pet shop|hotel|projeto|produto|neg[óo]cio|imobili[áa]ria|construtora|escola";

const LABEL_FINDER = new RegExp(`\\b(${BRAND_LABEL})\\b`, "i");
// Nome próprio: palavras capitalizadas (case-sensitive de propósito).
const PROPER_NAME = /^\s*(?:chamad[ao]\s+|de nome\s+)?["“']?((?:[A-ZÀ-Ú][\wÀ-ú.'-]*)(?:\s+(?:&|e)\s+|\s+)?(?:[A-ZÀ-Ú0-9][\wÀ-ú.'-]*)?(?:\s+(?:&|e)\s+|\s+)?(?:[A-ZÀ-Ú0-9][\wÀ-ú.'-]*)?)/;
// Rótulos que descrevem o negócio genericamente e nunca compõem o nome da marca.
const GENERIC_LABEL = /^(empresa|marca|projeto|produto|neg[óo]cio|cliente)$/i;

const QUOTED_PATTERNS: RegExp[] = [
  /\bpara\s+a?o?\s*["“']([^"”']{2,40})["”']/,
  /\bchamad[ao]\s+["“']?([A-ZÀ-Ú][\wÀ-ú&.'-]*(?:\s+[A-ZÀ-Ú][\wÀ-ú&.'-]*){0,3})["”']?/,
];

const BRAND_NOISE = /^(profissional|digital|completo|completa|institucional|online|simples|novo|nova|com|de|da|do|e)$/i;

const STOP_BRAND = new Set([
  "minha", "meu", "nossa", "nosso", "uma", "um", "a", "o", "de", "do", "da", "empresa", "cliente",
]);

function sanitizeBrand(candidate: string): string | null {
  const words = candidate
    .replace(/["“”']/g, "")
    .replace(/[.,;:]+$/, "")
    .split(/\s+/)
    .filter(Boolean);
  const kept: string[] = [];
  for (const w of words) {
    if (w === "&") { kept.push(w); continue; }
    const isProper = /^[A-ZÀ-Ú]/.test(w);
    if (BRAND_NOISE.test(w) && !isProper) {
      // "e"/"de" só permanecem se ligarem dois nomes próprios
      if (kept.length && /^(e|de|da|do)$/i.test(w)) { kept.push(w); continue; }
      if (kept.length) break;
      continue;
    }
    kept.push(w);
  }
  while (kept.length && BRAND_NOISE.test(kept[kept.length - 1]!)) kept.pop();
  const name = kept.join(" ").trim();
  if (!name || name.length < 2 || name.length > 48) return null;
  if (STOP_BRAND.has(deaccent(kept[0]!))) return null;
  return titleCase(name);
}

export function extractBrandName(prompt: string): string | null {
  const raw = String(prompt || "");

  // 1) Rótulo do negócio (case-insensitive) + nome próprio (case-sensitive).
  const label = raw.match(LABEL_FINDER);
  if (label && label.index !== undefined) {
    const rest = raw.slice(label.index + label[0].length);
    const proper = rest.match(PROPER_NAME)?.[1]?.trim();
    if (proper) {
      const labelWord = label[0];
      const properHead = deaccent(proper.split(/\s+/)[0] ?? "");
      // Nunca duplicar o rótulo ("clínica Clínica 360") nem prefixar rótulos genéricos.
      const usesLabel = !GENERIC_LABEL.test(labelWord) && properHead !== deaccent(labelWord);
      const brand = sanitizeBrand(usesLabel ? `${labelWord} ${proper}` : proper);
      if (brand) return brand;
    }
  }

  // 2) Nome entre aspas / "chamado X".
  for (const rx of QUOTED_PATTERNS) {
    const cand = raw.match(rx)?.[1]?.trim();
    if (!cand) continue;
    const brand = sanitizeBrand(cand);
    if (brand) return brand;
  }
  return null;


}

const INDUSTRY_LABEL: Record<string, string> = {
  clinica: "Clínica", restaurante: "Restaurante", barbearia: "Barbearia", academia: "Academia",
  agencia: "Agência", advocacia: "Advocacia", imobiliaria: "Imobiliária", pet: "Pet Care",
  educacao: "Educação", ecommerce: "Loja", saas: "Plataforma", construcao: "Arquitetura",
  consultoria: "Consultoria",
};

/** Hash determinístico (FNV-1a) — mesmo prompt gera sempre o mesmo nome. */
function nameHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const BRAND_ROOTS = [
  "Aurora", "Vértice", "Prisma", "Lumina", "Atlas", "Órbita", "Solaris", "Meridiano",
  "Norte", "Zênite", "Vivara", "Cume", "Nítida", "Alma", "Kaia", "Vertta",
  "Serena", "Raiz", "Íris", "Astra", "Nubla", "Onda", "Faro", "Élan",
];

const BRAND_SUFFIX: Record<string, string[]> = {
  clinica: ["Saúde", "Care", "Clínica", "Vitta"],
  barbearia: ["Barber", "Studio", "Club", "Barbearia"],
  restaurante: ["Cozinha", "Casa", "Sabor", "Mesa"],
  academia: ["Fit", "Movimento", "Performance", "Studio"],
  agencia: ["Studio", "Lab", "Coletivo", "Company"],
  advocacia: ["Advocacia", "Legal", "Jurídico", "Partners"],
  imobiliaria: ["Imóveis", "Living", "Habita", "Properties"],
  pet: ["Pet", "Animal", "Care", "Bicho"],
  educacao: ["Academy", "Escola", "Saber", "Lab"],
  ecommerce: ["Store", "Shop", "Mercado", "Select"],
  saas: ["Labs", "Systems", "Cloud", "Hub"],
  construcao: ["Arquitetura", "Obras", "Projetos", "Engenharia"],
  consultoria: ["Consultoria", "Partners", "Advisory", "Group"],
};

const NEUTRAL_SUFFIX = ["Studio", "Lab", "Company", "Coletivo", "Projeto", "Hub"];

/** Nome “legal” gerado quando o usuário não informou nome — determinístico pelo prompt. */
export function generateBrandName(prompt: string, intent: IntentAnalysis): string {
  const basis = deaccent(`${prompt}|${intent.industry ?? ""}|${intent.services.join(",")}|${intent.products.join(",")}`);
  const h = nameHash(basis);
  const root = BRAND_ROOTS[h % BRAND_ROOTS.length];
  const pool = BRAND_SUFFIX[intent.industry ?? ""] ?? NEUTRAL_SUFFIX;
  const suffix = pool[Math.floor(h / BRAND_ROOTS.length) % pool.length];
  return `${root} ${suffix}`;
}

/** Nome do projeto: nome explícito do usuário > nome de marca gerado. Nunca genérico. */
export function resolveProjectIdentity(
  prompt: string,
  intent: IntentAnalysis,
  currentName?: string | null,
): { project_name: string; project_name_source: ArchitecturePlan["project_name_source"] } {
  // 1) SOBERANIA DO USUÁRIO: nome explícito no prompt vence sempre.
  const explicit = intent.brand_context || extractBrandName(prompt);
  if (explicit) return { project_name: explicit.slice(0, 60), project_name_source: "explicit_user" };

  // 2) Nome já definido pelo usuário no projeto.
  if (!isGenericProjectName(currentName)) {
    return { project_name: String(currentName).slice(0, 60), project_name_source: "explicit_user" };
  }

  // 3) Sem nome no prompt: cria um nome de marca próprio (nunca rótulo genérico de nicho).
  return { project_name: generateBrandName(prompt, intent).slice(0, 60), project_name_source: "generated" };
}

// ---------------------------------------------------------------------------
// 4–7. EXPERIENCE TYPE RESOLVER
// ---------------------------------------------------------------------------

export function resolveExperienceType(intent: IntentAnalysis): ExperienceType {
  const { landing, multipage } = intent.signals;
  if (multipage > landing) return "SITE_MULTIPAGE";
  if (landing > multipage) return "LANDING_PAGE";
  // Empate: escopo de conteúdo decide (a palavra "site" sozinha não decide).
  if (intent.requested_pages.length >= 2 || intent.content_scope === "broad") return "SITE_MULTIPAGE";
  return "LANDING_PAGE";
}

// ---------------------------------------------------------------------------
// 8–18. PAGE ARCHITECTURE PLANNER
// ---------------------------------------------------------------------------

const PAGE_META: Record<string, { name: string; purpose: string }> = Object.fromEntries(
  PAGE_TERMS.map((p) => [p.slug, { name: p.name, purpose: p.purpose }]),
);

function baseArchitectureFor(intent: IntentAnalysis): string[] {
  const industry = intent.industry;
  if (industry === "restaurante") return ["cardapio", "sobre", "contato"];
  if (industry === "clinica") return ["especialidades", "sobre", "contato"];
  if (industry === "barbearia") return ["servicos", "galeria", "contato"];
  if (industry === "academia") return ["servicos", "precos", "contato"];
  if (industry === "agencia") return ["servicos", "cases", "contato"];
  if (industry === "advocacia" || industry === "consultoria") return ["servicos", "sobre", "contato"];
  if (industry === "imobiliaria" || industry === "ecommerce") return ["catalogo", "sobre", "contato"];
  if (industry === "pet") return ["servicos", "sobre", "contato"];
  if (industry === "educacao") return ["servicos", "sobre", "contato"];
  if (industry === "saas") return ["servicos", "precos", "contato"];
  return ["sobre", "servicos", "contato"];
}

/** Serviços com peso próprio ganham rota individual (nunca por volume artificial). */
function individualServicePages(intent: IntentAnalysis): PlannedPage[] {
  if (intent.complexity !== "complex" || intent.services.length < 2) return [];
  return intent.services.slice(0, 3).map((svc) => ({
    slug: `servicos/${slugify(svc)}`,
    name: titleCase(svc),
    purpose: "service_detail",
    navigationRole: "secondary" as const,
    justification: `Serviço "${svc}" citado explicitamente com relevância própria de conversão`,
  }));
}

export function planPageArchitecture(intent: IntentAnalysis, experience: ExperienceType): PlannedPage[] {
  if (experience === "LANDING_PAGE") {
    return [{
      slug: "/",
      name: "Landing Page",
      purpose: "conversion",
      navigationRole: "primary",
      justification: "Intenção dominante de conversão em experiência única (seções, não páginas)",
    }];
  }

  const wanted = new Set<string>();
  for (const slug of intent.requested_pages) wanted.add(slug);

  // Arquitetura mínima necessária + suficiente: completa apenas o que falta.
  if (wanted.size < 3) for (const slug of baseArchitectureFor(intent)) wanted.add(slug);

  // Conversão é obrigatória em todo site multipágina.
  if (!wanted.has("contato") && !wanted.has("agendamento")) {
    wanted.add(intent.conversion_goal === "appointment" ? "agendamento" : "contato");
  }

  // Prompt curto e sem enumeração: arquitetura mínima suficiente (nunca inflada).
  if (intent.complexity === "simple" && intent.requested_pages.length <= 1) {
    const conversion = wanted.has("agendamento") ? "agendamento" : "contato";
    const trimmed = [...wanted].filter((s) => s !== conversion).slice(0, 2);
    wanted.clear();
    for (const s of trimmed) wanted.add(s);
    wanted.add(conversion);
  }

  // Conteúdos de baixo volume viram seção, não página.
  if (intent.complexity === "simple") {
    for (const s of ["faq", "depoimentos", "cases", "blog"]) {
      if (!intent.requested_pages.includes(s)) wanted.delete(s);
    }
  }

  const pages: PlannedPage[] = [{
    slug: "/",
    name: "Home",
    purpose: "overview_and_conversion",
    navigationRole: "primary",
    justification: "Centro da experiência: todo site multipágina possui Home",
  }];

  for (const slug of wanted) {
    if (slug === "home" || slug === "/") continue;
    const meta = PAGE_META[slug] ?? { name: titleCase(slug), purpose: "content" };
    pages.push({
      slug: `/${slug}`,
      name: meta.name,
      purpose: meta.purpose,
      navigationRole: meta.purpose === "conversion" ? "primary" : "secondary",
      justification: intent.requested_pages.includes(slug)
        ? "Solicitada explicitamente pelo usuário"
        : `Necessária para o objetivo ${intent.primary_goal} no contexto ${intent.industry ?? "geral"}`,
    });
  }

  for (const sp of individualServicePages(intent)) {
    if (!pages.some((p) => p.slug === sp.slug)) pages.push(sp);
  }

  return pages;
}

// ---------------------------------------------------------------------------
// 26/27/28. VALIDAÇÃO + AUDITORIA + AUTO-REMEDIATION
// ---------------------------------------------------------------------------

function navigationFor(plan: { experience_type: ExperienceType; pages: PlannedPage[] }) {
  if (plan.experience_type === "LANDING_PAGE") {
    return {
      mode: "anchors" as const,
      items: [
        { label: "Início", target: "#inicio" },
        { label: "Benefícios", target: "#beneficios" },
        { label: "Serviços", target: "#servicos" },
        { label: "Contato", target: "#contato" },
      ],
    };
  }
  return {
    mode: "routes" as const,
    items: plan.pages
      .filter((p) => p.navigationRole !== "utility" && !p.slug.includes("/", 1))
      .map((p) => ({ label: p.slug === "/" ? "Início" : p.name, target: p.slug })),
  };
}

/** Executa os checks e corrige automaticamente o que é tecnicamente corrigível. */
export function auditArchitecturePlan(plan: ArchitecturePlan): ArchitecturePlan {
  const issues: string[] = [];
  const remediations: string[] = [];

  if (isGenericProjectName(plan.project_name)) {
    plan.project_name = "Presença Digital";
    plan.project_name_source = "generated";
    remediations.push("PROJECT_IDENTITY_CHECK: nome genérico substituído por nome gerado");
  }

  // Slugs válidos e únicos
  const seen = new Set<string>();
  const cleaned: PlannedPage[] = [];
  for (const p of plan.pages) {
    let slug = p.slug.startsWith("/") ? p.slug : `/${slugify(p.slug)}`;
    slug = slug === "/" ? "/" : `/${slug.slice(1).split("/").map((s) => slugify(s)).filter(Boolean).join("/")}`;
    if (!slug || slug === "/undefined") { issues.push(`ROUTE_PLAN_CHECK: slug inválido em "${p.name}"`); continue; }
    if (seen.has(slug)) { remediations.push(`PAGE_STRUCTURE_CHECK: página duplicada removida (${slug})`); continue; }
    if (!p.purpose) { p.purpose = "content"; remediations.push(`PAGE_STRUCTURE_CHECK: propósito atribuído a ${slug}`); }
    seen.add(slug);
    cleaned.push({ ...p, slug });
  }
  plan.pages = cleaned;

  if (plan.experience_type === "SITE_MULTIPAGE") {
    if (!plan.pages.some((p) => p.slug === "/")) {
      plan.pages.unshift({
        slug: "/", name: "Home", purpose: "overview_and_conversion",
        navigationRole: "primary", justification: "Home obrigatória em site multipágina",
      });
      remediations.push("ARCHITECTURE_CHECK: Home ausente foi criada");
    }
    if (plan.pages.length < 2) {
      plan.experience_type = "LANDING_PAGE";
      remediations.push("ARCHITECTURE_CHECK: site sem páginas suficientes reclassificado como LANDING_PAGE");
    }
  }

  if (plan.experience_type === "LANDING_PAGE" && plan.pages.length > 1) {
    plan.pages = plan.pages.filter((p) => p.slug === "/");
    if (!plan.pages.length) {
      plan.pages = [{ slug: "/", name: "Landing Page", purpose: "conversion", navigationRole: "primary", justification: "Experiência única" }];
    }
    remediations.push("ARCHITECTURE_CHECK: landing page fragmentada foi reunificada em '/'");
  }

  plan.navigation_structure = navigationFor(plan);

  const checks: Record<string, boolean> = {
    PROJECT_IDENTITY_CHECK: !isGenericProjectName(plan.project_name),
    ARCHITECTURE_CHECK: plan.experience_type === "LANDING_PAGE" ? plan.pages.length === 1 : plan.pages.length >= 2,
    PAGE_STRUCTURE_CHECK: plan.pages.every((p) => !!p.purpose && !!p.name),
    NAVIGATION_PLAN_CHECK: plan.navigation_structure.items.length > 0,
    ROUTE_PLAN_CHECK: plan.pages.every((p) => /^\/[a-z0-9\-/]*$/.test(p.slug)),
    COMPOSER_COMPATIBILITY_CHECK: !!plan.primary_goal && !!plan.conversion_goal,
  };

  for (const [k, ok] of Object.entries(checks)) if (!ok) issues.push(`${k}: falhou`);

  plan.audit = { ok: issues.length === 0, checks, issues, remediations };
  return plan;
}

/** ARCHITECTURE_RENDER_MATCH_CHECK — arquitetura planejada vs renderizada. */
export function auditRenderedArchitecture(
  plan: ArchitecturePlan,
  renderedSlugs: string[],
): { ok: boolean; missing: string[]; extra: string[] } {
  const norm = (s: string) => (s === "/" || s === "home" || s === "" ? "/" : `/${slugify(s.replace(/^\//, ""))}`);
  const planned = plan.pages.map((p) => norm(p.slug));
  const rendered = renderedSlugs.map(norm);
  return {
    ok: planned.every((p) => rendered.includes(p)),
    missing: planned.filter((p) => !rendered.includes(p)),
    extra: rendered.filter((r) => !planned.includes(r)),
  };
}

// ---------------------------------------------------------------------------
// 25. COMPATIBILIDADE COM PROJETOS EXISTENTES
// ---------------------------------------------------------------------------

export function resolveLegacyArchitecture(input: {
  projectName?: string | null;
  sourcePrompt?: string | null;
  existingPages?: Array<{ slug: string; title?: string | null }>;
}): ArchitecturePlan {
  const pages = input.existingPages ?? [];
  const intent = analyzeIntent(input.sourcePrompt || input.projectName || "");
  const experience: ExperienceType = pages.length > 1 ? "SITE_MULTIPAGE" : "LANDING_PAGE";
  const identity = resolveProjectIdentity(input.sourcePrompt || "", intent, input.projectName);

  const plan: ArchitecturePlan = {
    ...identity,
    experience_type: experience,
    primary_goal: intent.primary_goal,
    conversion_goal: intent.conversion_goal,
    architecture_version: 1,
    navigation_structure: { mode: experience === "SITE_MULTIPAGE" ? "routes" : "anchors", items: [] },
    pages: pages.length
      ? pages.map((p, i) => ({
          slug: p.slug === "home" || i === 0 ? "/" : `/${slugify(p.slug)}`,
          name: p.title || titleCase(p.slug),
          purpose: i === 0 ? "overview_and_conversion" : "content",
          navigationRole: i === 0 ? "primary" as const : "secondary" as const,
          justification: "Arquitetura legada preservada",
        }))
      : [{ slug: "/", name: "Landing Page", purpose: "conversion", navigationRole: "primary", justification: "Projeto legado de página única" }],
    business_context: intent.business_context,
    brand_context: intent.brand_context,
    audience: intent.audience,
    intent,
    audit: { ok: true, checks: {}, issues: [], remediations: ["LEGACY_PRESERVED"] },
  };
  return auditArchitecturePlan(plan);
}

// ---------------------------------------------------------------------------
// ENTRYPOINT
// ---------------------------------------------------------------------------

export function resolveProjectArchitecture(
  sourcePrompt: string,
  ctx: { currentName?: string | null; architectureVersion?: number } = {},
): ArchitecturePlan {
  const intent = analyzeIntent(sourcePrompt);
  const identity = resolveProjectIdentity(sourcePrompt, intent, ctx.currentName);
  const experience_type = resolveExperienceType(intent);
  const pages = planPageArchitecture(intent, experience_type);

  const plan: ArchitecturePlan = {
    ...identity,
    experience_type,
    primary_goal: intent.primary_goal,
    conversion_goal: intent.conversion_goal,
    architecture_version: ctx.architectureVersion ?? 1,
    navigation_structure: { mode: experience_type === "SITE_MULTIPAGE" ? "routes" : "anchors", items: [] },
    pages,
    business_context: intent.business_context,
    brand_context: intent.brand_context,
    audience: intent.audience,
    intent,
    audit: { ok: true, checks: {}, issues: [], remediations: [] },
  };

  return auditArchitecturePlan(plan);
}

/** Contexto explícito entregue ao Composer / Design Directive / Section Layout Engine. */
export function architectureComposerContext(plan: ArchitecturePlan) {
  return {
    project_name: plan.project_name,
    experience_type: plan.experience_type,
    primary_goal: plan.primary_goal,
    conversion_goal: plan.conversion_goal,
    page_architecture: plan.pages,
    brand_context: plan.brand_context,
    business_context: plan.business_context,
    audience: plan.audience,
    navigation_structure: plan.navigation_structure,
  };
}

export const ArchitectureResolver = {
  analyzeIntent,
  resolveProjectIdentity,
  resolveExperienceType,
  planPageArchitecture,
  resolveProjectArchitecture,
  resolveLegacyArchitecture,
  auditArchitecturePlan,
  auditRenderedArchitecture,
  architectureComposerContext,
  isGenericProjectName,
};
