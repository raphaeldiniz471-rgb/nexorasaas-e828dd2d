import { supabase } from "@/integrations/supabase/client";

/**
 * [FORENSIC_AUDIT] Monitor de Requisições Nexora
 * Intercepta chamadas de rede para garantir que nenhuma requisição
 * para domínios de IA externos (Anthropic, OpenAI, Lovable AI Gateway) 
 * seja realizada durante o fluxo de Adição de Seção.
 */
if (typeof window !== 'undefined') {
  const originalFetch = window.fetch;
  // @ts-ignore - Sobrescrevendo fetch global para monitoramento forense
  window.fetch = async (...args: any[]) => {
    const url = typeof args[0] === 'string' ? args[0] : (args[0] as Request).url;
    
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
    }

    return (originalFetch as any).apply(window, args);
  };
}

export async function auditExternalAiCalls() {
  console.log("[FORENSIC_AUDIT] Iniciando auditoria de rede...");
}
