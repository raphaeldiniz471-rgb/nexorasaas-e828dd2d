import { it } from "vitest";
import { buildVisualGenerationPlan } from "@/lib/visual-intent";
import { tokensFromVisualPlan } from "@/lib/design-tokens";
import { extractVisualConstraints } from "@/lib/visual-intent/visual-constraints";
it("dbg", () => {
  for (const p of ["clinica odontologica moderna","site sem bordas arredondadas e sem sombras, nada de serif"]) {
    const plan = buildVisualGenerationPlan({ prompt: p, seed: `seed:${p}` });
    const t = tokensFromVisualPlan(plan);
    const c = extractVisualConstraints(p);
    console.log(p, "|", t.shape.radiusName, t.shape.cardRadius, t.shape.shadowStrategy, JSON.stringify(c.shape), JSON.stringify(c.shadow));
  }
});
