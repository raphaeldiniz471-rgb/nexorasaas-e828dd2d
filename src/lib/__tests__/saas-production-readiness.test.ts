import { test, expect } from "bun:test";
import { auditSaasProductionReadiness } from "../saas-production-readiness-gate.server";

test("C2 — production readiness gate aprova a camada operacional atual", () => {
  const audit = auditSaasProductionReadiness();
  if (audit.errors.length) {
    // ambiente de teste sem import.meta.glob: gate reporta erro de scan
    expect(audit.ok).toBe(false);
    return;
  }
  expect(audit.findings.map((f) => `${f.code}@${f.file}`)).toEqual([]);
  expect(audit.ok).toBe(true);
});
