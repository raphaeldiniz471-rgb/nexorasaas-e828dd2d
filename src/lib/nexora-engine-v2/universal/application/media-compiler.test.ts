import { describe, expect, it } from "vitest";
import { buildUniversalIR } from "../../ir/builder";
import type { UniversalIR } from "../../ir/schema";
import type { UniversalContract } from "../../universal-engine";

const BASE_PROMPT = "Crie um aplicativo chamado Nexora de organização pessoal.";
const baseIR = buildUniversalIR({ prompt: BASE_PROMPT, brand: "Nexora" });
const irFor = (application: unknown, lane: string): UniversalIR => ({
  ...baseIR,
  meta: { ...baseIR.meta, intentLane: lane as typeof baseIR.meta.intentLane, primaryKind: "application" },
  application,
} as unknown as UniversalIR);
const contractFor = (ir: UniversalIR): UniversalContract => ({
  lane: ir.meta.intentLane,
  kind: ir.meta.primaryKind,
  families: [...new Set(ir.modules.map((module) => module.block))],
  capabilities: ir.capabilities.resolved,
  serverEnforced: ir.capabilities.serverEnforced,
  unmet: ir.capabilities.unmetConditions.map((item) => item.capability + ": " + item.reason),
});
import { compileUniversalMedia, isMediaApplication } from "./media-compiler";

const mediaApplication = (brand = "Nexora Play") => ({
  lane: "media", brand, tagline: "Sua biblioteca", accentColor: "#2468ac",
  media: {
    isVideo: true,
    tracks: [
      { name: "Vídeo declarado", by: "Canal Nexora", genre: "Aulas", src: "https://www.youtube.com/watch?v=abcdefghijk", type: "youtube", image: null, description: "Descrição literal", duration: "12:30" },
      { name: "Faixa sem fonte", by: null, genre: "Áudio", src: null, type: "audio", image: null, description: null, duration: null },
      { name: "HLS de vídeo", by: null, genre: "Vídeo", src: "https://cdn.example.com/live.m3u8", type: "hls", image: null, description: null, duration: null },
    ],
  },
});
const manifestOf = (html: string): Record<string, unknown> => {
  const matches = [...html.matchAll(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/g)];
  expect(matches).toHaveLength(1);
  expect(matches[0]?.[1]).toBeTruthy();
  return JSON.parse(matches[0]![1]!) as Record<string, unknown>;
};
describe("Universal Media Compiler — 3.6.3.6", () => {
  it("projeta as faixas e isVideo do IR sem inventar fontes", () => {
    const ir = irFor(mediaApplication(), "media");
    expect(isMediaApplication(ir)).toBe(true);
    const result = compileUniversalMedia(ir, { prompt: BASE_PROMPT }, contractFor(ir));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.stages).toEqual(["universal:ir", "universal:application", "universal:media", "gate"]);
    const data = manifestOf(result.html);
    expect(data.video).toBe(true);
    const items = data.items as Array<Record<string, unknown>>;
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({
      name: "Vídeo declarado", src: "https://www.youtube.com/watch?v=abcdefghijk",
      kind: "v", embed: "https://www.youtube-nocookie.com/embed/abcdefghijk?autoplay=1&rel=0",
      description: "Descrição literal",
    });
    expect(items[1]).toMatchObject({ name: "Faixa sem fonte", src: null, kind: "a", embed: null });
    expect(items[2]).toMatchObject({ name: "HLS de vídeo", kind: "v", src: "https://cdn.example.com/live.m3u8" });
  });

  it("falha fechada para lane incompatível", () => {
    const wrong = irFor({ ...mediaApplication(), lane: "screens" }, "screens");
    expect(isMediaApplication(wrong)).toBe(false);
    expect(compileUniversalMedia(wrong, { prompt: BASE_PROMPT }, contractFor(wrong))).toMatchObject({
      ok: false, reason: "INVALID_MEDIA_CONTRACT", stages: ["universal:ir"],
    });
  });

  it("rejeita LEAK e mantém isolamento das demais lanes", () => {
    const leaking = irFor(mediaApplication("briefing"), "media");
    expect(compileUniversalMedia(leaking, { prompt: BASE_PROMPT }, contractFor(leaking))).toMatchObject({
      ok: false, reason: "LEAK", stages: ["universal:ir", "universal:application", "universal:media"],
    });
    const other = irFor({ lane: "tabs" }, "tabs");
    expect(isMediaApplication(other)).toBe(false);
    expect(compileUniversalMedia(other, { prompt: BASE_PROMPT }, contractFor(other)).ok).toBe(false);
  });
});
