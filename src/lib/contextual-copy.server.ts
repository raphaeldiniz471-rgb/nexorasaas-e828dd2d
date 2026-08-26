/**
 * NEXORA — CONTEXTUAL COPY ENGINE (substitui bancos de frases por nicho).
 *
 * Antes: nicho → VOCAB fixo → página. Dois projetos do mesmo nicho recebiam
 * praticamente a mesma copy. Agora a copy nasce dos SINAIS REAIS do projeto
 * (prompt, oferta, público, objetivo, diferenciais, marca) recombinados por
 * uma gramática composicional determinística com seed do próprio projeto.
 *
 * Invariantes:
 *  - nada de métrica inventada (nº de clientes, %, notas, prêmios);
 *  - nada de depoimento apresentado como real;
 *  - se o dado não veio do usuário, a frase é escrita sem afirmar o dado;
 *  - dois prompts diferentes → copy diferente, inclusive no mesmo nicho.
 */

export type CopySignals = {
  brand: string;
  /** Prompt/briefing bruto do usuário — fonte de verdade. */
  prompt: string;
  niche?: string;
  seed?: string;
};

export type SiteCopy = {
  eyebrow: string;
  headline: string;
  lead: string;
  intro: string;
  story: string;
  services: Array<{ h: string; p: string }>;
  benefits: Array<{ h: string; p: string }>;
  process: Array<{ h: string; p: string }>;
  faq: Array<{ q: string; a: string }>;
  ctaTitle: string;
  ctaLead: string;
  ctaLabel: string;
  secondaryCtaLabel: string;
  /** Provas verificáveis extraídas do prompt (nunca inventadas). */
  providedProof: string[];
  /** true quando o usuário não forneceu prova social real. */
  proofIsMissing: boolean;
};

const STOP = new Set(
  ("de da do das dos e ou para por com sem que um uma uns umas em no na nos nas ao aos as os the of and to a an " +
    "site website pagina landing quero preciso fazer criar gerar construir monte crie faca sobre meu minha nosso nossa " +
    "seja ser tem ter deve pode muito bem melhor otimo bom novo nova")
    .split(/\s+/)
    .filter(Boolean),
);

function norm(s: string): string {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pick<T>(arr: readonly T[], seed: string): T {
  return arr[hash(seed) % arr.length]!;
}

function cap(s: string): string {
  const t = String(s ?? "").trim();
  return t ? t[0]!.toUpperCase() + t.slice(1) : t;
}

function clean(s: string): string {
  return String(s ?? "").replace(/\s+/g, " ").replace(/[.;,\s]+$/, "").trim();
}

/** Frases significativas do prompt (linhas de briefing, itens de lista, orações). */
function phrases(prompt: string): string[] {
  return String(prompt ?? "")
    .split(/[\n•\-–—;.!?]+/)
    .map((l) => clean(l.replace(/^\s*\d+[).]\s*/, "").replace(/^[A-Za-zÀ-ÿ ]{2,24}:\s*/, "")))
    .filter((l) => l.length >= 12 && l.split(" ").length >= 3)
    .slice(0, 40);
}

function keywords(prompt: string, limit = 14): string[] {
  const freq = new Map<string, { w: string; n: number }>();
  for (const raw of String(prompt ?? "").split(/[^A-Za-zÀ-ÿ0-9]+/)) {
    const w = clean(raw);
    if (w.length < 4) continue;
    const k = norm(w);
    if (STOP.has(k)) continue;
    const cur = freq.get(k);
    if (cur) cur.n++;
    else freq.set(k, { w: w.toLowerCase(), n: 1 });
  }
  return [...freq.values()].sort((a, b) => b.n - a.n).slice(0, limit).map((x) => x.w);
}

/** Extrai um valor de briefing por rótulo, sem inventar. */
function field(prompt: string, labels: RegExp): string {
  const m = String(prompt ?? "").match(new RegExp(`^[^\\n]*?(?:${labels.source})[^\\n]*?[:\\-–]\\s*(.+)$`, "im"));
  return m ? clean(m[1]!) : "";
}

export type ProjectSignals = {
  offer: string;
  audience: string;
  goal: string;
  differentials: string[];
  services: string[];
  keywords: string[];
  tone: string;
  proof: string[];
  price: string;
  location: string;
  contact: string;
};

