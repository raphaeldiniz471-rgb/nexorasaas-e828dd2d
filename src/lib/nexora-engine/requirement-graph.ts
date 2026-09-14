/**
 * NEXORA — PROMPT FIDELITY ENGINE / REQUIREMENT GRAPH (autoridade central).
 *
 * ÚNICA fonte de verdade sobre o que o cliente pediu. Todo módulo que possa
 * modificar conteúdo, estrutura, ordem, cor, fonte ou copy deve consultar este
 * grafo — nunca criar a sua própria regra de prioridade.
 *
 * Hierarquia absoluta:
 *   USER_EXPLICIT > USER_INTENT > PROJECT_GOAL > NEXORA_INTELLIGENCE >
 *   UX_BEST_PRACTICE > DEFAULT
 *
 * REGRA DE OURO: requisito com source USER e explicit=true é preservado.
 * Nunca descartado, truncado, reordenado, substituído ou inventado por cima —
 * exceto por impossibilidade técnica real ou restrição de segurança explícita.
 */
import { extractRequirements, SECTION_KEYS, type UserRequirements } from "./requirements";
import { parseAddress, parseHours, parseProcess, parseServiceFacts, parseTeam, parseTestimonials } from "./facts";
import { parseExplicitCtas, parseNavigation, parsePromptSections } from "./facts-rich";
import { normalizeForMatch } from "./user-content";

export type RequirementLayer =
  | "USER_EXPLICIT"
  | "USER_INTENT"
  | "PROJECT_GOAL"
  | "NEXORA_INTELLIGENCE"
  | "UX_BEST_PRACTICE"
  | "DEFAULT";

export const LAYER_PRIORITY: Record<RequirementLayer, number> = {
  USER_EXPLICIT: 100,
  USER_INTENT: 85,
  PROJECT_GOAL: 70,
  NEXORA_INTELLIGENCE: 50,
  UX_BEST_PRACTICE: 30,
  DEFAULT: 10,
};

/** Vence quem tem maior prioridade. Empate → mantém o primeiro (a). */
export function winner<T extends { layer: RequirementLayer }>(a: T, b: T): T {
  return LAYER_PRIORITY[b.layer] > LAYER_PRIORITY[a.layer] ? b : a;
}

export type RequirementType =
  | "BRAND" | "NAME" | "COPY" | "CTA" | "COLOR" | "FONT" | "SECTION" | "SECTION_ORDER"
  | "SERVICE" | "PRODUCT" | "PRICE" | "PLAN" | "CONTACT" | "ADDRESS" | "PHONE" | "EMAIL"
  | "IMAGE" | "GALLERY" | "TESTIMONIAL" | "TEAM" | "FAQ" | "PROCESS" | "HOURS"
  | "BACKGROUND" | "ANIMATION" | "LAYOUT" | "STYLE" | "GOAL" | "PROHIBITION" | "OTHER";

export type Requirement = {
  id: string;
  source: "USER" | "NEXORA";
  layer: RequirementLayer;
  explicit: boolean;
  priority: number;
  protected: boolean;
  type: RequirementType;
  value: string;
  /** Texto original do cliente, íntegro — nunca truncado nem resumido. */
  originalText: string;
  order: number | null;
  isValid: boolean;
};

export type RequirementGraph = {
  version: "NEXORA_REQUIREMENT_GRAPH_V1";
  /** Pedido original INTEGRAL (prompt + contexto). Nunca resumido. */
  rawUserPrompt: string;
  requirements: Requirement[];
  requestedSections: string[];
  forbiddenSections: string[];
  /** Ordem explícita das seções, quando o cliente especificou. */
  requestedOrder: string[] | null;
  prohibitions: string[];
  unclassified: string[];
  extracted: UserRequirements;
};

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/**
 * Reconhecimento SEMÂNTICO de seção: a intenção vale mesmo sem a palavra exata.
 * "quero mostrar nossos trabalhos" → gallery.
 */
