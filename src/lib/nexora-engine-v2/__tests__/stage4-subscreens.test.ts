import { describe, it, expect } from "vitest";
import { extractFeatures, widgetKind } from "../app-modular";

describe("Etapa 4 — leitura de funções", () => {
  it("'deve ter:' com lista por ponto e vírgula mantém a sessão com seus exercícios", () => {
    const f = extractFeatures("Crie um app Titan. O app deve ter: sessão de treino 'Treino A' com os exercícios: Supino (4x 10), Remada (3x 12); registro de esforço de 0 a 10; meta de hidratação; diário pós-treino.");
    expect(f.map((x) => x.k)).toEqual(["session", "scale", "water", "journal"]);
    expect(f[0].name).toBe("Sessão de treino 'Treino A'");
    expect(f[0].detail).toContain("Remada");
  });
  it("'registro de X de 0 a 10' vira régua, não diário", () => {
    expect(widgetKind("Registro de oleosidade de 0 a 10")).toBe("scale");
  });
});
