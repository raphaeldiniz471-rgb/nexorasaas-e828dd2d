/**
 * NEXORA — VISUAL RHYTHM ENGINE.
 *
 * Garante alternância vertical: nada de dezenas de cards seguidos, grades
 * repetidas ou seções visualmente idênticas. Determinístico (sem aleatório).
 */
import type { RhythmToken, SectionPurposeSpec } from "./types";

const ALTERNATIVES: Record<RhythmToken, RhythmToken[]> = {
  CARDS: ["TEXT_IMAGE", "TEXT", "VISUAL_FEATURE", "STATS"],
  TEXT: ["TEXT_IMAGE", "VISUAL_FEATURE", "CARDS"],
  TEXT_IMAGE: ["TEXT", "CARDS", "VISUAL_FEATURE"],
  IMAGE: ["TEXT", "TEXT_IMAGE"],
  VISUAL_FEATURE: ["TEXT", "CARDS"],
  STATS: ["TEXT", "TEXT_IMAGE"],
  GALLERY: ["TEXT", "TEXT_IMAGE"],
  CTA: ["CTA"],
  FOOTER: ["FOOTER"],
};

const LAYOUT_FOR: Partial<Record<RhythmToken, SectionPurposeSpec["recommendedLayout"]>> = {
  TEXT: "editorial_single_column",
  TEXT_IMAGE: "split_content_media",
  CARDS: "cards_grid",
  VISUAL_FEATURE: "full_bleed_media",
  STATS: "stat_band",
  GALLERY: "gallery_mosaic",
  IMAGE: "full_bleed_media",
  CTA: "centered_statement",
  FOOTER: "editorial_single_column",
};

/**
 * Reescreve ritmo/layout das seções para evitar monotonia, preservando
 * propósito, prioridade e pedidos explícitos do usuário.
 */
export function applyVisualRhythm(sections: SectionPurposeSpec[]): SectionPurposeSpec[] {
  const out: SectionPurposeSpec[] = [];
  let run: { token: RhythmToken; count: number } = { token: "FOOTER", count: 0 };

  sections.forEach((s, idx) => {
    let token = s.rhythm;
    const locked = s.rhythm === "CTA" || s.rhythm === "GALLERY" || s.priority === "critical";
    if (!locked && token === run.token && run.count >= 1) {
      const alts = ALTERNATIVES[token] ?? [];
      token = alts.find((a) => a !== run.token) ?? token;
    }
    run = token === run.token ? { token, count: run.count + 1 } : { token, count: 1 };

    const layout = token === s.rhythm ? s.recommendedLayout : (LAYOUT_FOR[token] ?? s.recommendedLayout);
    const density: SectionPurposeSpec["density"] =
      idx === 0 ? "low" : token === "CARDS" ? "medium" : token === "TEXT" ? "low" : s.density;

    out.push({ ...s, rhythm: token, recommendedLayout: layout, density });
  });

  return out;
}

export function rhythmSignature(sections: SectionPurposeSpec[]): RhythmToken[] {
  return [...sections.map((s) => s.rhythm), "FOOTER" as RhythmToken];
}
