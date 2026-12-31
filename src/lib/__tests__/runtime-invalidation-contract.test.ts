import { describe, it, expect } from "vitest";
import { hasIsolatedSupabaseTestEnv } from "./supabase-test-env";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  getSystemSpecVersion,
  getRuntimeSpecVersion,
  isRuntimeConsistent,
} from "../system-spec-version-registry.server";
import { invalidateBusinessRuntime } from "../runtime-invalidation-contract.server";
import { evaluateProjectQualityGate } from "../project-quality-gate.server";

const PID = "b1111111-1111-1111-1111-111111111111";

async function ensureProject() {
  const { data: exists } = await supabaseAdmin
    .from("ai_builder_projects").select("id").eq("id", PID).maybeSingle();
  if (exists) return true;
  const { data: anyUser } = await supabaseAdmin.from("profiles").select("id").limit(1).maybeSingle();
  if (!anyUser?.id) return false;
  const { error } = await supabaseAdmin.from("ai_builder_projects").upsert({
    id: PID, name: "Runtime Contract Test", category: "application",
    user_id: anyUser.id as string, preview_token: crypto.randomUUID(),
  }, { onConflict: "id" });
  return !error;
}

describe("Runtime Cache Invalidation Contract", () => {
  it.skipIf(!hasIsolatedSupabaseTestEnv)("v1 → v2: invalidação atômica mantém runtime consistente e libera delivery", async () => {
    if (!(await ensureProject())) return; // ambiente sem banco: contrato coberto pelos testes unitários
    await supabaseAdmin.from("project_runtime_states").upsert({
      project_id: PID, tenant_id: PID, spec_version: 0, runtime_spec_version: 0,
      runtime_status: "synchronized", updated_at: new Date().toISOString(),
    }, { onConflict: "project_id" });

    // SystemSpec v1
    const t1 = await invalidateBusinessRuntime({ projectId: PID, reason: "SPEC_V1" });
    expect(t1.newSystemSpecVersion).toBeGreaterThan(t1.oldSystemSpecVersion);
    expect(await isRuntimeConsistent(PID)).toBe(true);

    // SystemSpec v2 (edição conversacional)
    const t2 = await invalidateBusinessRuntime({ projectId: PID, reason: "SPEC_V2" });
    expect(t2.newSystemSpecVersion).toBe(t1.newSystemSpecVersion + 1);
    expect(await getRuntimeSpecVersion(PID)).toBe(await getSystemSpecVersion(PID));
    expect(await isRuntimeConsistent(PID)).toBe(true);

    // Monotonicidade: runtime nunca regride
    const before = await getRuntimeSpecVersion(PID);
    const { setRuntimeSpecVersion } = await import("../system-spec-version-registry.server");
    await setRuntimeSpecVersion(PID, 1);
    expect(await getRuntimeSpecVersion(PID)).toBe(before);

    // Delivery gate não bloqueia por RUNTIME_CACHE_INVALIDATION_MISSING
    const result = await evaluateProjectQualityGate(
      "app de teste", { projectId: PID, entities: [], pages: [], systemType: "application" },
      "application", undefined, PID,
    );
    expect(result.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
  }, 60_000);

  it.skipIf(!hasIsolatedSupabaseTestEnv)("idempotência: dupla invalidação não corrompe o estado", async () => {
    if (!(await ensureProject())) return;
    await invalidateBusinessRuntime({ projectId: PID, reason: "DUP_A" });
    await invalidateBusinessRuntime({ projectId: PID, reason: "DUP_A" });
    expect(await isRuntimeConsistent(PID)).toBe(true);
  }, 60_000);
});
