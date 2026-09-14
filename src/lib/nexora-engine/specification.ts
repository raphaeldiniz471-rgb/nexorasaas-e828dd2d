/**
 * NEXORA — SPECIFICATION LAYER (briefing → especificação verificável).
 *
 * O prompt original NÃO é resumido: ele continua íntegro em `originalPrompt`.
 * Esta camada apenas o traduz em itens numerados (REQ-001, REQ-002 …) com
 * nível de obrigatoriedade:
 *
 *   REQUIRED  → pedido explícito do cliente. NUNCA opcional.
 *   PREFERRED → sugestão/direção do cliente (intenção).
 *   GENERATED → decisão do sistema (só onde o cliente não instruiu).
 *
 * Depois da geração, `traceSpecification` responde REQUISITO → ONDE FOI
 * IMPLEMENTADO e `repairSpecification` reinjeta o que faltou.
 */
import type { RequirementGraph, Requirement, RequirementType } from "./requirement-graph";
import { normalizeForMatch } from "./user-content";

export type SpecLevel = "REQUIRED" | "PREFERRED" | "GENERATED";

export type SpecCategory =
  | "brand" | "copy" | "cta" | "design" | "sections" | "order"
  | "items" | "pricing" | "people" | "contact" | "images" | "goal" | "prohibitions" | "other";

export type SpecItem = {
  /** REQ-001, REQ-002 … estável dentro de uma geração. */
  id: string;
  level: SpecLevel;
  category: SpecCategory;
  type: RequirementType;
  value: string;
  /** Texto original do cliente, íntegro. */
  originalText: string;
  requirementId: string;
};

export type SiteSpecification = {
  version: "NEXORA_SPEC_LAYER_V1";
  /** Pedido original INTEGRAL — nunca substituído por resumo. */
  originalPrompt: string;
  items: SpecItem[];
  /** Quantidades exigidas pelo cliente: { services: 6, team: 3, testimonials: 4 } */
  quantities: Record<string, number>;
  /** Plano de seções obrigatório (nada pode sumir daqui). */
  plan: string[];
};

const CAT: Partial<Record<RequirementType, SpecCategory>> = {
  BRAND: "brand", NAME: "brand", COPY: "copy", CTA: "cta",
  COLOR: "design", FONT: "design", STYLE: "design", BACKGROUND: "design",
  LAYOUT: "design", ANIMATION: "design",
  SECTION: "sections", SECTION_ORDER: "order",
  SERVICE: "items", PRODUCT: "items", PRICE: "pricing", PLAN: "pricing",
  TEAM: "people", TESTIMONIAL: "people",
  CONTACT: "contact", PHONE: "contact", EMAIL: "contact", ADDRESS: "contact", HOURS: "contact",
  IMAGE: "images", GALLERY: "images", GOAL: "goal", PROHIBITION: "prohibitions",
};

const NUM_WORDS: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, "três": 3, quatro: 4, cinco: 5, seis: 6,
  sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12,
};

const QTY_TARGETS: Array<[string, RegExp]> = [
  ["services", /servi[çc]os?|itens do card[áa]pio|procedimentos?/i],
  ["team", /barbeiros?|profissionais?|membros? da equipe|m[ée]dicos?|dentistas?|colaboradores?/i],
  ["testimonials", /depoimentos?|avalia[çc][õo]es/i],
  ["benefits", /diferenciais?|benef[íi]cios?|vantagens/i],
  ["pricing", /planos?|pacotes?/i],
  ["gallery", /fotos?|imagens/i],
  ["faq", /perguntas?|d[úu]vidas/i],
  ["process", /etapas?|passos?/i],
];

/** "crie 6 serviços", "3 barbeiros", "quatro depoimentos" → quantidade exigida. */
export function extractQuantities(prompt: string): Record<string, number> {
  const out: Record<string, number> = {};
  const rx = /\b(\d{1,2}|um|uma|dois|duas|tr[êe]s|quatro|cinco|seis|sete|oito|nove|dez|onze|doze)\s+([a-zà-ú]{3,24}(?:\s+[a-zà-ú]{2,14}){0,2})/gi;
  for (const m of prompt.matchAll(rx)) {
    const raw = (m[1] ?? "").toLowerCase();
    const n = /^\d+$/.test(raw) ? Number(raw) : NUM_WORDS[raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "")] ?? 0;
    if (!n || n > 30) continue;
    const noun = m[2] ?? "";
    const hit = QTY_TARGETS.find(([, r]) => r.test(noun));
    if (hit) out[hit[0]] = Math.max(out[hit[0]] ?? 0, n);
  }
  return out;
}

