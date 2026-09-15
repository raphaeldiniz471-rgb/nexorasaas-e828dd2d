/**
 * NEXORA — DETECTOR DE FATO INVENTADO (o contrário da checagem de presença).
 *
 * `auditFactIntegrity` responde "o fato informado chegou ao site?".
 * Este módulo responde a pergunta que faltava: "o site AFIRMOU algo que o
 * cliente nunca informou?".
 *
 * Classifica o texto publicado em quatro camadas:
 *   FORNECIDO   — está no pedido/contrato (permitido)
 *   DERIVADO    — reformulação segura de algo fornecido (permitido)
 *   GENÉRICO    — copy sem afirmação factual (permitido)
 *   INVENTADO   — afirmação verificável sem origem (proibido, bloqueia)
 */
import type { Briefing, WebsiteContentContract } from "./types";

export type InventedFact = {
  code: string;
  kind:
    | "price"
    | "rating"
    | "count"
    | "years"
    | "award"
    | "certification"
    | "testimonial"
    | "guarantee";
  claim: string;
  severity: "critical" | "warning";
  reason: string;
};

export type InventedFactReport = {
  version: "NGE_INVENTED_FACTS_V1";
  ok: boolean;
  checked: number;
  issues: InventedFact[];
};

const norm = (s: string) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/gi, " ")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .trim();

const textOf = (html: string) =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

/** Afirmações verificáveis: se aparecerem, precisam ter origem no pedido. */
const CLAIM_RULES: Array<{ kind: InventedFact["kind"]; rx: RegExp; code: string; reason: string }> =
  [
    {
      kind: "price",
      code: "INVENTED_PRICE",
      rx: /R\$\s?\d+(?:[.,]\d{1,2})?/g,
      reason: "preço que o cliente não informou",
    },
    {
      kind: "rating",
      code: "INVENTED_RATING",
      rx: /\b\d(?:[.,]\d)\s*(?:estrelas?|\/\s*5|de\s*5)\b/gi,
      reason: "nota/avaliação sem origem",
    },
    {
      kind: "count",
      code: "INVENTED_COUNT",
      rx: /\b(?:mais de|\+)\s?\d{2,}(?:\s?mil)?\s+(?:clientes?|atendimentos?|pessoas|projetos?|pacientes?|alunos?|cortes?|vendas?)\b/gi,
      reason: "quantidade de clientes/atendimentos sem origem",
    },
    {
      kind: "years",
      code: "INVENTED_YEARS",
      rx: /\b(?:h[áa]|com)\s+(?:mais de\s+)?\d{1,3}\s+anos?\s+(?:de\s+)?(?:experi[êe]ncia|mercado|hist[óo]ria|atua[çc][ãa]o)\b/gi,
      reason: "tempo de experiência sem origem",
    },
    {
      kind: "award",
      code: "INVENTED_AWARD",
      rx: /\b(?:pr[êe]mi[oa]s?|premiad[oa]s?|eleit[oa]\s+(?:o|a)\s+melhor|melhor\s+d[oa]\s+(?:cidade|estado|pa[íi]s|bairro))\b/gi,
      reason: "prêmio/eleição sem origem",
    },
    {
      kind: "certification",
      code: "INVENTED_CERTIFICATION",
      rx: /\b(?:certificad[oa]s?\s+(?:pel[oa]|por|em)|certifica[çc][ãa]o\s+\w+|ISO\s?\d{4,5}|credenciad[oa]\s+(?:pel[oa]|por))\b/gi,
      reason: "certificação sem origem",
    },
    {
      kind: "guarantee",
      code: "INVENTED_GUARANTEE",
      rx: /\bgarantia\s+de\s+(?:\d+\s+(?:dias?|meses|anos?)|satisfa[çc][ãa]o\s+total|devolu[çc][ãa]o\s+do\s+dinheiro)\b/gi,
      reason: "garantia comercial sem origem",
    },
    {
      kind: "count",
      code: "INVENTED_PERCENT",
      rx: /\b\d{2,3}\s?%\s+(?:de\s+)?(?:satisfa[çc][ãa]o|aprova[çc][ãa]o|clientes?|resultados?|retorno)\b/gi,
      reason: "estatística sem origem",
    },
  ];

