/**
 * NEXORA — CREATIVE DIRECTOR (Evolução do Creative Brain).
 *
 * Este motor atua como um Diretor Criativo de IA, definindo a direção visual
 * estratégica antes da geração dos componentes. Ele materializa o
 * CREATIVE_DIRECTION_DOCUMENT (parte do Creative Blueprint).
 */
import { writeCreative } from "./creative-blueprint";
import { generate } from "./ai/gateway.server";
export async function runCreativeDirection(blueprint, masterDocument, niche) {
    const brandName = masterDocument.identity.name || "Projeto";
    const goal = masterDocument.identity.goal || "Não informado";
    const audience = masterDocument.identity.audience || "Não informado";
    const description = masterDocument.identity.description || "Não informado";
    const systemPrompt = "Você é o Diretor Criativo da Nexora. Sua saída é a lei visual para o UI Composer.";
    const prompt = `
    Atue como um Diretor Criativo Senior em uma agência de design premium (estilo Apple, Stripe, Linear).
    Sua tarefa é definir a DIREÇÃO CRIATIVA ESTRATÉGICA para um novo projeto SaaS.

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
        const direction = JSON.parse(result.text);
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
        blueprint.creativeDirection = direction;
        return blueprint;
    }
    catch (e) {
        console.warn("[creative-director] Falha ao processar direção criativa, usando fallbacks.", e);
        return blueprint;
    }
}
