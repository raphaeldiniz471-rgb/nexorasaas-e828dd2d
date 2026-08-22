/**
 * NEXORA — WEBSITE STRUCTURE ANALYZER (ACTUAL STRUCTURE)
 *
 * Mede a ESTRUTURA REAL de um site (HTML materializado / preview / render),
 * em oposição à estrutura DECLARADA ("proof") pela IA.
 *
 * Regra fundamental: uma seção só é considerada existente quando é encontrada
 * no HTML real. Nenhuma declaração da IA conta como prova.
 */

export type ActualSection = {
  index: number;
  kind: string;
  heading: string;
  images: number;
  textLength: number;
  cards: number;
};

export type ActualStructure = {
  sections: ActualSection[];
  kinds: string[];
  sectionCount: number;
  images: number;
  testimonials: number;
  ctas: number;
  hasNav: boolean;
  hasFooter: boolean;
  hasH1: boolean;
  textLength: number;
};

const KIND_RULES: Array<[string, RegExp]> = [
  ["testimonials", /depoiment|testimonial|avalia[çc]|clientes\s+falam|o\s+que\s+dizem/i],
  ["faq", /\bfaq\b|perguntas\s+frequentes|d[úu]vidas/i],
  ["pricing", /pre[çc]o|planos?\b|pricing|investimento|tabela\s+de\s+valores/i],
  ["menu", /card[áa]pio|\bmenu\b/i],
  ["gallery", /galeria|gallery|fotos|portf[óo]lio|projetos/i],
  ["team", /equipe|\bteam\b|profissionais|barbeiros|nossa\s+gente/i],
  ["services", /servi[çc]o|service|especialidades|o\s+que\s+fazemos/i],
  ["process", /processo|como\s+funciona|process|etapas|ritual/i],
  ["proof", /n[úu]meros|resultados|estat[íi]stic|\bproof\b|confian[çc]a\s+em\s+n[úu]meros/i],
  ["location", /localiza|endere[çc]o|onde\s+estamos|mapa|unidades|hor[áa]rio/i],
  ["cta", /\bcta\b|contato|contact|agend|reserva|fale\s+conosco|marcar/i],
  ["about", /sobre|about|quem\s+somos|hist[óo]ria|story|nossa\s+ess[êe]ncia/i],
  ["benefits", /diferenciais?|benef[íi]cio|benefit|vantagen|por\s+que/i],
  ["features", /recursos|funcionalidades|features/i],
  ["intro", /introdu|apresenta|manifesto|\bintro\b/i],
  ["hero", /\bhero\b|banner|capa/i],
];

function inferKind(attrs: string, heading: string, body: string, isFirst: boolean): string {
  const hay = `${attrs} ${heading}`;
  const declared = attrs.match(/data-section=["']([^"']+)["']/i)?.[1];
  if (declared) return declared.toLowerCase().trim();
  for (const [kind, re] of KIND_RULES) if (re.test(hay)) return kind;
  if (isFirst) return "hero";
  for (const [kind, re] of KIND_RULES) if (re.test(body.slice(0, 1200))) return kind;
  return "content";
}

