import { describe, it, expect } from "vitest";
import { sanitizeSaasTemplates, applySaasShell } from "../shell";
import { renderAppV2 } from "../apps";

describe("tela de entrada do SaaS", () => {
  it("aceita a tela da IA só com o formulário nativo e o título", () => {
    expect(sanitizeSaasTemplates({ auth: '<div class="x-a"><h2>{{title}}</h2>{{form}}{{demo}}</div>' }).auth).toContain("{{form}}");
    expect(sanitizeSaasTemplates({ auth: '<div class="x-a"><h2>{{title}}</h2></div>' }).auth).toBeUndefined();
  });
  it("tira formulário/inputs próprios da IA (quem faz funcionar é o núcleo)", () => {
    const t = sanitizeSaasTemplates({ auth: '<div class="x-a"><h2>{{title}}</h2><form><input name="email"></form>{{form}}</div>' }).auth ?? "";
    expect(t).not.toMatch(/<form|<input/);
  });
  it("SaaS aplica a tela da IA no #nx-data", () => {
    const html = renderAppV2({ kind: "saas", brand: "ClinicFlow", items: [], prompt: "SaaS de clínica" } as never);
    const r = applySaasShell(html, { auth: '<div class="x-a"><h2>{{title}}</h2>{{form}}</div>' }, []);
    expect(r.applied).toBe(true);
    expect(r.html).toContain('"auth":');
  });
});
