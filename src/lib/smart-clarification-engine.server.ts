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

export type ClarificationRequest = z.infer<typeof ClarificationRequestSchema>;

export function detectAmbiguity(prompt: string, intent: string): string[] {
  const p = prompt.toLowerCase();
  const missing: string[] = [];

  if (intent === "change_color" || p.includes("cor")) {
    const hasColor = /#[0-9a-f]{3,6}|azul|verde|vermelho|preto|branco|cinza|amarelo|roxo|rosa|laranja|ciano|turquesa/i.test(p);
    const hasTarget = /botão|fundo|texto|cabeçalho|header|footer|hero|seção|título/i.test(p);
    if (!hasColor) missing.push("color");
    if (!hasTarget) missing.push("target");
  }

  if (intent === "update_text" || (p.includes("texto") && !p.includes("cor"))) {
    const hasQuoted = /["'“].*["'”]/i.test(p);
    const hasTarget = /título|subtítulo|botão|descrição|texto/i.test(p);
    if (!hasQuoted) missing.push("value");
    if (!hasTarget) missing.push("target");
  }

  if (intent === "update_image" || p.includes("imagem")) {
    const hasTarget = /seção|hero|sobre|equipe|serviços/i.test(p);
    if (!hasTarget) missing.push("target");
  }

  return missing;
}

export function generateClarification(
  projectId: string,
  prompt: string,
  intent: string,
  missing: string[],
  snapshot: any[]
): ClarificationRequest | null {
  if (missing.length === 0) return null;

  const firstMissing = missing[0];
  
  if (firstMissing === "target") {
    // Opções baseadas no snapshot real
    const options = [];
    
    // Alvos globais
    if (intent.includes("color")) {
      options.push({ id: "all", label: "Site inteiro", value: "global" });
      options.push({ id: "background", label: "Fundo das seções", value: "surface" });
    }

    // Componentes reais da primeira página (ou página atual se disponível)
    const page = snapshot[0];
    if (page) {
      page.components.forEach((c: any) => {
        options.push({ 
          id: c.id, 
          label: `${c.type.charAt(0).toUpperCase() + c.type.slice(1)}`, 
          value: c.id 
        });
      });
    }

    return {
      intent,
      question: "Onde exatamente você deseja aplicar essa alteração?",
      missingParameters: missing,
      options: options.slice(0, 6), // Limita para não poluir o chat
      allowCustomInput: true,
      projectContext: {
        pageId: page?.id,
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
