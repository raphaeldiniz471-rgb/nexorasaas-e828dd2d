import { norm } from "./frontend-single-source-gate.server";
import type { FrontendManifest } from "./frontend-engine.server";

export function traceManifestState(stage: string, fe: FrontendManifest | null | undefined) {
  if (!fe) {
    console.log(`[MANIFEST-TRACE] [${stage}] MISSING MANIFEST`);
    return;
  }
  const pages = new Set<string>();
  fe.screens?.forEach(s => pages.add(norm(s.route)));
  Object.values(fe.navigation?.sidebar ?? {}).forEach(items => {
    items.forEach(it => pages.add(norm(it.route)));
  });
  
  const critical = [
    "dashboard/$id", "dashboard/auditoria", 
    "crm/$id", "crm/novo", "crm/$id/editar", "crm/auditoria"
  ];
  const missing = critical.filter(p => !pages.has(norm(p)));
  
  console.log(`[MANIFEST-TRACE] [${stage}] count=${pages.size} missing=[${missing.join(",")}] sig=${fe.signature?.slice(0,8)}`);
}
