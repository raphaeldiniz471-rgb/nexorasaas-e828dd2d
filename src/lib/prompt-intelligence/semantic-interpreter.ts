/**
 * NEXORA — PROMPT INTELLIGENCE LAYER V40 (interpretador semântico).
 *
 * 100% determinístico e local. Entende a FUNÇÃO de cada informação:
 * identidade, fato, intenção, preferência, restrição, inferência, ausência.
 */
import type {
  Inference,
  ProvidedTestimonial,
  Provenance,
  PromptKind,
  SemanticContext,
  SemanticValue,
  UserConstraintV40,
  UserFact,
  UserIntentItem,
  UserPreference,
} from "./types";

const norm = (s: string): string =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const clean = (s: string): string =>
  String(s ?? "").replace(/\s+/g, " ").replace(/^[\s"'“”:–—-]+|[\s"'“”.;,:–—-]+$/g, "").trim();

function sentences(prompt: string): string[] {
  return String(prompt ?? "")
    .split(/(?<=[.!?\n])\s+|\n+/)
    .map(clean)
    .filter(Boolean);
}

function sentenceWith(prompt: string, term: string): string {
  const t = norm(term);
  const hit = sentences(prompt).find((s) => norm(s).includes(t));
  return (hit ?? clean(prompt)).slice(0, 220);
}

function val<T>(
  value: T | null,
  confidence: number,
  source: Provenance,
  quote?: string,
): SemanticValue<T> {
  return { value, confidence, source, ...(quote ? { quote } : {}) };
}

const UNKNOWN = <T,>(): SemanticValue<T> => ({ value: null, confidence: 1, source: "unknown" });

/* ── Léxicos ─────────────────────────────────────────────────────────── */

const BUSINESS_LEX: Record<string, string[]> = {
  barbearia: ["barbearia", "barber", "barbershop", "barbeiro"],
  "salão de beleza": ["salao de beleza", "salao", "cabeleireir", "estetica", "manicure"],
  restaurante: ["restaurante", "hamburgueria", "pizzaria", "bistro", "cafeteria", "lanchonete", "gastronomia"],
  clínica: ["clinica", "consultorio", "odonto", "dentista", "medic", "fisioterap", "psicolog", "nutricion"],
  academia: ["academia", "crossfit", "personal trainer", "pilates", "studio de treino"],
  petshop: ["petshop", "pet shop", "veterinari", "banho e tosa"],
  imobiliária: ["imobiliaria", "corretor de imoveis", "imoveis"],
  advocacia: ["advocacia", "advogad", "escritorio juridico", "juridic"],
  "e-commerce": ["loja virtual", "ecommerce", "e-commerce", "loja online", "catalogo de produtos"],
  saas: ["saas", "plataforma", "software", "sistema web", "aplicativo web", "app"],
  educação: ["curso", "escola", "treinamento", "mentoria", "aulas", "infoprodut"],
  eventos: ["eventos", "buffet", "casamento", "festa", "cerimonial"],
  construção: ["construtora", "arquitetura", "engenharia", "reforma", "obra"],
  agência: ["agencia", "marketing digital", "assessoria", "consultoria"],
  turismo: ["hotel", "pousada", "turismo", "viagem", "agencia de viagens"],
  automotivo: ["oficina", "auto center", "funilaria", "estetica automotiva", "concessionaria"],
};

const STYLE_LEX = [
  "minimalista", "minimalist", "sofisticado", "elegante", "luxuoso", "premium", "moderno",
  "clean", "futurista", "cinematografico", "brutalista", "editorial", "colorido", "vibrante",
  "escuro", "dark", "claro", "retro", "vintage", "artesanal", "organico", "corporativo",
  "divertido", "jovem", "imersivo", "sobrio", "discreto",
];

const MOOD_LEX = [
  "acolhedor", "confiavel", "aspiracional", "exclusivo", "energetico", "tranquilo",
  "urgente", "humano", "profissional", "descontraido",
];

const COLOR_LEX = [
  "preto", "branco", "azul", "verde", "vermelho", "laranja", "amarelo", "roxo", "rosa",
  "dourado", "prata", "bege", "marrom", "cinza", "turquesa", "vinho",
];

const INTENT_LEX: Array<{ action: string; re: RegExp; priority: UserIntentItem["priority"] }> = [
  { action: "create_site", re: /\b(criar?|crie|fazer|faca|monta[r]?|construir|quero um site|preciso de um site|desenvolv)\b/i, priority: "max" },
  { action: "booking", re: /\b(agendamentos?|agendar|marcar hor[áa]rio|reservas?|reservar|consulta online)\b/i, priority: "max" },
  { action: "sell", re: /\b(vender|venda|comprar online|checkout|carrinho|loja)\b/i, priority: "max" },
  { action: "leads", re: /\b(leads?|captar|capta[çc][ãa]o|or[çc]amento|formul[áa]rio de contato)\b/i, priority: "high" },
  { action: "showcase", re: /\b(mostrar|apresentar|exibir|portf[óo]lio|galeria|nosso trabalho)\b/i, priority: "high" },
  { action: "catalog", re: /\b(cat[áa]logo|card[áa]pio|lista de produtos|vitrine)\b/i, priority: "high" },
  { action: "contact", re: /\b(contato|falar conosco|whatsapp|telefone para clientes)\b/i, priority: "high" },
  { action: "reposition", re: /\b(posicionar|transmitir|passar a imagem|autoridade|credibilidade)\b/i, priority: "high" },
  { action: "aesthetic", re: /\b(est[ée]tica|visual|design|apar[êe]ncia|identidade visual)\b/i, priority: "medium" },
];

const NEGATION_RE =
  /\b(n[ãa]o (?:usar?|use|criar?|crie|colocar?|coloque|inventar?|invente|mostrar?|mostre|fazer|fa[çc]a|inclua|incluir|adicione|adicionar)|sem|evite|evitar|proibido|nada de|jamais)\b[^.!?;\n]*/gi;

const REQUIRE_RE =
  /\b(precis[ao]|preciso de|obrigat[óo]ri[oa]|tem que ter|deve ter|necess[áa]rio|inclua|incluir|quero que tenha)\b[^.!?;\n]*/gi;

/* ── Extratores ──────────────────────────────────────────────────────── */

const BRAND_STOP = new Set(
  [
    ...STYLE_LEX,
    ...MOOD_LEX,
    ...COLOR_LEX,
    "site", "website", "pagina", "landing", "empresa", "marca", "negocio", "projeto",
    "quero", "preciso", "crie", "criar", "fazer", "novo", "nova", "meu", "minha",
    ...Object.keys(BUSINESS_LEX).map(norm),
    ...Object.values(BUSINESS_LEX).flat(),
  ].map(norm),
);

function isBrandCandidate(s: string): boolean {
  const c = clean(s);
  if (c.length < 2 || c.length > 60) return false;
  const words = c.split(/\s+/);
  if (words.length > 5) return false;
  // Rejeita candidatos cujo núcleo é estilo/negócio genérico.
  const meaningful = words.filter((w) => !BRAND_STOP.has(norm(w)));
  return meaningful.length > 0;
}

/** Identidade ≠ instrução: nome próprio nunca vira copy. */
function extractBrand(prompt: string): SemanticValue<string> {
  const p = String(prompt ?? "");

  const labeled = p.match(
    /(?:minha (?:empresa|marca|loja|cl[íi]nica|barbearia)|a empresa|a marca|o neg[óo]cio|nome (?:da (?:marca|empresa))?|se chama|chamad[ao]|brand|brand_name)\s*(?:[ée]|:|-|—)?\s*["“]?([A-Za-zÀ-ÿ0-9&'.\- ]{2,60})["”]?/i,
  );
  if (labeled?.[1]) {
    const v = clean(labeled[1]).split(/\s*(?:,|\.|\be\b|que|com|para)\s+/)[0]!;
    if (isBrandCandidate(v)) {
      return val(titleize(v), 0.97, "explicit", sentenceWith(p, v));
    }
  }

  const quoted = p.match(/["“']([A-Za-zÀ-ÿ0-9&'.\- ]{3,60})["”']/);
  if (quoted?.[1] && isBrandCandidate(quoted[1]) && /[A-ZÀ-Ý]/.test(quoted[1])) {
    return val(titleize(clean(quoted[1])), 0.9, "explicit", sentenceWith(p, quoted[1]));
  }

  // "site para a Blackwood Barber Club" / "site da Casa Verde" /
  // "site para o restaurante Casa Verde" (tipo de negócio antes do nome próprio).
  const prep = p.match(
    /\b(?:para|pra|d[aeo]s?|sobre)\s+(?:a|o|as|os|minha|meu)?\s*(?:[a-zà-ÿ]+\s+)?((?:[A-ZÀ-Ý][\wÀ-ÿ'&.\-]*)(?:\s+(?:[A-ZÀ-Ý][\wÀ-ÿ'&.\-]*|de|da|do|dos|das|&))*)/,
  );
  if (prep?.[1]) {
    const v = clean(prep[1]);
    if (isBrandCandidate(v) && !BRAND_STOP.has(norm(v))) {
      return val(titleize(v), 0.93, "explicit", sentenceWith(p, v));
    }
  }

  return UNKNOWN<string>();
}

function titleize(s: string): string {
  return clean(s)
    .split(/\s+/)
    .map((w) => (w.length <= 3 && /^(de|da|do|das|dos|e)$/i.test(w) ? w.toLowerCase() : w[0]!.toUpperCase() + w.slice(1)))
    .join(" ");
}

function extractBusiness(prompt: string): { business: SemanticValue<string>; niche: SemanticValue<string> } {
  const n = norm(prompt);
  for (const [business, terms] of Object.entries(BUSINESS_LEX)) {
    const hit = terms.find((t) => n.includes(t));
    if (hit) {
      const q = sentenceWith(prompt, hit);
      return { business: val(business, 0.97, "explicit", q), niche: val(business, 0.95, "explicit", q) };
    }
  }
  return { business: UNKNOWN<string>(), niche: UNKNOWN<string>() };
}

function labeled(prompt: string, labels: RegExp): { value: string; quote: string } | null {
  const m = String(prompt ?? "").match(
    new RegExp(`^[^\\n]*?(?:${labels.source})[^\\n]{0,24}?[:\\-–]\\s*(.+)$`, "im"),
  );
  return m?.[1] ? { value: clean(m[1]), quote: clean(m[0]).slice(0, 220) } : null;
}

function splitList(s: string): string[] {
  return String(s ?? "")
    .split(/[,;/|]| e (?=[a-zà-ÿ])/i)
    .map(clean)
    .filter((x) => x.length >= 2)
    .slice(0, 12);
}

function extractServices(prompt: string): string[] {
  const l = labeled(prompt, /servi[çc]os|oferecemos|trabalham?os? com|trabalha com|fazemos|card[áa]pio|especialidades?/);
  if (l) return splitList(l.value);
  const m = prompt.match(/\b(?:temos|oferecemos|fazemos|realizamos|atendemos com|trabalham?os? com|trabalha com|atua com)\s+([^.!?\n]{3,160})/i);
  return m?.[1] ? splitList(m[1]) : [];
}

function extractProducts(prompt: string): string[] {
  const l = labeled(prompt, /produtos?|cat[áa]logo|itens/);
  return l ? splitList(l.value) : [];
}

function extractFeatures(prompt: string): string[] {
  const out = new Set<string>();
  const l = labeled(prompt, /funcionalidades?|recursos?|features?/);
  if (l) splitList(l.value).forEach((x) => out.add(x));
  const FEATURE_RE: Array<[string, RegExp]> = [
    ["agendamento", /agendament|agendar|marcar hor[áa]rio/i],
    ["checkout", /comprar online|checkout|carrinho|pagamento online/i],
    ["formulário de contato", /formul[áa]rio|contato online/i],
    ["chat/whatsapp", /whatsapp|chat/i],
    ["catálogo", /cat[áa]logo|card[áa]pio/i],
    ["login", /login|[áa]rea do cliente|painel/i],
    ["blog", /blog|conte[úu]do|artigos/i],
    ["mapa", /mapa|google maps|como chegar/i],
  ];
  for (const [name, re] of FEATURE_RE) if (re.test(prompt)) out.add(name);
  return [...out].slice(0, 12);
}

function extractContact(prompt: string) {
  const phone = prompt.match(/(?:\+?\d{2}\s?)?\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}/)?.[0] ?? null;
  const email = prompt.match(/[\w.+-]+@[\w-]+\.[\w.]{2,}/)?.[0] ?? null;
  const whatsapp = /whats/i.test(prompt) ? phone : null;
  const social = [...String(prompt).matchAll(/@[A-Za-z0-9._]{3,30}|instagram\.com\/[A-Za-z0-9._]+/g)].map((m) => m[0]).slice(0, 5);
  return { phone, email, whatsapp, social };
}

/** Depoimentos SOMENTE quando fornecidos pelo usuário. Nunca inventados. */
function extractTestimonials(prompt: string): ProvidedTestimonial[] {
  const out: ProvidedTestimonial[] = [];
  const seen = new Set<string>();
  const push = (author: string | null, content: string) => {
    const c = clean(content);
    if (c.length < 6 || seen.has(norm(c))) return;
    seen.add(norm(c));
    out.push({ author: author ? titleize(author) : null, content: c, source: "user_provided" });
  };

  for (const line of String(prompt ?? "").split(/\n|(?<=[.!?])\s+/)) {
    const m = line.match(/^\s*[-•*]?\s*([A-ZÀ-Ý][\wÀ-ÿ.' ]{1,40}?)\s*[:\-–]\s*["“]?([^"”\n]{6,200})["”]?\s*$/);
    if (!m) continue;
    const key = norm(m[1]!);
    // Rótulos de briefing não são depoimentos.
    if (/(servi|produto|nome|marca|objetivo|p[úu]blico|cor|estilo|tom|pre[çc]o|endere|telefone|email|contato|hor[áa]rio|funcional|recurso|whatsapp|instagram|local)/.test(key)) continue;
    if (key.split(/\s+/).length > 4) continue;
    push(m[1]!, m[2]!);
  }

  const quoted = [...String(prompt).matchAll(/["“]([^"”\n]{12,200})["”]\s*[—–-]\s*([A-ZÀ-Ý][\wÀ-ÿ' ]{1,40})/g)];
  for (const q of quoted) push(q[2]!, q[1]!);

  return out.slice(0, 12);
}

function extractNumbers(prompt: string): string[] {
  return [
    ...String(prompt).matchAll(
      /[^.!?\n]*\b\d[\d.,]*\s*(?:%|anos?|clientes?|projetos?|unidades?|avalia[çc][õo]es?|estrelas?|alunos?|atendimentos?)\b[^.!?\n]*/gi,
    ),
  ]
    .map((m) => clean(m[0]))
    .slice(0, 8);
}

function extractPrices(prompt: string): string[] {
  return [...String(prompt).matchAll(/[^.!?\n]*R\$\s?\d[\d.,]*[^.!?\n]*/g)].map((m) => clean(m[0])).slice(0, 8);
}

function extractConstraints(prompt: string): UserConstraintV40[] {
  const out: UserConstraintV40[] = [];
  for (const m of String(prompt).matchAll(NEGATION_RE)) {
    const quote = clean(m[0]);
    if (quote.length < 4) continue;
    out.push({ kind: "forbid", target: normalizeTarget(quote), quote });
  }
  for (const m of String(prompt).matchAll(REQUIRE_RE)) {
    const quote = clean(m[0]);
    if (quote.length < 6) continue;
    out.push({ kind: "require", target: normalizeTarget(quote), quote });
  }
  return out.slice(0, 20);
}

function normalizeTarget(quote: string): string {
  const n = norm(quote);
  const MAP: Array<[string, RegExp]> = [
    ["fake-reviews", /avalia|review|estrela|depoiment/],
    ["fake-numbers", /n[úu]mero|estatistic|m[ée]trica|dado/],
    ["pricing", /pre[çc]o|valor/],
    ["stock-photos", /imagem generic|banco de imagem|foto generic|stock/],
    ["animation", /anima/],
    ["dark", /escuro|dark/],
    ["light", /claro|light/],
    ["section", /se[çc][ãa]o|sess[ãa]o/],
    ["language", /linguagem|palavr|termo/],
    ["color", /cor\b|cores/],
    ["booking", /agendament/],
    ["contact", /contato|formul[áa]rio/],
  ];
  for (const [target, re] of MAP) if (re.test(n)) return target;
  return "generic";
}

function extractPreferences(prompt: string): UserPreference[] {
  const out: UserPreference[] = [];
  const n = norm(prompt);
  for (const s of STYLE_LEX) if (n.includes(s)) out.push({ kind: "style", value: s, quote: sentenceWith(prompt, s) });
  for (const m of MOOD_LEX) if (n.includes(m)) out.push({ kind: "mood", value: m, quote: sentenceWith(prompt, m) });
  for (const c of COLOR_LEX) if (new RegExp(`\\b${c}`).test(n)) out.push({ kind: "color", value: c, quote: sentenceWith(prompt, c) });
  const ref = prompt.match(/\b(?:parecido com|estilo d[ao]|inspirado (?:em|no|na)|refer[êe]ncia[s]?:?)\s*([^.!?\n]{2,80})/i);
  if (ref?.[1]) out.push({ kind: "reference", value: clean(ref[1]), quote: clean(ref[0]) });
  if (/anima[çc]|movimento|parallax|transi[çc]/i.test(prompt))
    out.push({ kind: "motion", value: "animações", quote: sentenceWith(prompt, "anima") });
  if (/uma p[áa]gina|one ?page|landing/i.test(prompt))
    out.push({ kind: "layout", value: "single-page", quote: sentenceWith(prompt, "pagina") });
  return out.slice(0, 24);
}

function extractIntent(prompt: string): UserIntentItem[] {
  const out: UserIntentItem[] = [];
  for (const { action, re, priority } of INTENT_LEX) {
    const m = prompt.match(re);
    if (m) out.push({ action, quote: sentenceWith(prompt, m[0]), priority });
  }
  return out;
}

function classifyKinds(prompt: string): PromptKind[] {
  const kinds = new Set<PromptKind>();
  const n = norm(prompt);
  if (/\b(crie|criar|fazer|faca|quero um site|preciso de um site|monte|desenvolv\w*|novo site)\b/.test(n)) kinds.add("creation");
  if (/\b(troqu\w*|mude|muda|alter\w*|substitu\w*|deixe|coloque)\b/.test(n)) kinds.add("modification");
  if (/\b(adicion\w*|acrescent\w*|inclua|incluir|nova se[çc]\w*|mais uma)\b/.test(n)) kinds.add("expansion");
  if (/\b(melhor\w*|corrig\w*|ajust\w*|arrum\w*|refin\w*|conserta\w*)\b/.test(n)) kinds.add("correction");
  if (/\b(se chama|nome da|minha empresa|nossa marca|brand)\b/.test(n)) kinds.add("identity");
  if (/\b(use esses|use estes|depoiment\w*|textos abaixo|conte[úu]do abaixo|segue o texto)\b/.test(n)) kinds.add("content");
  if (STYLE_LEX.some((s) => n.includes(s)) || COLOR_LEX.some((c) => n.includes(c))) kinds.add("visual");
  if (/\b(agendament\w*|checkout|login|formul[áa]rio\w*|integra[çc]\w*|pagamento\w*|cat[áa]logo\w*)\b/.test(n)) kinds.add("functional");
  if (kinds.size === 0) kinds.add("creation");
  return [...kinds];
}

/* ── Inferências (nunca fatos) ───────────────────────────────────────── */

function buildInferences(prompt: string, business: string | null): Inference[] {
  const n = norm(prompt);
  const out: Inference[] = [];
  // Posicionamento declarado como sensação: "passar confiança e proximidade".
  const feel = /\b(?:passar|transmitir|comunicar)\s+(?:a\s+sensa[çc][ãa]o\s+de\s+)?([a-zà-ÿ]{4,18})(?:\s+e\s+([a-zà-ÿ]{4,18}))?/i.exec(prompt);
  if (feel?.[1]) {
    const parts = [feel[1], feel[2]].filter(Boolean).map((x) => x!.toLowerCase());
    out.push({
      key: "positioning",
      value: parts.join(" + "),
      confidence: 0.9,
      basis: "sensação declarada pelo usuário",
    });
  }
  if (/\b(masculin|homens|barba|barbearia)\b/.test(n))
    out.push({ key: "audience", value: "predominantemente masculino", confidence: 0.86, basis: "termos masculinos no prompt" });
  if (/\b(premium|sofisticado|luxo|exclusivo|alto padrao)\b/.test(n))
    out.push({ key: "positioning", value: "premium", confidence: 0.92, basis: "vocabulário de posicionamento" });
  if (/\b(acess[íi]vel|barato|popular|econ[oô]mico)\b/.test(n))
    out.push({ key: "positioning", value: "acessível", confidence: 0.85, basis: "vocabulário de preço" });
  if (business && /barbearia|sal[ãa]o|cl[íi]nica|academia/.test(business) && /agend/.test(n))
    out.push({ key: "conversion_goal", value: "agendamento", confidence: 0.9, basis: "serviço presencial + pedido de agendamento" });
  return out;
}

/* ── Seções: componente ≠ conteúdo ───────────────────────────────────── */

/**
 * `derivable`: a seção é DESCRITIVA — pode ser escrita a partir do que o
 * negócio é, sem inventar fato verificável. Seções factuais (depoimentos,
 * preços, resultados, cases, localização, equipe) NÃO são deriváveis.
 */
const knownBusiness = (c: SemanticContext): boolean => Boolean(c.business?.value);

const SECTION_REQUIREMENTS: Array<{
  section: string;
  needs: (c: SemanticContext) => boolean;
  adaptable?: boolean;
  derivable?: (c: SemanticContext) => boolean;
}> = [
  { section: "hero", needs: () => true },
  { section: "servicos", needs: (c) => c.services.length > 0, derivable: knownBusiness },
  { section: "produtos", needs: (c) => c.products.length > 0, derivable: knownBusiness },
  { section: "beneficios", needs: (c) => c.differentials.length > 0 || c.services.length > 0, adaptable: true },
  { section: "diferenciais", needs: (c) => c.differentials.length > 0, derivable: knownBusiness },
  { section: "processo", needs: (c) => /passo|etapa|processo|como funciona/i.test(c.sourcePrompt), derivable: knownBusiness },
  { section: "galeria", needs: (c) => /galeria|fotos|portf[óo]lio|trabalhos/i.test(c.sourcePrompt), derivable: knownBusiness },
  { section: "equipe", needs: (c) => /equipe|time|profissionais|nossos barbeiros|s[óo]cios/i.test(c.sourcePrompt), derivable: knownBusiness },
  { section: "localizacao", needs: (c) => Boolean(c.location.value) },

  { section: "agendamento", needs: (c) => c.features.includes("agendamento") || c.intent.some((i) => i.action === "booking"), derivable: knownBusiness },
  { section: "precos", needs: (c) => c.socialProof.prices.length > 0 },
  { section: "faq", needs: (c) => /faq|d[úu]vidas|perguntas/i.test(c.sourcePrompt) || c.services.length > 2, adaptable: true },
  { section: "depoimentos", needs: (c) => c.socialProof.testimonials.length > 0 },
  { section: "resultados", needs: (c) => c.socialProof.numbers.length > 0 },
  { section: "cases", needs: (c) => /case|projeto realizado|antes e depois/i.test(c.sourcePrompt), derivable: knownBusiness },
  { section: "comparacao", needs: (c) => /compara|concorr|versus|diferen[çc]a entre/i.test(c.sourcePrompt), derivable: knownBusiness },
  { section: "contato", needs: (c) => Boolean(c.contact.phone || c.contact.email || c.contact.whatsapp || c.contact.social.length) , adaptable: true },
  { section: "cta", needs: () => true },
  { section: "rodape", needs: () => true },
];

/**
 * DEMO CONTENT MODE — prompt simples ("cria um site de barbearia").
 * O usuário não forneceu nenhum fato verificável e também não proibiu
 * conteúdo de exemplo: nesse caso o site é preenchido com dados fictícios
 * de demonstração (preços, horários, depoimentos, contato de exemplo).
 */
export function isDemoContentMode(ctx: SemanticContext): boolean {
  const forbids = ctx.constraints.some(
    (c) => c.kind === "forbid" && /fake-reviews|pricing|invent|fict/i.test(c.target),
  );
  if (forbids) return false;
  // "simples" = pedido curto e sem briefing (ex.: "cria um site de barbearia").
  const words = String(ctx.sourcePrompt ?? "").trim().split(/\s+/).filter(Boolean).length;
  const simple = words <= 25 && ctx.services.length === 0 && ctx.differentials.length === 0;
  if (!simple) return false;
  const hasRealFacts =
    Boolean(ctx.contact.phone || ctx.contact.email || ctx.contact.whatsapp) ||
    ctx.socialProof.testimonials.length > 0 ||
    ctx.socialProof.prices.length > 0 ||
    ctx.socialProof.numbers.length > 0;
  return !hasRealFacts;
}

function decideSections(ctx: SemanticContext) {
  const forbidden = new Set(
    ctx.constraints.filter((c) => c.kind === "forbid").map((c) => c.target),
  );
  return SECTION_REQUIREMENTS.map(({ section, needs, adaptable, derivable }) => {
    const contentAvailable = needs(ctx);
    let decision: "render" | "adapt" | "remove";
    let reason: string;
    if (section === "depoimentos" && (forbidden.has("fake-reviews") || !contentAvailable)) {
      decision = contentAvailable ? "render" : ctx.demoContent && !forbidden.has("fake-reviews") ? "adapt" : "remove";
      reason = contentAvailable
        ? "depoimentos reais fornecidos"
        : decision === "adapt"
          ? "modo demonstração — depoimentos fictícios de exemplo"
          : "testimonial_data = unavailable";
    } else if (section === "precos" && forbidden.has("pricing")) {
      decision = "remove";
      reason = "restrição explícita do usuário";
    } else if (contentAvailable) {
      decision = "render";
      reason = "dados suficientes no contexto semântico";
    } else if (adaptable) {
      decision = "adapt";
      reason = "sem dados completos — renderizar apenas com o que existe";
    } else if (derivable?.(ctx)) {
      decision = "adapt";
      reason = "conteúdo descritivo derivável do negócio — sem fato verificável inventado";
    } else if (ctx.demoContent) {
      decision = "adapt";
      reason = "modo demonstração — preencher com dados fictícios de exemplo";
    } else {
      decision = "remove";
      reason = "sem conteúdo real disponível";
    }
    return { section, componentCapable: true as const, contentAvailable, decision, reason };
  });
}


/* ── API principal ───────────────────────────────────────────────────── */

export function interpretUserPrompt(prompt: string, context?: string): SemanticContext {
  const source = clean(`${prompt ?? ""}${context ? `\n${context}` : ""}`);
  const p = String(prompt ?? "") + (context ? `\n${context}` : "");

  const brand = extractBrand(p);
  const { business, niche } = extractBusiness(p);
  const services = extractServices(p);
  const products = extractProducts(p);
  const features = extractFeatures(p);
  const contact = extractContact(p);
  const testimonials = extractTestimonials(p);
  const numbers = extractNumbers(p);
  const prices = extractPrices(p);
  const constraints = extractConstraints(p);
  const preferences = extractPreferences(p);
  const intent = extractIntent(p);
  const inferences = buildInferences(p, business.value);
  const promptKinds = classifyKinds(p);

  const audienceLabeled = labeled(p, /p[úu]blico(?:-alvo)?|audi[êe]ncia|para quem|clientes?/);
  const audienceInf = inferences.find((i) => i.key === "audience");
  const audience: SemanticValue<string> = audienceLabeled
    ? val(audienceLabeled.value, 0.96, "explicit", audienceLabeled.quote)
    : audienceInf
      ? val(audienceInf.value, audienceInf.confidence, "strongly_inferred", sentenceWith(p, "barb"))
      : UNKNOWN<string>();

  const posLabeled = labeled(p, /posicionamento/);
  const posInf = inferences.find((i) => i.key === "positioning");
  const positioning: SemanticValue<string> = posLabeled
    ? val(posLabeled.value, 0.96, "explicit", posLabeled.quote)
    : posInf
      ? val(posInf.value, posInf.confidence, "strongly_inferred", sentenceWith(p, posInf.value.slice(0, 6)))
      : UNKNOWN<string>();

  const toneLabeled = labeled(p, /tom (?:de voz)?|linguagem/);
  const tone: SemanticValue<string> = toneLabeled
    ? val(toneLabeled.value, 0.95, "explicit", toneLabeled.quote)
    : preferences.find((x) => x.kind === "mood")
      ? val(preferences.find((x) => x.kind === "mood")!.value, 0.7, "weakly_inferred")
      : UNKNOWN<string>();

  const locLabeled = labeled(p, /endere[çc]o|localiza[çc][ãa]o|cidade|bairro|unidade|fica em/);
  const locInline = p.match(/\b(?:em|no|na)\s+([A-ZÀ-Ý][\wÀ-ÿ]+(?:\s+[A-ZÀ-Ý][\wÀ-ÿ]+){0,2})\s*[-–,]\s*([A-Z]{2})\b/);
  const location: SemanticValue<string> = locLabeled
    ? val(locLabeled.value, 0.95, "explicit", locLabeled.quote)
    : locInline
      ? val(clean(`${locInline[1]} - ${locInline[2]}`), 0.9, "explicit", clean(locInline[0]))
      : UNKNOWN<string>();

  const diffLabeled = labeled(p, /diferenciais?|vantagens?|destaques?|por que (?:nos|escolher)/);
  const differentials = diffLabeled ? splitList(diffLabeled.value) : [];

  const vpLabeled = labeled(p, /proposta de valor|promessa|o que oferecemos/);
  const valueProposition: SemanticValue<string> = vpLabeled
    ? val(vpLabeled.value, 0.95, "explicit", vpLabeled.quote)
    : services.length
      ? val(`${services.slice(0, 3).join(", ")}`, 0.72, "weakly_inferred", sentenceWith(p, services[0]!))
      : UNKNOWN<string>();

  const goalLabeled = labeled(p, /objetivo|meta|finalidade/);
  const goalInf = inferences.find((i) => i.key === "conversion_goal");
  const primaryIntent = intent.find((i) => i.action !== "create_site" && i.priority === "max") ?? intent.find((i) => i.action !== "create_site");
  const conversionGoal: SemanticValue<string> = goalLabeled
    ? val(goalLabeled.value, 0.96, "explicit", goalLabeled.quote)
    : primaryIntent
      ? val(primaryIntent.action, 0.9, "explicit", primaryIntent.quote)
      : goalInf
        ? val(goalInf.value, goalInf.confidence, "strongly_inferred", goalInf.basis)
        : UNKNOWN<string>();

  const facts: UserFact[] = [];
  const addFact = (key: string, v: SemanticValue<string> | string | null, quote = "") => {
    if (v == null) return;
    const isRaw = typeof v === "string";
    const value = isRaw ? v : v.value;
    if (!value) return;
    const conf = isRaw ? 0.95 : v.confidence;
    const src = isRaw ? "explicit" : v.source;
    if (src !== "explicit") return; // fato ≠ inferência
    facts.push({ key, value, confidence: conf, source: "explicit", quote: (isRaw ? quote : v.quote) ?? quote });
  };
  addFact("brand_name", brand);
  addFact("business_type", business);
  addFact("location", location);
  addFact("audience", audience);
  addFact("positioning", positioning);
  addFact("tone", tone);
  services.forEach((s) => facts.push({ key: "service", value: s, confidence: 0.95, source: "explicit", quote: sentenceWith(p, s) }));
  products.forEach((s) => facts.push({ key: "product", value: s, confidence: 0.95, source: "explicit", quote: sentenceWith(p, s) }));
  if (contact.phone) facts.push({ key: "phone", value: contact.phone, confidence: 1, source: "explicit", quote: contact.phone });
  if (contact.email) facts.push({ key: "email", value: contact.email, confidence: 1, source: "explicit", quote: contact.email });
  prices.forEach((s) => facts.push({ key: "price", value: s, confidence: 1, source: "explicit", quote: s }));
  numbers.forEach((s) => facts.push({ key: "number", value: s, confidence: 1, source: "explicit", quote: s }));

  const missingInformation: Record<string, "unknown"> = {};
  const markMissing = (k: string, present: boolean) => {
    if (!present) missingInformation[k] = "unknown";
  };
  markMissing("address", Boolean(location.value));
  markMissing("phone", Boolean(contact.phone));
  markMissing("email", Boolean(contact.email));
  markMissing("pricing", prices.length > 0);
  markMissing("reviews", numbers.some((x) => /avalia|estrela/i.test(x)));
  markMissing("testimonials", testimonials.length > 0);
  markMissing("opening_hours", /hor[áa]rio|funcionamos|aberto das|\d{1,2}h\s*(?:às|as)\s*\d{1,2}h/i.test(p));
  markMissing("team", /equipe|time|profissionais/i.test(p));
  markMissing("stats", numbers.length > 0);
  markMissing("cases", /case|projeto realizado/i.test(p));
  markMissing("certifications", /certifica|pr[êe]mio|selo/i.test(p));
  markMissing("social", contact.social.length > 0);

  const neverInvent = [
    ...Object.keys(missingInformation),
    ...constraints.filter((c) => c.kind === "forbid").map((c) => c.target),
  ].filter((v, i, a) => a.indexOf(v) === i);

  const knownCount = [
    brand.value, business.value, audience.value, positioning.value, location.value,
    conversionGoal.value, valueProposition.value,
  ].filter(Boolean).length + (services.length ? 1 : 0) + (differentials.length ? 1 : 0) + (contact.phone || contact.email ? 1 : 0);
  const completeness = Math.min(1, knownCount / 10);

  const ctx: SemanticContext = {
    version: "V40",
    sourcePrompt: source,
    promptKinds,
    hybrid: promptKinds.length > 1,
    brand,
    business,
    niche,
    location,
    audience,
    positioning,
    tone,
    valueProposition,
    conversionGoal,
    services,
    products,
    features,
    differentials,
    contact,
    facts,
    intent,
    preferences,
    constraints,
    inferences,
    socialProof: {
      testimonials,
      numbers,
      prices,
      offers: [...String(p).matchAll(/[^.!?\n]*\b(?:promo[çc][ãa]o|desconto|combo|oferta|gr[áa]tis)\b[^.!?\n]*/gi)].map((m) => clean(m[0])).slice(0, 6),
      available: testimonials.length > 0 || numbers.length > 0,
    },
    visualDirection: {
      styles: preferences.filter((x) => x.kind === "style").map((x) => x.value),
      colors: preferences.filter((x) => x.kind === "color").map((x) => x.value),
      references: preferences.filter((x) => x.kind === "reference").map((x) => x.value),
      mood: preferences.filter((x) => x.kind === "mood").map((x) => x.value),
    },
    missingInformation,
    neverInvent,
    demoContent: false,
    sections: [],
    validation: [],
    completeness,
    safeSummary: "",
  };

  ctx.demoContent = isDemoContentMode(ctx);
  ctx.sections = decideSections(ctx);
  ctx.validation = validateBeforeGeneration(ctx);
  ctx.safeSummary = buildSafeSummary(ctx);
  return ctx;
}

/* ── Validação pré-geração (interna) ─────────────────────────────────── */

export function validateBeforeGeneration(ctx: SemanticContext) {
  const q = (question: string, value: string | null | undefined, fallback = "não informado") => ({
    question,
    answer: value ? String(value) : fallback,
    known: Boolean(value),
  });
  const renderable = ctx.sections.filter((s) => s.decision !== "remove").map((s) => s.section);
  const removed = ctx.sections.filter((s) => s.decision === "remove").map((s) => s.section);
  return [
    q("Qual é o nome da marca?", ctx.brand.value),
    q("Qual é o negócio?", ctx.business.value),
    q("O que o usuário quer criar?", ctx.promptKinds.join(", ")),
    q("Qual é o objetivo?", ctx.conversionGoal.value),
    q("Quem é o público?", ctx.audience.value),
    q("O que o negócio oferece?", [...ctx.services, ...ctx.products].join(", ") || null),
    q("Quais são os diferenciais?", ctx.differentials.join(", ") || null),
    q("Qual é o posicionamento?", ctx.positioning.value),
    q("Qual estética foi solicitada?", ctx.visualDirection.styles.join(", ") || null),
    q("Quais dados são fatos?", ctx.facts.map((f) => f.key).join(", ") || null),
    q("Quais dados são apenas inferências?", ctx.inferences.map((i) => `${i.key}=${i.value}`).join(", ") || null, "nenhuma"),
    q("O que não foi informado?", Object.keys(ctx.missingInformation).join(", ") || null, "nada"),
    q("Quais seções possuem dados suficientes?", renderable.join(", ") || null),
    q("Quais seções não possuem dados?", removed.join(", ") || null, "nenhuma"),
    q("Existem depoimentos reais fornecidos?", ctx.socialProof.testimonials.length ? `${ctx.socialProof.testimonials.length}` : null, "não"),
    q("Existem números reais fornecidos?", ctx.socialProof.numbers.join(" | ") || null, "não"),
    q("Existem preços reais fornecidos?", ctx.socialProof.prices.join(" | ") || null, "não"),
    q("Existem informações que não podem ser inventadas?", ctx.neverInvent.join(", ") || null, "nenhuma"),
  ];
}

/** Resumo seguro — nunca expõe raciocínio interno, regras ou prompts do sistema. */
export function buildSafeSummary(ctx: SemanticContext): string {
  const bits: string[] = [];
  if (ctx.brand.value) bits.push(`Marca: ${ctx.brand.value}`);
  if (ctx.business.value) bits.push(`Negócio: ${ctx.business.value}`);
  if (ctx.audience.value) bits.push(`Público: ${ctx.audience.value}`);
  if (ctx.positioning.value) bits.push(`Posicionamento: ${ctx.positioning.value}`);
  if (ctx.visualDirection.styles.length) bits.push(`Estética: ${ctx.visualDirection.styles.join(", ")}`);
  if (ctx.conversionGoal.value) bits.push(`Objetivo: ${ctx.conversionGoal.value}`);
  if (ctx.services.length) bits.push(`Serviços: ${ctx.services.join(", ")}`);
  const missing = Object.keys(ctx.missingInformation);
  if (missing.length) bits.push(`Não informado: ${missing.join(", ")}`);
  return bits.join(" · ");
}
