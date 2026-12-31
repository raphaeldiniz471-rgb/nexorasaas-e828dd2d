import { test, expect } from "bun:test";
import { hasIsolatedSupabaseTestEnv } from "./supabase-test-env";
import { auditRuntimeCacheInvalidation } from "../runtime-cache-invalidation-gate.server";
import { invalidateBusinessRuntimeCache } from "../business-runtime-factory.server";

test("gate: retorna auditoria estrutural", () => {
  const r = auditRuntimeCacheInvalidation();
  expect(typeof r.ok).toBe("boolean");
  expect(Array.isArray(r.findings)).toBe(true);
  expect(typeof r.scannedFiles).toBe("number");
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

test.skipIf(!hasIsolatedSupabaseTestEnv)("factory: invalidateBusinessRuntimeCache é chamável (global + por projeto)", async () => {
  const testId = "00000000-0000-0000-0000-000000000000";
  await expect(invalidateBusinessRuntimeCache(testId, testId)).resolves.toBeUndefined();
  await expect(invalidateBusinessRuntimeCache("p-any", "t-any")).resolves.toBeUndefined();
});
