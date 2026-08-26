/**
 * NEXORA V41 (+V40.2) — FIREWALL LEAKAGE AUDITOR.
 *
 * Fidelidade não é só "conteúdo presente": importa COMO o conteúdo foi
 * produzido. Detecta INSTRUCTION_LEAK, RAW_PROMPT_LEAK, LABEL_LEAK,
 * BRAND_FRAGMENT_LEAK, TEMPLATE_LEAK, CONTEXT_REPETITION_LEAK e
 * DERIVATION_VIOLATION.
 */
import { isBrandFragment } from "../generation-input-firewall/brand-entity";
import {
  GENERIC_COPY_PATTERNS,
  INSTRUCTION_COPY_PATTERNS,
  TEMPLATE_COPY_PATTERNS,
  isContaminatedLabel,
  matchesAny,
} from "../generation-input-firewall/patterns";
import type { GenerationInput } from "../generation-input-firewall/types";
import { normalize } from "../semantic-sanitizer/patterns";
import { extractMetadata, stripHtml } from "./rules";
import type { FidelityViolation } from "./types";

const push = (
  out: FidelityViolation[],
  code: string,
  severity: FidelityViolation["severity"],
  message: string,
  evidence: string,
  repair: string,
): void => {
  out.push({
    code,
    dimension: "content",
    severity,
    message,
    evidence: evidence.slice(0, 160),
    repair,
    provenance: "SYSTEM_GENERATED",
  });
};

export function auditFirewallLeakage(html: string, input?: GenerationInput): FidelityViolation[] {
  const v: FidelityViolation[] = [];
  if (!input) return v;

  const text = stripHtml(html);
  const n = normalize(text);
  const meta = extractMetadata(html);
  const headings = meta.headings.map((h) => h.trim()).filter(Boolean);

  // 1. INSTRUCTION_LEAK — instrução virou copy.
  const instrHit = matchesAny(text, INSTRUCTION_COPY_PATTERNS);
  if (instrHit) {
    push(
      v,
      "INSTRUCTION_LEAK",
      "CRITICAL",
      "Uma instrução do usuário foi publicada como conteúdo do site.",
      instrHit,
      `Remova "${instrHit}". Instruções orientam a execução; nunca viram texto.`,
    );
  }
  for (const i of input.instructions) {
    if (i.value.length >= 10 && n.includes(normalize(i.value).slice(0, 40))) {
      push(
        v,
        "DERIVATION_VIOLATION",
        "CRITICAL",
        "Conteúdo derivado de um campo com derivable = false (instrução).",
        i.value,
        "Reescreva a seção usando apenas FACT/SERVICE/PRODUCT; a instrução não é fonte de copy.",
      );
      break;
    }
  }

  // 2. RAW_PROMPT_LEAK — trecho literal do prompt no site.
  for (const literal of input.forbiddenLiterals) {
    if (literal.length < 18) continue;
    const key = normalize(literal).slice(0, 48);
    if (key && n.includes(key)) {
      push(
        v,
        "RAW_PROMPT_LEAK",
        "CRITICAL",
        "Trecho literal do pedido original apareceu no site sem derivação.",
        literal,
        `Substitua "${literal.slice(0, 60)}…" por copy nova que expresse o mesmo significado.`,
      );
      break;
    }
  }

  // 3. LABEL_LEAK — rótulo interno como heading isolado.
  const labelLeak = headings.find((h) => isContaminatedLabel(h));
  if (labelLeak) {
    push(
      v,
      "LABEL_LEAK",
      "HIGH",
      "Rótulo estrutural interno foi usado como título de conteúdo.",
      labelLeak,
      `Troque o título "${labelLeak}" por uma frase real do negócio.`,
    );
  }

  // 4. BRAND_FRAGMENT_LEAK — parte do nome tratada como entidade.
  if (input.brand && input.brand.tokens.length > 1) {
    const frag = headings.find((h) => isBrandFragment(h, input.brand));
    if (frag) {
      push(
        v,
        "BRAND_FRAGMENT_LEAK",
        "HIGH",
        `O nome "${input.brand.canonicalName}" foi fragmentado em conteúdo independente.`,
        frag,
        `Use sempre "${input.brand.canonicalName}" inteiro; "${frag}" não é serviço nem categoria.`,
      );
    }
  }

  // 5. TEMPLATE_LEAK — copy de template sem justificativa.
  const tpl = matchesAny(text, TEMPLATE_COPY_PATTERNS);
  if (tpl) {
    push(
      v,
      "TEMPLATE_LEAK",
      "HIGH",
      "Texto de template genérico apareceu sem fundamento contextual.",
      tpl,
      `Remova "${tpl}" e escreva a chamada real dessa seção.`,
    );
  }
  // Copy genérica em sequência (preenchimento de template).
  const genericHits = GENERIC_COPY_PATTERNS.filter((re) => re.test(text)).length;
  if (genericHits >= 3) {
    push(
      v,
      "TEMPLATE_LEAK_GENERIC",
      "MEDIUM",
      "Várias frases genéricas de preenchimento aparecem em sequência.",
      `${genericHits} padrões genéricos`,
      "Reescreva os títulos e CTAs a partir do que o negócio realmente oferece.",
    );
  }

  // 6. CONTEXT_REPETITION_LEAK — mesma frase do contexto repetida mecanicamente.
  const counts = new Map<string, number>();
  for (const h of headings) {
    const k = normalize(h);
    if (k.split(" ").length < 3) continue;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const repeated = [...counts.entries()].find(([, c]) => c >= 3);
  if (repeated) {
    push(
      v,
      "CONTEXT_REPETITION_LEAK",
      "MEDIUM",
      "A mesma frase se repete mecanicamente em várias seções.",
      repeated[0],
      "Varie a copy: cada seção precisa de um ângulo próprio.",
    );
  }

  return v;
}
