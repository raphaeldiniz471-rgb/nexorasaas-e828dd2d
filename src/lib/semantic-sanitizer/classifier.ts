/**
 * NEXORA V40.1 — classificação semântica de trechos.
 * Cada unidade de informação carrega: value, semanticType, source, confidence, publishable.
 */
import { PUBLISHABLE_TYPES, type ContentUnit, type SemanticType } from "./types";
import { FEELING_RE, isInternalField, isUiLabel, looksLikeInstruction, normalize } from "./patterns";

export const isPublishableType = (t: SemanticType): boolean => PUBLISHABLE_TYPES.includes(t);

export function unit(
  value: string,
  semanticType: SemanticType,
  opts: { source?: ContentUnit["source"]; confidence?: number; reason?: string; forcePublishable?: boolean } = {},
): ContentUnit {
  const publishable = opts.forcePublishable ?? isPublishableType(semanticType);
  return {
    value,
    semanticType,
    source: opts.source ?? "explicit",
    confidence: opts.confidence ?? 0.9,
    publishable,
    ...(opts.reason ? { reason: opts.reason } : {}),
  };
}

/** Classifica um trecho isolado do prompt. Na dúvida → UNKNOWN (não publicável). */
export function classifyFragment(raw: string): ContentUnit {
  const value = String(raw ?? "").trim();
  const n = normalize(value);
  if (!n) return unit(value, "UNKNOWN", { confidence: 1, reason: "vazio" });

  if (isInternalField(value)) return unit(value, "UNKNOWN", { confidence: 1, reason: "nome de campo interno" });

  FEELING_RE.lastIndex = 0;
  if (FEELING_RE.test(value)) return unit(value, "TONE", { confidence: 0.98, reason: "construção 'deseja transmitir'" });

  if (looksLikeInstruction(value)) return unit(value, "INSTRUCTION", { confidence: 1, reason: "verbo operacional" });

  if (isUiLabel(value)) return unit(value, "UNKNOWN", { confidence: 0.95, reason: "rótulo de UI/conceito estrutural" });

  if (/[\w.+-]+@[\w-]+\.[\w.]{2,}/.test(value) || /\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}/.test(value))
    return unit(value, "CONTACT", { confidence: 0.98 });

  if (/^(?:rua|avenida|av\.|alameda|travessa|pra[çc]a)\b/i.test(value)) return unit(value, "LOCATION", { confidence: 0.95 });

  if (/\b(minimalista|moderno|sofisticado|elegante|clean|escuro|colorido|vibrante|premium|retro|luxuoso)\b/i.test(value))
    return unit(value, "DESIGN_PREFERENCE", { confidence: 0.9 });

  if (/\b(n[ãa]o (?:use|crie|invente|coloque|mostre)|sem |evite|proibido|jamais)\b/i.test(value))
    return unit(value, "CONSTRAINT", { confidence: 0.95 });

  return unit(value, "UNKNOWN", { confidence: 0.5, reason: "contexto insuficiente para classificar" });
}

/** Extrai a sensação desejada de construções "deseja transmitir X". */
export function extractDesiredFeeling(prompt: string): string | null {
  FEELING_RE.lastIndex = 0;
  const m = FEELING_RE.exec(String(prompt ?? ""));
  if (!m?.[1]) return null;
  const v = m[1]
    .split(/\s+(?:e|para|porque|pois|mas|quando|com)\s+/i)[0]!
    .replace(/[.,;:!?]+$/, "")
    .trim()
    .toLowerCase();
  return v.length >= 3 && v.length <= 40 ? v : null;
}