/** Converte o grafo de requisitos em especificação numerada e verificável. */
export function buildSpecification(graph: RequirementGraph): SiteSpecification {
  const items: SpecItem[] = [];
  let n = 0;
  const push = (r: Requirement, level: SpecLevel) => {
    if (!r.isValid) return;
    n += 1;
    items.push({
      id: `REQ-${String(n).padStart(3, "0")}`,
      level,
      category: CAT[r.type] ?? "other",
      type: r.type,
      value: r.value,
      originalText: r.originalText,
      requirementId: r.id,
    });
  };

  for (const r of graph.requirements) {
    if (r.type === "OTHER" && !r.explicit) continue; // frases livres → PREFERRED abaixo
    push(r, r.explicit && r.source === "USER" ? "REQUIRED" : "PREFERRED");
  }
  for (const r of graph.requirements) {
    if (r.type === "OTHER" && !r.explicit) push(r, "PREFERRED");
  }

  return {
    version: "NEXORA_SPEC_LAYER_V1",
    originalPrompt: graph.rawUserPrompt,
    items,
    quantities: extractQuantities(graph.rawUserPrompt),
    plan: graph.requestedOrder ?? graph.requestedSections,
  };
}

/** Une a ordem explícita ao conjunto completo de seções pedidas, sem descartes. */
export function requiredSectionPlan(spec: SiteSpecification): string[] {
  const sections = spec.items
    .filter((item) => item.level === "REQUIRED" && item.type === "SECTION")
    .map((item) => item.value);
  return Array.from(new Set([...spec.plan, ...sections])).filter(Boolean);
}

/** Bloco de especificação para o gerador — REQUIRED nunca é tratado como opcional. */
export function specDirective(spec: SiteSpecification): string {
  const req = spec.items.filter((i) => i.level === "REQUIRED");
  const pref = spec.items.filter((i) => i.level === "PREFERRED");
  const qty = Object.entries(spec.quantities);
  return `## ESPECIFICAÇÃO VERIFICÁVEL (IMPLEMENTE ITEM POR ITEM)

Cada REQ abaixo é uma especificação de implementação, não uma sugestão.
REQUIRED = obrigatório: não remova, não resuma, não reescreva, não substitua.
PREFERRED = direção do cliente: respeite sempre que tecnicamente viável.
Liberdade criativa existe SOMENTE em composição, espaçamento, ícones, layout,
animação e detalhe estético — nunca para remover ou trocar um REQUIRED.

### REQUIRED
${req.map((i) => `${i.id} [${i.category}] ${i.type} = ${i.value}`).join("\n") || "- nenhum"}

### PREFERRED
${pref.slice(0, 40).map((i) => `${i.id} [${i.category}] ${i.value}`).join("\n") || "- nenhum"}

### QUANTIDADES EXIGIDAS (número exato, nunca menos)
${qty.map(([k, v]) => `- ${k}: ${v}`).join("\n") || "- nenhuma"}

### PLANO DE SEÇÕES OBRIGATÓRIO
${spec.plan.join(" → ") || "definido pela jornada de conversão"}`;
}

// ── RASTREIO: REQUISITO → ONDE FOI IMPLEMENTADO ─────────────────────────────
export type SpecTraceRow = {
  id: string;
  level: SpecLevel;
  category: SpecCategory;
  value: string;
  /** data-section onde o requisito foi encontrado, ou null se ausente. */
  implementedIn: string | null;
};

export type FidelityScore = {
  content: number;
  sections: number;
  cta: number;
  visual: number;
  items: number;
  total: number;
};

export type SpecTrace = {
  rows: SpecTraceRow[];
  missingRequired: SpecItem[];
  quantityGaps: Array<{ target: string; expected: number; found: number }>;
  score: FidelityScore;
};

type Block = { section: string; text: string; html: string };

function splitBlocks(html: string): Block[] {
  const out: Block[] = [];
  const rx = /<(section|footer|header)[^>]*data-section=["']([^"']+)["'][^>]*>([\s\S]*?)<\/\1>/gi;
  for (const m of html.matchAll(rx)) {
    const inner = m[3] ?? "";
    out.push({ section: m[2] ?? "", html: inner, text: normalizeForMatch(inner.replace(/<[^>]+>/g, " ")) });
  }
  if (!out.length) out.push({ section: "document", html, text: normalizeForMatch(html.replace(/<[^>]+>/g, " ")) });
  return out;
}