function stripTags(s: string) {
  return s
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Divide o HTML em blocos de <section> (tolerante a aninhamento simples). */
function splitSections(html: string): Array<{ attrs: string; body: string }> {
  const out: Array<{ attrs: string; body: string }> = [];
  const re = /<section\b([^>]*)>/gi;
  let m: RegExpExecArray | null;
  const starts: Array<{ attrs: string; from: number }> = [];
  while ((m = re.exec(html))) starts.push({ attrs: m[1] ?? "", from: m.index + m[0].length });
  for (let i = 0; i < starts.length; i++) {
    const end = i + 1 < starts.length ? starts[i + 1]!.from : html.length;
    out.push({ attrs: starts[i]!.attrs, body: html.slice(starts[i]!.from, end) });
  }
  return out;
}

export function analyzeSiteHtml(html: string): ActualStructure {
  const safe = String(html ?? "");
  const blocks = splitSections(safe);
  const sections: ActualSection[] = blocks.map((b, i) => {
    const heading = stripTags(b.body.match(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i)?.[1] ?? "");
    return {
      index: i,
      kind: inferKind(b.attrs, heading, b.body, i === 0),
      heading,
      images: (b.body.match(/<img\b/gi) ?? []).length,
      textLength: stripTags(b.body).length,
      cards: (b.body.match(/<article\b/gi) ?? []).length,
    };
  });

  const testimonialsBlocks = sections.filter((s) => s.kind === "testimonials");
  const testimonials = testimonialsBlocks.reduce((a, s) => a + Math.max(s.cards, 0), 0);

  return {
    sections,
    kinds: sections.map((s) => s.kind),
    sectionCount: sections.length,
    images: (safe.match(/<img\b/gi) ?? []).length,
    testimonials,
    ctas: (safe.match(/<a\b[^>]*href=|<button\b/gi) ?? []).length,
    hasNav: /<nav\b/i.test(safe),
    hasFooter: /<footer\b/i.test(safe),
    hasH1: /<h1[\s>]/i.test(safe),
    textLength: stripTags(safe).length,
  };
}

// ---------------------------------------------------------------------------
// Reconciliação PLANNED → COMPOSED → NORMALIZED → PERSISTED → PREVIEW → RENDERED
// ---------------------------------------------------------------------------

export type StageMetrics = {
  stage: string;
  pages: number;
  sections: number;
  components: number;
  contentBlocks: number;
  images: number;
  testimonials: number;
  ctas: number;
};

export type StructuralLoss = {
  code: "STRUCTURAL_LOSS" | "STRUCTURAL_DEVIATION";
  stage: string;
  metric: string;
  expected: number;
  actual: number;
  reason: string;
};

export type ReconciliationReport = {
  ok: boolean;
  stages: StageMetrics[];
  losses: StructuralLoss[];
};

const TRACKED: Array<keyof StageMetrics> = [
  "pages",
  "sections",
  "components",
  "contentBlocks",
  "images",
  "testimonials",
  "ctas",
];

/** Compara cada etapa com a anterior e registra qualquer perda silenciosa. */
export function reconcileStages(stages: StageMetrics[]): ReconciliationReport {
  const losses: StructuralLoss[] = [];
  for (let i = 1; i < stages.length; i++) {
    const prev = stages[i - 1]!;
    const cur = stages[i]!;
    for (const metric of TRACKED) {
      const expected = Number(prev[metric] ?? 0);
      const actual = Number(cur[metric] ?? 0);
      if (actual < expected) {
        losses.push({
          code: "STRUCTURAL_LOSS",
          stage: cur.stage,
          metric: String(metric),
          expected,
          actual,
          reason: `Perda estrutural entre ${prev.stage} e ${cur.stage} (${String(metric)}: ${expected} → ${actual}).`,
        });
      }
    }
  }
  return { ok: losses.length === 0, stages, losses };
}

export type StructuralContractLike = {
  slug: string;
  pageType: string;
  minSections: number;
  targetSections: number;
  plannedKinds: string[];
};

export type ContractComplianceReport = {
  ok: boolean;
  slug: string;
  planned: number;
  minSections: number;
  actual: number;
  missingKinds: string[];
  deviations: StructuralLoss[];
  emptySections: string[];
  duplicateSections: string[];
};

/** Compara CONTRATO (planejado) × ESTRUTURA REAL (renderizada). Independente. */
export function evaluateContractCompliance(
  contract: StructuralContractLike,
  actual: ActualStructure,
): ContractComplianceReport {
  const deviations: StructuralLoss[] = [];
  const kinds = new Set(actual.kinds);
  const mandatory = contract.plannedKinds.slice(0, contract.minSections);
  const missingKinds = mandatory.filter((k) => !kinds.has(k));

  if (actual.sectionCount < contract.minSections) {
    deviations.push({
      code: "STRUCTURAL_DEVIATION",
      stage: "RENDERED",
      metric: "sections",
      expected: contract.minSections,
      actual: actual.sectionCount,
      reason: `Página ${contract.slug} abaixo do mínimo estrutural do contrato.`,
    });
  }
  if (missingKinds.length) {
    deviations.push({
      code: "STRUCTURAL_DEVIATION",
      stage: "RENDERED",
      metric: "kinds",
      expected: mandatory.length,
      actual: mandatory.length - missingKinds.length,
      reason: `Papéis narrativos ausentes: ${missingKinds.join(", ")}.`,
    });
  }
  if (actual.testimonials > 0 && actual.testimonials < 3) {
    deviations.push({
      code: "STRUCTURAL_DEVIATION",
      stage: "RENDERED",
      metric: "testimonials",
      expected: 3,
      actual: actual.testimonials,
      reason: "Área de depoimentos truncada.",
    });
  }

  const emptySections = actual.sections
    .filter((s) => s.textLength < 40 && s.images === 0)
    .map((s) => s.kind);
  const seen = new Set<string>();
  const duplicateSections: string[] = [];
  for (const k of actual.kinds) {
    if (k === "hero" || k === "cta" || k === "testimonials") {
      if (seen.has(k)) duplicateSections.push(k);
      seen.add(k);
    }
  }

  return {
    ok: deviations.length === 0 && emptySections.length === 0,
    slug: contract.slug,
    planned: contract.plannedKinds.length,
    minSections: contract.minSections,
    actual: actual.sectionCount,
    missingKinds,
    deviations,
    emptySections,
    duplicateSections,
  };
}
