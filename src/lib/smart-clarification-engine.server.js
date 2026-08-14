/**
 * SMART CLARIFICATION ENGINE
 *
 * Lógica para detectar ambiguidade e gerar perguntas contextuais
 * para o Chat Edit Engine.
 */
import { z } from "zod";
export const ClarificationRequestSchema = z.object({
    intent: z.string(),
    question: z.string(),
    missingParameters: z.array(z.string()),
    options: z.array(z.object({
        id: z.string(),
        label: z.string(),
        value: z.any().optional()
    })),
    allowCustomInput: z.boolean().default(true),
    projectContext: z.object({
        pageId: z.string().nullable().optional(),
        componentIds: z.array(z.string()).nullable().optional(),
        availableTargets: z.array(z.string()).nullable().optional()
    }).optional()
});
export function detectAmbiguity(prompt, intent) {
    const p = prompt.toLowerCase();
    const missing = [];
    if (intent === "change_color" || p.includes("cor")) {
        const hasColor = /#[0-9a-f]{3,6}|azul|verde|vermelho|preto|branco|cinza|amarelo|roxo|rosa|laranja|ciano|turquesa/i.test(p);
        if (!hasColor)
            missing.push("color");
    }
    if (intent === "update_text" || (p.includes("texto") && !p.includes("cor"))) {
        const hasQuoted = /["'“].*["'”]/i.test(p);
        const hasTarget = /título|subtítulo|botão|descrição|texto/i.test(p);
        if (!hasQuoted)
            missing.push("value");
        if (!hasTarget)
            missing.push("target");
    }
    if (intent === "update_image" || p.includes("imagem")) {
        const hasTarget = /seção|hero|sobre|equipe|serviços/i.test(p);
        if (!hasTarget)
            missing.push("target");
    }
    return missing;
}
export function generateClarification(projectId, prompt, intent, missing, snapshot) {
    if (missing.length === 0)
        return null;
    const firstMissing = missing[0];
    const p = prompt.toLowerCase();
    if (firstMissing === "target") {
        // Opções baseadas no snapshot real
        const options = [];
        // Alvos globais para cores
        if (p.includes("cor")) {
            options.push({ id: "global_primary", label: "Cor Principal (Botões/Destaques)", value: "primary" });
            options.push({ id: "global_surface", label: "Cor de Fundo", value: "surface" });
        }
        // Tenta sugerir o alvo mais provável baseado no prompt
        const suggestedTarget = p.includes("hero") ? "Hero" : p.includes("botão") ? "Botão" : p.includes("título") ? "Título" : null;
        // Componentes reais do snapshot
        snapshot.forEach((page) => {
            page.components.forEach((c) => {
                const isSuggested = suggestedTarget && c.type.toLowerCase().includes(suggestedTarget.toLowerCase());
                options.push({
                    id: c.id,
                    label: `${c.type.charAt(0).toUpperCase() + c.type.slice(1)}${isSuggested ? " (Sugerido)" : ""}`,
                    value: c.id
                });
            });
        });
        return {
            intent,
            question: "Onde exatamente você deseja aplicar essa alteração?",
            missingParameters: missing,
            options: options.slice(0, 8), // Limita para não poluir o chat
            allowCustomInput: true,
            projectContext: {
                pageId: snapshot[0]?.id,
                availableTargets: options.map(o => o.label)
            }
        };
    }
    if (firstMissing === "color") {
        return {
            intent,
            question: "Qual cor você gostaria de usar?",
            missingParameters: missing,
            options: [
                { id: "blue", label: "Azul", value: "#3b82f6" },
                { id: "green", label: "Verde", value: "#22c55e" },
                { id: "black", label: "Preto", value: "#000000" },
                { id: "white", label: "Branco", value: "#ffffff" },
                { id: "purple", label: "Roxo", value: "#8b5cf6" }
            ],
            allowCustomInput: true
        };
    }
    if (firstMissing === "value") {
        return {
            intent,
            question: "Qual o novo texto que você deseja inserir?",
            missingParameters: missing,
            options: [],
            allowCustomInput: true
        };
    }
    return null;
}
