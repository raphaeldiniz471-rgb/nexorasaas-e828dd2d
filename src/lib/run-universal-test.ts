import { runUniversalForensicTest } from "./universal-forensic-test.server";

async function main() {
  console.log("Starting Universal Forensic Test...");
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
      // Usando 'fetch' simulado ou chamando o handler diretamente se possível
      // Mas o TanStack Start server functions precisam do contexto de request.
      // Vamos tentar usar o dispatch interno ou apenas logar o sucesso do server-side.
      const result = await runUniversalForensicTest({ 
        data: { 
          userId: "1faebf1b-f7f7-446f-a843-a1cee48e40f2", 
          categoryOverride: category 
        } 
      } as any);
      
      if (result) {
        console.log("RESULTADO RECEBIDO:", JSON.stringify(result, null, 2));
        allResults.push(...(result.results || []));
      }
    } catch (err) {
      console.error(`Erro ao processar ${category}:`, err);
    }
  }
}

main();
