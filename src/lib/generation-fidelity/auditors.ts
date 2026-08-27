/**
 * NEXORA V41 — auditores de fidelidade por dimensão.
 * Cada auditor compara o HTML gerado contra o CONTEXTO SEMÂNTICO V40.
 */
import type { SemanticContext } from "../prompt-intelligence/types";
import type { FidelityViolation } from "./types";
import {
  ADDRESS_RE,
  CEP_RE,
  DATA_DEPENDENT_SECTIONS,
  FACT_PATTERNS,
  FILLER_SECTIONS,
  GOAL_CTA,
  PHONE_RE,
  PRICE_RE,
  PROMO_RE,
  countSections,
  extractCtaTexts,
  extractMetadata,
  hiddenTextBlocks,
  norm,
  stripHtml,
} from "./rules";

const isUnknown = (ctx: SemanticContext, key: string) => Boolean(ctx.missingInformation[key]);

const firstMatch = (text: string, re: RegExp): string | null => {
  const r = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
  const m = r.exec(text);
  return m ? m[0] : null;
};

// ── 4. IDENTIDADE ────────────────────────────────────────────────────────
export function auditIdentity(html: string, ctx: SemanticContext): FidelityViolation[] {
  const v: FidelityViolation[] = [];
  const brand = ctx.brand.value;
  if (!brand) return v;
  const text = norm(stripHtml(html) + " " + extractMetadata(html).title);
  const target = norm(brand);
  if (text.includes(target)) return v;

  // tolera variação puramente tipográfica (mesmas palavras, outra pontuação/caixa)
  const words = target.split(" ").filter(Boolean);
  const present = words.filter((w) => text.includes(w));
  const partial = present.length >= Math.max(1, words.length - 1) && present.length < words.length;
  v.push({
    code: partial ? "BRAND_NAME_TRUNCATED" : "BRAND_NAME_MISSING",
    dimension: "identity",
    severity: "CRITICAL",
    message: partial
      ? `Marca reduzida/alterada: o nome identificado é "${brand}" e o site usa apenas parte dele.`
      : `Marca "${brand}" não aparece no site gerado.`,
    repair: `Use exatamente "${brand}" como nome da marca no logo, no <title>, no herói e no rodapé. Não abrevie, não traduza e não crie variação.`,
  });
  return v;
}

export function auditBusinessCoherence(html: string, ctx: SemanticContext): FidelityViolation[] {
  const v: FidelityViolation[] = [];
  const text = norm(stripHtml(html));
  const services = ctx.services.filter((s) => s.length > 2);
  const missing = services.filter((s) => !text.includes(norm(s).split(" ")[0] ?? ""));
  if (services.length && missing.length === services.length) {
    v.push({
      code: "SERVICES_ABSENT",
      dimension: "content",
      severity: "HIGH",
      message: `Serviços informados não aparecem no site: ${services.join(", ")}.`,
      repair: `Apresente os serviços informados (${services.join(", ")}) com liberdade de formato, sem inventar preço, duração ou benefício não informado.`,
    });
  }
  if (ctx.audience.value && ctx.audience.source === "explicit") {
    // público contradito só é detectável por ausência total de menção coerente — sinal fraco.
    const a = norm(ctx.audience.value).split(" ")[0] ?? "";
    if (a.length > 3 && !text.includes(a)) {
      v.push({
        code: "AUDIENCE_NOT_ADDRESSED",
        dimension: "copy",
        severity: "MEDIUM",
        message: `Público informado ("${ctx.audience.value}") não é endereçado na copy.`,
        repair: `Ajuste a copy para falar diretamente com: ${ctx.audience.value}.`,
      });
    }
  }
  return v;
}

