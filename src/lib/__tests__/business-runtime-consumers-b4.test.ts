import { test, expect } from "bun:test";
import { auditBusinessRuntimeConsumers } from "../business-runtime-consumer-audit.server";

test("consumer audit passa (0 findings) — B4", () => {
  const r = auditBusinessRuntimeConsumers();
  if (!r.ok) {
    console.log("Findings:", r.findings.map((f) => `${f.code}@${f.file}: ${f.evidence}`).join("\n"));
  }
  expect(r.findings.length).toBe(0);
  expect(r.ok).toBe(true);
  // sanidade: pelo menos o consumidor CRUD central deve estar mapeado
  expect(r.consumers.some((c) => c.file === "src/lib/business-logic.functions.ts" && c.usesFactory)).toBe(true);
});
