import { incrementSystemSpecVersion, getSystemSpecVersion, getRuntimeSpecVersion } from "./src/lib/system-spec-version-registry.server";

async function testConcurrency() {
  const projectId = "test-concurrency-" + Math.random().toString(36).substring(7);
  const tenantId = projectId;
  
  console.log("--- TESTANDO CONCORRÊNCIA DE VERSIONAMENTO ---");
  const calls = Array(5).fill(null).map(() => incrementSystemSpecVersion(projectId, tenantId));
  const versions = await Promise.all(calls);
  
  console.log("VERSÕES GERADAS EM PARALELO:", versions);
  const finalVer = await getSystemSpecVersion(projectId);
  console.log("VERSÃO FINAL NO BANCO:", finalVer);
  
  if (new Set(versions).size === versions.length && finalVer === Math.max(...versions)) {
    console.log("CONCURRENCY_ATOMICITY = SUCCESS");
  } else {
    console.log("CONCURRENCY_ATOMICITY = RISK_DETECTED");
  }
}
testConcurrency();