const SECTION_INTENT_RX: Array<[string, RegExp]> = [
  ["gallery", /mostrar (?:os |nossos |meus )?(?:trabalhos|resultados|fotos|projetos)|antes e depois|nosso portf/i],
  ["team", /quem (?:trabalha|atende|faz parte)|apresentar (?:a )?(?:equipe|profissionais)|nossos barbeiros|nossa equipe/i],
  ["process", /como funciona|como (?:é|e) o atendimento|explicar (?:o )?(?:passo|processo|fluxo)|etapas do/i],
  ["location", /onde (?:estamos|ficamos|nos encontrar)|hor[áa]rios? de|colocar (?:os )?hor[áa]rios|como chegar|nosso endere/i],
  ["faq", /responder (?:as )?d[úu]vidas|perguntas (?:comuns|frequentes)|tirar d[úu]vidas/i],
  ["testimonials", /o que (?:os )?clientes (?:dizem|falam)|prova social|opini[õo]es de clientes/i],
  ["services", /o que (?:eu |n[óo]s )?(?:ofere[çc]|fa[çc]|vend)|nossos servi|nosso card/i],
  ["pricing", /quanto custa|mostrar (?:os )?(?:pre[çc]os|valores|planos)|tabela de valores/i],
  ["about", /contar (?:a )?(?:nossa )?hist[óo]ria|falar sobre (?:n[óo]s|a empresa|mim)/i],
  ["contact", /falar (?:com|conosco)|canal de contato|formul[áa]rio de/i],
  ["benefits", /por que (?:nos )?escolher|nossos diferenc|o que nos torna/i],
];

const ORDER_WORDS: Array<[string, RegExp]> = [
  ["hero", /\bhero\b|abertura|topo|banner principal/i],
  ["services", /servi[çc]os?|card[áa]pio|menu|produtos?/i],
  ["about", /sobre|hist[óo]ria|quem somos/i],
  ["gallery", /galeria|portf[óo]lio|fotos/i],
  ["testimonials", /depoimentos?|avalia[çc][õo]es/i],
  ["pricing", /pre[çc]os?|planos|valores/i],
  ["team", /equipe|time/i],
  ["faq", /faq|d[úu]vidas|perguntas/i],
  ["process", /processo|passo a passo|etapas|como funciona/i],
  ["location", /localiza[çc][ãa]o|endere[çc]o|mapa|hor[áa]rios?/i],
  ["contact", /contato|fale conosco/i],
  ["benefits", /benef[íi]cios|diferenciais|vantagens/i],
  ["cta", /\bcta\b|chamada final/i],
  ["footer", /rodap[ée]|footer/i],
];

/** Ordem explícita: "ordem: A, B, C", "A → B → C", "primeiro A depois B". */
export function extractRequestedOrder(prompt: string): string[] | null {
  const candidates: string[] = [];
  const rx =
    /(?:nesta ordem|na ordem|ordem das se[çc][õo]es|ordem)\s*[:\-]?\s*([^\n.]{10,400})|([^\n.]{4,200}?(?:\s*(?:→|->|=>)\s*[^\n.]{2,60}){2,})/gi;
  for (const m of prompt.matchAll(rx)) candidates.push(m[1] ?? m[2] ?? "");
  for (const chunk of candidates) {
    const parts = chunk
      .split(/→|->|=>|,|;|\bdepois\b|\bem seguida\b|\bpor fim\b|\be depois\b/i)
      .map(clean)
      .filter(Boolean);
    const mapped: string[] = [];
    for (const p of parts) {
      const hit = ORDER_WORDS.find(([, r]) => r.test(p));
      if (hit && !mapped.includes(hit[0])) mapped.push(hit[0]);
    }
    if (mapped.length >= 3) return mapped;
  }
  return null;
}

/** Seções pedidas por INTENÇÃO (sem depender do dicionário literal). */
export function semanticSections(prompt: string): string[] {
  return SECTION_INTENT_RX.filter(([, rx]) => rx.test(prompt)).map(([k]) => k);
}

