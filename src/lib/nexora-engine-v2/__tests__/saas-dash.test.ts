import { describe, it, expect } from "vitest";
import { sanitizeSaasTemplates } from "../shell";
import { ENTITY_RUNTIME } from "../structure";
describe("sala de comando da IA", () => {
  it("aceita dash com {{kpis}} e rejeita sem", () => {
    expect(sanitizeSaasTemplates({ dash: '<div class="x-dash">{{kpis}}<section>{{chart_main}}</section></div>' }).dash).toContain("{{chart_main}}");
    expect(sanitizeSaasTemplates({ dash: '<div class="x-dash">{{chart_main}}</div>' }).dash).toBeUndefined();
  });
  it("runtime tem gráficos de área e rosca", () => {
    expect(ENTITY_RUNTIME).toContain("function nxArea");
    expect(ENTITY_RUNTIME).toContain("function nxDonut");
    expect(() => new Function(ENTITY_RUNTIME)).not.toThrow();
  });
});
