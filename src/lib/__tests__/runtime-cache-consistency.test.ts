import { test, expect } from "bun:test";
import { hasIsolatedSupabaseTestEnv } from "./supabase-test-env";
import {
  auditRuntimeCacheConsistency,
} from "../runtime-cache-consistency-gate.server";
import {
  getRuntimeCacheVersion,
  incrementRuntimeCacheVersion
} from "../business-runtime-cache-version.server";
import { invalidateBusinessRuntimeCache } from "../business-runtime-factory.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getSystemSpecVersion, incrementSystemSpecVersion } from "../system-spec-version-registry.server";

// Helper para garantir que o projeto existe no banco antes do teste
async function ensureTestProject(projectId: string) {
  const existing = await supabaseAdmin.from("ai_builder_projects").select("id").eq("id", projectId).maybeSingle();
  if (existing.data) return;

  const { data: anyUser } = await supabaseAdmin.from("profiles").select("id").limit(1).maybeSingle();
  const userId = (anyUser?.id as string) ?? "00000000-0000-0000-0000-000000000000";

  const res = await supabaseAdmin.from("ai_builder_projects").upsert({
    id: projectId,
    name: "Test Project",
    category: "saas",
    user_id: userId,
    preview_token: crypto.randomUUID()
  }, { onConflict: 'id' });
  if (res.error) console.warn("[test] ensureTestProject:", res.error.message);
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

test.skipIf(!hasIsolatedSupabaseTestEnv)("T2: registry incrementa versão por projeto", async () => {
  const pid = "a0000000-0000-0000-0000-000000000000";
  const tid = "a0000000-0000-0000-0000-000000000000";
  await ensureTestProject(pid);
  
  // Reset do estado
  await supabaseAdmin.from("project_runtime_states").upsert({
    project_id: pid,
    tenant_id: tid,
    spec_version: 1,
    runtime_spec_version: 1,
    updated_at: new Date().toISOString()
  }, { onConflict: 'project_id' });

  const v0 = await getSystemSpecVersion(pid);
  expect(v0).toBeGreaterThan(0);
  
  await incrementSystemSpecVersion(pid, tid);
  const v1 = await getSystemSpecVersion(pid);
  
  expect(v1).toBeGreaterThan(v0);
});

test.skipIf(!hasIsolatedSupabaseTestEnv)("T3: invalidateBusinessRuntimeCache bumpa registry (autoridade > TTL)", async () => {
  const pid = "b0000000-0000-0000-0000-000000000000";
  const tid = "b0000000-0000-0000-0000-000000000000";
  await ensureTestProject(pid);

  await supabaseAdmin.from("project_runtime_states").upsert({
    project_id: pid,
    tenant_id: tid,
    spec_version: 1,
    runtime_spec_version: 1,
    updated_at: new Date().toISOString()
  }, { onConflict: 'project_id' });

  const before = await getSystemSpecVersion(pid);
  expect(before).toBeGreaterThan(0);
  
  await invalidateBusinessRuntimeCache(pid, tid);
  const after = await getSystemSpecVersion(pid);
  
  expect(after).toBeGreaterThan(before);
});

test.skipIf(!hasIsolatedSupabaseTestEnv)("T4: invalidação atômica afeta projetos específicos", async () => {
  const px = "c0000000-0000-0000-0000-000000000000";
  const py = "d0000000-0000-0000-0000-000000000000";
  await ensureTestProject(px);
  await ensureTestProject(py);

  await Promise.all([
    supabaseAdmin.from("project_runtime_states").upsert({ project_id: px, tenant_id: px, spec_version: 1, updated_at: new Date().toISOString() }, { onConflict: 'project_id' }),
    supabaseAdmin.from("project_runtime_states").upsert({ project_id: py, tenant_id: py, spec_version: 1, updated_at: new Date().toISOString() }, { onConflict: 'project_id' })
  ]);

  const a0 = await getSystemSpecVersion(px);
  const b0 = await getSystemSpecVersion(py);
  expect(a0).toBeGreaterThan(0);
  expect(b0).toBeGreaterThan(0);
  
  await invalidateBusinessRuntimeCache(px, px);
  
  const a1 = await getSystemSpecVersion(px);
  const b1 = await getSystemSpecVersion(py);
  
  expect(a1).toBeGreaterThan(a0);
  expect(b1).toBe(b0); 
});