/** Frases do cliente que nenhum extrator classificou — nunca descartadas. */
function unclassifiedSentences(prompt: string, known: string[]): string[] {
  const idx = known.map(normalizeForMatch).filter((x) => x.length > 3);
  return prompt
    .split(/\n+|(?<=[.!?])\s+/)
    .map(clean)
    .filter((s) => s.length > 12)
    .filter((s) => {
      const n = normalizeForMatch(s);
      return !idx.some((k) => n.includes(k) || k.includes(n));
    });
}

let seq = 0;
const rid = (type: string) => `${type.toLowerCase()}-${(++seq).toString(36)}`;

function userReq(type: RequirementType, value: string, originalText: string, order: number | null = null): Requirement {
  return {
    id: rid(type),
    source: "USER",
    layer: "USER_EXPLICIT",
    explicit: true,
    priority: LAYER_PRIORITY.USER_EXPLICIT,
    protected: true,
    type,
    value,
    originalText,
    order,
    isValid: value.trim().length > 0,
  };
}

export function buildRequirementGraph(rawPrompt: string, sessionContext?: string): RequirementGraph {
  const rawUserPrompt = [rawPrompt ?? "", sessionContext ?? ""].filter(Boolean).join("\n");
  const extracted = extractRequirements(rawUserPrompt);
  const reqs: Requirement[] = [];

  if (extracted.brandName) reqs.push(userReq("BRAND", extracted.brandName, extracted.brandName));
  extracted.services.forEach((s) => {
    reqs.push(userReq("SERVICE", s.name, s.name));
    if (s.price) reqs.push(userReq("PRICE", s.price, `${s.name} ${s.price}`));
  });
  parseServiceFacts(rawUserPrompt).forEach((s) => {
    reqs.push(userReq("SERVICE", s.name, s.raw ?? s.name));
    if (s.price) reqs.push(userReq("PRICE", s.price, s.raw ?? s.price));
  });
  extracted.products.forEach((p) => reqs.push(userReq("PRODUCT", p, p)));
  if (extracted.contacts.whatsapp) reqs.push(userReq("PHONE", extracted.contacts.whatsapp, extracted.contacts.whatsapp));
  if (extracted.contacts.phone) reqs.push(userReq("PHONE", extracted.contacts.phone, extracted.contacts.phone));
  if (extracted.contacts.email) reqs.push(userReq("EMAIL", extracted.contacts.email, extracted.contacts.email));
  if (extracted.contacts.instagram) reqs.push(userReq("CONTACT", extracted.contacts.instagram, extracted.contacts.instagram));
  parseAddress(rawUserPrompt).forEach((a) => reqs.push(userReq("ADDRESS", a, a)));
  parseHours(rawUserPrompt).forEach((h) => reqs.push(userReq("HOURS", h, h)));
  parseTestimonials(rawUserPrompt).forEach((t) => reqs.push(userReq("TESTIMONIAL", `${t.quote} — ${t.author}`, t.quote)));
  parseTeam(rawUserPrompt).forEach((member) => reqs.push(userReq("TEAM", member, member)));
  parseProcess(rawUserPrompt).forEach((step) => reqs.push(userReq("PROCESS", step, step)));
  parseExplicitCtas(rawUserPrompt).forEach((cta) => {
    reqs.push(userReq("CTA", cta.label, cta.label));
    if (cta.message) reqs.push(userReq("COPY", cta.message, cta.message));
  });
  parseNavigation(rawUserPrompt).forEach((item) => reqs.push(userReq("OTHER", item.label, item.label)));
  extracted.links.forEach((l) => reqs.push(userReq("OTHER", l, l)));
  extracted.colors.forEach((c) => reqs.push(userReq("COLOR", c, c)));
  extracted.fonts.forEach((f) => reqs.push(userReq("FONT", f, f)));
  if (extracted.explicit.heroTitle) reqs.push(userReq("COPY", extracted.explicit.heroTitle, extracted.explicit.heroTitle));
  if (extracted.explicit.heroSubtitle) reqs.push(userReq("COPY", extracted.explicit.heroSubtitle, extracted.explicit.heroSubtitle));
  if (extracted.explicit.slogan) reqs.push(userReq("COPY", extracted.explicit.slogan, extracted.explicit.slogan));
  if (extracted.explicit.ctaPrimary) reqs.push(userReq("CTA", extracted.explicit.ctaPrimary, extracted.explicit.ctaPrimary));
  if (extracted.explicit.ctaSecondary) reqs.push(userReq("CTA", extracted.explicit.ctaSecondary, extracted.explicit.ctaSecondary));
  if (extracted.goal) reqs.push(userReq("GOAL", extracted.goal, extracted.goal));

  const forbiddenSections = Array.from(new Set(extracted.forbiddenSections));
  // "SERVIÇOS" só é menu quando o texto realmente descreve um cardápio.
  const menuIsReal = /card[áa]pio|menu\b/i.test(rawUserPrompt);
  const richSections = parsePromptSections(rawUserPrompt).map(
    (section) =>
      ({ chef: "team", reservations: "contact", menu: menuIsReal ? "menu" : "services" })[section.key] ?? section.key,
  );
  const explicitlySeparatePricing = richSections.includes("pricing") || /(?:^|\n)\s*(?:\d+[.)-]?\s*)?(?:pre[çc]os|valores|planos|pacotes)\s*[:.]/im.test(rawUserPrompt);
  const requestedSections = Array.from(
    new Set([
      ...extracted.requestedSections.filter((key) => key !== "pricing" || explicitlySeparatePricing),
      ...semanticSections(rawUserPrompt),
      ...richSections,
    ].filter((k) => !forbiddenSections.includes(k))),
  ).filter((k) => (SECTION_KEYS as readonly string[]).includes(k));

  const requestedOrder = extractRequestedOrder(rawUserPrompt);
  requestedSections.forEach((k) =>
    reqs.push(userReq("SECTION", k, k, requestedOrder ? (requestedOrder.indexOf(k) >= 0 ? requestedOrder.indexOf(k) : null) : null)),
  );
  forbiddenSections.forEach((k) => {
    const r = userReq("PROHIBITION", k, k);
    reqs.push(r);
  });
  if (requestedOrder) reqs.push(userReq("SECTION_ORDER", requestedOrder.join(" > "), requestedOrder.join(" > ")));

  const unclassified = unclassifiedSentences(rawUserPrompt, reqs.map((r) => r.value));
  unclassified.forEach((s) =>
    reqs.push({ ...userReq("OTHER", s, s), layer: "USER_INTENT", explicit: false, priority: LAYER_PRIORITY.USER_INTENT }),
  );

  return {
    version: "NEXORA_REQUIREMENT_GRAPH_V1",
    rawUserPrompt,
    requirements: reqs,
    requestedSections,
    forbiddenSections,
    requestedOrder,
    prohibitions: forbiddenSections,
    unclassified,
    extracted,
  };
}

