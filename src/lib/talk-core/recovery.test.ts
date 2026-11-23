import { describe, it, expect } from "vitest";
import { finalizeVoiceTurn } from "./core";

describe("recuperação de falha no Talk", () => {
  it("falha oferece duas alternativas em vez de beco sem saída", () => {
    const out = finalizeVoiceTurn({ reply: "Ok.", intent: "criar_app", aiHealth: "ok" as never, executed: [{ ok: false, label: 'Criar o projeto "X"', error: "falha ao salvar" }] });
    expect(out.speech).toContain("não consegui");
    expect(out.speech).toContain("ou você prefere");
  });
});
