/**
 * DETECÇÃO SEMÂNTICA UNIVERSAL.
 *
 * Não é blacklist de frases: cada fragmento recebe SINAIS (imperativo de
 * geração, metalinguagem, referência ao processo/IA, linguagem de requisito,
 * similaridade com instruções internas) e um leakage_score contínuo.
 */
import {
  GENERATION_VERBS,
  META_TERMS,
  PROCESS_PHRASES,
  REQUIREMENT_PHRASES,
  SELF_REFERENCE_TERMS,
  VISITOR_IMPERATIVES,
  normalize,
} from "./lexicon";
import type { ContentProvenance, LeakageClassification, LeakageSignal } from "./types";

const GEN_VERB_SET = new Set(GENERATION_VERBS.map((v) => normalize(v)));
const VISITOR_SET = new Set(VISITOR_IMPERATIVES.map((v) => normalize(v)));

const containsAny = (n: string, terms: string[]): string | null => {
  for (const t of terms) {
    const nt = normalize(t);
    if (!nt) continue;
    const re = new RegExp(`(?:^|\\s)${nt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:\\s|$)`);
    if (re.test(n)) return t;
  }
  return null;
};

/** Verbo de geração usado como comando (posição inicial ou logo após negação). */
function generationImperative(n: string): boolean {
  const words = n.split(" ");
  const head = words[0] ?? "";
  if (GEN_VERB_SET.has(head) && !VISITOR_SET.has(head)) return true;
  // "não utilize", "nunca crie", "sempre use", "please create"
  for (let i = 0; i < Math.min(words.length - 1, 4); i++) {
    const w = words[i] ?? "";
    if (["nao", "nunca", "sempre", "jamais", "por", "favor", "please", "do", "not", "no", "evite", "tambem"].includes(w)) {
      const next = words[i + 1] ?? "";
      if (GEN_VERB_SET.has(next) && !VISITOR_SET.has(next)) return true;
    }
  }
  return false;
}

/** Similaridade semântica (bag-of-words + bigramas) contra instruções internas. */
export function semanticSimilarity(a: string, b: string): number {
  const ta = normalize(a).split(" ").filter((w) => w.length > 2);
  const tb = normalize(b).split(" ").filter((w) => w.length > 2);
  if (!ta.length || !tb.length) return 0;
  const bg = (t: string[]): string[] => t.slice(1).map((w, i) => `${t[i]} ${w}`);
  const A = new Set([...ta, ...bg(ta)]);
  const B = new Set([...tb, ...bg(tb)]);
  let inter = 0;
  for (const x of A) if (B.has(x)) inter += 1;
  // contenção: instrução curta dentro de texto longo também é vazamento
  return Math.max(inter / (A.size + B.size - inter), inter / Math.min(A.size, B.size));
}

export type FragmentVerdict = {
  classification: LeakageClassification;
  provenance: ContentProvenance;
  leakageScore: number;
  signals: LeakageSignal[];
};

const CLEAN: FragmentVerdict = {
  classification: "clean",
  provenance: "generated_content",
  leakageScore: 0,
  signals: [],
};

/**
 * Classifica um fragmento de conteúdo destinado ao visitante.
 * `internal` = instruções SYSTEM/BUILDER/usuário desta geração (paráfrase e
 * tradução são pegas pela similaridade, não por igualdade literal).
 */
export function classifyContentFragment(
  raw: string,
  opts: { internal?: string[]; allowedLiterals?: string[] } = {},
): FragmentVerdict {
  const text = String(raw ?? "").trim();
  if (text.length < 3) return CLEAN;
  const n = normalize(text);
  if (!n) return CLEAN;

  // conteúdo explicitamente autorizado pelo usuário nunca é bloqueado
  for (const lit of opts.allowedLiterals ?? []) {
    const nl = normalize(lit);
    if (nl.length > 8 && (nl === n || n.includes(nl))) return CLEAN;
  }

  const signals: LeakageSignal[] = [];
  let score = 0;

  const imperative = generationImperative(n);
  const meta = containsAny(n, META_TERMS);
  const self = containsAny(n, SELF_REFERENCE_TERMS);
  const process = containsAny(n, PROCESS_PHRASES);
  const requirement = containsAny(n, REQUIREMENT_PHRASES);

  if (imperative) {
    signals.push("GENERATION_IMPERATIVE");
    score += meta ? 0.65 : 0.3;
  }
  if (meta) {
    signals.push("META_LANGUAGE");
    score += imperative ? 0.2 : 0.25;
  }
  if (self) {
    signals.push("SELF_REFERENCE");
    score += 0.7;
  }
  if (process) {
    signals.push("PROCESS_REFERENCE");
    score += 0.5;
  }
  if (requirement && (meta || imperative)) {
    signals.push("REQUIREMENT_LANGUAGE");
    score += 0.4;
  }

  // similaridade com instruções internas → cópia, paráfrase ou tradução
  let bestSim = 0;
  for (const instr of opts.internal ?? []) {
    if (normalize(instr).length < 12) continue;
    const s = semanticSimilarity(text, instr);
    if (s > bestSim) bestSim = s;
  }
  if (bestSim >= 0.72) {
    signals.push("RECOMPOSED_INSTRUCTION");
    score += 0.75;
  } else if (bestSim >= 0.5) {
    signals.push("INTERNAL_SIMILARITY");
    score += 0.4;
  }

  const leakageScore = Math.min(1, Number(score.toFixed(2)));
  const classification: LeakageClassification =
    leakageScore >= 0.6 ? "leak" : leakageScore >= 0.35 ? "suspicious" : "clean";

  const provenance: ContentProvenance =
    classification === "clean"
      ? "generated_content"
      : signals.includes("SELF_REFERENCE") || signals.includes("PROCESS_REFERENCE")
        ? "system_instruction"
        : "builder_instruction";

  return { classification, provenance, leakageScore, signals };
}

/** Atalho universal usado também pelo renderer (segunda linha de defesa). */
export const isLeakedInstruction = (text: string, internal?: string[]): boolean =>
  classifyContentFragment(text, { internal: internal ?? [] }).classification === "leak";
