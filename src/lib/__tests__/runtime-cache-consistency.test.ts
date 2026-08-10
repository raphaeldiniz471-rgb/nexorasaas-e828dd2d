import { test, expect } from "bun:test";
import {
  auditRuntimeCacheConsistency,
} from "../runtime-cache-consistency-gate.server";
import {
  getRuntimeCacheVersion,
  incrementRuntimeCacheVersion,
  resetRuntimeCacheVersions,
} from "../business-runtime-cache-version.server";
import { invalidateBusinessRuntimeCache } from "../business-runtime-factory.server";

test("T1: gate estrutural aprova base atual (factory usa version + signatures)", () => {
  const r = auditRuntimeCacheConsistency();
  const critical = r.findings.filter((f) =>
    [
      "CACHE_WITHOUT_VERSION_CHECK",
      "CACHE_WITHOUT_SIGNATURE_VALIDATION",
      "CACHE_INVALIDATION_PATH_MISSING",
    ].includes(f.code),
  );
  if (critical.length) {
    console.log("findings:", critical.map((f) => `${f.code}@${f.file}`));
  }
  expect(critical.length).toBe(0);
});

test("T2: registry incrementa versão por projeto", async () => {
  resetRuntimeCacheVersions();
  const v0 = await getRuntimeCacheVersion("p-a");
  await incrementRuntimeCacheVersion("p-a", "t-a");
  const v1 = await getRuntimeCacheVersion("p-a");
  expect(v1).toBeGreaterThan(v0);
});

test("T3: invalidateBusinessRuntimeCache bumpa registry (autoridade > TTL)", async () => {
  resetRuntimeCacheVersions();
  const before = await getRuntimeCacheVersion("p-b");
  await invalidateBusinessRuntimeCache("p-b", "t-b");
  const after = await getRuntimeCacheVersion("p-b");
  expect(after).toBeGreaterThan(before);
});

test("T4: invalidação global afeta todos os projetos", async () => {
  resetRuntimeCacheVersions();
  const a0 = await getRuntimeCacheVersion("p-x");
  const b0 = await getRuntimeCacheVersion("p-y");
  await invalidateBusinessRuntimeCache("00000000-0000-0000-0000-000000000000", "00000000-0000-0000-0000-000000000000"); // Global mock
  expect(await getRuntimeCacheVersion("p-x")).toBeGreaterThan(a0);
  expect(await getRuntimeCacheVersion("p-y")).toBeGreaterThan(b0);
});

test("T5: gate detecta TTL usado como autoridade em consumidor", () => {
  const r = auditRuntimeCacheConsistency();
  const ttl = r.findings.filter((f) => f.code === "TTL_USED_AS_AUTHORITY");
  expect(ttl.length).toBe(0);
});
