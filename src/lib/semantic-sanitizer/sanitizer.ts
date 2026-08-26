/**
 * NEXORA V40.1 — SEMANTIC CONTEXT SANITIZER.
 *
 * Prompt → V40 Interpreter → Semantic Context → **V40.1 Sanitizer** →
 * Clean Generation Context → V39 Composition → Generation → V41 Fidelity.
 *
 * Remove do caminho da geração: instruções, rótulos, chaves, placeholders,
 * nomes de campos, texto operacional, mensagens internas e comandos.
 */
import type { SemanticContext } from "../prompt-intelligence/types";
import { validateBrandName } from "./brand-validation";
import { classifyFragment, extractDesiredFeeling, unit } from "./classifier";
import {
  BUSINESS_GOALS,
  SPECIFIC_BUSINESS_TERMS,
  isInternalField,
  isUiLabel,
  looksLikeInstruction,
  normalize,
} from "./patterns";
import type { CleanGenerationContext, ContentUnit, SanitizedResult } from "./types";

const sentencesOf = (s: string): string[] =>
  String(s ?? "")
    .split(/(?<=[.!?\n])\s+|\n+/)
    .map((x) => x.replace(/\s+/g, " ").trim())
    .filter((x) => x.length > 2);

/** Mantém apenas itens que são conteúdo real (não rótulo, não instrução, não campo interno). */
function cleanList(items: string[]): { kept: string[]; blocked: ContentUnit[] } {
  const kept: string[] = [];
  const blocked: ContentUnit[] = [];
  const seen = new Set<string>();
  for (const raw of items) {
    const value = String(raw ?? "").replace(/\s+/g, " ").trim();
    const n = normalize(value);
    if (!n || n.length < 2) continue;
    if (isUiLabel(value) || isInternalField(value) || looksLikeInstruction(value)) {
      blocked.push(classifyFragment(value));
      continue;
    }
    if (seen.has(n)) continue; // normalização semântica: não duplicar valor
    seen.add(n);
    kept.push(value);
  }
  return { kept, blocked };
}

/** Preserva a palavra específica do usuário ("cafeteria" ≠ "restaurante"). */
function refineBusinessType(prompt: string, fallback: string | null): string | null {
  for (const term of SPECIFIC_BUSINESS_TERMS) {
    const re = new RegExp(`\\b${term}\\b`, "i");
    const m = re.exec(prompt);
    if (m) return m[0].toLowerCase();
  }
  return fallback;
}

function detectBusinessGoal(prompt: string): string | null {
  for (const { goal, re } of BUSINESS_GOALS) if (re.test(prompt)) return goal;
  return null;
}

export function sanitizeSemanticContext(ctx: SemanticContext): SanitizedResult {
  const prompt = ctx.sourcePrompt ?? "";
  const units: ContentUnit[] = [];
  const blocked: ContentUnit[] = [];

  // 1. Identidade — evidência obrigatória, contaminação proibida.
  const brand = validateBrandName(ctx.brand.value, prompt);
  if (brand.value) units.push(unit(brand.value, "BRAND_IDENTITY", { confidence: brand.confidence }));
  else if (ctx.brand.value) blocked.push(classifyFragment(ctx.brand.value));

  // 2. Negócio / público / posicionamento.
  const businessType = refineBusinessType(prompt, ctx.business.value);
  if (businessType) units.push(unit(businessType, "BUSINESS_FACT", { confidence: 0.95 }));
  const audience = ctx.audience.source === "explicit" ? ctx.audience.value : null;
  if (audience) units.push(unit(audience, "AUDIENCE", { confidence: ctx.audience.confidence }));
  const positioning = ctx.positioning.value;
  if (positioning) units.push(unit(positioning, "POSITIONING", { confidence: ctx.positioning.confidence }));

  // 3. Sensação desejada — influencia estética; NUNCA vira texto literal.
  const desiredFeeling = extractDesiredFeeling(prompt) ?? (ctx.visualDirection.mood[0] ?? null);
  if (desiredFeeling) {
    units.push(unit(desiredFeeling, "TONE", { confidence: 0.95, reason: "sensação desejada — não publicável" }));
  }
  const tone = ctx.tone.value ?? desiredFeeling;

  // 4. Objetivo de negócio ≠ copy.
  const businessGoal = detectBusinessGoal(prompt);
  if (businessGoal) units.push(unit(businessGoal, "CONVERSION_GOAL", { confidence: 0.9 }));

  // 5. Listas limpas.
  const services = cleanList(ctx.services);
  const products = cleanList(ctx.products);
  const differentials = cleanList(ctx.differentials);
  blocked.push(...services.blocked, ...products.blocked, ...differentials.blocked);
  services.kept.forEach((s) => units.push(unit(s, "SERVICE")));
  products.kept.forEach((s) => units.push(unit(s, "PRODUCT")));

  // 6. Instruções do prompt → nunca publicáveis (mas guiam a execução).
  const forbidden = new Set<string>();
  for (const s of sentencesOf(prompt)) {
    if (looksLikeInstruction(s)) {
      const u = classifyFragment(s);
      blocked.push(u);
      forbidden.add(s.replace(/[.!?]+$/, "").trim());
    }
  }
  if (desiredFeeling) {
    const feelingPhrases = [
      `deseja transmitir ${desiredFeeling}`,
      `quer transmitir ${desiredFeeling}`,
      `desejo transmitir ${desiredFeeling}`,
    ];
    feelingPhrases.forEach((f) => forbidden.add(f));
  }
  if (ctx.brand.value && !brand.value) forbidden.add(ctx.brand.value);

  const clean: CleanGenerationContext = {
    version: "V40.1",
    brandName: brand.value,
    brandConfidence: brand.value ? brand.confidence : 0,
    businessType,
    audience,
    positioning,
    desiredFeeling,
    tone,
    businessGoal,
    conversionGoal: ctx.conversionGoal.value,
    location: ctx.location.value,
    services: services.kept,
    products: products.kept,
    differentials: differentials.kept,
    facts: units.filter((u) => u.publishable),
    blocked,
    forbiddenLiterals: [...forbidden].filter((f) => f.length >= 4).slice(0, 40),
    units,
  };

  // Contexto V40 corrigido — compatível com V39/V41 (sem quebrar contratos).
  const context: SemanticContext = {
    ...ctx,
    brand: brand.value
      ? { value: brand.value, confidence: brand.confidence, source: "explicit" as const, ...(ctx.brand.quote ? { quote: ctx.brand.quote } : {}) }
      : { value: null, confidence: 1, source: "unknown" as const },
    services: services.kept,
    products: products.kept,
    differentials: differentials.kept,
    facts: ctx.facts.filter((f) => {
      if (f.key === "brand_name") return Boolean(brand.value) && normalize(f.value) === normalize(brand.value!);
      if (f.key === "service") return services.kept.some((s) => normalize(s) === normalize(f.value));
      if (f.key === "product") return products.kept.some((s) => normalize(s) === normalize(f.value));
      return !isUiLabel(f.value) && !isInternalField(f.value) && !looksLikeInstruction(f.value);
    }),
  };

  return { clean, context };
}

