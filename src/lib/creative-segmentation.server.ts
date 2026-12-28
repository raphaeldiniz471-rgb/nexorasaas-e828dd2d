/**
 * NEXORA CREATIVE SEGMENTATION
 * Vídeos maiores que o teto de uma geração são divididos em clipes nativos
 * e reproduzidos em sequência pelo player da Nexora (playlist contínua).
 */

import type { RenderSpec, SceneSpec } from "./render-pipeline.server";

export const MAX_CLIP_SECONDS = 12;

/** Divide as cenas em blocos de no máximo MAX_CLIP_SECONDS segundos. */
export function segmentSpec(spec: RenderSpec): RenderSpec[] {
  if (spec.mode !== "video" || spec.duration <= MAX_CLIP_SECONDS) return [spec];

  const blocks: SceneSpec[][] = [];
  let current: SceneSpec[] = [];
  let acc = 0;

  for (const scene of spec.scenes) {
    const d = Math.min(scene.duration, MAX_CLIP_SECONDS);
    if (current.length && acc + d > MAX_CLIP_SECONDS) {
      blocks.push(current);
      current = [];
      acc = 0;
    }
    current.push({ ...scene, duration: d });
    acc += d;
  }
  if (current.length) blocks.push(current);
  if (!blocks.length) return [spec];

  return blocks.map((scenes, i) => {
    const duration = Math.min(
      MAX_CLIP_SECONDS,
      Math.max(4, scenes.reduce((s, x) => s + x.duration, 0)),
    );
    const start = blocks.slice(0, i).flat().reduce((s, x) => s + x.duration, 0);
    return {
      ...spec,
      duration,
      scenes: scenes.map((s, idx) => ({ ...s, index: idx })),
      captions: spec.captions.filter((c) => c.start >= start && c.start < start + duration),
      branding: {
        ...spec.branding,
        title: blocks.length > 1
          ? `${spec.branding.title} — parte ${i + 1}/${blocks.length}`
          : spec.branding.title,
      },
    } satisfies RenderSpec;
  });
}
