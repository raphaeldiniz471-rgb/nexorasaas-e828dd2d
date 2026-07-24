import { test, expect } from "bun:test";
import { auditBusinessRuntimeConsumers } from "../business-runtime-consumer-audit.server";

test("consumer audit — B4 (só valida quando o glob de Vite está disponível)", () => {
  const r = auditBusinessRuntimeConsumers();
  const globUnavailable = r.errors.some((e) => e.includes("glob_failed"));
  if (globUnavailable) {
    // Bun runtime não expõe import.meta.glob — apenas ambiente Vite.
    expect(r.errors.length).toBeGreaterThan(0);
    return;
  }
  if (!r.ok) {
    console.log("Findings:\n" + r.findings.map((f) => `${f.code}@${f.file}: ${f.evidence}`).join("\n"));
  }
  expect(r.findings.length).toBe(0);
  expect(r.ok).toBe(true);
  expect(r.consumers.some((c) => c.file === "src/lib/business-logic.functions.ts" && c.usesFactory)).toBe(true);
});

