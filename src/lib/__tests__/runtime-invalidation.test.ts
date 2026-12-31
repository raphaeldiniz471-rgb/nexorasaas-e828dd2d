import { describe, it, expect } from "vitest";
import { hasIsolatedSupabaseTestEnv } from "./supabase-test-env";
import { 
  getSystemSpecVersion, 
  incrementSystemSpecVersion, 
  getRuntimeSpecVersion,
  setRuntimeSpecVersion,
  isRuntimeConsistent 
} from "../system-spec-version-registry.server";
import { evaluateProjectQualityGate } from "../project-quality-gate.server";
import { invalidateBusinessRuntimeCache } from "../business-runtime-factory.server";

describe("Root-Cause Invalidation & Delivery Gate Consistency", () => {
  it.skipIf(!hasIsolatedSupabaseTestEnv)("should block delivery when runtime is stale (missing invalidation)", async () => {
    const projectId = "delivery-block-test";
    const tenantId = "tenant-test";
    const prompt = "test prompt";
    const spec = { projectId, entities: [], pages: [], systemType: "saas" };
    
    await incrementSystemSpecVersion(projectId, tenantId);
    await setRuntimeSpecVersion(projectId, await getSystemSpecVersion(projectId));
    expect(await isRuntimeConsistent(projectId)).toBe(true);
    
    await incrementSystemSpecVersion(projectId, tenantId);
    expect(await isRuntimeConsistent(projectId)).toBe(false);
    
    const result = await evaluateProjectQualityGate(prompt, spec, "saas", undefined, projectId);
    expect(result.approved).toBe(false);
    expect(result.errorCode).toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
  });

  it.skipIf(!hasIsolatedSupabaseTestEnv)("should allow delivery after proper factory invalidation", async () => {
    const projectId = "delivery-pass-test";
    const tenantId = "tenant-test";
    const prompt = "test prompt";
    const spec = { projectId, entities: [], pages: [], systemType: "saas" };
    
    await incrementSystemSpecVersion(projectId, tenantId);
    await invalidateBusinessRuntimeCache(projectId, tenantId); 
    
    await setRuntimeSpecVersion(projectId, await getSystemSpecVersion(projectId));
    expect(await isRuntimeConsistent(projectId)).toBe(true);
    
    const result = await evaluateProjectQualityGate(prompt, spec, "saas", undefined, projectId);
    expect(result.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
  });
});
