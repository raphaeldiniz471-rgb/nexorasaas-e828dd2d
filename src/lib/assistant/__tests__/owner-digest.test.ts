import { describe, expect, it } from "vitest";
import { formatOwnerDigest } from "../owner-digest";

const base = { newAccounts: 3, newProjects: 5, publishedProjects: 1, automationFailures: 0, aiCalls: 100, aiFailures: 2 };

describe("formatOwnerDigest", () => {
  it("reports real counts and healthy state", () => {
    const out = formatOwnerDigest(base, "26/11/2026");
    expect(out).toContain("Novas contas: 3");
    expect(out).toContain("Novos projetos: 5 (publicados: 1)");
    expect(out).toContain("nenhuma falha relevante");
  });
  it("flags automation failures and AI failure rate ≥ 10%", () => {
    const out = formatOwnerDigest({ ...base, automationFailures: 2, aiFailures: 15 }, "x");
    expect(out).toContain("2 falha(s) em automações");
    expect(out).toContain("15% das chamadas de IA falharam");
  });
});
