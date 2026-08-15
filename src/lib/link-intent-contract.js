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
/**
 * Detecta a intenção de link baseada no prompt e na intenção do projeto.
 */
export function detectLinkIntent(prompt, projectIntent) {
    const p = prompt.toLowerCase();
    // Regra 1: Detectar URLs explícitas (http/https/whatsapp link)
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const urls = p.match(urlRegex);
    const hasExplicitUrl = !!urls && urls.length > 0;
    // Regra 2: Verbos de ação obrigatórios para intenção de botão (NEXORA_LINK_CONTRACT_STRICT)
    // Palavras como "agendar" por si só podem ser contexto do negócio, não um pedido de botão.
    // Exigimos verbos que indiquem criação/adição.
    const actionVerbs = ["adicione", "coloque", "crie", "inclua", "insira", "quero um botão", "quero o link", "aponte para", "direcione para"];
    const hasActionVerb = actionVerbs.some(v => p.includes(v)) || p.includes("botão") || p.includes("link");
    const intentKeywords = [
        "botão", "link", "cta", "whatsapp", "instagram",
        "redes sociais", "saiba mais", "conheça"
    ];
    const hasIntentKeyword = intentKeywords.some(kw => p.includes(kw));
    // Decisão de Intenção
    // Só detectamos intenção de link externo se:
    // 1. Houver uma URL explícita fornecida pelo usuário.
    // 2. Houver um pedido explícito de botão (keyword + verbo de ação).
    if (hasExplicitUrl) {
        let label = "Começar";
        if (p.includes("whatsapp"))
            label = "WhatsApp";
        if (p.includes("instagram"))
            label = "Instagram";
        if (p.includes("agendar"))
            label = "Agendar Agora";
        const labelMatch = p.match(/botão\s+["']?([^"']+)["']?\s+(?:com|apontando|link)/i);
        if (labelMatch) {
            label = labelMatch[1].trim();
            label = label.replace(/\s+(o|com|para|link|do|da|com\s+o|para\s+o|do\s+o)$/i, "").trim();
            label = label.split(' ').map(word => {
                if (["e", "o", "a", "do", "da", "de", "com"].includes(word.toLowerCase()))
                    return word.toLowerCase();
                return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
            }).join(' ');
            if (label.length > 0)
                label = label.charAt(0).toUpperCase() + label.slice(1);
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
    // Se houver intenção de botão MAS sem URL, exigimos o verbo de ação explícito.
    if (hasIntentKeyword && hasActionVerb) {
        return {
            intentDetected: true,
            label: "Saiba mais",
            destination: undefined,
            destinationType: "none",
            source: "user_prompt",
            confidence: 0.8,
        };
    }
    // Por padrão, se não houver pedido explícito + verbo de ação, não há intenção de link.
    return {
        intentDetected: false,
        destinationType: "none",
        confidence: 0,
    };
}
