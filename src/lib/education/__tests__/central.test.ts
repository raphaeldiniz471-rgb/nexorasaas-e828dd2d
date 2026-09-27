import { describe, expect, it } from "vitest";
import { classifyTopics, disciplinesForGoal, itemState, lessonSections, prepTypeFor, recommendNext, reinforcementScore, sameSubject } from "../central";

const T = "2026-09-27";
describe("central de aprendizagem", () => {
  it("disciplinas dependem do objetivo", () => {
    expect(disciplinesForGoal("Quero estudar para o ENEM")).toContain("Ciências da Natureza");
    expect(disciplinesForGoal("Concurso Guarda Municipal")).toContain("Direito Constitucional");
    expect(disciplinesForGoal("Concurso INSS")).toContain("Direito Previdenciário");
    expect(disciplinesForGoal("aprender violão")).toEqual([]);
    expect(prepTypeFor("Guarda Municipal")).toBe("concurso");
  });
  it("assunto fraco exige dados suficientes", () => {
    expect(reinforcementScore({ nodeId: "a", title: "PA", discipline: "Mat", answered: 1, correct: 0, avgDifficulty: 2, errorStreak: 1, daysSinceReview: 0 })).toBeNull();
    const c = classifyTopics([
      { nodeId: "a", title: "PA", discipline: "Mat", answered: 8, correct: 2, avgDifficulty: 2, errorStreak: 3, daysSinceReview: 5 },
      { nodeId: "b", title: "PG", discipline: "Mat", answered: 8, correct: 7, avgDifficulty: 2, errorStreak: 0, daysSinceReview: 1 },
      { nodeId: "c", title: "Juros", discipline: "Mat", answered: 2, correct: 0, avgDifficulty: 2, errorStreak: 2, daysSinceReview: 1 },
    ]);
    expect(c.weak.map((x) => x.nodeId)).toEqual(["a"]);
    expect(c.strong.map((x) => x.nodeId)).toEqual(["b"]);
    expect(c.insufficient.map((x) => x.nodeId)).toEqual(["c"]);
  });
  it("não mistura disciplinas", () => {
    expect(sameSubject("Progressão aritmética: calcule o termo geral", "matematica")).toBe(true);
    expect(sameSubject("Explique a Revolução Francesa", "matematica")).toBe(false);
  });
  it("estrutura da aula muda por contexto", () => {
    expect(lessonSections({ prepType: "concurso", subject: "geral", discipline: "Direito Constitucional" }).map((s) => s.key)).toContain("legislacao");
    expect(lessonSections({ prepType: "enem", subject: "matematica" }).map((s) => s.key)).toContain("formula");
    expect(lessonSections({ prepType: "enem", subject: "portugues" })[1].key).toBe("texto");
  });
  it("estados reais", () => {
    expect(itemState({ status: "done", day: T }, T)).toBe("completed");
    expect(itemState({ status: "pending", state: "not_started", day: "2026-09-20" }, T)).toBe("overdue");
    expect(itemState({ status: "pending", state: "needs_reinforcement", day: T }, T)).toBe("needs_reinforcement");
  });
  it("próxima ação não é simplesmente a última aula", () => {
    const base = { openLessons: [], dueReviews: [], weak: [], items: [], today: T };
    expect(recommendNext({ ...base, dueReviews: [{ id: "r", journey_id: "j", node_id: "n", title: "Rev", due_date: "2026-09-20" }], openLessons: [{ id: "l", journey_id: "j", node_id: "n", progress_pct: 40, updated_at: T, title: "A", discipline: "D" }] })?.kind).toBe("review");
    expect(recommendNext({ ...base, weak: [{ nodeId: "n", title: "PA", discipline: "Mat", journeyId: "j", score: 0.8 }], items: [{ id: "i", journey_id: "j", node_id: "x", title: "Aula", kind: "lesson", minutes: 20, day: T, state: "not_started" }] })?.kind).toBe("reinforce");
    expect(recommendNext({ ...base, items: [{ id: "i2", journey_id: "j", node_id: "x", title: "B", kind: "lesson", minutes: 20, day: T, state: "not_started" }, { id: "i1", journey_id: "j", node_id: "x", title: "A", kind: "lesson", minutes: 20, day: "2026-09-25", state: "overdue" }] })?.itemId).toBe("i1");
    expect(recommendNext(base)).toBeNull();
  });
});