/** Lê o prompt como fonte de verdade e devolve apenas o que ele realmente contém. */
export function readProjectSignals(prompt: string): ProjectSignals {
  const p = String(prompt ?? "");
  const lines = phrases(p);
  const offer = field(p, /oferta|produto|servi[çc]o principal|o que vend|mainOffer|proposta/) || lines[0] || "";
  const audience = field(p, /p[úu]blico|audi[êe]ncia|clientes?|persona|para quem/) || "";
  const goal = field(p, /objetivo|meta|goal|finalidade/) || "";
  const tone = field(p, /tom|estilo|linguagem|personalidade/) || "";
  const price = field(p, /pre[çc]o|valor|plano|investimento|mensalidade/) || "";
  const location = field(p, /endere[çc]o|localiza|cidade|bairro|unidade/) || "";
  const contact = field(p, /contato|whatsapp|telefone|e-?mail|instagram/) || "";
  const differentials = (field(p, /diferenciais?|vantagens?|por que|destaques?/) || "")
    .split(/[,/|]/)
    .map(clean)
    .filter((x) => x.length > 3)
    .slice(0, 6);
  const services = (field(p, /servi[çc]os|itens|card[áa]pio|cat[áa]logo|funcionalidades?|recursos?/) || "")
    .split(/[,/|]/)
    .map(clean)
    .filter((x) => x.length > 2)
    .slice(0, 8);
  const proof = lines.filter((l) => /\b\d{1,4}\s*(anos de (mercado|experi[êe]ncia|atua)|clientes atendidos|projetos entregues|unidades|avalia[çc][õo]es)/i.test(l)).slice(0, 4);

  return {
    offer,
    audience,
    goal,
    differentials,
    services,
    keywords: keywords(p),
    tone,
    proof,
    price,
    location,
    contact,
  };
}

/* ── Gramática composicional ──────────────────────────────────────────────
 * Não são frases prontas: são MOLDES que só ganham sentido quando preenchidos
 * com os sinais reais do projeto. A combinação molde × sinal × seed produz
 * cardinalidade alta o suficiente para não repetir entre projetos.
 */

const EYEBROW_SHAPES = [
  (s: ProjectSignals, b: string) => (s.audience ? `Para ${s.audience}` : b),
  (s: ProjectSignals, b: string) => (s.offer ? clean(s.offer).slice(0, 42) : b),
  (s: ProjectSignals, b: string) => (s.keywords[0] ? `${cap(s.keywords[0])} com método` : b),
  (_s: ProjectSignals, b: string) => b,
];

const HEADLINE_SHAPES = [
  (s: ProjectSignals, b: string) => (s.offer ? cap(s.offer) : `${b}`),
  (s: ProjectSignals, b: string) => (s.goal ? cap(s.goal) : s.offer ? cap(s.offer) : b),
  (s: ProjectSignals, b: string) =>
    s.offer && s.audience ? `${cap(s.offer)} — feito para ${s.audience}` : s.offer ? cap(s.offer) : b,
  (s: ProjectSignals, b: string) =>
    s.keywords.length >= 2 ? `${b}: ${s.keywords.slice(0, 3).join(", ")}` : b,
];

const LEAD_SHAPES = [
  (s: ProjectSignals) => (s.goal ? `${cap(s.goal)}.` : ""),
  (s: ProjectSignals) => (s.differentials.length ? `${s.differentials.map(cap).join(". ")}.` : ""),
  (s: ProjectSignals) => (s.audience && s.offer ? `${cap(s.offer)} para ${s.audience}.` : ""),
  (s: ProjectSignals) => (s.services.length ? `${s.services.map(cap).join(" · ")}.` : ""),
];

const CTA_SHAPES: Array<(s: ProjectSignals) => string> = [
  (s) => (s.contact ? "Falar agora" : ""),
  (s) => (/agend|hor[áa]rio|reserva|consulta/i.test(s.offer + s.goal) ? "Agendar" : ""),
  (s) => (/compra|loja|produto|pedido/i.test(s.offer + s.goal) ? "Ver e comprar" : ""),
  (s) => (/plano|assinatura|saas|teste/i.test(s.offer + s.goal) ? "Começar teste" : ""),
  (s) => (/or[çc]amento|proposta|projeto/i.test(s.offer + s.goal) ? "Pedir orçamento" : ""),
  (s) => (s.offer ? `Quero ${clean(s.offer).split(" ").slice(0, 3).join(" ").toLowerCase()}` : ""),
];