/** Fonte da verdade: pedido original + tudo o que o contrato registrou como fato. */
function buildTruth(prompt: string, b: Briefing, contract?: WebsiteContentContract): string {
  const f = contract?.businessFacts;
  const bits: string[] = [prompt ?? "", b.rawPrompt ?? ""];
  b.serviceFacts.forEach((s) => bits.push(s.name, s.price ?? "", s.description ?? "", s.raw));
  b.testimonials.forEach((t) => bits.push(t.quote, t.author));
  bits.push(
    ...b.services,
    ...b.products,
    ...b.differentials,
    ...b.processSteps,
    ...b.team,
    ...b.addressLines,
    ...b.hoursLines,
    ...b.constraints,
  );
  if (f) {
    f.services.forEach((s) => bits.push(s.name, s.price ?? "", s.description ?? ""));
    f.testimonials.forEach((t) => bits.push(t.quote, t.author));
    bits.push(...f.address, ...f.openingHours, ...f.differentiators, ...f.process, ...f.team);
    (f.menuCategories ?? []).forEach((c) =>
      c.items.forEach((i) => bits.push(i.name, i.price ?? "", i.description ?? "")),
    );
    (f.reservations ?? []).forEach((r) => bits.push(r.label, r.schedule, r.raw));
    f.otherVerifiedFacts.forEach((x) => bits.push(x.value));
  }
  return norm(bits.filter(Boolean).join(" \n "));
}

/** O trecho afirmado existe na fonte da verdade (comparação tolerante)? */
function hasOrigin(truth: string, claim: string): boolean {
  const n = norm(claim);
  if (!n) return true;
  if (truth.includes(n)) return true;
  const tokens = n.split(" ").filter((t) => t.length > 2);
  if (!tokens.length) return truth.includes(n);
  // Números são o núcleo do fato: se o número não existe na fonte, é invenção.
  const numbers = n.match(/\d+/g) ?? [];
  if (numbers.length) return numbers.every((d) => new RegExp(`(^|\\D)${d}(\\D|$)`).test(truth));
  return tokens.filter((t) => truth.includes(t)).length / tokens.length >= 0.8;
}

export function detectInventedFacts(args: {
  html: string;
  prompt: string;
  briefing: Briefing;
  contract?: WebsiteContentContract;
}): InventedFactReport {
  const truth = buildTruth(args.prompt, args.briefing, args.contract);
  const text = textOf(args.html);
  const issues: InventedFact[] = [];
  let checked = 0;
  const seen = new Set<string>();

  for (const rule of CLAIM_RULES) {
    for (const hit of text.matchAll(rule.rx)) {
      const claim = hit[0].trim();
      checked++;
      const key = `${rule.code}|${norm(claim)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (hasOrigin(truth, claim)) continue;
      issues.push({
        code: rule.code,
        kind: rule.kind,
        claim,
        severity: "critical",
        reason: rule.reason,
      });
    }
  }

  // Depoimento é o caso mais grave: citação com autor sem origem no pedido.
  for (const q of args.html.matchAll(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi)) {
    const quote = textOf(q[1] ?? "");
    if (quote.length < 15) continue;
    checked++;
    const key = `TESTIMONIAL|${norm(quote).slice(0, 60)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (hasOrigin(truth, quote.slice(0, 90))) continue;
    issues.push({
      code: "INVENTED_TESTIMONIAL",
      kind: "testimonial",
      claim: quote.slice(0, 120),
      severity: "critical",
      reason: "depoimento que não foi informado pelo cliente",
    });
  }

  return { version: "NGE_INVENTED_FACTS_V1", ok: issues.length === 0, checked, issues };
}

/** Remove do HTML os blocos cuja única razão de existir era um fato inventado. */
export function stripInventedFacts(
  html: string,
  report: InventedFactReport,
): { html: string; removed: string[] } {
  const removed: string[] = [];
  let out = html;
  for (const issue of report.issues) {
    if (issue.kind !== "testimonial") continue;
    const rx = /<blockquote[^>]*>[\s\S]*?<\/blockquote>/gi;
    out = out.replace(rx, (block) => {
      if (!textOf(block).includes(issue.claim.slice(0, 40))) return block;
      removed.push(issue.code);
      return "";
    });
  }
  return { html: out, removed };
}
