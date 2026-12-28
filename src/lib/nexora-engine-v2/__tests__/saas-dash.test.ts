import { describe, it, expect } from "vitest";
import { sanitizeSaasTemplates } from "../shell";
import { ENTITY_RUNTIME } from "../saas/legacy-entity-runtime";
describe("sala de comando da IA", () => {
  it("aceita dash livre da IA, com ou sem {{kpis}}", () => {
    expect(sanitizeSaasTemplates({ dash: '<div class="x-dash">{{kpis}}<section>{{chart_main}}</section></div>' }).dash).toContain("{{chart_main}}");
    expect(sanitizeSaasTemplates({ dash: '<div class="x-dash">{{chart_main}}</div>' }).dash).toContain("{{chart_main}}");
  });
  it("runtime tem gráficos de área e rosca", () => {
    expect(ENTITY_RUNTIME).toContain("function nxArea");
    expect(ENTITY_RUNTIME).toContain("function nxDonut");
    expect(() => new Function(ENTITY_RUNTIME)).not.toThrow();
  });
});