// ── Registro global do grafo (consultável por qualquer etapa) ────────────────
let active: RequirementGraph | null = null;

export function setRequirementGraph(graph: RequirementGraph): RequirementGraph {
  active = graph;
  return graph;
}
export function requirementGraph(): RequirementGraph | null {
  return active;
}

/** Esse texto/elemento é requisito protegido do cliente? */
export function isProtectedRequirement(value: string): boolean {
  if (!active || !value) return false;
  const n = normalizeForMatch(value);
  if (!n) return false;
  return active.requirements.some(
    (r) => r.protected && (normalizeForMatch(r.value) === n || (n.length > 4 && normalizeForMatch(r.value).includes(n))),
  );
}

/** Restrição explícita do cliente sobre um alvo (cor, sombra, animação...). */
export function hasExplicitConstraintOn(target: RequirementType): boolean {
  return !!active?.requirements.some((r) => r.protected && r.type === target);
}

export function isForbiddenSection(kind: string): boolean {
  return !!active?.forbiddenSections.includes(kind);
}

export function isRequestedSection(kind: string): boolean {
  return !!active?.requestedSections.includes(kind);
}

// ── AUDITORIA PÓS-GERAÇÃO ───────────────────────────────────────────────────
export type ConstraintViolation = {
  requirementId: string;
  type: RequirementType;
  category: "brand" | "copy" | "design" | "sections" | "order" | "items" | "pricing" | "contact" | "prohibitions" | "images" | "other";
  expected: string;
  actual: string;
  severity: "FAIL" | "WARNING" | "IGNORE";
  source: Requirement["source"];
};

