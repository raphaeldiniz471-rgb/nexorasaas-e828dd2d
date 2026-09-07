/**
 * ETAPA 7 — ASSET ENGINE.
 * Seleciona, classifica, deduplica e associa imagens à FUNÇÃO da seção.
 * Preparado para geração de imagens futura (source: "generated").
 */
import type { ArchitecturePlan, AssetPlan, DesignSystem } from "./types";
import { fnv1a } from "./seed";

/** Quantas imagens cada função de seção realmente precisa. */
const NEED: Record<string, number> = {
  hero: 1,
  gallery: 6,
  about: 1,
  services: 3,
  team: 3,
  testimonials: 0,
  process: 0,
  faq: 0,
  pricing: 0,
  location: 1,
  contact: 0,
  cta: 1,
  highlights: 0,
  benefits: 1,
  footer: 0,
};

export function planAssets(args: {
  architecture: ArchitecturePlan;
  design: DesignSystem;
  userImages: string[];
  searchImages: string[];
  seed: string;
}): AssetPlan {
  const seen = new Set<string>();
  const dedupe = (list: string[]) =>
    list.filter((u) => {
      const key = u.split("?")[0]!;
      if (!u || seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  const user = dedupe(args.userImages ?? []);
  const before = (args.userImages?.length ?? 0) + (args.searchImages?.length ?? 0);
  const search = dedupe(args.searchImages ?? []);
  const pool = [...user, ...search];
  const duplicatesRemoved = before - pool.length;

  const bySection: Record<string, string[]> = {};
  let cursor = 0;
  const sections = args.architecture.pages[0]?.sections ?? [];
  // Prioriza hero e galeria com as melhores imagens (as do usuário vêm primeiro).
  const order = [...sections].sort((a, z) => (NEED[z.type] ?? 0) - (NEED[a.type] ?? 0));
  order.forEach((sec) => {
    const need = NEED[sec.type] ?? 0;
    if (!need || !pool.length) {
      bySection[sec.id] = [];
      return;
    }
    const picked: string[] = [];
    for (let i = 0; i < need; i++) {
      picked.push(pool[(cursor + i) % pool.length]!);
    }
    cursor = (cursor + need) % pool.length;
    // deduplica dentro da própria seção quando o pool é menor que a necessidade
    bySection[sec.id] = Array.from(new Set(picked));
  });

  const source: AssetPlan["source"] = user.length && search.length ? "mixed" : user.length ? "user" : search.length ? "search" : "none";

  return {
    version: "NGE_ASSETS_V1",
    bySection,
    pool,
    duplicatesRemoved: Math.max(0, duplicatesRemoved),
    source,
  };
}

/** Assinatura de imagens — entra no fingerprint de diversidade. */
export function assetSignature(plan: AssetPlan): string {
  return fnv1a(plan.pool.slice(0, 10).join("|")).toString(36);
}
