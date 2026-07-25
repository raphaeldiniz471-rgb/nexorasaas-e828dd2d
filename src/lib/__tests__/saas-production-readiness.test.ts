import { describe, expect, it } from "vitest";
import { auditSaasProductionReadiness } from "../saas-production-readiness-gate.server";

describe("C2 — SaaS Production Readiness Gate", () => {
  it("aprova o código atual (camada operacional presente, sem logs soltos no runtime)", () => {
    const audit = auditSaasProductionReadiness();
    expect(audit.errors).toEqual([]);
    expect(audit.findings.map((f) => `${f.code}@${f.file}`)).toEqual([]);
    expect(audit.ok).toBe(true);
  });
});
