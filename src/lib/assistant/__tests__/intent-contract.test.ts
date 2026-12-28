import { describe, expect, it } from "vitest";
import { buildIntentContract } from "../intent-contract";
import { humanizeState, scrubTechnical } from "../humanize";

const now = new Date("2026-09-27T12:00:00Z"); // domingo

describe("intent contract", () => {
  it("concurso Guarda Municipal → diagnóstico", () => {
    const c = buildIntentContract("Quero me preparar para Guarda Municipal.", now);
    expect(c).toMatchObject({ intent: "exam_preparation", goal: "concurso", exam: "Guarda Municipal", domain: "segurança pública", next_action: "diagnostic_assessment" });
  });
  it("PDF com imagens → documentos", () => {
    const c = buildIntentContract("Cria um PDF sobre a história de Leonardo da Vinci com imagens das pinturas.", now);
    expect(c).toMatchObject({ intent: "document_creation", include_images: true, required_tool: "documents" });
  });
  it("prova sexta → prazo e urgência", () => {
    const c = buildIntentContract("Tenho prova de química sexta-feira", now);
    expect(c.subject).toBe("Química");
    expect(c.deadline).toBe("2026-10-02");
    expect(c.goal).toBe("prova_escolar");
  });
  it("10 exercícios de PA", () => {
    const c = buildIntentContract("Faça 10 exercícios de PA e PG", now);
    expect(c).toMatchObject({ intent: "exercises", quantity: 10, subject: "Matemática" });
  });
  it("tarefa em outra área", () => {
    expect(buildIntentContract("Cria uma tarefa para amanhã", now)).toMatchObject({ intent: "task_creation", deadline: "2026-09-28" });
  });
  it("continuar matemática", () => {
    expect(buildIntentContract("Quero continuar estudando matemática", now).intent).toBe("continue_study");
  });
});

describe("humanize", () => {
  it("nunca expõe códigos", () => {
    expect(humanizeState("LESSON_IN_PROGRESS")).toBe("Aula em andamento");
    expect(humanizeState("DIAGNOSIS_PENDING")).toBe("Preparando sua avaliação inicial");
    expect(scrubTechnical("Estado: NEXT_ACTION_SELECTED")).toBe("Estado: Próximo passo definido");
  });
});
