import { describe, expect, it } from "vitest";
import { composeLesson, validateLesson } from "./brains.server";

const material = Array.from({ length: 24 }, (_, i) => i === 0
  ? "Ato administrativo é toda manifestação unilateral de vontade da administração pública com fim imediato de produzir efeitos."
  : i % 5 === 0 ? `O ato administrativo não pode ser revogado quando gera direito adquirido, conforme a regra número ${i} estudada.`
  : i % 7 === 0 ? `Por exemplo, a licença para construir é um ato administrativo vinculado que o poder público concede no caso ${i}.`
  : `O ato administrativo possui atributos como presunção de legitimidade e imperatividade, analisados no ponto ${i} da doutrina.`).join(" ");

describe("composeLesson", () => {
  it("monta aula completa com conceito, vídeos, atenção, resumo e perguntas finais", () => {
    const s = composeLesson("Atos administrativos", material, "padrao", "Direito Administrativo", [{ stem: "x", explanation: "A banca cobrou a revogação de atos que geram direito adquirido, o que é vedado." }]);
    const kinds = s.map((x) => x.kind);
    expect(kinds[0]).toBe("intro");
    expect(kinds).toContain("definition");
    expect(kinds.filter((k) => k === "video")).toHaveLength(2);
    expect(kinds).toContain("pitfall");
    expect(kinds).toContain("summary");
    expect(kinds.slice(-6).every((k) => k === "check")).toBe(true);
    expect(s.find((x) => x.kind === "definition")!.text).toMatch(/^Ato administrativo é/);
    expect(s.find((x) => x.kind === "exam_tip")!.bullets!.length).toBe(1);
    expect(validateLesson(s).ok).toBe(true);
  });
  it("não repete frases entre blocos", () => {
    const s = composeLesson("Atos administrativos", material, "padrao", null).filter((x) => x.kind === "explain" || x.kind === "example");
    const all = s.flatMap((x) => x.text.split(/(?<=\.)\s+/));
    expect(new Set(all).size).toBe(all.length);
  });
  it("recusa material insuficiente", () => {
    expect(composeLesson("X", "Curto.", "padrao")).toEqual([]);
  });
});