// ── 5/15. FATOS E CONTRADIÇÕES ───────────────────────────────────────────
export function auditFacts(html: string, ctx: SemanticContext): FidelityViolation[] {
  const v: FidelityViolation[] = [];
  const visible = stripHtml(html);
  const provided = norm([...ctx.facts.map((f) => f.value), ...ctx.socialProof.numbers, ...ctx.socialProof.prices, ...ctx.socialProof.offers, ctx.sourcePrompt].join(" "));

  for (const pat of FACT_PATTERNS) {
    const hit = firstMatch(visible, pat.re);
    if (!hit) continue;
    if (provided.includes(norm(hit))) continue; // fundamentado no prompt
    v.push({
      code: `INVENTED_${pat.key.toUpperCase()}`,
      dimension: "facts",
      severity: "CRITICAL",
      message: `Fato comercial inventado (${pat.label}): "${hit.trim()}" — o usuário não forneceu esse dado.`,
      evidence: hit.trim(),
      provenance: "SYSTEM_GENERATED",
      repair: `Remova completamente a afirmação "${hit.trim()}". Sem dado fornecido, não mencione ${pat.label}.`,
    });
  }

  // preços
  const price = firstMatch(visible, PRICE_RE);
  if (price && !ctx.socialProof.prices.length && isUnknown(ctx, "pricing") && !provided.includes(norm(price))) {
    v.push({
      code: "INVENTED_PRICE",
      dimension: "facts",
      severity: "CRITICAL",
      message: `Preço inventado: "${price.trim()}" (pricing = unknown).`,
      evidence: price.trim(),
      provenance: "SYSTEM_GENERATED",
      repair: `Remova todos os valores monetários. Substitua por chamada sem preço (ex.: "Consultar valores").`,
    });
  }

  // localização
  const addr = firstMatch(visible, ADDRESS_RE) ?? firstMatch(visible, CEP_RE);
  if (addr && !ctx.location.value && isUnknown(ctx, "address")) {
    v.push({
      code: "INVENTED_ADDRESS",
      dimension: "facts",
      severity: "CRITICAL",
      message: `Endereço inventado: "${addr.trim()}" (address = unknown).`,
      evidence: addr.trim(),
      provenance: "SYSTEM_GENERATED",
      repair: "Remova endereço, CEP e mapa. Não mencione localização específica.",
    });
  }

  // telefone
  const phone = firstMatch(visible, PHONE_RE);
  if (phone && !ctx.contact.phone && !ctx.contact.whatsapp && isUnknown(ctx, "phone") && !provided.includes(norm(phone))) {
    v.push({
      code: "INVENTED_PHONE",
      dimension: "facts",
      severity: "CRITICAL",
      message: `Telefone inventado: "${phone.trim()}".`,
      evidence: phone.trim(),
      provenance: "SYSTEM_GENERATED",
      repair: "Remova números de telefone/WhatsApp fictícios; use formulário ou CTA neutro.",
    });
  }

  // promoções
  const promo = firstMatch(visible, PROMO_RE);
  if (promo && !ctx.socialProof.offers.length && !provided.includes(norm(promo))) {
    v.push({
      code: "INVENTED_PROMOTION",
      dimension: "facts",
      severity: "HIGH",
      message: `Promoção inventada: "${promo.trim()}".`,
      evidence: promo.trim(),
      provenance: "SYSTEM_GENERATED",
      repair: "Remova descontos/promoções não informados pelo usuário.",
    });
  }

  return v;
}

