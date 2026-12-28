import { test, expect } from "bun:test";
import { auditSaasProductionReadiness } from "../saas-production-readiness-gate.server";

test("C2 — production readiness gate aprova a camada operacional atual", () => {
  const audit = auditSaasProductionReadiness();
  if (audit.errors.some((e) => e.includes("static_scan_unavailable"))) {
    // ambiente de teste sem import.meta.glob: análise estática indisponível
    // (não é violação — gate degrada em aviso não-bloqueante).
    expect(audit.ok).toBe(true);
    expect(audit.findings.length).toBe(0);
    return;
  }

  expect(audit.findings.map((f) => `${f.code}@${f.file}`)).toEqual([]);
  expect(audit.ok).toBe(true);
});
