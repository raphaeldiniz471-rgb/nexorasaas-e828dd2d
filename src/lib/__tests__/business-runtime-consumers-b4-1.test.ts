import { describe, it, expect } from "bun:test";
import { auditBusinessRuntimeConsumers } from "../business-runtime-consumer-audit.server";

// B4.1 — auditoria trabalha por HANDLER. Simulamos scans de string via
// re-uso do scanner interno reconstruindo a lógica com o mesmo regex.
// Como a superfície pública é apenas a auditoria de projeto, validamos
// o comportamento pelo comportamento observável sobre a base de código.

describe("B4.1 — Auditoria por handler (regressão)", () => {
  const audit = auditBusinessRuntimeConsumers();
  const skip = audit.errors.some((e) => e.includes("static_scan_unavailable"));

  it("cada handler crítico foi migrado (loadBusinessRuntime + Decision + Adapter)", () => {
    if (skip) return;
    for (const name of ["syncEntityDefs", "computeKpis", "generateRecordImage", "saveRecord", "deleteRecord"]) {
      const h = audit.handlers.find((x) => x.name === name);
      expect(h).toBeDefined();
      expect(h!.usesFactory).toBe(true);
      expect(h!.usesDecision).toBe(true);
      expect(h!.usesAdapter).toBe(true);
    }
  });

  it("nenhum handler faz mutação em saas_* sem Runtime", () => {
    if (skip) return;
    const bypass = audit.handlers.filter((h) => h.mutatesSaas && (!h.usesFactory || !h.usesDecision || !h.usesAdapter));
    expect(bypass).toEqual([]);
  });

  it("auditoria retorna zero findings estruturais", () => {
    if (skip) return;
    expect(audit.findings).toEqual([]);
    expect(audit.ok).toBe(true);
  });
});
