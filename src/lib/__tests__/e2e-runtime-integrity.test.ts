import { describe, it, expect } from "vitest";
import { hasIsolatedSupabaseTestEnv } from "./supabase-test-env";
import {
  incrementSystemSpecVersion,
  setRuntimeSpecVersion,
  isRuntimeConsistent,
  getSystemSpecVersion,
  getRuntimeSpecVersion
} from "../system-spec-version-registry.server";
import { evaluateProjectQualityGate } from "../project-quality-gate.server";

describe("Nexora Production Flow E2E — Runtime Authority", () => {
  // Este cenário grava e lê project_runtime_states. Só pode rodar com um
  // projeto Supabase descartável dedicado, nunca contra credenciais de produção.
  it.skipIf(!hasIsolatedSupabaseTestEnv)("should maintain atomic consistency through multiple updates (V1 -> V2 -> V3)", async () => {
    const projectId = `test-e2e-${Math.random().toString(36).substring(7)}`;
    const tenantId = `tenant-${Math.random().toString(36).substring(7)}`;
    const prompt = "Build a professional SaaS for finance management";
    const baseSpec = {
      projectId,
      name: "Nexora Finance",
      type: "saas",
      entities: [{ name: "transaction" }],
      pages: [{ path: "/", type: "marketing" }]
    };

    console.log("--- ETAPA 1: INITIAL STATE (V1) ---");
    await incrementSystemSpecVersion(projectId, tenantId);
    const v1 = await getSystemSpecVersion(projectId);
    await setRuntimeSpecVersion(projectId, v1);

    console.log(`[test] V1 consistent? ${await isRuntimeConsistent(projectId)} (spec=${v1}, runtime=${await getRuntimeSpecVersion(projectId)})`);

    const resultV1 = await evaluateProjectQualityGate(prompt, baseSpec, "saas", undefined, projectId);
    console.log("Result V1 ErrorCode:", resultV1.errorCode);
    expect(resultV1.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");

    console.log("--- ETAPA 2: REQUIREMENT CHANGE (V2) ---");
    await incrementSystemSpecVersion(projectId, tenantId);
    const v2 = await getSystemSpecVersion(projectId);

    console.log(`[test] V2 consistent? ${await isRuntimeConsistent(projectId)} (spec=${v2}, runtime=${await getRuntimeSpecVersion(projectId)})`);

    const resultV2 = await evaluateProjectQualityGate(prompt, baseSpec, "saas", undefined, projectId);
    console.log("Result V2 ErrorCode:", resultV2.errorCode);

    expect(resultV2.errorCode).toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    expect(resultV2.approved).toBe(false);

    console.log("--- ETAPA 3: RUNTIME CATCHUP (V3) ---");
    await setRuntimeSpecVersion(projectId, v2);

    console.log(`[test] V3 consistent? ${await isRuntimeConsistent(projectId)} (spec=${v2}, runtime=${await getRuntimeSpecVersion(projectId)})`);

    const resultV3 = await evaluateProjectQualityGate(prompt, baseSpec, "saas", undefined, projectId);
    console.log("Result V3 ErrorCode:", resultV3.errorCode);

    expect(resultV3.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
  });
});
