import { test, expect } from "bun:test";
import { auditRuntimeCacheInvalidation } from "../runtime-cache-invalidation-gate.server";
import { invalidateBusinessRuntimeCache } from "../business-runtime-factory.server";

test("gate: retorna auditoria estrutural com scannedFiles", () => {
  const r = auditRuntimeCacheInvalidation();
  expect(typeof r.ok).toBe("boolean");
  expect(r.scannedFiles).toBeGreaterThan(0);
  expect(Array.isArray(r.findings)).toBe(true);
});

test("gate: base atual (após B6.1) sem findings de invalidação ausente", () => {
  const r = auditRuntimeCacheInvalidation();
  const criticos = r.findings.filter((f) =>
    [
      "SPEC_UPDATE_WITHOUT_INVALIDATION",
      "MASTER_DOCUMENT_UPDATE_WITHOUT_INVALIDATION",
      "ENTITY_DEFS_UPDATE_WITHOUT_INVALIDATION",
      "SYSTEM_SPEC_UPDATE_WITHOUT_INVALIDATION",
    ].includes(f.code),
  );
  if (criticos.length) {
    console.log("findings críticos:", criticos.map((f) => `${f.code}@${f.file}`));
  }
  expect(criticos.length).toBe(0);
});

test("factory: invalidateBusinessRuntimeCache é chamável (global + por projeto)", () => {
  expect(() => invalidateBusinessRuntimeCache()).not.toThrow();
  expect(() => invalidateBusinessRuntimeCache("p-any")).not.toThrow();
});
