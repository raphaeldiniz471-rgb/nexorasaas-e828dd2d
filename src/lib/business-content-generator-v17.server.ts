import { ProjectIntent } from "./ui-intent-composer.server";
import { ContentArchitecture, ContentSection } from "./content-architecture-engine-v17.server";
import { CreativeThesis } from "./creative-thesis-engine-v15.server";

export interface BusinessContent {
  sectionId: string;
  headline: string;
  body: string;
  cta?: string;
  source: "user_briefing" | "master_document" | "business_model" | "creative_thesis" | "inferred_business_fact" | "safe_generic_fallback";
}

export class BusinessContentGeneratorV17 {
  static generate(intent: ProjectIntent, architecture: ContentArchitecture, thesis: CreativeThesis): BusinessContent[] {
    return architecture.sections.map(section => this.generateSectionContent(section, intent, architecture, thesis));
  }

  private static generateSectionContent(section: ContentSection, intent: ProjectIntent, architecture: ContentArchitecture, thesis: CreativeThesis): BusinessContent {
    const ctx = `${intent.goal} ${intent.problem} ${intent.business} ${intent.niche}`.toLowerCase();
    
    if (section.sectionId === "hero") {
      return this.generateHero(intent, thesis);
    }

    if (section.sectionId === "trust_signals") {
      return {
        sectionId: section.sectionId,
        headline: intent.audience ? `Confiado por ${intent.audience.toLowerCase()}` : "Resultados comprovados",
        body: intent.description || "Transformando a realidade de negócios com eficiência e transparência.",
        source: "master_document"
      };
    }

    if (section.sectionId === "conversion_zone") {
      const cta = this.deriveCta(intent, architecture);
      return {
        sectionId: section.sectionId,
        headline: intent.goal ? `Pronto para ${intent.goal.toLowerCase()}?` : "Comece sua jornada hoje",
        body: "Entre em contato e descubra como podemos ajudar seu negócio a escalar.",
        cta,
        source: "business_model"
      };
    }

    // Default narrative generation
    return {
      sectionId: section.sectionId,
      headline: section.purpose.replace(/_/g, " "),
      body: intent.description || `Focado em ${section.businessReason}`,
      source: "safe_generic_fallback"
    };
  }

  private static generateHero(intent: ProjectIntent, thesis: CreativeThesis): BusinessContent {
    let headline = intent.goal ? `${intent.goal}` : intent.name;
    let body = intent.description || intent.problem || "";
    
    // Anti-template logic: Se for genérico demais, tenta extrair do businessValue
    if (headline.toLowerCase().includes("transforme seu negócio")) {
      headline = intent.name;
    }

    return {
      sectionId: "hero",
      headline: this.capitalize(headline),
      body,
      cta: this.capitalize(intent.name ? `Começar com ${intent.name}` : "Saiba mais"),
      source: "user_briefing"
    };
  }

  private static deriveCta(intent: ProjectIntent, architecture: ContentArchitecture): string {
    const ctx = `${intent.goal} ${intent.business} ${intent.niche}`.toLowerCase();
    if (ctx.includes("restaurante")) return "Reservar mesa";
    if (ctx.includes("hotel")) return "Consultar disponibilidade";
    if (ctx.includes("advocacia")) return "Agendar consulta";
    if (ctx.includes("saas")) return "Solicitar demonstração";
    if (ctx.includes("fotógrafo")) return "Ver portfólio";
    
    return "Falar com especialista";
  }

  private static capitalize(s: string) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
}
