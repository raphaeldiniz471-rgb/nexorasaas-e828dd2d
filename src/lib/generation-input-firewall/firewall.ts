/**
 * NEXORA V40.2 — GENERATION INPUT FIREWALL.
 *
 * Barreira arquitetural entre INTERPRETAÇÃO e GERAÇÃO.
 * O gerador recebe: cleanGenerationContext + compositionDirective +
 * safeGenerationInstructions. Nunca o rawPrompt como conteúdo.
 */
import type { SemanticContext } from "../prompt-intelligence/types";
import { looksLikeInstruction, normalize } from "../semantic-sanitizer/patterns";
import type { CleanGenerationContext } from "../semantic-sanitizer/types";
import { instructionFragments, factualFragments } from "../generation-integrity/fragments";
import { buildBrandEntity, stripBrandFragments } from "./brand-entity";
import { INSTRUCTION_COPY_PATTERNS, TEMPLATE_COPY_PATTERNS, matchesAny } from "./patterns";
import type { GenerationInput, TypedContextValue } from "./types";

const val = (
  value: string,
  type: TypedContextValue["type"],
  o: Partial<Omit<TypedContextValue, "value" | "type">> = {},
): TypedContextValue => ({
  value,
  type,
  source: o.source ?? "explicit",
  confidence: o.confidence ?? 0.9,
  publishable: o.publishable ?? false,
  derivable: o.derivable ?? true,
  ...(o.reason ? { reason: o.reason } : {}),
});

const sentencesOf = (s: string): string[] =>
  String(s ?? "")
    .split(/(?<=[.!?\n])\s+|\n+/)
    .map((x) => x.replace(/\s+/g, " ").trim())
    .filter((x) => x.length > 2);

/**
 * Frases longas do prompt são DADO CONTEXTUAL, nunca copy.
 * "A ideia é passar confiança..." não pode virar heading.
 */
function hasFactInSentence(sentence: string): boolean {
  return factualFragments(sentence).length > 0;
}

function contextualSentences(prompt: string): string[] {
  return sentencesOf(prompt).filter((s) => s.split(" ").length >= 5);
}

export function buildGenerationInput(
  clean: CleanGenerationContext,
  ctx: SemanticContext,
): GenerationInput {
  const prompt = ctx.sourcePrompt ?? "";
  const brand = buildBrandEntity(clean.brandName);

  const facts: TypedContextValue[] = [];
  const goals: TypedContextValue[] = [];
  const preferences: TypedContextValue[] = [];
  const constraints: TypedContextValue[] = [];
  const instructions: TypedContextValue[] = [];

  if (brand)
    facts.push(
      val(brand.canonicalName, "BRAND_IDENTITY", { confidence: clean.brandConfidence || 0.95, publishable: true }),
    );
  if (clean.businessType) facts.push(val(clean.businessType, "BUSINESS_FACT", { publishable: true, confidence: 0.95 }));
  if (clean.audience) facts.push(val(clean.audience, "AUDIENCE", { publishable: true }));
  if (clean.location) facts.push(val(clean.location, "LOCATION", { publishable: true }));
  if (clean.positioning) preferences.push(val(clean.positioning, "POSITIONING", { publishable: false, derivable: true }));
  if (clean.desiredFeeling)
    preferences.push(
      val(clean.desiredFeeling, "TONE", { publishable: false, derivable: true, reason: "direção criativa, nunca texto" }),
    );
  if (clean.tone && clean.tone !== clean.desiredFeeling)
    preferences.push(val(clean.tone, "TONE", { publishable: false, derivable: true }));
  if (clean.businessGoal) goals.push(val(clean.businessGoal, "BUSINESS_GOAL", { publishable: false, derivable: true }));
  if (clean.conversionGoal)
    goals.push(val(clean.conversionGoal, "CONVERSION_GOAL", { publishable: false, derivable: true }));

  for (const c of ctx.constraints ?? [])
    constraints.push(
      val(`${c.kind}: ${c.target}`, "CONSTRAINT", { publishable: false, derivable: true, reason: "restringe, não vira texto" }),
    );

  const services = stripBrandFragments(clean.services, brand).map((s) =>
    val(s, "SERVICE", { publishable: true, confidence: 0.95 }),
  );
  const products = stripBrandFragments(clean.products, brand).map((s) =>
    val(s, "PRODUCT", { publishable: true, confidence: 0.95 }),
  );
  const differentials = stripBrandFragments(clean.differentials, brand).map((s) =>
    val(s, "CONTENT", { publishable: true, confidence: 0.85 }),
  );

  // Instruções: execução apenas, derivable = false.
  // A extração é por FRAGMENTO: uma frase mista ("Crie um site para a Torque
  // Garage, uma oficina...") perde só a parte operacional, nunca o fato.
  const forbiddenLiterals = new Set<string>(clean.forbiddenLiterals);
  for (const frag of instructionFragments(prompt)) {
    instructions.push(val(frag, "INSTRUCTION", { publishable: false, derivable: false, confidence: 1 }));
    forbiddenLiterals.add(frag.replace(/[.!?]+$/, "").trim());
  }
  for (const s of sentencesOf(prompt)) {
    if (matchesAny(s, INSTRUCTION_COPY_PATTERNS) && looksLikeInstruction(s) && !hasFactInSentence(s))
      forbiddenLiterals.add(s.replace(/[.!?]+$/, "").trim());
  }
  // Frases contextuais longas: podem ser compreendidas, nunca copiadas.
  for (const s of contextualSentences(prompt)) forbiddenLiterals.add(s.replace(/[.!?]+$/, "").trim());
  // Padrões de template contaminado.
  for (const re of [...INSTRUCTION_COPY_PATTERNS, ...TEMPLATE_COPY_PATTERNS]) {
    const m = re.exec(prompt);
    if (m) forbiddenLiterals.add(m[0]);
  }
  forbiddenLiterals.add("quero criar um site");
  forbiddenLiterals.add("quero quero criar um");
  forbiddenLiterals.add("conheça o trabalho nesta página");
  if (brand) forbiddenLiterals.add(`${brand.canonicalName} com método`);

  const allowed = [...facts, ...services, ...products, ...differentials].filter((v) => v.publishable);
  const forbidden = [...instructions, ...preferences, ...goals, ...constraints];

  const safeGenerationInstructions = [
    "Criar o site a partir dos VALORES tipados abaixo.",
    "Compreender → derivar → escrever. Nunca compreender → copiar.",
    "Instruções do usuário orientam a execução; nunca viram conteúdo do site.",
    "Preferências e objetivos moldam tom, hierarquia e CTA; nunca aparecem literalmente.",
    "Informação ausente é omitida — jamais inventada e jamais substituída pelo pedido original.",
  ];

  return {
    version: "V40.2",
    brand,
    allowed,
    forbidden,
    instructions,
    facts,
    preferences,
    constraints,
    goals,
    services,
    products,
    missing: Object.keys(ctx.missingInformation ?? {}),
    forbiddenLiterals: [...forbiddenLiterals].filter((f) => f.length >= 4).slice(0, 80),
    safeGenerationInstructions,
  };
}

