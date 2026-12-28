import { detectLinkIntent } from "./link-intent-contract";

/**
 * NEXORA LINK INTENT AUTOMATED TEST SUITE
 * 
 * Valida a regra de ouro: Não inventar links externos sem intenção explícita.
 */
export async function runLinkIntentTests() {
  console.log("🚀 Iniciando Testes Automatizados: Link Intent Contract");
  
  const results = {
    passed: 0,
    failed: 0,
    logs: [] as string[]
  };

  const test = (name: string, prompt: string, intent: string, expectedDetected: boolean, expectedHref?: string) => {
    const result = detectLinkIntent(prompt, intent);
    const success = 
      result.intentDetected === expectedDetected && 
      result.destination === expectedHref;
    
    if (success) {
      results.passed++;
      // console.log(`✅ PASSED: ${name}`);
    } else {
      results.failed++;
      const error = `❌ FAILED: ${name}
   Prompt: "${prompt}"
   Expected: { detected: ${expectedDetected}, href: ${expectedHref} }
   Received: { detected: ${result.intentDetected}, href: ${result.destination} }`;
      console.error(error);
      results.logs.push(error);
    }
  };

  // Cenários de Bloqueio (Não deve gerar link)
  test("Site institucional sem menção a links", "Crie um site para um escritório de advocacia focado em direito civil.", "website", false, undefined);
  test("SaaS sem link externo", "Crie um CRM para corretores de imóveis.", "saas", false, undefined);
  test("Instrução genérica de contato", "Crie uma landing page com seção de contato.", "website", false, undefined);

  // Cenários de Permissão (Deve gerar link)
  test("WhatsApp explícito com URL", "Adicione um botão de WhatsApp com o link https://wa.me/5511999999999", "website", true, "https://wa.me/5511999999999");
  test("Link externo para portfólio", "Coloque um botão 'Ver Portfólio' apontando para https://behance.net/user", "website", true, "https://behance.net/user");

  // Cenários de Intenção sem URL (Detecta intenção, mas não inventa destino)
  test("Pedido de botão sem URL", "Quero um botão de agendamento no site.", "website", true, undefined);

  console.log(`\n📊 Resumo dos Testes:`);
  console.log(`✅ Sucesso: ${results.passed}`);
  console.log(`❌ Falhas: ${results.failed}`);

  if (results.failed > 0) {
    process.exit(1);
  }
}

if (import.meta.url.endsWith("link-intent-tests.ts")) {
  runLinkIntentTests().catch(err => {
    console.error(err);
    process.exit(1);
  });
}
