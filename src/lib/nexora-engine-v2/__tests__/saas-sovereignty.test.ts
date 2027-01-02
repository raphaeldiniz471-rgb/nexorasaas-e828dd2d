import { describe, it, expect } from "vitest";
import { runEngineV2 } from "../index";
import { STEP_ORDER } from "../saas/jobs";

const P = "Crie um SaaS chamado NexusCRM Pro de gestão de vendas B2B com faturamento, MRR, clientes e pipeline.";
const ar = { nature: "digital", kind: "finance", appName: "NexusCRM Pro", tabs: [], theme: { mode: "dark", colors: [] }, allow: {}, fields: [], categories: [] } as never;

describe("soberania de SaaS", () => {
  it("Arquiteto finance não sequestra SaaS explícito", () => {
    const r = runEngineV2({ prompt: P, projectName: "NexusCRM Pro", architect: ar } as never);
    expect(r.stages).not.toContain("app:chameleon-ai");
    expect(r.stages).toContain("app:saas");
  });
  it("etapa de design da IA vem depois das telas e das imagens", () => {
    expect(STEP_ORDER.indexOf("images")).toBe(STEP_ORDER.indexOf("screens") + 1);
    expect(STEP_ORDER.indexOf("shell")).toBe(STEP_ORDER.indexOf("images") + 1);
    expect(STEP_ORDER.indexOf("design")).toBe(STEP_ORDER.indexOf("shell") + 1);
    expect(STEP_ORDER.indexOf("operate")).toBe(STEP_ORDER.indexOf("design") + 1);
    expect(STEP_ORDER.indexOf("repair")).toBe(STEP_ORDER.indexOf("operate") + 1);
    expect(STEP_ORDER.indexOf("inspect")).toBe(STEP_ORDER.indexOf("repair") + 1);
    expect(STEP_ORDER.indexOf("deliver")).toBe(STEP_ORDER.indexOf("inspect") + 1);
  });
});
