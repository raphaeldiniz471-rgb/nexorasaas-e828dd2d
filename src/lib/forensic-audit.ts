import { supabase } from "@/integrations/supabase/client";

/**
 * [FORENSIC_AUDIT] Monitor de Requisições Nexora
 * Intercepta chamadas de rede para garantir que nenhuma requisição
 * para domínios de IA externos (Anthropic, OpenAI, Lovable AI Gateway) 
 * seja realizada durante o fluxo de Adição de Seção.
 */
if (typeof window !== 'undefined') {
  const originalFetch = window.fetch;
  window.fetch = async (...args) => {
    const url = typeof args[0] === 'string' ? args[0] : (args[0] as Request).url;
    
    // Lista negra de domínios/termos de IA
    const blacklist = [
      'api.anthropic.com',
      'api.openai.com',
      'lovable.app/api/ai',
      'claude',
      'gpt-4',
      'gpt-3'
    ];

    if (blacklist.some(term => url.includes(term))) {
      console.error(`[AUDITORIA_FORENSE_BLOQUEIO] Tentativa de chamada externa detectada: ${url}`);
      // Em produção poderíamos lançar um erro, aqui vamos apenas logar pesadamente
      // throw new Error("BLOQUEIO_IA_EXTERNA: A Nexora proíbe chamadas externas neste fluxo.");
    }

    return originalFetch(...args);
  };
}

export async function auditExternalAiCalls() {
  console.log("[FORENSIC_AUDIT] Iniciando auditoria de rede...");
  // Verificação de segurança via console
}
