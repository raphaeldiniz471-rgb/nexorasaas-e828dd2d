/**
 * NEXORA V40.1 — validação de identidade de marca.
 * Sem evidência suficiente → brand_name = unknown. Nunca inventar.
 */
import { FEELING_RE, INSTRUCTION_RE, isInternalField, isUiLabel, normalize } from "./patterns";

const FORBIDDEN_BRAND_TOKENS = [
  "deseja", "desejo", "transmitir", "transmite", "quero", "queria", "quer",
  "criar", "crie", "cria", "fazer", "faca", "site", "website", "pagina",
  "landing", "apresentacao", "proximo passo", "objetivo", "publico", "preciso",
  "gostaria", "projeto", "conteudo", "secao", "descricao", "titulo", "empresa",
];

/** true quando o texto NÃO pode, em hipótese alguma, ser nome de marca. */
export function isContaminatedBrand(candidate: string | null | undefined): boolean {
  const raw = String(candidate ?? "").trim();
  if (!raw) return true;
  const n = normalize(raw);
  if (!n || n.length < 2 || n.length > 60) return true;
  if (isInternalField(raw) || isUiLabel(raw)) return true;
  FEELING_RE.lastIndex = 0;
  if (FEELING_RE.test(raw)) return true;
  if (INSTRUCTION_RE.test(n.split(" ")[0] ?? "")) return true;
  const tokens = n.split(" ");
  if (tokens.some((t) => FORBIDDEN_BRAND_TOKENS.includes(t))) return true;
  if (FORBIDDEN_BRAND_TOKENS.some((t) => t.includes(" ") && n.includes(t))) return true;
  if (tokens.length > 5) return true;
  return false;
}

export type BrandValidation = { value: string | null; confidence: number; source: "explicit" | "unknown" };

const ARTICLES = new Set(["a", "o", "as", "os", "e", "de", "da", "do", "das", "dos", "um", "uma"]);

/** Corta o candidato no limite de frase e remove artigos/ruído nas bordas. */
export function normalizeBrandCandidate(candidate: string | null | undefined): string {
  let v = String(candidate ?? "")
    .split(/[.,;:!?\n·|]/)[0]!
    .replace(/\s+/g, " ")
    .trim();
  let words = v.split(" ").filter(Boolean);
  while (words.length && ARTICLES.has(words[words.length - 1]!.toLowerCase())) words.pop();
  while (words.length && ARTICLES.has(words[0]!.toLowerCase())) words.shift();
  v = words.join(" ");
  return v;
}

/** Valida o nome extraído contra o prompt original (evidência literal obrigatória). */
export function validateBrandName(candidate: string | null | undefined, prompt: string): BrandValidation {
  const raw = normalizeBrandCandidate(candidate);
  if (isContaminatedBrand(raw)) return { value: null, confidence: 1, source: "unknown" };
  const evidence = normalize(prompt).includes(normalize(raw));
  if (!evidence) return { value: null, confidence: 1, source: "unknown" };
  return { value: raw, confidence: 0.96, source: "explicit" };
}
