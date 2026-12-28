import { describe, expect, it } from "vitest";
import { clampAssistantLevel, levelAllows, maxLevelForPlan } from "../levels";
import { createAssistantPdf } from "../pdf.server";

describe("níveis do Assistente", () => {
  it("mapeia planos para o nível máximo autoritativo", () => {
    expect(maxLevelForPlan("free")).toBe("simple");
    expect(maxLevelForPlan("pro")).toBe("medium");
    expect(maxLevelForPlan("pro_plus")).toBe("plus");
    expect(maxLevelForPlan("free", true)).toBe("plus");
  });

  it("reduz a seleção quando o plano perde acesso", () => {
    expect(clampAssistantLevel("plus", "medium")).toBe("medium");
    expect(clampAssistantLevel("medium", "simple")).toBe("simple");
    expect(clampAssistantLevel("simple", "plus")).toBe("simple");
  });

  it("aplica capacidades por nível, não apenas tamanho de resposta", () => {
    expect(levelAllows("simple", "teach")).toBe(true);
    expect(levelAllows("simple", "simple_automation")).toBe(false);
    expect(levelAllows("medium", "study_plan")).toBe(true);
    expect(levelAllows("medium", "complex_automation")).toBe(false);
    expect(levelAllows("plus", "external_orchestration")).toBe(true);
  });

  it("gera um arquivo PDF real e identificável", () => {
    const bytes = atob(createAssistantPdf("Aula", "Resumo da aula"));
    expect(bytes.startsWith("%PDF-1.4")).toBe(true);
    expect(bytes).toContain("Resumo da aula");
    expect(bytes.endsWith("%%EOF")).toBe(true);
  });
});