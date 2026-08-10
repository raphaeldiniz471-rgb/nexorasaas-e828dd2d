import { runUniversalForensicTest } from "./universal-forensic-test.server";

async function main() {
  console.log("Starting Universal Forensic Test...");
  try {
    // Executa em lotes menores aqui no script para evitar timeouts do server function
    const categories = [
      "ACADEMIA / FITNESS", "CLINICA / SAUDE", "SALAO / BARBEARIA", "RESTAURANTE", "PETSHOP",
      "MERCADINHO / VAREJO", "CRM / VENDAS", "FINANCEIRO", "GESTAO DE PROJETOS", "EDUCACAO / CURSOS",
      "AGENDAMENTOS", "E-COMMERCE", "SERVICOS PROFISSIONAIS", "IMOBILIARIA", "LOGISTICA",
      "SUPORTE / TICKETS", "RH / GESTAO DE FUNCIONARIOS", "SAAS B2B", "MARKETPLACE", "DASHBOARD / BI"
    ];

    const allResults = [];
    console.log(`🚀 INICIANDO TESTE FORENSE UNIVERSAL NEXORA (Total: ${categories.length})...`);
    
    for (const category of categories) {
      console.log(`\n--- Testando Categoria: ${category} ---`);
      try {
        const result = await runUniversalForensicTest({ userId: "1faebf1b-f7f7-446f-a843-a1cee48e40f2", categoryOverride: category });
        if (result && result.results && result.results.length > 0) {
          const r = result.results[0];
          allResults.push(r);
          const icon = r.status === "EXCELLENT" ? "✅" : "❌";
          console.log(`${icon} [${r.category}] Status: ${r.status} | Time: ${r.duration}s`);
        } else {
          console.error(`Falha no retorno para ${category}`);
        }
      } catch (err) {
        console.error(`Erro ao processar ${category}:`, err);
      }
    }

    const delivered = allResults.filter(r => r.status === "EXCELLENT").length;
    console.log("\n==================================================");
    console.log("📊 RESULTADO FINAL DO TESTE FORENSE UNIVERSAL");
    console.log("==================================================");
    console.log(`PROJETOS ENTREGUES: ${delivered} / ${categories.length}`);
    console.log(`SCORE FINAL: ${((delivered / categories.length) * 100).toFixed(2)}%`);
    console.log("==================================================\n");
    
  } catch (err) {
    console.error("Test execution failed:", err);
  }
}

main();
