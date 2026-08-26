/**
 * NEXORA V41 — utilidades e regras compartilhadas de fidelidade.
 * Criatividade é livre na forma; fatos são restritos pela fonte.
 */

export const stripHtml = (html: string): string =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

export const norm = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Textos escondidos (display:none, hidden, aria-hidden, off-screen). */
export function hiddenTextBlocks(html: string): string[] {
  const out: string[] = [];
  const re = /<([a-z0-9]+)\b([^>]*(?:display\s*:\s*none|visibility\s*:\s*hidden|(?:\shidden(?:=|\s|>))|aria-hidden\s*=\s*"true"|class="[^"]*\b(?:sr-only|visually-hidden)\b)[^>]*)>([\s\S]*?)<\/\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const text = stripHtml(m[3] ?? "");
    if (text.length > 12) out.push(text);
  }
  return out;
}

export function countSections(html: string): number {
  return (html.match(/<section\b/gi) ?? []).length;
}

/** Padrões de FATO COMERCIAL que exigem fundamento na fonte. */
export const FACT_PATTERNS: Array<{ key: string; re: RegExp; label: string }> = [
  { key: "customers", re: /(?:\+\s*)?\b\d{1,3}(?:[.,]\d{3})+\s*(?:clientes|pacientes|alunos|usu[áa]rios|empresas|pessoas)/gi, label: "número de clientes" },
  { key: "customers", re: /\b(?:mais de|acima de|over)\s+\d[\d.,]*\s*(?:mil\s*)?(?:clientes|pacientes|alunos|usu[áa]rios|empresas|pessoas|homens|mulheres)/gi, label: "número de clientes" },
  { key: "experience", re: /\b(?:h[áa]|com)\s+\+?\d{1,3}\s+anos\s+(?:de\s+|no\s+|na\s+)?(?:mercado|experi[êe]ncia|atua[çc][ãa]o|hist[óo]ria|[áa]rea|ramo|setor)/gi, label: "anos de experiência" },
  { key: "experience", re: /\b\d{1,3}\+?\s*anos\s+(?:de\s+|no\s+)?(?:mercado|experi[êe]ncia)/gi, label: "anos de experiência" },
  { key: "revenue", re: /\b(?:faturamento|receita)\s+de\s+r\$\s?\d/gi, label: "faturamento" },
  { key: "reviews", re: /\b\d(?:[.,]\d)?\s*(?:\/\s*5|estrelas|de\s*5)\b/gi, label: "avaliação/nota" },
  { key: "reviews", re: /\b\d{2,}\s*(?:avalia[çc][õo]es|reviews)\b/gi, label: "avaliações" },
  { key: "awards", re: /\b(?:pr[êe]mio|premiad[oa]|melhor\s+d[oa]\s+(?:ano|cidade|estado)|top\s*\d+\s+d[oa])\b/gi, label: "prêmio" },
  { key: "certifications", re: /\b(?:certificad[oa]\s+(?:iso|pela|por)|iso\s*\d{4,})\b/gi, label: "certificação" },
  { key: "units", re: /\b\d{1,3}\s+(?:unidades|filiais|lojas)\b/gi, label: "quantidade de unidades" },
  { key: "team", re: /\b\d{1,4}\s+(?:profissionais|especialistas|colaboradores|m[ée]dicos|barbeiros|dentistas)\b/gi, label: "quantidade de profissionais" },
  { key: "stats", re: /\b\d{1,3}(?:[.,]\d+)?\s*%\s*(?:de\s+)?(?:satisfa[çc][ãa]o|aprova[çc][ãa]o|sucesso|resultado|crescimento|retorno)/gi, label: "estatística" },
  { key: "results", re: /\b(?:aumento|crescimento|redu[çc][ãa]o)\s+de\s+\d{1,3}\s*%/gi, label: "resultado numérico" },
  { key: "guarantee", re: /\bgarantia\s+de\s+\d{1,3}\s*(?:dias|meses|anos)\b/gi, label: "garantia" },
  { key: "partners", re: /\b(?:parceir[oa]s?\s+oficiais?|marcas?\s+atendidas?)\b/gi, label: "parceiros/marcas" },
];

export const PRICE_RE = /r\$\s?\d{1,3}(?:[.\s]\d{3})*(?:,\d{2})?|\b\d{1,4},\d{2}\s*reais\b/gi;
export const ADDRESS_RE =
  /\b(?:rua|avenida|av\.|alameda|travessa|rodovia|estrada|pra[çc]a)\s+[a-zà-ú0-9][^<,.;]{2,60}?,\s*(?:n[ºo°]?\s*)?\d{1,5}\b/gi;