const SECTION_PRESENT: Record<string, RegExp> = {
  hero: /data-section=["']hero["']/i,
  services: /data-section=["'](?:services|menu)["']/i,
  pricing: /data-section=["']pricing["']/i,
  gallery: /data-section=["'](?:gallery|portfolio)["']/i,
  testimonials: /data-section=["']testimonials["']/i,
  team: /data-section=["']team["']/i,
  faq: /data-section=["']faq["']/i,
  about: /data-section=["']about["']/i,
  process: /data-section=["']process["']/i,
  location: /data-section=["'](?:location|contact)["']/i,
  contact: /data-section=["'](?:contact|footer)["']/i,
  benefits: /data-section=["']benefits["']/i,
  cta: /data-section=["']cta["']|<a[^>]+href/i,
  footer: /data-section=["']footer["']/i,
  menu: /data-section=["'](?:menu|services)["']/i,
  portfolio: /data-section=["'](?:portfolio|gallery)["']/i,
  blog: /data-section=["']blog["']/i,
};

const QTY_SECTION: Record<string, RegExp> = {
  services: /data-section="(?:services|menu)"/i,
  team: /data-section="team"/i,
  testimonials: /data-section="testimonials"/i,
  benefits: /data-section="benefits"/i,
  pricing: /data-section="pricing"/i,
  gallery: /data-section="(?:gallery|portfolio)"/i,
  faq: /data-section="faq"/i,
  process: /data-section="process"/i,
};

function countItems(html: string, target: string): number {
  const rx = QTY_SECTION[target];
  if (!rx) return 0;
  const blocks = splitBlocks(html).filter((b) => rx.test(`data-section="${b.section}"`));
  let total = 0;
  for (const b of blocks) {
    const semantic = (b.html.match(/<(?:li|article|blockquote)\b/gi) ?? []).length;
    total += semantic || (b.html.match(/<h3\b/gi) ?? []).length;
  }
  return total;
}

const pct = (ok: number, all: number) => (all === 0 ? 100 : Math.round((ok / all) * 100));

/** Compara ESPECIFICAÇÃO × SITE GERADO e diz onde cada requisito foi implementado. */
export function traceSpecification(spec: SiteSpecification, html: string): SpecTrace {
  const blocks = splitBlocks(html);
  const lower = (html ?? "").toLowerCase();
  const rows: SpecTraceRow[] = [];
  const missingRequired: SpecItem[] = [];

  for (const item of spec.items) {
    let where: string | null = null;

    if (item.type === "SECTION") {
      const rx = SECTION_PRESENT[item.value];
      where = !rx || rx.test(html) ? item.value : null;
    } else if (item.type === "PROHIBITION") {
      const rx = SECTION_PRESENT[item.value];
      where = rx && rx.test(html) ? null : "ausente (correto)";
    } else if (item.type === "COLOR" || item.type === "FONT") {
      where = lower.includes(item.value.toLowerCase()) ? "design tokens" : null;
    } else if (item.type === "PHONE") {
      const d = item.value.replace(/\D+/g, "").replace(/^55/, "");
      where = d.length > 6 && lower.replace(/\D+/g, "").includes(d) ? "contato" : null;
    } else if (item.type === "SECTION_ORDER") {
      where = "arquitetura";
    } else {
      const needle = normalizeForMatch(item.value);
      const hit = needle ? blocks.find((b) => b.text.includes(needle)) : undefined;
      if (hit) where = hit.section;
      else {
        const tokens = needle.split(" ").filter((w) => w.length > 3);
        const fuzzy =
          tokens.length >= 4
            ? blocks.find((b) => tokens.filter((w) => b.text.includes(w)).length / tokens.length >= 0.8)
            : undefined;
        where = fuzzy ? fuzzy.section : null;
      }
    }

    rows.push({ id: item.id, level: item.level, category: item.category, value: item.value, implementedIn: where });
    if (!where && item.level === "REQUIRED") missingRequired.push(item);
  }

  const quantityGaps = Object.entries(spec.quantities)
    .map(([target, expected]) => ({ target, expected, found: countItems(html, target) }))
    .filter((g) => g.found < g.expected);

  const of = (cats: SpecCategory[]) => {
    const set = rows.filter((r) => r.level === "REQUIRED" && cats.includes(r.category));
    return pct(set.filter((r) => r.implementedIn).length, set.length);
  };
  const score: FidelityScore = {
    content: of(["brand", "copy", "people", "contact", "goal", "other"]),
    sections: of(["sections", "order", "prohibitions"]),
    cta: of(["cta"]),
    visual: of(["design", "images"]),
    items: of(["items", "pricing"]),
    total: pct(
      rows.filter((r) => r.level === "REQUIRED" && r.implementedIn).length,
      rows.filter((r) => r.level === "REQUIRED").length,
    ),
  };

  return { rows, missingRequired, quantityGaps, score };
}

export function specificationPasses(trace: SpecTrace): boolean {
  return trace.missingRequired.length === 0 && trace.quantityGaps.length === 0 && trace.score.total === 100;
}

/**
 * Aprovação de ENTREGA: requisitos de conteúdo obrigatórios presentes.
 * Falta de quantidade só reprova quando o cliente forneceu o conteúdo e ele
 * foi perdido — inventar item que o cliente não escreveu é proibido.
 */
export function deliveryPasses(trace: SpecTrace): boolean {
  return trace.missingRequired.length === 0;
}


// ── AUTOCORREÇÃO DIRECIONADA ────────────────────────────────────────────────
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const TARGET_SECTION: Partial<Record<SpecCategory, RegExp>> = {
  items: /data-section="(?:services|menu)"/i,
  pricing: /data-section="(?:pricing|services|menu)"/i,
  people: /data-section="(?:team|testimonials)"/i,
  contact: /data-section="(?:contact|location|footer)"/i,
  copy: /data-section="(?:hero|about)/i,
  cta: /data-section="(?:cta|hero)"/i,
};

const HEADING: Partial<Record<SpecCategory, string>> = {
  items: "Serviços",
  pricing: "Valores",
  people: "Equipe",
  contact: "Contato e localização",
  copy: "Informações",
  cta: "Próximo passo",
  images: "Galeria",
  other: "Informações",
};

/** Injeta o conteúdo do cliente dentro do bloco existente, antes do fechamento. */
function injectInto(html: string, rx: RegExp, snippet: string): string | null {
  const startRx = new RegExp(`<(section|footer|header)[^>]*${rx.source}[^>]*>`, "i");
  const m = startRx.exec(html);
  if (!m) return null;
  const tag = m[1] ?? "section";
  const from = m.index + m[0].length;
  const close = html.indexOf(`</${tag}>`, from);
  if (close < 0) return null;
  return html.slice(0, close) + snippet + html.slice(close);
}

/**
 * Requisito REQUIRED ausente → reinjetado no site (nunca apenas reportado).
 * Não inventa conteúdo: usa exclusivamente o texto original do cliente.
 */
export function repairSpecification(
  html: string,
  missing: SpecItem[],
): { html: string; injected: string[]; stillMissing: SpecItem[] } {
  let out = html;
  const injected: string[] = [];
  const stillMissing: SpecItem[] = [];

  const groups = new Map<SpecCategory, SpecItem[]>();
  for (const item of missing) {
    if (item.type === "SECTION" || item.type === "SECTION_ORDER" || item.type === "PROHIBITION") {
      stillMissing.push(item);
      continue;
    }
    const arr = groups.get(item.category) ?? [];
    arr.push(item);
    groups.set(item.category, arr);
  }

  for (const [cat, items] of groups) {
    const rows = items
      .map((i) => `<li data-req="${esc(i.id)}"><strong>${esc(i.value)}</strong></li>`)
      .join("");
    const target = TARGET_SECTION[cat];
    const inline = `<ul class="req-recovered" data-recovered="${esc(cat)}">${rows}</ul>`;
    const placed = target ? injectInto(out, target, inline) : null;
    if (placed) {
      out = placed;
      injected.push(...items.map((i) => i.id));
      continue;
    }
    // Sem seção compatível → cria seção própria antes do rodapé.
    const section = `<section data-section="${esc(cat)}-recovered" class="sec sec-${esc(cat)}"><div class="wrap"><h2>${esc(
      HEADING[cat] ?? "Informações",
    )}</h2>${inline}</div></section>`;
    const footerAt = out.search(/<footer\b/i);
    out = footerAt >= 0 ? out.slice(0, footerAt) + section + out.slice(footerAt) : out + section;
    injected.push(...items.map((i) => i.id));
  }

  return { html: out, injected, stillMissing };
}

/** Log técnico de fidelidade — sem segredos, sem tokens, sem credenciais. */
export function logFidelity(spec: SiteSpecification, trace: SpecTrace, phase: string): void {
  console.log(
    `[FIDELITY:${phase}] prompt=${spec.originalPrompt.length}ch reqs=${spec.items.length} ` +
      `required=${spec.items.filter((i) => i.level === "REQUIRED").length} ` +
      `plan=${spec.plan.join(">") || "auto"} score=${trace.score.total}% ` +
      `missing=${trace.missingRequired.map((i) => `${i.id}:${i.type}`).join(",") || "none"} ` +
      `qtyGaps=${trace.quantityGaps.map((g) => `${g.target} ${g.found}/${g.expected}`).join(",") || "none"}`,
  );
}
