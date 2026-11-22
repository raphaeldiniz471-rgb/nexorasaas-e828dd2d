import { describe, it, expect } from "vitest";
import { parseSaasBlocks } from "./blocks";

describe("canal contínuo por blocos", () => {
  it("lê cada bloco e os ícones", () => {
    const r = parseSaasBlocks("<<<CSS>>>\n.x-card{padding:8px}\n<<<END_CSS>>>\n<<<FRAME>>>\n<main>{{nav}}{{main}}</main>\n<<<END_FRAME>>>\n<<<ICONS>>>\nPacientes: users\n<<<END_ICONS>>>");
    expect(r?.css).toBe(".x-card{padding:8px}");
    expect(r?.frame).toContain("{{main}}");
    expect(r?.icons).toEqual({ Pacientes: "users" });
  });
  it("resposta cortada no meio aproveita o que já chegou", () => {
    const r = parseSaasBlocks("<<<CSS>>>\n.a{color:red}\n<<<END_CSS>>>\n<<<DASH>>>\n<section>{{kpis}}");
    expect(r?.css).toBe(".a{color:red}");
    expect(r?.dash).toContain("{{kpis}}");
  });
  it("sem blocos → null", () => {
    expect(parseSaasBlocks("texto solto")).toBeNull();
  });
});
