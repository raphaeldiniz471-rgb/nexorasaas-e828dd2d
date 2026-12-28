import { runUniversalSaasAudit, renderUniversalSaasQualityReport } from "../src/lib/universal-saas-auditor.server";

const manifest = runUniversalSaasAudit();
console.log(renderUniversalSaasQualityReport(manifest));
