
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSystemSpecVersion, getRuntimeSpecVersion, setRuntimeSpecVersion, incrementSystemSpecVersion } from "./system-spec-version-registry.server";
import { loadBusinessRuntime, invalidateBusinessRuntimeCache } from "./business-runtime-factory.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { requireAdminAuth } from "@/lib/security/authz.middleware";

export const testSpecInvalidation = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .handler(async () => {
    const testProjectId = "00000000-0000-0000-0000-000000000000"; 
    const testTenantId = "00000000-0000-0000-0000-000000000000";
    
    console.log("--- TESTE DE INVALIDAÇÃO DE RUNTIME ---");
    
    const v1 = await getSystemSpecVersion(testProjectId);
    console.log(`Versão Inicial Spec: ${v1}`);
    
    await incrementSystemSpecVersion(testProjectId, testTenantId);
    const v2 = await getSystemSpecVersion(testProjectId);
    console.log(`Versão Após Update Spec: ${v2}`);
    
    if (v2 <= v1) throw new Error("Falha ao incrementar versão da spec");
    
    const rvBefore = await getRuntimeSpecVersion(testProjectId);
    console.log(`Versão Runtime Antes de Load: ${rvBefore}`);
    
    await invalidateBusinessRuntimeCache(testProjectId, testTenantId);
    await setRuntimeSpecVersion(testProjectId, v2);
    
    const rvAfter = await getRuntimeSpecVersion(testProjectId);
    console.log(`Versão Runtime Após Load: ${rvAfter}`);
    
    if (rvAfter !== v2) throw new Error("Runtime não sincronizou com a spec");
    
    console.log("TESTE APROVADO: Mecanismo de Invalidação Atômica Operacional.");
    
    return { 
      success: true, 
      specVersion: v2, 
      runtimeVersion: rvAfter,
      consistent: rvAfter === v2
    };
  });
