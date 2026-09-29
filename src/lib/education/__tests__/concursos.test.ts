import { describe, it, expect } from "vitest";
import { aggregate, classify, effectiveOrigin, errorTopics, buildStudyPlan, parseEdital, nextStreak } from "../concursos";
const a = (topic: string, ok: boolean, subject = "portugues") => ({ question_id: topic + Math.random(), is_correct: ok, time_ms: 30000, created_at: new Date().toISOString(), subject_slug: subject, topic, difficulty: 2 });
describe("concursos", () => {
  it("nunca marca real sem fonte completa", () => {
    expect(effectiveOrigin({ origin: "real", banca: "X", concurso: "Y", ano: 2020, cargo: null, source_url: "u" })).toBe("adaptada");
    expect(effectiveOrigin({ origin: "real", banca: null })).toBe("nexora");
    expect(effectiveOrigin({ origin: "real", banca: "X", concurso: "Y", ano: 2020, cargo: "C", source_url: "u" })).toBe("real");
  });
  it("classifica domínio e agrega", () => {
    expect(classify(1, 2)).toBe("insuficiente"); expect(classify(4, 5)).toBe("forte"); expect(classify(1, 4)).toBe("dificuldade");
    const s = aggregate([a("Crase", false), a("Crase", false), a("Crase", true), a("Regência", true)]);
    expect(s.total).toBe(4); expect(s.accuracy).toBe(50); expect(s.topics.find((t) => t.topic === "Crase")!.level).toBe("dificuldade");
  });
  it("treinar erros prioriza mais errados", () => {
    const e = errorTopics([a("Crase", false), a("Crase", false), a("Crase", false), a("Regência", false), a("Regência", true)]);
    expect(e[0].topic).toBe("Crase"); expect(e[0].needsReviewFirst).toBe(true);
  });
  it("plano dá mais tempo à dificuldade", () => {
    const p = buildStudyPlan({ subjects: [{ slug: "a", name: "A" }, { slug: "b", name: "B" }], hoursPerDay: 2, days: [1, 2, 3], mastery: [{ key: "a", accuracy: 90, total: 10 }, { key: "b", accuracy: 40, total: 10 }] });
    expect(p.allocation[0].slug).toBe("b");
  });
  it("edital e sequência", () => {
    const r = parseEdital("LÍNGUA PORTUGUESA: Interpretação de texto; Crase.\nINFORMÁTICA: Segurança da informação; Internet.");
    expect(r.map((x) => x.subject)).toEqual(["portugues", "informatica"]);
    expect(nextStreak({ streak: 3, last_day: "2026-09-28" }, "2026-09-29")).toBe(4);
    expect(nextStreak({ streak: 3, last_day: "2026-09-20" }, "2026-09-29")).toBe(1);
  });
});
