import { it } from "vitest";
import { buildVisualGenerationPlan } from "@/lib/visual-intent";
import { tokensFromVisualPlan } from "@/lib/design-tokens";
import { extractVisualConstraints } from "@/lib/visual-intent/visual-constraints";
import { classifyEditIntent } from "../edit-intent";
import { deriveVisualDelta, resolveVisualChange } from "../visual-authority";
it("dbg", () => {
  const p = "site sem bordas arredondadas e sem sombras, nada de serif";
  const plan = buildVisualGenerationPlan({ prompt: p, seed: `seed:${p}` });
  const t = tokensFromVisualPlan(plan);
  const c = extractVisualConstraints(p);
  const prompt = "agora quero cantos arredondados em todo o site, com bordas bem redondas";
  const intent = classifyEditIntent(prompt);
  console.log("INTENT", JSON.stringify(intent));
  console.log("DELTA", JSON.stringify(deriveVisualDelta(prompt, t, intent).deltas));
  const res = resolveVisualChange({ prompt, intent, tokens: t, constraints: c });
  console.log("RES", JSON.stringify({ d: res.changedDimensions, c: res.conflicts }));
  console.log("INCOMING", JSON.stringify(extractVisualConstraints(prompt).shape));
});