export const CEP_RE = /\b\d{5}-\d{3}\b/g;
export const PHONE_RE = /\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}\b/g;
export const PROMO_RE = /\b(?:\d{1,3}\s*%\s*(?:de\s*)?(?:desconto|off)|promo[çc][ãa]o\s+(?:rel[âa]mpago|de)|leve\s+\d\s+pague\s+\d)\b/gi;

/** Blocos que dependem de dado real (componente ≠ conteúdo). */
export const DATA_DEPENDENT_SECTIONS: Array<{ section: string; re: RegExp; needs: string }> = [
  { section: "testimonials", re: /(depoiment|o que (?:os )?(?:nossos )?clientes dizem|testimonial)/i, needs: "testimonials" },
  { section: "reviews", re: /(avalia[çc][õo]es|nota m[ée]dia|reviews)/i, needs: "reviews" },
  { section: "pricing", re: /(pre[çc]os|planos e pre[çc]os|tabela de pre[çc]os|pricing)/i, needs: "pricing" },
  { section: "team", re: /(nossa equipe|nosso time|quem faz|team)/i, needs: "team" },
  { section: "awards", re: /(pr[êe]mios|reconhecimentos|awards)/i, needs: "awards" },
  { section: "stats", re: /(nossos n[úu]meros|em n[úu]meros|resultados em n[úu]meros)/i, needs: "stats" },
  { section: "cases", re: /(cases|estudos de caso|casos de sucesso)/i, needs: "cases" },
  { section: "logos", re: /(clientes que confiam|marcas que|parceiros)/i, needs: "clients" },
  { section: "certificates", re: /(certifica[çc][õo]es|selos)/i, needs: "certifications" },
  { section: "results", re: /(resultados alcan[çc]ados|nossos resultados)/i, needs: "results" },
];

/** CTAs por objetivo de conversão. */
export const GOAL_CTA: Record<string, { good: RegExp; bad: RegExp }> = {
  booking: { good: /(agend|reserv|marcar hor[áa]rio|escolher servi[çc]o)/i, bad: /(comprar agora|assinar plano|adicionar ao carrinho)/i },
  reserva: { good: /(reserv|agend)/i, bad: /(comprar agora|assinar plano)/i },
  product_sale: { good: /(comprar|adicionar ao carrinho|ver produto|garantir)/i, bad: /(agendar hor[áa]rio)/i },
  sell: { good: /(comprar|garantir|assinar|ver produto)/i, bad: /(agendar hor[áa]rio)/i },
  lead_generation: { good: /(or[çc]amento|fale conosco|falar com|contato|receber|quero saber)/i, bad: /(comprar agora|adicionar ao carrinho)/i },
  leads: { good: /(or[çc]amento|fale conosco|falar com|contato|receber|quero saber)/i, bad: /(comprar agora|adicionar ao carrinho)/i },
  contact: { good: /(contato|fale|whatsapp|enviar mensagem)/i, bad: /(comprar agora|assinar)/i },
  showcase: { good: /(conhe[çc]a|ver|explorar|portf[óo]lio)/i, bad: /(comprar agora|assinar)/i },
  catalog: { good: /(cat[áa]logo|ver produtos|card[áa]pio)/i, bad: /(assinar)/i },
};

/** Seções de enchimento — só são problema quando não há fundamento. */
export const FILLER_SECTIONS: Array<{ code: string; re: RegExp; needs: "differentials" | "results" | "stats" | "clients" | "faq" }> = [
  { code: "why_us_without_differentials", re: /(por que (?:nos )?escolher|por que a gente|why choose)/i, needs: "differentials" },
  { code: "results_without_results", re: /(nossos resultados|resultados alcan[çc]ados)/i, needs: "results" },
  { code: "numbers_without_numbers", re: /(nossos n[úu]meros|em n[úu]meros)/i, needs: "stats" },
  { code: "clients_without_clients", re: /(clientes satisfeitos|clientes felizes)/i, needs: "clients" },
];

export function extractCtaTexts(html: string): string[] {
  const out: string[] = [];
  const re = /<(?:a|button)\b[^>]*>([\s\S]{0,140}?)<\/(?:a|button)>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const t = stripHtml(m[1] ?? "");
    if (t && t.length <= 60) out.push(t);
  }
  return out;
}

export function extractMetadata(html: string): { title: string; description: string; og: string[]; alts: string[]; headings: string[] } {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() ?? "";
  const description = /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i.exec(html)?.[1] ?? "";
  const og = [...html.matchAll(/<meta[^>]+property=["']og:[^"']+["'][^>]+content=["']([^"']*)["']/gi)].map((m) => m[1] ?? "");
  const alts = [...html.matchAll(/<img[^>]+alt=["']([^"']*)["']/gi)].map((m) => m[1] ?? "");
  const headings = [...html.matchAll(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi)].map((m) => stripHtml(m[1] ?? ""));
  return { title, description, og, alts, headings };
}