const CATEGORY: Partial<Record<RequirementType, ConstraintViolation["category"]>> = {
  BRAND: "brand", NAME: "brand", COPY: "copy", CTA: "copy", COLOR: "design", FONT: "design",
  STYLE: "design", BACKGROUND: "design", LAYOUT: "design", ANIMATION: "design",
  SECTION: "sections", SECTION_ORDER: "order", SERVICE: "items", PRODUCT: "items",
  PRICE: "pricing", PLAN: "pricing", CONTACT: "contact", PHONE: "contact", EMAIL: "contact",
  ADDRESS: "contact", HOURS: "contact", IMAGE: "images", GALLERY: "images", PROHIBITION: "prohibitions",
};

const SECTION_MARK: Record<string, RegExp> = {
  hero: /<(?:header|section)[^>]*>/i,
  services: /servi[çc]o|card[áa]pio|menu/i,
  pricing: /pre[çc]o|plano|r\$/i,
  gallery: /galeria|portf[óo]lio|<img/i,
  testimonials: /depoiment|avalia/i,
  team: /equipe|time\b/i,
  faq: /faq|d[úu]vida|pergunta/i,
  about: /sobre|hist[óo]ria/i,
  process: /como funciona|passo|etapa/i,
  location: /endere[çc]o|mapa|localiza|hor[áa]rio/i,
  contact: /contato|whatsapp|wa\.me|tel:|mailto:/i,
  benefits: /benef[íi]cio|diferencia|vantagem/i,
  portfolio: /portf[óo]lio/i,
  cta: /<a[^>]+href/i,
  blog: /blog|artigo/i,
  menu: /card[áa]pio|menu/i,
};

function visible(html: string): string {
  return normalizeForMatch(
    html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " "),
  );
}

/**
 * Compara REQUISITOS DO CLIENTE × SITE GERADO.
 * Requisito explícito ausente = FAIL. Inferido = WARNING. Default = IGNORE.
 */
export function auditGeneratedSiteAgainstSourceOfTruth(html: string, graph: RequirementGraph): {
  ok: boolean;
  constraintViolations: ConstraintViolation[];
  byCategory: Record<string, number>;
} {
  const text = visible(html ?? "");
  const lower = (html ?? "").toLowerCase();
  const violations: ConstraintViolation[] = [];

  const fail = (r: Requirement, actual: string) =>
    violations.push({
      requirementId: r.id,
      type: r.type,
      category: CATEGORY[r.type] ?? "other",
      expected: r.value,
      actual,
      severity: r.explicit ? "FAIL" : "WARNING",
      source: r.source,
    });

  for (const r of graph.requirements) {
    if (!r.isValid) continue;
    if (r.type === "OTHER" && !r.explicit) continue;
    if (r.type === "PROHIBITION") {
      const rx = SECTION_MARK[r.value];
      if (rx && rx.test(html ?? "")) fail(r, "estrutura proibida presente no HTML");
      continue;
    }
    if (r.type === "SECTION") {
      const rx = SECTION_MARK[r.value];
      if (rx && !rx.test(html ?? "")) fail(r, "seção pedida ausente");
      continue;
    }
    if (r.type === "SECTION_ORDER") {
      const order = graph.requestedOrder ?? [];
      const pos = order.map((k) => ({ k, at: text.indexOf(normalizeForMatch(k)) })).filter((x) => x.at >= 0);
      const sorted = [...pos].sort((a, b) => a.at - b.at).map((x) => x.k);
      if (pos.length >= 3 && sorted.join(">") !== pos.map((x) => x.k).join(">")) fail(r, sorted.join(" > "));
      continue;
    }
    if (r.type === "COLOR" || r.type === "FONT") {
      if (!lower.includes(r.value.toLowerCase())) fail(r, "não aplicado no CSS final");
      continue;
    }
    if (r.type === "PHONE") {
      const d = r.value.replace(/\D+/g, "").replace(/^55/, "");
      if (d.length > 6 && !lower.replace(/\D+/g, "").includes(d)) fail(r, "contato ausente");
      continue;
    }
    const needle = normalizeForMatch(r.value);
    if (!needle) continue;
    if (text.includes(needle)) continue;
    const tokens = needle.split(" ").filter((w) => w.length > 3);
    if (tokens.length >= 5 && tokens.filter((w) => text.includes(w)).length / tokens.length >= 0.8) continue;
    fail(r, "ausente no site gerado");
  }

  const byCategory: Record<string, number> = {};
  for (const v of violations) byCategory[v.category] = (byCategory[v.category] ?? 0) + 1;
  return { ok: !violations.some((v) => v.severity === "FAIL"), constraintViolations: violations, byCategory };
}

