import { detectLinkIntent } from "./link-intent-contract";

/**
 * Bateria de testes para o LINK INTENT CONTRACT.
 */
export function verifyLinkIntent() {
  console.log("--- TESTE 1: Barbearia Simples (Sem URL) ---");
  const t1 = detectLinkIntent("Crie um site profissional para uma barbearia.", "website");
  if (t1.intentDetected !== false) throw new Error("T1 falhou: não deveria detectar intenção");
  if (t1.destination) throw new Error("T1 falhou: não deveria ter destination");

  console.log("--- TESTE 2: Barbearia com Link Explícito ---");
  const t2 = detectLinkIntent("Crie um site para uma barbearia e adicione um botão Agendar Agora com o link https://exemplo.com/agendamento", "website");
  if (t2.intentDetected !== true) throw new Error("T2 falhou: deveria detectar intenção");
  if (t2.destination !== "https://exemplo.com/agendamento") throw new Error(`T2 falhou: URL incorreta (${t2.destination})`);
  if (t2.label !== "Agendar Agora") throw new Error(`T2 falhou: Label incorreta (${t2.label})`);

  console.log("--- TESTE 3: Clínica com WhatsApp (Sem URL) ---");
  const t3 = detectLinkIntent("Crie um site para uma clínica e coloque um botão para WhatsApp.", "website");
  if (t3.intentDetected !== true) throw new Error("T3 falhou: deveria detectar intenção");
  if (t3.destination) throw new Error("T3 falhou: não deveria inventar URL");

  console.log("--- TESTE 4: Aplicação SaaS (Padrão) ---");
  const t4 = detectLinkIntent("Crie um SaaS de gestão financeira.", "saas");
  if (t4.intentDetected !== false) throw new Error("T4 falhou: SaaS padrão não deve forçar link externo");

  console.log("--- TESTE 5: Intenção de Botão Genérico ---");
  const t5 = detectLinkIntent("Quero um botão de agendamento no meu site institucional.", "website");
  if (t5.intentDetected !== true) throw new Error("T5 falhou: Intenção detectada");
  if (t5.destination !== undefined) throw new Error("T5 falhou: URL não deve ser inventada");

  console.log("NEXORA LINK INTENT CONTRACT: Todos os testes passaram!");
}

// Executar se chamado diretamente
if (import.meta.url.endsWith("verify-link-intent.ts")) {
  try {
    verifyLinkIntent();
  } catch (e) {
    console.error("FALHA NOS TESTES:", e);
    process.exit(1);
  }
}