/** Bloco entregue ao gerador: instrução separada de conteúdo. */
export function buildFirewallDirective(input: GenerationInput): string {
  const L: string[] = [];
  L.push("\n\n═══ ENTRADA AUTORIZADA DE GERAÇÃO (V40.2 — INPUT FIREWALL) ═══");
  L.push(
    "O pedido original do usuário NÃO é fonte de texto. Use apenas os valores abaixo; escreva copy nova derivada deles.",
  );
  L.push("\nINSTRUCTION (execução, nunca conteúdo):");
  input.safeGenerationInstructions.forEach((i) => L.push(`- ${i}`));
  if (input.brand) {
    L.push(
      `\nBRAND_IDENTITY (entidade indivisível): ${input.brand.canonicalName}. Nunca separe em "${input.brand.tokens.join('", "')}" como serviço, categoria, produto ou título independente.`,
    );
  } else {
    L.push("\nBRAND_IDENTITY: unknown — não invente marca e não use uma frase do pedido como nome.");
  }
  const list = (label: string, items: typeof input.facts) =>
    items.length ? L.push(`\n${label}:\n${items.map((i) => `- ${i.value}`).join("\n")}`) : 0;
  list("FACT (publicável, derivável)", input.facts.filter((f) => f.type !== "BRAND_IDENTITY"));
  list("SERVICES (publicável)", input.services);
  list("PRODUCTS (publicável)", input.products);
  list("GOAL (não publicável · orienta CTA e hierarquia)", input.goals);
  list("PREFERENCE (não publicável · direção criativa)", input.preferences);
  list("CONSTRAINT (não publicável · restringe o resultado)", input.constraints);
  if (input.missing.length) L.push(`\nMISSING (omitir — nunca inventar): ${input.missing.join(", ")}`);
  L.push(
    "\nPROIBIDO: copiar frases do pedido, publicar instruções, usar rótulos internos como título, fragmentar o nome da marca, usar copy de template só para preencher seção, e usar placeholders.",
  );
  if (input.forbiddenLiterals.length)
    L.push(
      `TEXTOS LITERAIS PROIBIDOS NO HTML:\n${input.forbiddenLiterals.slice(0, 40).map((f) => `- "${f}"`).join("\n")}`,
    );
  return L.join("\n");
}

/**
 * Remove do texto enviado ao gerador as frases operacionais do usuário.
 * O prompt bruto continua existindo para log/auditoria — não para copy.
 */
export function redactRawPromptForGeneration(prompt: string): string {
  // Redação por FRAGMENTO: instruções saem, fatos da mesma frase permanecem.
  return factualFragments(prompt).join(". ").trim();
}

/** Utilitário de auditoria: o valor pode originar copy? */
export const canDerive = (v: TypedContextValue): boolean => v.derivable;

export const isPublishable = (v: TypedContextValue): boolean => v.publishable;

export const brandTokenSet = (input: GenerationInput): Set<string> =>
  new Set((input.brand?.tokens ?? []).map((t) => normalize(t)));
