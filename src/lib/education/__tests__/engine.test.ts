import { describe, expect, it } from "vitest";
import { buildPlan, canTransition, decideNext, gradeAnswer, simulationAccess, updateMastery, validateQuestion } from "../engine";
import { generateQuestions, understandGoal, curriculumFor } from "../brains.server";
import { buildPedagogicalContract, detectSubject, difficultyFromMastery, strategyFor } from "../pedagogy";

const base = { type: "multiple_choice" as const, stem: "Complete corretamente: a capital é _____ desde 1960.", options: ["Brasília", "Rio", "Salvador", "Recife", "Manaus"], correct: "Brasília", explanation: "", hint: "", criteria: [], topic: "x", difficulty: 2 };

describe("education engine", () => {
  it("orchestrator blocks out-of-order steps", () => {
    expect(canTransition("NEW", "GOAL_IDENTIFIED")).toBe(true);
    expect(canTransition("NEW", "PLAN_READY")).toBe(false);
    expect(canTransition("ASSESSMENT_IN_PROGRESS", "EVALUATED")).toBe(false);
    expect(canTransition("SUBMITTED", "LOCKED")).toBe(true);
  });
  it("validator rejects invalid questions", () => {
    expect(validateQuestion(base).ok).toBe(true);
    expect(validateQuestion({ ...base, options: ["Brasília", "Brasília", "Rio", "Recife", "Manaus"] }).issues).toContain("alternativas repetidas");
    expect(validateQuestion({ ...base, options: ["Brasília", "Rio", "Salvador", "Recife"] }).issues).toContain("a questão deve ter cinco alternativas");
    expect(validateQuestion({ ...base, correct: "Curitiba" }).issues).toContain("resposta correta ausente nas alternativas");
    expect(validateQuestion({ ...base, stem: "Quanto é 2 + 3 = ?", options: ["5", "6", "7", "8", "9"], correct: "6" }).issues).toContain("gabarito matemático incorreto");
  });
  it("grades objective, short and essay answers", () => {
    expect(gradeAnswer({ type: "multiple_choice", correct: "Brasília", criteria: [] }, "brasilia").correct).toBe(true);
    expect(gradeAnswer({ type: "short_answer", correct: "Constituição", criteria: [] }, "constituicao").correct).toBe(true);
    expect(gradeAnswer({ type: "true_false", correct: "Falso", criteria: [] }, "").points).toBe(0);
    const essay = gradeAnswer({ type: "essay", correct: "", criteria: ["Portugal", "Cabral", "1500"] }, "A frota de Cabral saiu de Portugal e chegou ao litoral em 1500, iniciando um longo processo de ocupação territorial com consequências profundas para os povos indígenas que já viviam aqui há milhares de anos.");
    expect(essay.correct).toBe(true);
  });
  it("mastery + adaptive + planner react to results", () => {
    const m = updateMastery({ mastery: 0, attempts: 0, correct: 0, error_streak: 1, interval_days: 1, ease: 2.5 }, [false, false, true]);
    expect(m.mastery).toBeCloseTo(33.3, 0);
    expect(m.error_streak).toBe(2);
    const nodes = [{ node_id: "a", title: "Sintaxe", mastery: 30, attempts: 3, error_streak: 2, next_review_at: null }, { node_id: "b", title: "Ortografia", mastery: 90, attempts: 3, error_streak: 0, next_review_at: null }];
    const n = decideNext(nodes);
    expect(n.action).toBe("lesson");
    if (n.action === "lesson") expect(n.strategy).toBe("simplificada");
    const plan = buildPlan(nodes, { minutesPerDay: 60 });
    expect(plan.at(-1)?.kind).toBe("simulation");
    expect(plan[0].node_id).toBe("a");
    expect(plan.filter((item) => item.kind === "simulation")).toHaveLength(2);
  });
  it("unlocks at most three simulations every ten course days", () => {
    expect(simulationAccess("2026-09-01", new Date("2026-09-09T12:00:00Z"), [])).nextSlot).toBeNull();
    expect(simulationAccess("2026-09-01", new Date("2026-09-10T12:00:00Z"), []).nextSlot).toBe(1);
    expect(simulationAccess("2026-09-01", new Date("2026-09-20T12:00:00Z"), [1]).nextSlot).toBe(2);
    expect(simulationAccess("2026-09-01", new Date("2026-09-30T12:00:00Z"), [1, 2]).nextSlot).toBe(3);
    expect(simulationAccess("2026-09-01", new Date("2026-10-20T12:00:00Z"), [1, 2, 3]).nextSlot).toBeNull();
  });
  it("brains are generic", () => {
    expect(understandGoal("Quero me preparar para a Guarda Municipal").category).toBe("concurso");
    expect(understandGoal("Quero estudar para o ENEM").category).toBe("enem");
    expect(curriculumFor(understandGoal("Quero me preparar para a Guarda Municipal"))!.some((s) => s.title === "Legislação específica")).toBe(true);
    const qs = generateQuestions("Porcentagem", "", 3, { seed: 7 });
    expect(qs.length).toBe(3);
    qs.forEach((q) => { expect(q.options).toHaveLength(5); expect(validateQuestion(q).ok).toBe(true); });
  });
  it("applies a coherent subject strategy and adaptive difficulty", () => {
    expect(detectSubject("Química", "Estequiometria")).toBe("quimica");
    expect(strategyFor("História").lessonOrder).toContain("causas");
    expect(difficultyFromMastery(88)).toBe(4);
    expect(buildPedagogicalContract({ subject: "Português", topic: "Interpretação de texto", mastery: 65 }).measuredLevel).toBe("intermediario");
  });
});
