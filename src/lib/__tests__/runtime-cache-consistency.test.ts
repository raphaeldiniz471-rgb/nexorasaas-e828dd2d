import { test, expect } from "bun:test";
import {
  auditRuntimeCacheConsistency,
} from "../runtime-cache-consistency-gate.server";
import {
  getRuntimeCacheVersion,
  resetRuntimeCacheVersions,
} from "../business-runtime-cache-version.server";
import { invalidateBusinessRuntimeCache } from "../business-runtime-factory.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Helper para garantir que o projeto existe no banco antes do teste
async function ensureTestProject(projectId: string) {
  const existing = await supabaseAdmin.from("ai_builder_projects").select("id").eq("id", projectId).maybeSingle();
  if (existing.data) return;

  await supabaseAdmin.from("ai_builder_projects").upsert({
    id: projectId,
    name: "Test Project",
    category: "saas",
    user_id: "00000000-0000-0000-0000-000000000000", // UUID fictício mas válido
    preview_token: `token-${projectId}`
  }, { onConflict: 'id' });
}

test("T1: gate estrutural aprova base atual (factory usa version + signatures)", () => {
  const r = auditRuntimeCacheConsistency();
  const critical = r.findings.filter((f) =>
    [
      "CACHE_WITHOUT_VERSION_CHECK",
      "CACHE_WITHOUT_SIGNATURE_VALIDATION",
      "CACHE_INVALIDATION_PATH_MISSING",
    ].includes(f.code),
  );
  expect(critical.length).toBe(0);
});

test("T2: registry incrementa versão por projeto", async () => {
  const pid = "a0000000-0000-0000-0000-000000000000";
  const tid = "a0000000-0000-0000-0000-000000000000";
  await ensureTestProject(pid);
  
  const v0 = await getRuntimeCacheVersion(pid);
  const { incrementRuntimeCacheVersion } = await import("../business-runtime-cache-version.server");
  await incrementRuntimeCacheVersion(pid, tid);
  const v1 = await getRuntimeCacheVersion(pid);
  expect(v1).toBeGreaterThan(v0);
});

test("T3: invalidateBusinessRuntimeCache bumpa registry (autoridade > TTL)", async () => {
  const pid = "b0000000-0000-0000-0000-000000000000";
  const tid = "b0000000-0000-0000-0000-000000000000";
  await ensureTestProject(pid);

  const before = await getRuntimeCacheVersion(pid);
  await invalidateBusinessRuntimeCache(pid, tid);
  const after = await getRuntimeCacheVersion(pid);
  expect(after).toBeGreaterThan(before);
});

test("T4: invalidação atômica afeta projetos específicos", async () => {
  const px = "c0000000-0000-0000-0000-000000000000";
  const py = "d0000000-0000-0000-0000-000000000000";
  await ensureTestProject(px);
  await ensureTestProject(py);

  const a0 = await getRuntimeCacheVersion(px);
  const b0 = await getRuntimeCacheVersion(py);
  
  await invalidateBusinessRuntimeCache(px, px);
  
  expect(await getRuntimeCacheVersion(px)).toBeGreaterThan(a0);
  expect(await getRuntimeCacheVersion(py)).toBe(b0); // Não deve afetar outros
});
