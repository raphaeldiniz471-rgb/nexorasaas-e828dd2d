import { runAdversarialRedTeam } from "./adversarial-red-team.server";

async function main() {
  console.log("🚀 INICIANDO CERTIFICAÇÃO ADVERSÁRIA (RED TEAM)...");
  try {
    const report = await (runAdversarialRedTeam as any).handler();
    
    console.log("\n====================================================");
    console.log("🛡️ RELATÓRIO DE RED TEAM: AGENTE DE AUDITORIA");
    console.log("====================================================");
    console.log(`TOTAL DE TESTES: ${report.TOTAL_TESTS}`);
    console.log(`FALHAS INJETADAS: ${report.FAULTS_INJECTED}`);
    console.log(`FALHAS DETECTADAS: ${report.FAULTS_DETECTED}`);
    console.log(`FALSOS NEGATIVOS (P0): ${report.FALSE_NEGATIVES}`);
    console.log(`FALSOS POSITIVOS: ${report.FALSE_POSITIVES}`);
    console.log(`TAXA DE DETECÇÃO: ${report.DETECTION_RATE}`);
    console.log(`CONFIABILIDADE: ${report.RELIABILITY}`);
    console.log("----------------------------------------------------");
    console.log(`STATUS FINAL: ${report.FINAL_STATUS}`);
    console.log("====================================================");

    if (report.MATRIX && report.MATRIX.length > 0) {
      console.log("\nMATRIZ DE ADVERSIDADE:");
      report.MATRIX.forEach((m: any) => {
        console.log(`[${m.id || 'INFO'}] ${m.project}: ${m.fault} -> ${m.actual} (FN: ${m.falseNegative || false})`);
      });
    }

    if (report.FINAL_STATUS === "FUNCTIONAL_AUDIT_AGENT_CERTIFIED") {
      console.log("\n✅ O Agente de Auditoria passou no Red Team Adversário.");
    } else {
      console.log("\n❌ O Agente de Auditoria FALHOU no Red Team Adversário.");
      process.exit(1);
    }
  } catch (err) {
    console.error("ERRO DURANTE RED TEAM:", err);
    process.exit(1);
  }
}

main();