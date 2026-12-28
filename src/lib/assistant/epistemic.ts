/**
 * Crítico Epistêmico — motor puro (sem IA externa, sem rede) que:
 * 1. interpreta o objetivo real da pergunta (remove "enchimento" sem perder o assunto);
 * 2. filtra fontes por confiança (descarta redes sociais/fóruns);
 * 3. triangula: só aceita afirmação apoiada por domínios independentes ou fonte oficial;
 * 4. detecta contradições numéricas e corrige pelo consenso ponderado das fontes;
 * 5. rejeita afirmações implausíveis (percentual > 100%, idade impossível, data futura narrada no passado).
 * Nunca inventa: sem consenso suficiente, o veredito é "insufficient".
 */

export type Tier = 1 | 2 | 3 | 4 | 5;
export type EvidenceHit = { title: string; url: string; snippet: string; domain: string; tier: Tier };

export const TIER_WEIGHT: Record<Tier, number> = { 1: 5, 2: 4, 3: 3, 4: 1, 5: 0 };

const STOP = new Set(
  "a o as os um uma uns umas de do da dos das em no na nos nas por para pra com sem sobre que qual quais quem como quando onde porque pq e ou se ao aos à às é ser foi são está estao era isso esse essa este esta me mim meu minha voce você eu nos nós the of and to in is for on what who how why".split(" "),
);

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function tokens(s: string): string[] {
  return norm(s)
    .replace(/[^a-z0-9%\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP.has(t));
}

// ------------------------------------------------------------ interpretação

const FILLERS = [
  /^(oi|ola|olá|bom dia|boa tarde|boa noite)[,!.\s]+/i,
  /^(por favor|pfv|pf)[,\s]+/i,
  /^(eu )?(quero|queria|gostaria de|preciso|desejo) (entender|saber|aprender|conhecer)( melhor| a fundo| mais)?( sobre| como| o que| qual| quem| se)?\s+/i,
  /^(me )?(explique|explica|explicar|fale|fala|diga|diz|conte|conta|mostre|mostra)( para mim| pra mim)?( melhor| a fundo| mais)?( sobre| como| o que| qual| quem| se)?\s+/i,
  /^(você|voce|vc) (sabe|pode|consegue) (me )?(dizer|explicar|falar)?\s*(sobre|como|o que|qual|quem|se)?\s*/i,
  /^(pesquise|pesquisa|busque|busca|procure|procura|verifique|confira)( para mim| pra mim)?( sobre| se| qual| o que)?\s+/i,
  /^(o que (e|é|são|sao)|quem (e|é|foi|são)|qual (e|é|foi)|quais (são|sao)|defina|definição de|significado de)\s+/i,
];

export type QueryIntent = {
  topic: string;
  kind: "definicao" | "numero" | "data" | "pessoa" | "comparacao" | "como" | "atual" | "geral";
  queries: string[];
  wantsCurrent: boolean;
};

/** Extrai o assunto real preservando qualificadores (não corta "dinâmica da taxa Selic no Brasil"). */
export function interpretQuery(message: string): QueryIntent {
  const raw = message.replace(/\s+/g, " ").trim();
  let topic = raw;
  for (let i = 0; i < 4; i++) {
    const before = topic;
    for (const f of FILLERS) topic = topic.replace(f, "");
    if (topic === before) break;
  }
  topic = topic.replace(/^(a|o|as|os)\s+/i, "").replace(/[?!.]+$/, "").trim() || raw.replace(/[?!.]+$/, "");
  const n = norm(raw);
  const wantsCurrent = /\b(hoje|nesse momento|neste momento|ao vivo|tempo real|quantos gols|placar|atual|atualmente|agora|ultim[oa]s?|recente|neste ano|esse ano|20[2-3]\d)\b/.test(n);
  const kind: QueryIntent["kind"] = /\b(vs|versus|diferenca|comparar|melhor que|ou)\b/.test(n) && /\b(entre|vs|versus|diferenca|comparar)\b/.test(n)
    ? "comparacao"
    : /\b(quanto|quantos|quantas|valor|taxa|preco|percentual|populacao|numero de)\b/.test(n)
      ? "numero"
      : /\b(quando|que ano|em que data|data de)\b/.test(n)
        ? "data"
        : /^\s*quem\b/.test(n)
          ? "pessoa"
          : /^\s*(como|de que forma)\b/.test(n)
            ? "como"
            : /\b(o que e|o que sao|defina|significado|conceito)\b/.test(n)
              ? "definicao"
              : wantsCurrent
                ? "atual"
                : "geral";
  const year = new Date().getUTCFullYear();
  const queries = [topic];
  if (kind === "numero" || wantsCurrent) queries.push(`${topic} ${year} dados oficiais`);
  else if (kind === "definicao") queries.push(`${topic} definição conceito`);
  else queries.push(`${topic} fonte oficial`);
  return { topic, kind, queries: Array.from(new Set(queries.map((q) => q.trim()).filter(Boolean))), wantsCurrent };
}

// ------------------------------------------------------------ plausibilidade

/** Retorna o motivo se a frase for fisicamente/logicamente implausível. */
export function implausibility(sentence: string, now = new Date()): string | null {
  const s = norm(sentence);
  for (const m of s.matchAll(/(-?\d+(?:[.,]\d+)?)\s*%/g)) {
    const v = Number(m[1]!.replace(",", "."));
    if (v > 100 && !/\b(aumento|alta|crescimento|subiu|cresceu|variacao|valoriz|inflacao)\b/.test(s)) return "percentual acima de 100%";
  }
  const age = s.match(/\b(\d{3,})\s+anos de idade\b/);
  if (age && Number(age[1]) > 125) return "idade humana impossível";
  const y = now.getUTCFullYear();
  for (const m of s.matchAll(/\b(?:em|no ano de)\s+(\d{4})\b/g)) {
    const yr = Number(m[1]);
    if (yr > y + 1 && /\b(foi|aconteceu|ocorreu|nasceu|morreu|venceu|fundad[oa])\b/.test(s)) return "evento passado com data futura";
  }
  if (/\b(mais de|cerca de)\s+\d+(?:[.,]\d+)?\s+bilh(?:oes|ao) de habitantes\b/.test(s)) {
    const v = Number((s.match(/(\d+(?:[.,]\d+)?)\s+bilh/)?.[1] ?? "0").replace(",", "."));
    if (v > 12) return "população acima do total mundial";
  }
  return null;
}

// ------------------------------------------------------------ triangulação

export type Claim = {
  text: string;
  domains: string[];
  weight: number;
  bestTier: Tier;
  confidence: "alta" | "media" | "baixa";
};

export type Conflict = { key: string; values: { value: string; weight: number; domains: string[] }[]; resolved: string | null };

export type EpistemicVerdict = {
  status: "confirmed" | "single_source" | "contested" | "insufficient";
  claims: Claim[];
  conflicts: Conflict[];
  rejected: { text: string; reason: string; domain: string }[];
  sources: { domain: string; url: string; tier: Tier }[];
};

function sentencesOf(snippet: string): string[] {
  return snippet
    .replace(/\s*\.\.\.\s*/g, ". ")
    .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 30 && s.length <= 400);
}

