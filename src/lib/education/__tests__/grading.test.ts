import { describe, expect, it } from "vitest";
import { gradeSmart } from "../grading";
import { parsePlanRequest } from "../aulas.server";

describe("gradeSmart", () => {
  it("objetiva exata", () => {
    expect(gradeSmart({ type: "multiple_choice", correct: "B" }, "B").verdict).toBe("correta");
    expect(gradeSmart({ type: "multiple_choice", correct: "B" }, "C").verdict).toBe("incorreta");
  });
  it("em branco", () => expect(gradeSmart({ type: "short_answer", correct: "x" }, "").verdict).toBe("em_branco"));
  it("curta aceita sinônimo", () => {
    const g = gradeSmart({ type: "short_answer", correct: "a população aumentou" }, "as pessoas cresceram");
    expect(g.points).toBeGreaterThan(0.5);
  });
  it("matemática: resultado certo com unidade", () => {
    expect(gradeSmart({ type: "numeric", correct: "12 m", subject: "Matemática" }, "deu 12 m").verdict).toBe("correta");
  });
  it("matemática: método certo, conta errada = parcial", () => {
    const g = gradeSmart({ type: "open", correct: "3 x 4 = 12, depois 12 + 5 = 17", subject: "Matemática" }, "fiz 3 x 4 = 12 e 12 + 5 = 18");
    expect(g.verdict).toBe("parcial");
    expect(g.errorType).toBe("calculo");
  });
  it("aberta por critérios com justificativa", () => {
    const g = gradeSmart({ type: "essay", correct: "", criteria: ["causa econômica da crise", "consequência social desemprego"], subject: "História" },
      "A crise teve origem econômica, pois o comércio caiu, e como efeito a sociedade sofreu com o desemprego de muitas pessoas naquele período histórico.");
    expect(g.score4).toBeGreaterThanOrEqual(2.5);
  });
  it("aberta fora do tema é incorreta", () => {
    const g = gradeSmart({ type: "essay", correct: "", criteria: ["fotossíntese produz glicose", "usa luz solar"], subject: "Biologia" }, "Gosto de futebol.");
    expect(g.verdict).toBe("incorreta");
    expect(g.errorType).toBe("conceitual");
  });
  it("classifica unidade e resposta em branco", () => {
    expect(gradeSmart({ type: "numeric", correct: "12 m", subject: "Física" }, "12 cm").errorType).toBe("unidade");
    expect(gradeSmart({ type: "essay", correct: "fotossíntese", subject: "Biologia" }, "").errorType).toBe("em_branco");
  });
});

describe("parsePlanRequest", () => {
  it("dias e horas", () => expect(parsePlanRequest("quero estudar matemática em 30 dias, 2 horas por dia")).toEqual({ days: 30, minutes: 120 }));
  it("semanas", () => expect(parsePlanRequest("plano de 2 semanas").days).toBe(14));
});
