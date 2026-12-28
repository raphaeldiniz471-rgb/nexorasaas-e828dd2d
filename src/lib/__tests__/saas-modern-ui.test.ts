import { describe, it, expect } from "vitest";
import { repairCssVars } from "@/lib/nexora-engine-v2/shell";
import { ENTITY_RUNTIME } from "@/lib/nexora-engine-v2/saas/legacy-entity-runtime";

describe("SaaS visual profissional", () => {
  it("conserta variáveis CSS sem var()", () => {
    expect(repairCssVars("body{background:--bg;color:--text}")).toBe("body{background:var(--bg);color:var(--text)}");
  });
  it("não mexe em definições nem em var() já corretas", () => {
    expect(repairCssVars(":root{--bg:#000}a{color:var(--x)}")).toBe(":root{--bg:#000}a{color:var(--x)}");
  });
  it("painel do SaaS não repete o bloco antigo", () => {
    expect(ENTITY_RUNTIME).toContain('D.kind==="saas"?"":_pn()');
  });
  it("formulário só abre ao pedir novo ou editar", () => {
    expect(ENTITY_RUNTIME).toContain("var fo=st.edit>-1||st.nw");
  });
});