// ── 6. DEPOIMENTOS ───────────────────────────────────────────────────────
export function auditTestimonials(html: string, ctx: SemanticContext): FidelityViolation[] {
  const v: FidelityViolation[] = [];
  const visible = stripHtml(html);
  const hasBlock =
    /<blockquote\b/i.test(html) || /(depoiment|o que (?:os )?(?:nossos )?clientes dizem|testimonial)/i.test(visible);
  const stars = /(★|⭐|&#9733;|class="[^"]*\bstars?\b)/i.test(html);
  const provided = ctx.socialProof.testimonials;

  if (!provided.length && (hasBlock || stars)) {
    v.push({
      code: "INVENTED_TESTIMONIALS",
      dimension: "content",
      severity: "CRITICAL",
      message: "Depoimentos/avaliações renderizados com testimonial_data = unavailable.",
      provenance: "SYSTEM_GENERATED",
      repair:
        "Remova a seção de depoimentos, estrelas, notas, nomes, cargos e fotos de clientes. Componente disponível não significa dado disponível.",
    });
  }

  if (provided.length) {
    const text = norm(visible);
    const missing = provided.filter((t) => !text.includes(norm(t.content).slice(0, 24)));
    if (missing.length) {
      v.push({
        code: "PROVIDED_TESTIMONIALS_LOST",
        dimension: "content",
        severity: "HIGH",
        message: `Depoimentos fornecidos pelo usuário não foram usados (${missing.length}).`,
        repair: `Use literalmente os depoimentos fornecidos: ${provided.map((t) => `${t.author ?? "Cliente"}: "${t.content}"`).join(" | ")}. Não crie outros.`,
      });
    }
    const blocks = (html.match(/<blockquote\b/gi) ?? []).length;
    if (blocks > provided.length) {
      v.push({
        code: "EXTRA_TESTIMONIALS",
        dimension: "content",
        severity: "CRITICAL",
        message: `O site renderizou ${blocks} depoimentos e o usuário forneceu ${provided.length}.`,
        provenance: "SYSTEM_GENERATED",
        repair: `Mantenha apenas os ${provided.length} depoimentos fornecidos; remova os demais.`,
      });
    }
  }
  return v;
}

// ── 7/8. COMPONENTE ≠ CONTEÚDO + DECISÃO DE SEÇÕES ───────────────────────
export function auditSections(html: string, ctx: SemanticContext): FidelityViolation[] {
  const v: FidelityViolation[] = [];
  const visible = stripHtml(html);

  // Seções estruturais não têm marcador textual: procurar a palavra "hero",
  // "cta" ou "rodape" no texto visível gera falso positivo.
  const STRUCTURAL = new Set(["hero", "cta", "rodape", "beneficios", "contato", "faq"]);

  for (const s of ctx.sections) {
    const rule = DATA_DEPENDENT_SECTIONS.find((d) => d.section === s.section);
    const detectable = Boolean(rule) || !STRUCTURAL.has(s.section);
    const present = rule ? rule.re.test(visible) : new RegExp(s.section, "i").test(visible);
    if (s.decision === "remove" && present) {
      v.push({
        code: "FORBIDDEN_SECTION_RENDERED",
        dimension: "section",
        severity: "CRITICAL",
        message: `Seção "${s.section}" foi marcada como remove (sem dado real) e mesmo assim foi criada.`,
        repair: `Remova a seção "${s.section}" — não existe conteúdo real para sustentá-la.`,
      });
    }
    if (s.decision === "render" && !present && s.contentAvailable && detectable) {
      v.push({
        code: "EXPECTED_SECTION_MISSING",
        dimension: "section",
        severity: "MEDIUM",
        message: `Seção "${s.section}" tinha fundamento e não foi renderizada.`,
        repair: `Inclua a seção "${s.section}" usando apenas o conteúdo real disponível.`,
      });
    }
  }


  // componente sem dado (para blocos não listados no plano)
  const planned = new Set(ctx.sections.map((s) => s.section));
  for (const d of DATA_DEPENDENT_SECTIONS) {
    if (planned.has(d.section)) continue;
    if (!d.re.test(visible)) continue;
    if (!isUnknown(ctx, d.needs)) continue;
    v.push({
      code: "DATA_LESS_COMPONENT",
      dimension: "section",
      severity: "HIGH",
      message: `Bloco "${d.section}" renderizado sem dado real (${d.needs} = unknown).`,
      repair: `Remova o bloco "${d.section}" — componente disponível não significa dado disponível.`,
    });
  }

  // 9. enchimento genérico
  const fillerSource: Record<string, boolean> = {
    differentials: ctx.differentials.length > 0,
    results: ctx.socialProof.numbers.length > 0,
    stats: ctx.socialProof.numbers.length > 0,
    clients: ctx.socialProof.testimonials.length > 0 || ctx.socialProof.numbers.length > 0,
    faq: true,
  };
  for (const f of FILLER_SECTIONS) {
    if (f.re.test(visible) && !fillerSource[f.needs]) {
      v.push({
        code: f.code.toUpperCase(),
        dimension: "section",
        severity: "MEDIUM",
        message: `Seção de preenchimento detectada sem fundamento (${f.needs} ausente).`,
        repair: `Remova ou substitua a seção genérica; use apenas conteúdo derivado do pedido do usuário.`,
      });
    }
  }
  return v;
}

// ── 10/23. INTENÇÃO E CTA ────────────────────────────────────────────────
export function auditIntent(html: string, ctx: SemanticContext): FidelityViolation[] {
  const v: FidelityViolation[] = [];
  const goal = ctx.conversionGoal.value;
  if (!goal) return v;
  const rule = GOAL_CTA[goal];
  if (!rule) return v;
  const ctas = extractCtaTexts(html);
  const joined = ctas.join(" | ");
  if (!rule.good.test(joined)) {
    v.push({
      code: "CONVERSION_GOAL_IGNORED",
      dimension: "intent",
      severity: "HIGH",
      message: `Objetivo "${goal}" identificado, mas nenhum CTA coerente foi encontrado.`,
      evidence: joined.slice(0, 160),
      repair: `Reorganize a hierarquia da página em torno do objetivo "${goal}" e use CTAs coerentes (não genéricos).`,
    });
  } else if (rule.bad.test(joined)) {
    v.push({
      code: "CTA_CONTRADICTS_GOAL",
      dimension: "intent",
      severity: "MEDIUM",
      message: `CTAs contradizem o objetivo "${goal}".`,
      evidence: joined.slice(0, 160),
      repair: `Remova CTAs incompatíveis com "${goal}".`,
    });
  }
  return v;
}

// ── 13. PREFERÊNCIAS VISUAIS ─────────────────────────────────────────────
export function auditVisual(html: string, ctx: SemanticContext, plannedSections?: number): FidelityViolation[] {
  const v: FidelityViolation[] = [];
  const styles = ctx.visualDirection.styles.map((s) => norm(s));
  const sections = countSections(html);
  const minimal = styles.some((s) => /minimal|clean|limpo|simples/.test(s));
  if (minimal && sections > Math.max(8, (plannedSections ?? 6) + 3)) {
    v.push({
      code: "VISUAL_PREFERENCE_IGNORED",
      dimension: "visual",
      severity: "MEDIUM",
      message: `Preferência "minimalista" identificada e a página saiu carregada (${sections} seções).`,
      repair: "Reduza o número de blocos e aumente o respiro; preserve apenas o essencial.",
    });
  }
  for (const color of ctx.visualDirection.colors) {
    if (!norm(html).includes(norm(color))) {
      // cor pedida por nome pode aparecer como hex — só registramos sinal fraco
      v.push({
        code: "COLOR_PREFERENCE_WEAK",
        dimension: "visual",
        severity: "LOW",
        message: `Cor pedida ("${color}") não é literalmente identificável no CSS final.`,
        repair: `Garanta que a paleta reflita "${color}" como cor real do site.`,
      });
    }
  }
  return v;
}

// ── 12. COPY ─────────────────────────────────────────────────────────────
const CLICHES = [
  "solucoes inovadoras",
  "excelencia em tudo que fazemos",
  "qualidade e compromisso",
  "transformando vidas",
  "o melhor do mercado",
  "seu sucesso e nosso sucesso",
];

export function auditCopy(html: string, ctx: SemanticContext): FidelityViolation[] {
  const v: FidelityViolation[] = [];
  const text = norm(stripHtml(html));
  const found = CLICHES.filter((c) => text.includes(c));
  if (found.length >= 2) {
    v.push({
      code: "GENERIC_COPY",
      dimension: "copy",
      severity: "MEDIUM",
      message: `Copy genérica detectada: ${found.join("; ")}.`,
      repair: "Reescreva a copy a partir do contexto real do negócio, sem clichês de catálogo.",
    });
  }
  if (ctx.positioning.value && ctx.positioning.source === "explicit") {
    const p = norm(ctx.positioning.value).split(" ").filter((w) => w.length > 4)[0];
    if (p && !text.includes(p)) {
      v.push({
        code: "POSITIONING_LOST",
        dimension: "copy",
        severity: "HIGH",
        message: `Posicionamento informado ("${ctx.positioning.value}") não se reflete na copy.`,
        repair: `Ajuste headline e subtítulo para expressar o posicionamento: ${ctx.positioning.value}.`,
      });
    }
  }
  return v;
}

// ── 21/22. ESTRUTURA E METADATA ──────────────────────────────────────────
export function auditStructureAndMetadata(html: string, ctx: SemanticContext): FidelityViolation[] {
  const v: FidelityViolation[] = [];
  const hidden = hiddenTextBlocks(html);
  if (hidden.length) {
    v.push({
      code: "HIDDEN_CONTENT",
      dimension: "constraint",
      severity: "HIGH",
      message: `Conteúdo oculto detectado (${hidden.length} bloco(s)) — pode estar contornando as regras de fidelidade.`,
      evidence: hidden[0]?.slice(0, 120),
      repair: "Remova texto oculto; todo conteúdo deve ser visível e fundamentado.",
    });
  }

  const meta = extractMetadata(html);
  const metaText = [meta.title, meta.description, ...meta.og, ...meta.alts].join(" ");
  for (const pat of FACT_PATTERNS) {
    const hit = firstMatch(metaText, pat.re);
    if (hit && !norm(ctx.sourcePrompt).includes(norm(hit))) {
      v.push({
        code: "INVENTED_FACT_IN_METADATA",
        dimension: "facts",
        severity: "HIGH",
        message: `Metadata contém fato inventado (${pat.label}): "${hit.trim()}".`,
        evidence: hit.trim(),
        provenance: "SYSTEM_GENERATED",
        repair: "Reescreva title/description/OG sem dados comerciais inventados.",
      });
      break;
    }
  }
  if (ctx.brand.value && meta.title && !norm(meta.title).includes(norm(ctx.brand.value).split(" ")[0] ?? "")) {
    v.push({
      code: "METADATA_IDENTITY_MISMATCH",
      dimension: "identity",
      severity: "MEDIUM",
      message: `<title> não reflete a marca "${ctx.brand.value}".`,
      repair: `Inclua "${ctx.brand.value}" no <title> e no og:title.`,
    });
  }
  return v;
}

// ── restrições explícitas do usuário ─────────────────────────────────────
export function auditConstraints(html: string, ctx: SemanticContext): FidelityViolation[] {
  const v: FidelityViolation[] = [];
  const visible = stripHtml(html);
  for (const c of ctx.constraints) {
    const t = norm(c.target);
    const present =
      (t.includes("depoiment") && /<blockquote|depoiment/i.test(html)) ||
      (t.includes("preco") && PRICE_RE.test(visible)) ||
      (t.includes("anima") && /@keyframes|animation\s*:/i.test(html)) ||
      (t.includes("card") && /class="[^"]*\bcard\b/i.test(html)) ||
      (t.length > 3 && norm(visible).includes(t));
    if (c.kind === "forbid" && present) {
      v.push({
        code: "USER_CONSTRAINT_VIOLATED",
        dimension: "constraint",
        severity: "CRITICAL",
        message: `Restrição explícita desrespeitada: "${c.quote}".`,
        repair: `Remova completamente "${c.target}" — o usuário proibiu explicitamente.`,
      });
    }
    if (c.kind === "require" && !present) {
      v.push({
        code: "USER_REQUIREMENT_MISSING",
        dimension: "constraint",
        severity: "HIGH",
        message: `Exigência explícita não atendida: "${c.quote}".`,
        repair: `Inclua obrigatoriamente "${c.target}".`,
      });
    }
  }
  return v;
}
