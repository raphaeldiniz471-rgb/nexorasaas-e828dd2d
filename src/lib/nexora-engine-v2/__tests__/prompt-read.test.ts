import { describe, it, expect } from "vitest";
import { applyPromptRead } from "../prompt-read";

describe("applyPromptRead", () => {
  const p = "Barbearia Navalha\n- Nome\n- Botão para agendar\n- Corte - R$ 40\n- Rafael";
  it("remove só linhas de instrução", () => {
    const r = applyPromptRead(p, { kind: "booking", instructionLines: ["Nome", "Botão para agendar"] });
    expect(r.prompt).not.toContain("Botão para agendar");
    expect(r.prompt).toContain("Rafael");
    expect(r.kind).toBe("booking");
  });
  it("nunca remove linha com preço", () => {
    expect(applyPromptRead(p, { kind: "booking", instructionLines: ["Corte - R$ 40"] }).prompt).toContain("R$ 40");
  });
  it("falha da IA não muda nada", () => {
    expect(applyPromptRead(p, null)).toEqual({ prompt: p, kind: null, removed: 0 });
  });
});
