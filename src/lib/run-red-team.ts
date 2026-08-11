import { runAdversarialRedTeam } from "./adversarial-red-team.functions";

async function main() {
  console.log("🚀 INICIANDO CERTIFICAÇÃO ADVERSÁRIA (RED TEAM) — FASE 4...");
  try {
    const report = await (runAdversarialRedTeam as any).handler();
    
    console.log("\n====================================================");
    console.log("🛡️ RELATÓRIO FINAL: ADVERSARIAL RED TEAM CERTIFICATION");
    console.log("====================================================");
    console.log(`TOTAL DE TESTES: ${report.TOTAL_TESTS}`);
    console.log(`FALHAS INJETADAS: ${report.FAULTS_INJECTED}`);
    console.log(`FALHAS DETECTADAS: ${report.FAULTS_DETECTED}`);
    console.log(`FALSOS NEGATIVOS (P0): ${report.FALSE_NEGATIVES}`);
    console.log(`FALSOS POSITIVOS: ${report.FALSE_POSITIVES}`);
    console.log(`TAXA DE DETECÇÃO: ${report.DETECTION_RATE}`);
    console.log(`CONFIABILIDADE: ${report.RELIABILITY}`);
    console.log(`PERFORMANCE: ${report.PERFORMANCE}`);
    console.log("----------------------------------------------------");
    console.log(`STATUS FINAL: ${report.FINAL_STATUS}`);
    console.log("====================================================");

    if (report.MATRIX && report.MATRIX.length > 0) {
      console.log("\nDETALHES DA MATRIZ DE ADVERSIDADE:");
      report.MATRIX.forEach((m: any) => {
        const icon = m.actual === "DETECTED" || m.actual === "FUNCTIONALLY_VERIFIED" ? "✅" : "❌";
        console.log(`${icon} [${m.id}] ${m.project}: ${m.fault} -> ${m.actual}`);
      });
    }

    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("INDICADORES DE SEGURANÇA E INTEGRIDADE:");
    console.log(`SECURITY_DETECTION: ${report.SECURITY_DETECTION}`);
    console.log(`RUNTIME_DETECTION: ${report.RUNTIME_DETECTION}`);
    console.log(`BUSINESS_LOGIC_DETECTION: ${report.BUSINESS_LOGIC_DETECTION}`);
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

    if (report.FINAL_STATUS === "FUNCTIONAL_AUDIT_AGENT_CERTIFIED") {
      console.log("\n🏆 FUNCTIONAL_AUDIT_AGENT_CERTIFIED: O auditor é resiliente a falhas e ataques.");
    } else {
      console.log("\n⚠️ FUNCTIONAL_AUDIT_AGENT_NOT_CERTIFIED: O auditor falhou em detectar vulnerabilidades críticas.");
      process.exit(1);
    }
  } catch (err) {
    console.error("ERRO CRÍTICO DURANTE EXECUÇÃO DO RED TEAM:", err);
    process.exit(1);
  }
}

main();