function overlap(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  return inter / Math.min(a.size, b.size);
}

/** Chave numérica: palavra significativa anterior ao número + unidade. */
function numericFacts(sentence: string): { key: string; value: string }[] {
  const out: { key: string; value: string }[] = [];
  const s = norm(sentence);
  const re = /([a-z]{4,})(?:\s+(?:de|do|da|em|e|foi|esta|ficou|atual|atualmente|para)){0,3}\s+(?:r\$\s*)?(\d+(?:[.,]\d+)*)\s*(%|anos|milhoes|bilhoes|mil|km|kg|metros)?/g;
  for (const m of s.matchAll(re)) {
    const word = m[1]!;
    if (STOP.has(word) || /^(ano|anos|mais|cerca|menos)$/.test(word)) continue;
    const num = m[2]!;
    if (/^(19|20)\d{2}$/.test(num) && !m[3]) continue; // anos são contexto, não medida
    out.push({ key: `${word}|${m[3] ?? ""}`, value: num.replace(/\.(?=\d{3}\b)/g, "").replace(",", ".") });
  }
  return out;
}

/** Avalia as evidências e devolve apenas o que pode ser afirmado com segurança. */
export function evaluateEvidence(topic: string, hits: EvidenceHit[], now = new Date()): EpistemicVerdict {
  const trusted = hits.filter((h) => h.tier <= 4);
  const topicToks = new Set(tokens(topic));
  const rejected: EpistemicVerdict["rejected"] = [];
  type Cand = { text: string; toks: Set<string>; domain: string; tier: Tier };
  const cands: Cand[] = [];
  for (const h of trusted) {
    for (const text of sentencesOf(`${h.snippet}`)) {
      const toks = new Set(tokens(text));
      const relevant = topicToks.size === 0 || [...topicToks].some((t) => toks.has(t));
      if (!relevant) continue;
      const why = implausibility(text, now);
      if (why) { rejected.push({ text, reason: why, domain: h.domain }); continue; }
      cands.push({ text, toks, domain: h.domain, tier: h.tier });
    }
  }
  for (const h of hits.filter((x) => x.tier === 5)) rejected.push({ text: h.title, reason: "fonte não confiável (rede social/fórum)", domain: h.domain });

  // Contradições numéricas entre domínios independentes
  const byKey = new Map<string, Map<string, { weight: number; domains: Set<string> }>>();
  for (const c of cands) {
    for (const f of numericFacts(c.text)) {
      const vals = byKey.get(f.key) ?? new Map();
      const v = vals.get(f.value) ?? { weight: 0, domains: new Set<string>() };
      if (!v.domains.has(c.domain)) { v.domains.add(c.domain); v.weight += TIER_WEIGHT[c.tier]; }
      vals.set(f.value, v);
      byKey.set(f.key, vals);
    }
  }
  const conflicts: Conflict[] = [];
  const losing = new Set<string>(); // "key=value" derrotados
  for (const [key, vals] of byKey) {
    if (vals.size < 2) continue;
    const ranked = [...vals.entries()].map(([value, v]) => ({ value, weight: v.weight, domains: [...v.domains] })).sort((a, b) => b.weight - a.weight);
    const top = ranked[0]!;
    const second = ranked[1]!;
    const resolved = top.weight >= second.weight * 1.5 && top.weight >= 4 ? top.value : null;
    conflicts.push({ key, values: ranked, resolved });
    for (const r of ranked) if (r.value !== resolved) losing.add(`${key}=${r.value}`);
  }

  // Agrupa frases equivalentes e mede apoio independente
  const claims: Claim[] = [];
  const used = new Set<number>();
  cands.forEach((c, i) => {
    if (numericFacts(c.text).some((f) => losing.has(`${f.key}=${f.value}`))) {
      used.add(i);
      rejected.push({ text: c.text, reason: "valor divergente do consenso das fontes", domain: c.domain });
    }
  });
  for (let i = 0; i < cands.length; i++) {
    if (used.has(i)) continue;
    const base = cands[i]!;
    const domains = new Map<string, Tier>([[base.domain, base.tier]]);
    for (let j = i + 1; j < cands.length; j++) {
      const o = cands[j]!;
      if (o.domain === base.domain || used.has(j)) continue;
      if (overlap(base.toks, o.toks) >= 0.45) { used.add(j); if (!domains.has(o.domain)) domains.set(o.domain, o.tier); }
    }
    const weight = [...domains.values()].reduce((s, t) => s + TIER_WEIGHT[t], 0);
    const bestTier = Math.min(...domains.values()) as Tier;
    const confidence: Claim["confidence"] = (domains.size >= 2 && weight >= 4) || bestTier <= 2 ? "alta" : weight >= 3 ? "media" : "baixa";
    claims.push({ text: base.text, domains: [...domains.keys()], weight, bestTier, confidence });
  }
  claims.sort((a, b) => b.weight - a.weight || a.bestTier - b.bestTier);

  const strong = claims.filter((c) => c.confidence !== "baixa");
  const unresolved = conflicts.some((c) => c.resolved === null);
  const status: EpistemicVerdict["status"] = !strong.length
    ? "insufficient"
    : unresolved
      ? "contested"
      : strong.some((c) => c.confidence === "alta")
        ? "confirmed"
        : "single_source";
  const sources = trusted.map((h) => ({ domain: h.domain, url: h.url, tier: h.tier }));
  return { status, claims: strong.slice(0, 5), conflicts, rejected, sources };
}

/** Texto final ao usuário: só afirma o que passou no crítico. */
export function renderVerdict(v: EpistemicVerdict): string {
  if (v.status === "insufficient") {
    return "Verifiquei fontes confiáveis, mas não encontrei confirmação suficiente para afirmar isso com segurança.";
  }
  const lines = v.claims.slice(0, 3).map((c) => `- ${c.text}`);
  const notes: string[] = [];
  if (v.status === "contested") notes.push("As fontes divergem em alguns números; mostrei apenas o que é consistente entre elas.");
  if (v.status === "single_source") notes.push("Confirmado por uma única fonte confiável.");
  const fixed = v.conflicts.filter((c) => c.resolved);
  if (fixed.length) notes.push("Valores divergentes encontrados em algumas páginas foram descartados pelo consenso das fontes oficiais.");
  return [lines.join("\n"), ...notes].filter(Boolean).join("\n\n");
}
