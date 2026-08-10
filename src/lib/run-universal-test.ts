import { runUniversalForensicTest } from "./universal-forensic-test.server";

async function main() {
  console.log("Starting Universal Forensic Test...");
  try {
    // A chamada do server function retorna diretamente o valor
    const result = await runUniversalForensicTest({ userId: "1faebf1b-f7f7-446f-a843-a1cee48e40f2" });
    
    if (!result || typeof result !== 'object') {
      console.error("Test returned invalid result:", result);
      return;
    }

    console.log("\n==================================================");
    console.log("📊 RESULTADO DO TESTE FORENSE UNIVERSAL NEXORA");
    console.log("==================================================");
    console.log(`STATUS GERAL: ${result.status}`);
    console.log(`SCORE MÉDIO: ${result.overall_score}`);
    console.log(`PROJETOS ENTREGUES: ${result.delivered} / ${result.total}`);
    console.log("--------------------------------------------------");
    
    result.results.forEach((r: any) => {
      const icon = r.status === "EXCELLENT" ? "✅" : "❌";
      console.log(`${icon} [${r.category.padEnd(25)}] ${r.status.padEnd(10)} | ${r.duration}s | ${r.url || 'N/A'}`);
      if (r.error) console.log(`   └─ Erro: ${r.error}`);
    });
    console.log("==================================================\n");
  } catch (err) {
    console.error("Test execution failed:", err);
  }
}

main();
