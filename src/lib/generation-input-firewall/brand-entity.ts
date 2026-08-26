/**
 * NEXORA — BRAND ENTITY PROTECTION (consolidado).
 * "Torque Garage" é uma entidade indivisível: nunca vira serviço "Torque",
 * categoria "Garage" ou heading independente sem evidência explícita.
 * Cobre também slogans fornecidos, nomes compostos, nomes com números,
 * nomes com palavras genéricas e nomes em outros idiomas.
 */
import { normalize } from "../semantic-sanitizer/patterns";
import type { BrandEntity } from "./types";

/** Conectivos que fazem parte de nomes compostos ("Casa do Pão", "Bar & Co"). */
const JOINERS = new Set(["do", "da", "de", "dos", "das", "e", "of", "the", "la", "el", "le", "di", "del"]);

export function buildBrandEntity(
  canonicalName: string | null | undefined,
  slogans: string[] = [],
): BrandEntity | null {
  const name = String(canonicalName ?? "").replace(/\s+/g, " ").trim();
  if (!name) return null;
  const tokens = name
    .split(" ")
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !JOINERS.has(normalize(t)));
  const cleanSlogans = slogans
    .map((s) => String(s ?? "").replace(/\s+/g, " ").trim())
    .filter((s) => s.length >= 4);
  return { canonicalName: name, tokens, immutable: true, slogans: cleanSlogans };
}

/** Um token isolado da marca não é conteúdo autônomo. */
export function isBrandFragment(text: string, brand: BrandEntity | null): boolean {
  if (!brand) return false;
  const n = normalize(text);
  if (!n) return false;
  if (n === normalize(brand.canonicalName)) return false; // nome completo é legítimo
  if ((brand.slogans ?? []).some((s) => normalize(s) === n)) return false; // slogan fornecido é legítimo
  const words = n.split(" ").filter((w) => !JOINERS.has(w));
  if (!words.length || words.length > 2) return false;
  if (words.length === brand.tokens.length) return false; // é o nome inteiro (normalizado)
  return words.every((w) => brand.tokens.some((t) => normalize(t) === w));
}

/** Remove fragmentos de marca de listas (serviços, produtos, categorias). */
export function stripBrandFragments(items: string[], brand: BrandEntity | null): string[] {
  if (!brand) return items;
  return items.filter((i) => !isBrandFragment(i, brand));
}

/** O HTML preserva a identidade exatamente como o usuário forneceu? */
export function brandIntegrityOk(html: string, brand: BrandEntity | null): boolean {
  if (!brand) return true;
  return normalize(html).includes(normalize(brand.canonicalName));
}