/**
 * Gera a copy do site a partir dos sinais reais do projeto.
 * Sem banco de frases por nicho, sem métrica inventada.
 */
export function deriveSiteCopy(input: CopySignals): SiteCopy {
  const brand = clean(input.brand) || "Nossa marca";
  const s = readProjectSignals(input.prompt);
  const seed = input.seed || `${brand}:${input.prompt.slice(0, 200)}`;
  const list = phrases(input.prompt);

  const eyebrow = clean(pick(EYEBROW_SHAPES, `${seed}:eyebrow`)(s, brand)).slice(0, 48);
  const headline = clean(pick(HEADLINE_SHAPES, `${seed}:headline`)(s, brand));
  const leadCandidates = LEAD_SHAPES.map((f) => clean(f(s))).filter(Boolean);
  const lead =
    leadCandidates.length ? pick(leadCandidates, `${seed}:lead`) : `${brand} — conheça o trabalho nesta página.`;

  const intro =
    list.find((l) => l !== headline && l.length > 30) ??
    (s.offer ? `${cap(s.offer)}.` : `Esta página apresenta ${brand} com base nas informações fornecidas pelo projeto.`);

  const story =
    list.find((l) => /nasce|come[çc]|hist[óo]ri|fundad|desde|origem|acredit|propósit|proposit/i.test(l)) ??
    (s.goal ? `O objetivo desta operação: ${clean(s.goal)}.` : "");

  const sourceItems = (s.services.length ? s.services : s.differentials.length ? s.differentials : s.keywords.slice(0, 4)).slice(0, 6);
  const detailFor = (item: string, i: number): string => {
    const related = list.find((l) => norm(l).includes(norm(item)) && clean(l) !== clean(item));
    if (related) return clean(related);
    if (s.audience) return `${cap(item)} conforme o contexto de ${s.audience}.`;
    return `${cap(item)} — detalhe informado no briefing deste projeto.`;
  };
  const services = sourceItems.map((it, i) => ({ h: cap(it), p: detailFor(it, i) }));

  const benefits = (s.differentials.length ? s.differentials : list.slice(1, 4))
    .slice(0, 4)
    .map((d) => ({ h: cap(clean(d).split(" ").slice(0, 5).join(" ")), p: cap(clean(d)) }));

  const processSource = list.filter((l) => /^\s*(primeiro|depois|em seguida|por fim|etapa|passo|\d)/i.test(l)).slice(0, 4);
  const process = processSource.map((l, i) => ({ h: `${i + 1}. ${cap(clean(l).split(" ").slice(0, 4).join(" "))}`, p: cap(clean(l)) }));

  // FAQ estritamente derivado do que o usuário informou. Sem dado, sem pergunta.
  const faq: Array<{ q: string; a: string }> = [];
  if (s.price) faq.push({ q: "Como funcionam os valores?", a: cap(s.price) });
  if (s.location) faq.push({ q: "Onde vocês atendem?", a: cap(s.location) });
  if (s.contact) faq.push({ q: "Como entro em contato?", a: cap(s.contact) });
  if (s.services.length) faq.push({ q: `O que está incluído?`, a: s.services.map(cap).join(", ") + "." });
  if (s.audience) faq.push({ q: "Para quem é indicado?", a: cap(s.audience) });

  const ctaLabelCandidates = CTA_SHAPES.map((f) => clean(f(s))).filter(Boolean);
  const ctaLabel = ctaLabelCandidates.length ? pick(ctaLabelCandidates, `${seed}:cta`) : "Entrar em contato";
  const secondaryPool = [
    services.length ? `Ver ${services[0]!.h.toLowerCase()}` : "",
    story ? "Conhecer a marca" : "",
    s.price ? "Ver valores" : "",
    "Saber mais",
  ].filter(Boolean);
  const secondaryCtaLabel = pick(secondaryPool, `${seed}:cta2`)!;

  const ctaTitle = s.goal
    ? cap(s.goal)
    : s.offer
      ? `${cap(s.offer)} — próximo passo`
      : `Fale com ${brand}`;
  const ctaLead = s.contact ? cap(s.contact) : lead;

  return {
    eyebrow,
    headline,
    lead,
    intro,
    story,
    services,
    benefits,
    process,
    faq,
    ctaTitle,
    ctaLead,
    ctaLabel,
    secondaryCtaLabel,
    providedProof: s.proof,
    proofIsMissing: s.proof.length === 0,
  };
}
