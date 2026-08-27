/**
 * NEXORA — REGISTRO CENTRAL DE PROVENIÊNCIA.
 *
 * Todo conteúdo factual utilizado na geração tem origem rastreável.
 * sessionContext e briefing NÃO são uma segunda entrada não sanitizada:
 * passam pela mesma classificação → sanitização → proveniência → firewall.
 */
import type { GenerationInput } from "../generation-input-firewall/types";
import type { SemanticContext } from "../prompt-intelligence/types";
import { normalize } from "../semantic-sanitizer/patterns";
import type { CleanGenerationContext } from "../semantic-sanitizer/types";
import { factualFragments } from "./fragments";
import { isSparseBriefing } from "./illustrative-mode";
import type { FactUnit, ProvenanceLedger, ProvenanceSource } from "./types";

const NUM_RE = /\d[\d.,]*/g;

const numbersOf = (s: string): string[] =>
  (s.match(NUM_RE) ?? []).map((n) => n.replace(/[.,](?=\d{3}\b)/g, "").replace(/[.,]$/, ""));

export function makeUnit(
  value: string,
  type: string,
  source: ProvenanceSource,
  derivedFrom: string[],
  o: { confidence?: number; publishable?: boolean; derivable?: boolean } = {},
): FactUnit {
  return {
    value,
    type,
    source,
    confidence: o.confidence ?? 0.9,
    publishable: o.publishable ?? source === "USER_PROVIDED",
    derivable: o.derivable ?? source !== "UNKNOWN",
    derivedFrom,
  };
}

/**
 * Classifica o histórico de sessão / briefing.
 * Só fragmentos FACTUAIS entram como evidência; instruções viram comportamento.
 */
export function classifySessionContext(sessionContext: string): FactUnit[] {
  return factualFragments(sessionContext).map((f) =>
    makeUnit(f, "CONTENT", "USER_PROVIDED", ["session"], { confidence: 0.8, publishable: true }),
  );
}

export function buildProvenanceLedger(args: {
  clean: CleanGenerationContext;
  ctx: SemanticContext;
  firewall?: GenerationInput;
  sessionContext?: string;
}): ProvenanceLedger {
  const { clean, ctx } = args;
  const prompt = ctx.sourcePrompt ?? "";
  const session = args.sessionContext ?? "";

  const units: FactUnit[] = [];
  const add = (
    value: string | null | undefined,
    type: string,
    source: ProvenanceSource,
    derivedFrom: string[],
    o?: { publishable?: boolean; derivable?: boolean; confidence?: number },
  ) => {
    const v = String(value ?? "").trim();
    if (v) units.push(makeUnit(v, type, source, derivedFrom, o));
  };

  if (clean.brandName)
    add(clean.brandName, "BRAND_IDENTITY", "USER_PROVIDED", ["prompt"], {
      confidence: clean.brandConfidence || 0.99,
      publishable: true,
    });
  add(clean.businessType, "BUSINESS_FACT", "USER_PROVIDED", ["prompt"], { publishable: true });
  add(clean.audience, "AUDIENCE", "USER_PROVIDED", ["prompt"], { publishable: true });
  add(clean.location, "LOCATION", "USER_PROVIDED", ["prompt"], { publishable: true });
  add(clean.positioning, "POSITIONING", "USER_PREFERENCE", ["prompt"], { publishable: false });
  add(clean.desiredFeeling, "TONE", "USER_PREFERENCE", ["prompt"], { publishable: false });
  add(clean.businessGoal, "BUSINESS_GOAL", "USER_INTENT", ["prompt"], { publishable: false });
  add(clean.conversionGoal, "CONVERSION_GOAL", "USER_INTENT", ["prompt"], { publishable: false });
  for (const s of clean.services) add(s, "SERVICE", "USER_PROVIDED", ["prompt"], { publishable: true });
  for (const p of clean.products) add(p, "PRODUCT", "USER_PROVIDED", ["prompt"], { publishable: true });
  for (const d of clean.differentials) add(d, "CONTENT", "USER_PROVIDED", ["prompt"], { publishable: true });
  for (const f of clean.facts) add(f.value, f.semanticType, "USER_PROVIDED", ["prompt"], { publishable: f.publishable });
  for (const c of ctx.constraints ?? [])
    add(`${c.kind}: ${c.target}`, "CONSTRAINT", "USER_CONSTRAINT", ["prompt"], { publishable: false });
  for (const i of ctx.inferences ?? [])
    add(i.value, i.key, "AI_DERIVED", [`inference:${i.basis}`], { publishable: false, confidence: i.confidence });
  for (const b of clean.blocked)
    units.push(makeUnit(b.value, b.semanticType, "UNKNOWN", ["blocked"], { publishable: false, derivable: false }));

  units.push(...classifySessionContext(session));

  const evidenceRaw = `${prompt}\n${session}`;
  const evidence = normalize(evidenceRaw);
  const evidenceNumbers = new Set(numbersOf(evidenceRaw));

  const contactCtx = ctx.contact ?? { phone: null, email: null, whatsapp: null, social: [] };
  const missing = ctx.missingInformation ?? {};

  return {
    units,
    evidence,
    evidenceNumbers,
    brandName: clean.brandName,
    testimonialsAvailable: (ctx.socialProof?.testimonials?.length ?? 0) > 0,
    contact: {
      phone: Boolean(contactCtx.phone || contactCtx.whatsapp),
      email: Boolean(contactCtx.email),
      address: Boolean(clean.location) && !("address" in missing),
      hours: !("opening_hours" in missing) && /\b\d{1,2}\s*(?:h|:\d{2})\b/i.test(evidenceRaw),
    },
    pricing: (ctx.socialProof?.prices?.length ?? 0) > 0,
    // A composição pode sempre criar conteúdo ilustrativo plausível; apenas
    // contato/endereço/promoção fictícios continuam bloqueados.
    illustrative: true,
  };
}

/** O texto tem fundamento no que o usuário forneceu? */
export function hasEvidence(ledger: ProvenanceLedger, value: string): boolean {
  const v = normalize(value);
  if (!v) return false;
  if (ledger.evidence.includes(v)) return true;
  const nums = numbersOf(value);
  if (nums.length) return nums.every((n) => ledger.evidenceNumbers.has(n));
  return ledger.units.some((u) => u.source === "USER_PROVIDED" && normalize(u.value).includes(v));
}

/** Origem de uma afirmação encontrada no HTML. */
export function resolveProvenance(ledger: ProvenanceLedger, claim: string): ProvenanceSource {
  if (hasEvidence(ledger, claim)) return "USER_PROVIDED";
  return "UNKNOWN";
}

/** Copy derivada legítima: linguagem nova a partir de preferências/posicionamento. */
export function derivedCopyUnit(value: string, derivedFrom: string[]): FactUnit {
  return makeUnit(value, "GENERATED_COPY", "AI_DERIVED", derivedFrom, {
    confidence: 0.94,
    publishable: true,
    derivable: true,
  });
}
