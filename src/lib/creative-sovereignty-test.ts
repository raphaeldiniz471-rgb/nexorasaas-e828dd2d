import { extractConstraints } from "./creative-constraints";

/**
 * Teste de Sincronização e Soberania Estrutural.
 */
async function runTests() {
  console.log("=== EXECUTANDO TESTES DE SOBERANIA ESTRUTURAL V7 ===");

  // TESTE 1: Proibição de Cards
  const prompt1 = "Crie um site editorial minimalista. Não use cards.";
  const c1 = extractConstraints(prompt1);
  console.log("Teste 1 (Não use cards):", c1.prohibitedComponents?.length ? "PASS (Constraints Extraídas)" : "FAIL");

  // TESTE 2: Landing não tradicional
  const prompt2 = "Não quero uma landing tradicional.";
  const c2 = extractConstraints(prompt2);
  console.log("Teste 2 (Não quero landing tradicional):", c2.prohibitedPatterns?.includes("traditional_landing") ? "PASS" : "FAIL");

  // TESTE 3: Minimalista
  const prompt3 = "Quero uma página extremamente minimalista.";
  const c3 = extractConstraints(prompt3);
  console.log("Teste 3 (Minimalista):", c3.density === "low" ? "PASS" : "FAIL");
}

runTests().catch(console.error);