/** Diretiva de geração baseada em VALORES semânticos limpos — nunca em rótulos internos. */
export function buildSanitizedDirective(clean: CleanGenerationContext): string {
  const L: string[] = [];
  L.push("\n\n═══ CONTEXTO LIMPO DE GERAÇÃO (V40.1 — SANITIZER) ═══");
  L.push(
    "Este bloco contém VALORES semânticos, não rótulos. Nunca escreva no site nomes de campos, classificações, instruções do usuário ou termos operacionais.",
  );
  if (clean.brandName) L.push(`MARCA (identidade validada): ${clean.brandName}. Use exatamente assim no logo, <title> e no copyright do rodapé.`);
  else L.push("MARCA: unknown — não invente nome fantasia; use apenas o nome do projeto e nunca uma frase do pedido como marca.");
  if (clean.businessType) L.push(`TIPO DE NEGÓCIO: ${clean.businessType}`);
  if (clean.audience) L.push(`PÚBLICO: ${clean.audience}`);
  if (clean.positioning) L.push(`POSICIONAMENTO: ${clean.positioning}`);
  if (clean.desiredFeeling)
    L.push(
      `SENSAÇÃO DESEJADA: ${clean.desiredFeeling} — traduza isso em tom de voz, cores e ritmo visual. É PROIBIDO escrever essa palavra ou a frase original como título, subtítulo, card, CTA, rodapé ou metadata.`,
    );
  if (clean.businessGoal) L.push(`OBJETIVO DE NEGÓCIO (interno): ${clean.businessGoal} — molda a experiência, não vira texto literal.`);
  if (clean.services.length) L.push(`SERVIÇOS REAIS: ${clean.services.join(", ")}`);
  if (clean.products.length) L.push(`PRODUTOS REAIS: ${clean.products.join(", ")}`);
  if (clean.differentials.length) L.push(`DIFERENCIAIS REAIS: ${clean.differentials.join(", ")}`);
  L.push(
    "PROIBIDO PUBLICAR (vazamento semântico): instruções do usuário, rótulos de UI usados como dado, nomes de campos internos (brand, business, intent, preferences, constraints, facts, inferences, missingInformation, sections, confidence, validation), placeholders, lorem ipsum e o prompt bruto.",
  );
  if (clean.forbiddenLiterals.length)
    L.push(`TEXTOS LITERAIS PROIBIDOS NO HTML:\n${clean.forbiddenLiterals.map((f) => `- "${f}"`).join("\n")}`);
  L.push(
    'RODAPÉ: o copyright usa somente a identidade da marca quando existir (ex.: "© 2026 Aurora Café"). Nunca use preferência, sensação, instrução ou classificação no rodapé.',
  );
  L.push("Na dúvida entre publicar e não publicar uma informação não essencial: não publique.");
  return L.join("\n");
}
