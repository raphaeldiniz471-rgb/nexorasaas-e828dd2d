import { runFunctionalAudit20SaaS } from "./functional-audit-agent.server";

async function main() {
  console.log("Iniciando Agente de Auditoria Funcional...");
  try {
    const report = await (runFunctionalAudit20SaaS as any).handler({ 
      data: { 
        userId: "1faebf1b-f7f7-446f-a843-a1cee48e40f2" 
      } 
    });
    
    console.log("\n====================================================");
    console.log("📊 RELATÓRIO FINAL: NEXORA FUNCTIONAL SAAS CERTIFICATION");
    console.log("====================================================");
    console.log(`TOTAL TESTADOS: ${report.TOTAL_TESTED}`);
    console.log(`TOTAL FUNCIONAIS (100%): ${report.TOTAL_FUNCTIONAL}`);
    console.log(`TOTAL PARCIAIS: ${report.TOTAL_PARTIAL}`);
    console.log(`TOTAL FALHAS: ${report.TOTAL_FAILED}`);
    console.log(`FALSOS POSITIVOS DE DELIVERY: ${report.TOTAL_FALSE_DELIVERIES}`);
    console.log(`DURAÇÃO: ${report.PERFORMANCE}`);
    console.log("====================================================");
    
    if (report.RESULTS && report.RESULTS.length > 0) {
      console.log("\nDETALHES POR PROJETO:");
      report.RESULTS.forEach((r: any) => {
        console.log(`- ${r.name}: Score=${r.finalScore} | Status=${r.status} | Delivery=${r.checks.DELIVERY}`);
      });
    }
  } catch (err) {
    console.error("ERRO DURANTE AUDITORIA:", err);
  }
}

main();