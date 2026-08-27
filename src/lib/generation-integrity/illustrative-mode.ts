/**
 * NEXORA — ILLUSTRATIVE MODE (briefing raso).
 *
 * Regra de bom senso: quando o prompt é mínimo ("cria um site de barbearia"),
 * o usuário não forneceu nada para ser fiel — nesse caso a Nexora PODE compor
 * conteúdo ilustrativo plausível e profissional (serviços, números genéricos,
 * faixas de preço, depoimentos ilustrativos).
 *
 * O que continua PROIBIDO mesmo em briefing raso (dado de contato falso engana
 * o visitante e prejudica o negócio real):
 *   telefone, e-mail, endereço/CEP e promoções/descontos inventados.
 */
import type { FidelityViolation } from "../generation-fidelity/types";
import type { SemanticContext } from "../prompt-intelligence/types";
import type { CleanGenerationContext } from "../semantic-sanitizer/types";

/** Códigos que NUNCA podem ser liberados, nem em modo ilustrativo. */
const HARD_BLOCKED = [
  "PHONE",
  "EMAIL",
  "ADDRESS",
  "CEP",
  "PROMO",
  "PROMOTION",
  "WHATSAPP",
];

const isFactCode = (code: string): boolean =>
  code.startsWith("UNKNOWN_FACT") ||
  code === "UNAUTHORIZED_FACT" ||
  code.startsWith("INVENTED") ||
  code === "EXTRA_TESTIMONIALS";

const isHardBlocked = (code: string): boolean => HARD_BLOCKED.some((k) => code.includes(k));

const WORD_RE = /[\wà-ÿ]+/gi;

/**
 * O briefing é raso? (prompt curto + nenhum dado concreto fornecido)
 */
export function isSparseBriefing(args: {
  ctx?: SemanticContext | null;
  clean?: CleanGenerationContext | null;
  sessionContext?: string;
}): boolean {
  const { ctx, clean } = args;
  const prompt = (ctx?.sourcePrompt ?? "").trim();
  if (!prompt) return true;

  const words = prompt.match(WORD_RE)?.length ?? 0;
  if (words > 25) return false;
  if ((args.sessionContext ?? "").match(WORD_RE)?.length ?? 0) {
    if ((args.sessionContext ?? "").match(WORD_RE)!.length > 25) return false;
  }

  const provided =
    (ctx?.facts?.length ?? 0) +
    (ctx?.services?.length ?? 0) +
    (ctx?.products?.length ?? 0) +
    (ctx?.differentials?.length ?? 0) +
    (ctx?.socialProof?.testimonials?.length ?? 0) +
    (ctx?.socialProof?.numbers?.length ?? 0) +
    (ctx?.socialProof?.prices?.length ?? 0) +
    (clean?.services?.length ?? 0) +
    (clean?.products?.length ?? 0) +
    (clean?.facts?.length ?? 0);

  const hasContact = Boolean(
    ctx?.contact?.phone || ctx?.contact?.email || ctx?.contact?.whatsapp || clean?.location,
  );

  return provided === 0 && !hasContact;
}

/**
 * Em modo ilustrativo, violações de "fato sem origem" deixam de bloquear —
 * exceto contato, endereço e promoção, que permanecem críticos.
 */
export function filterIllustrativeViolations(violations: FidelityViolation[]): FidelityViolation[] {
  return violations.filter((v) => !isFactCode(v.code) || isHardBlocked(v.code));
}
