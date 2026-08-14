import { ProjectIntent } from "./ui-intent-composer.server";
import { CreativeThesis } from "./creative-thesis-engine-v15.server";
import { BusinessArchitecture } from "./business-fit-architect-v15.server";

export type CustomerJourney = 
  | "discovery" | "trust-first" | "product-first" | "visual-discovery" | "catalog-first" 
  | "authority-first" | "experience-first" | "education-first" | "comparison-first" 
  | "consultation-first" | "booking-first" | "storytelling-first" | "transaction-first";

export interface ContentSection {
  sectionId: string;
  purpose: string;
  businessReason: string;
  customerQuestion: string;
  contentRequirement: string;
  conversionRole: "awareness" | "interest" | "desire" | "action" | "trust";
  visualRole: "heroic_visual" | "data_display" | "narrative_text" | "interactive" | "proof_grid";
  priority: number;
  positionReason: string;
  requiredContent: string[];
}

export interface ContentArchitecture {
  narrativeGoal: string;
  customerJourney: CustomerJourney;
  informationPriority: string[];
  trustStrategy: string;
  persuasionStrategy: string;
  contentDensity: "low" | "medium" | "high";
  sections: ContentSection[];
  conversionPath: string[];
  narrativeRhythm: "slow" | "balanced" | "fast";
}

export class ContentArchitectureEngine {
  static generate(intent: ProjectIntent, thesis: CreativeThesis, business: BusinessArchitecture): ContentArchitecture {
    const journey = this.deriveJourney(intent, business);
    const sections = this.planSections(intent, thesis, business, journey);

    return {
      narrativeGoal: intent.goal || "Apresentar proposta de valor clara",
      customerJourney: journey,
      informationPriority: intent.modules.slice(0, 3),
      trustStrategy: business.conversionLogic === "Product-led growth" ? "social_proof_and_efficiency" : "authority_and_heritage",
      persuasionStrategy: thesis.brandPersonality.includes("sofisticado") ? "aesthetic_desire" : "problem_solving",
      contentDensity: intent.constraints?.density || (intent.modules.length > 5 ? "high" : "medium"),
      sections,
      conversionPath: [journey, "cta"],
      narrativeRhythm: thesis.brandPersonality.includes("direto") ? "fast" : "balanced",
    };
  }

  private static deriveJourney(intent: ProjectIntent, business: BusinessArchitecture): CustomerJourney {
    const ctx = `${intent.goal} ${intent.problem} ${intent.business} ${intent.niche} ${intent.sourcePrompt}`.toLowerCase();
    
    if (ctx.includes("restaurante") || ctx.includes("comida")) return "experience-first";
    if (ctx.includes("luxo") || ctx.includes("premium")) return "authority-first";
    if (ctx.includes("advocacia") || ctx.includes("jurídico")) return "authority-first";
    if (ctx.includes("saas") || ctx.includes("software")) return "product-first";
    if (ctx.includes("fotógrafo") || ctx.includes("portfólio")) return "visual-discovery";
    if (ctx.includes("agendar") || ctx.includes("reserva")) return "booking-first";
    
    return "discovery";
  }

  private static planSections(intent: ProjectIntent, thesis: CreativeThesis, business: BusinessArchitecture, journey: CustomerJourney): ContentSection[] {
    const sections: ContentSection[] = [];
    const add = (s: ContentSection) => sections.push(s);

    // Hero é universal, mas seu propósito muda
    add({
      sectionId: "hero",
      purpose: "value_proposition",
      businessReason: "estabelecer autoridade imediata",
      customerQuestion: "onde eu estou e o que eles fazem?",
      contentRequirement: "headline estratégica baseada no businessValue",
      conversionRole: "awareness",
      visualRole: "heroic_visual",
      priority: 100,
      positionReason: "ponto de entrada obrigatório",
      requiredContent: ["headline", "subheadline", "primary_cta"]
    });

    if (journey === "experience-first") {
      add({
        sectionId: "atmosphere",
        purpose: "emotional_connection",
        businessReason: "vender a experiência antes do produto",
        customerQuestion: "qual é a sensação de estar lá?",
        contentRequirement: "copy sensorial e visual imersivo",
        conversionRole: "desire",
        visualRole: "heroic_visual",
        priority: 90,
        positionReason: "estabelecer o tom da marca",
        requiredContent: ["experience_description"]
      });
      add({
        sectionId: "signature_dishes",
        purpose: "product_showcase",
        businessReason: "demonstrar o diferencial gastronômico",
        customerQuestion: "o que torna este restaurante especial?",
        contentRequirement: "detalhes sobre ingredientes e técnica",
        conversionRole: "desire",
        visualRole: "proof_grid",
        priority: 80,
        positionReason: "após estabelecer atmosfera",
        requiredContent: ["menu_highlights"]
      });
    }

    if (journey === "product-first" || journey === "discovery") {
      if (intent.problem) {
        add({
          sectionId: "problem_agitation",
          purpose: "pain_point_validation",
          businessReason: "conectar-se com a dor do cliente",
          customerQuestion: "eles entendem o meu problema?",
          contentRequirement: "descrição precisa dos desafios",
          conversionRole: "interest",
          visualRole: "narrative_text",
          priority: 85,
          positionReason: "preparar o terreno para a solução",
          requiredContent: ["problem_statement"]
        });
      }
      
      add({
        sectionId: "solution_overview",
        purpose: "capability_demonstration",
        businessReason: "apresentar os módulos principais",
        customerQuestion: "como eles resolvem o meu problema?",
        contentRequirement: "lista de funcionalidades e benefícios",
        conversionRole: "interest",
        visualRole: "data_display",
        priority: 80,
        positionReason: "resposta direta ao problema",
        requiredContent: ["feature_list"]
      });
    }

    // Prova social baseada na estratégia de confiança
    add({
      sectionId: "trust_signals",
      purpose: "credibility_building",
      businessReason: "reduzir a fricção da decisão",
      customerQuestion: "posso confiar neles?",
      contentRequirement: "depoimentos ou logos de clientes",
      conversionRole: "trust",
      visualRole: "proof_grid",
      priority: 70,
      positionReason: "antes da conversão final",
      requiredContent: ["testimonials", "social_proof"]
    });

    // Final CTA
    add({
      sectionId: "conversion_zone",
      purpose: "final_action",
      businessReason: "capturar o lead/venda",
      customerQuestion: "qual o próximo passo?",
      contentRequirement: "CTA claro e relevante ao negócio",
      conversionRole: "action",
      visualRole: "heroic_visual",
      priority: 10,
      positionReason: "encerramento da narrativa",
      requiredContent: ["final_cta"]
    });

    return sections.sort((a, b) => b.priority - a.priority);
  }
}
