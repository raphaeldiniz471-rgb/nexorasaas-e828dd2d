/**
 * NEXORA V40.2 — BRAND ENTITY PROTECTION.
 * "Torque Garage" é uma entidade indivisível: nunca vira serviço "Torque",
 * categoria "Garage" ou heading independente sem evidência explícita.
 */
import { normalize } from "../semantic-sanitizer/patterns";
import type { BrandEntity } from "./types";

export function buildBrandEntity(canonicalName: string | null | undefined): BrandEntity | null {
  const name = String(canonicalName ?? "").replace(/\s+/g, " ").trim();
  if (!name) return null;
  const tokens = name.split(" ").filter((t) => t.length >= 2);
  return { canonicalName: name, tokens, immutable: true };
}

/** Um token isolado da marca não é conteúdo autônomo. */
export function isBrandFragment(text: string, brand: BrandEntity | null): boolean {
  if (!brand) return false;
  const n = normalize(text);
  if (!n) return false;
  if (n === normalize(brand.canonicalName)) return false; // nome completo é legítimo
  const words = n.split(" ");
  if (words.length > 2) return false;
  return words.every((w) => brand.tokens.some((t) => normalize(t) === w));
}

/** Remove fragmentos de marca de listas (serviços, produtos, categorias). */
export function stripBrandFragments(items: string[], brand: BrandEntity | null): string[] {
  if (!brand) return items;
  return items.filter((i) => !isBrandFragment(i, brand));
}
