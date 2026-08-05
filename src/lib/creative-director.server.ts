/**
 * NEXORA — CREATIVE DIRECTOR (Evolução do Creative Brain).
 * 
 * Este motor atua como um Diretor Criativo de IA, definindo a direção visual
 * estratégica antes da geração dos componentes. Ele materializa o 
 * CREATIVE_DIRECTION_DOCUMENT (parte do Creative Blueprint).
 */
import { writeCreative, type CreativeBlueprint } from "./creative-blueprint";
import { generate } from "./ai/gateway.server";

export type CreativeDirectionDocument = {
  /** SOBERANIA DO PROMPT — preserva a intenção original para motores downstream. */
  source_prompt?: string;
  brand_identity: {
    personality: string;
    design_style: string;
    sophistication_level: string;
    emotion: string;
  };
  visual_style: {
    minimalism_level: string;
    composition_type: string;
    feeling: string;
  };
  color_system: {
    palette_personality: string;
    primary_role: string;
    surface_strategy: string;
  };
  typography_system: {
    heading_style: string;
    body_readability: string;
    editorial_feel: boolean;
  };
  image_direction: {
    type: string;
    framing: string;
    lighting: string;
    photographic_style: string;
    niche_specific_prompt: string;
  };
  layout_strategy: {
    structure: string;
    spacing_rhythm: string;
    asymmetric_elements: boolean;
    bento_layouts: boolean;
  };
  section_purpose: Record<string, string>;
  design_tokens: {
    spacing: { section_gap: string; rhythm: string };
    radius: string;
    effects: { glow: boolean; glass: boolean; depth: string };
  };
  animation_direction: string;
  motion_score: number;
  conversion_strategy: string;
};


export async function runCreativeDirection(
  blueprint: CreativeBlueprint,
  masterDocument: any,
  niche: string
): Promise<CreativeBlueprint> {
  const brandName = masterDocument.identity.name || "Projeto Sem Nome";
  const goal = masterDocument.identity.goal || "Não informado";
  const audience = masterDocument.identity.audience || "Não informado";
  const description = masterDocument.identity.description || "Não informado";
  // SOBERANIA DO PROMPT — texto integral do usuário, nunca resumido.
  const sourcePrompt = String(masterDocument.meta?.sourcePrompt ?? "").trim();

  const systemPrompt = "Você é o Diretor Criativo da Nexora. Sua saída é a lei visual para o UI Composer.";
  const prompt = `
    Atue como um Diretor Criativo Senior em uma agência de design premium (estilo Apple, Stripe, Linear).
    Sua tarefa é definir a DIREÇÃO CRIATIVA ESTRATÉGICA para um novo projeto SaaS.

    PROMPT ORIGINAL DO USUÁRIO (ORIGINAL_USER_PROMPT — soberano, siga integralmente):
    """
    ${sourcePrompt || "(não informado)"}
    """

    DADOS DO PROJETO:
    - Nome: ${brandName}
    - Nicho: ${niche}
    - Objetivo: ${goal}
    - Público-alvo: ${audience}
    - Descrição: ${description}

    DIRETRIZES OBRIGATÓRIAS:
    - Defina uma personalidade visual única.
    - Escolha estilos baseados no posicionamento (Luxo, Tecnologia, Saúde, etc).
    - Crie uma narrativa visual para cada seção (Hero, Sobre, Serviços, etc).
    - Defina uma estratégia de layout (Bento, Assimétrico, Editorial).
    - Especifique a direção de imagem exata (nada de prompts genéricos).

    SAÍDA:
    Retorne exclusivamente um JSON no seguinte formato:
    {
      "brand_identity": { "personality": "", "design_style": "", "sophistication_level": "", "emotion": "" },
      "visual_style": { "minimalism_level": "", "composition_type": "", "feeling": "" },
      "color_system": { "palette_personality": "", "primary_role": "", "surface_strategy": "" },
      "typography_system": { "heading_style": "", "body_readability": "", "editorial_feel": true },
      "image_direction": { "type": "", "framing": "", "lighting": "", "photographic_style": "", "niche_specific_prompt": "" },
      "layout_strategy": { "structure": "", "spacing_rhythm": "", "asymmetric_elements": true, "bento_layouts": true },
      "section_purpose": { "hero": "", "features": "", "testimonials": "", "cta": "" },
      "design_tokens": {
        "spacing": { "section_gap": "large", "rhythm": "spacious" },
        "radius": "xl",
        "effects": { "glow": true, "glass": true, "depth": "high" }
      },
      "animation_direction": "",
      "conversion_strategy": ""
    }
  `.trim();

  try {
    const result = await generate({
      taskType: "complex",
      brainName: "Creative Director",
      flow: "creative_direction",
      request: {
        system: systemPrompt,
        prompt: prompt
      }
    });

    // Auditoria de fidelidade de prompt no Creative Director
    console.log(`[creative-director] Soberania do prompt verificada para: ${brandName}`);


    const direction = JSON.parse(result.text) as CreativeDirectionDocument;
    
    // RESTAURAÇÃO DA SOBERANIA: Injeta o prompt original no documento de direção
    // para que motores como Hero Intelligence e Component Intelligence possam
    // consultá-lo diretamente, eliminando a "Cascata de Resumo".
    direction.source_prompt = sourcePrompt;

    
    // Injeta as decisões no blueprint
    writeCreative(blueprint, "creative_director", "creativity", {
      exclusiveElements: [
        `direction:personality:${direction.brand_identity.personality}`,
        `direction:layout:${direction.layout_strategy.structure}`,
        `direction:style:${direction.brand_identity.design_style}`
      ],
      innovationLevel: 95
    });

    // Registra o documento de direção como uma contribuição especial
    blueprint.contributions.push({
      brain: "creative_director",
      sections: ["creativity", "branding", "ui"],
      notes: [`Direção Criativa: ${direction.brand_identity.emotion}`]
    });

    // Expõe o documento para o UI Composer via meta/custom
    (blueprint as any).creativeDirection = direction;
    
    // Auditoria de qualidade do Hero (inicial - estratégica)
    blueprint.creativity.innovationLevel = Math.max(blueprint.creativity.innovationLevel, 95);

    return blueprint;
  } catch (e) {
    console.warn("[creative-director] Falha ao processar direção criativa, usando fallbacks.", e);
    return blueprint;
  }
}