/** Bloco de autoridade para o gerador: prompt integral + valores + ordem + proibições. */
export function graphDirective(graph: RequirementGraph): string {
  const g = graph;
  const byType = (t: RequirementType) => g.requirements.filter((r) => r.type === t).map((r) => r.value);
  const list = (label: string, values: string[]) => (values.length ? `- ${label}: ${values.join(" | ")}\n` : "");

  return `## CLIENT INSTRUCTIONS — HIGHEST PRIORITY (AUTORIDADE MÁXIMA)

As instruções explícitas do cliente são LEI. Nunca substitua, remova, reinterprete,
reordene, encurte ou sobrescreva um requisito explícito — salvo impossibilidade
técnica real. Nunca invente conteúdo quando o cliente forneceu conteúdo. Nunca
remova conteúdo do cliente por preferência interna de design, UX, estética, nicho,
tamanho, quantidade ou template. Em conflito, o cliente sempre vence.

### PEDIDO ORIGINAL DO CLIENTE (INTEGRAL — NÃO RESUMIDO)
<<<RAW_USER_PROMPT
${g.rawUserPrompt}
RAW_USER_PROMPT>>>

### REQUISITOS EXPLÍCITOS (VALORES COMPLETOS)
${list("Marca", byType("BRAND"))}${list("Serviços/itens", byType("SERVICE"))}${list("Produtos", byType("PRODUCT"))}${list("Preços (intocáveis)", byType("PRICE"))}${list("Copy literal", byType("COPY"))}${list("CTA literal", byType("CTA"))}${list("Cores", byType("COLOR"))}${list("Fontes", byType("FONT"))}${list("Telefones/WhatsApp", byType("PHONE"))}${list("E-mails", byType("EMAIL"))}${list("Endereços", byType("ADDRESS"))}${list("Horários", byType("HOURS"))}${list("Depoimentos informados", byType("TESTIMONIAL"))}${list("Objetivo", byType("GOAL"))}
### ESTRUTURA
- Seções obrigatórias (pedido explícito): ${g.requestedSections.join(", ") || "nenhuma"}
- Seções PROIBIDAS (o cliente recusou): ${g.prohibitions.join(", ") || "nenhuma"}
- Ordem exigida pelo cliente: ${g.requestedOrder ? g.requestedOrder.join(" → ") + " (obrigatória, não reorganize)" : "não especificada — use a melhor jornada"}

### FRASES DO CLIENTE AINDA NÃO ESTRUTURADAS (PRESERVE O SENTIDO)
${g.unclassified.slice(0, 40).map((s) => `- ${s}`).join("\n") || "- nenhuma"}`;
}
