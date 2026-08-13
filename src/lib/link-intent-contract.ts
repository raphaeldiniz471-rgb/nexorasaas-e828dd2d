/**
 * LINK INTENT CONTRACT
 * 
 * Centraliza a detecção e o contrato semântico para links e CTAs.
 * Impede a invenção de URLs externas sem intenção explícita do usuário.
 */
import { z } from "zod";

export const LinkIntentSchema = z.object({
  intentDetected: z.boolean(),
  label: z.string().optional(),
  destination: z.string().optional(),
  destinationType: z.enum(["external", "internal", "none"]).default("none"),
  source: z.string().optional(), // 'user_prompt', 'blueprint', etc.
  confidence: z.number().min(0).max(1).default(0),
});

export type LinkIntent = z.infer<typeof LinkIntentSchema>;

/**
 * Detecta a intenção de link baseada no prompt e na intenção do projeto.
 */
export function detectLinkIntent(prompt: string, projectIntent: string): LinkIntent {
  const p = prompt.toLowerCase();
  
  // Regra 1: Detectar URLs explícitas (http/https/whatsapp link)
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const urls = p.match(urlRegex);
  const hasExplicitUrl = !!urls && urls.length > 0;
  
  // Regra 2: Detectar termos de intenção de botão/CTA
  const intentKeywords = [
    "botão", "link", "cta", "agendar", "whatsapp", "instagram", 
    "redes sociais", "saiba mais", "conheça", "contato"
  ];
  const hasIntentKeyword = intentKeywords.some(kw => p.includes(kw));

  // Regra 3: Rastreabilidade de Intenção Semântica
  const isApplication = projectIntent === "application";
  
  // Decisão de Intenção
  // Só detectamos intenção de link externo se:
  // 1. Houver uma URL explícita fornecida pelo usuário.
  // 2. Houver um pedido explícito de botão (mesmo sem URL, mas trataremos como destination: none).
  
  if (hasExplicitUrl) {
    // Identificar label aproximada se houver (ex: "botão Agendar com o link...")
    let label = "Começar";
    if (p.includes("whatsapp")) label = "WhatsApp";
    if (p.includes("instagram")) label = "Instagram";
    if (p.includes("agendar")) label = "Agendar Agora";
    
    // Tenta extrair label entre aspas ou antes da URL
    const labelMatch = p.match(/botão\s+["']?([^"']+)["']?\s+(?:com|apontando|link)/i);
    if (labelMatch) {
      label = labelMatch[1].trim();
      // Limpeza agressiva de stop words
      label = label.replace(/\s+(o|com|para|link|do|da|com\s+o|para\s+o|do\s+o)$/i, "").trim();
      // Capitalização inteligente
      label = label.split(' ').map(word => {
        if (["e", "o", "a", "do", "da", "de", "com"].includes(word.toLowerCase())) return word.toLowerCase();
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      }).join(' ');
      if (label.length > 0) label = label.charAt(0).toUpperCase() + label.slice(1);
    }

    return {
      intentDetected: true,
      label,
      destination: urls[0],
      destinationType: "external",
      source: "user_prompt",
      confidence: 1.0,
    };
  }

  if (hasIntentKeyword && (p.includes("adicione") || p.includes("coloque") || p.includes("quero"))) {
    // Pedido explícito mas SEM URL fornecida
    return {
      intentDetected: true,
      label: "Saiba mais", // Placeholder de label, mas sem destination
      destination: undefined,
      destinationType: "none",
      source: "user_prompt",
      confidence: 0.8,
    };
  }

  // Por padrão, se não houver pedido explícito, não há intenção de link externo automático.
  return {
    intentDetected: false,
    destinationType: "none",
    confidence: 0,
  };
}
