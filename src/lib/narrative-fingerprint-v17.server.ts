import { ContentArchitecture } from "./content-architecture-engine-v17.server";
import { BusinessContent } from "./business-content-generator-v17.server";

export interface NarrativeFingerprint {
  sequence: string[];
  purposes: string[];
  density: string;
  genericRate: number;
  ctaRelevance: number;
  businessFit: number;
}

export class NarrativeFingerprintV17 {
  static generate(architecture: ContentArchitecture, contents: BusinessContent[]): NarrativeFingerprint {
    const sequence = architecture.sections.map(s => s.sectionId);
    const purposes = architecture.sections.map(s => s.purpose);
    
    const genericPhrases = ["soluções personalizadas", "excelência", "qualidade", "nossa missão", "transforme seu negócio"];
    const allText = contents.map(c => `${c.headline} ${c.body}`).join(" ").toLowerCase();
    const genericMatches = genericPhrases.filter(p => allText.includes(p)).length;
    
    return {
      sequence,
      purposes,
      density: architecture.contentDensity,
      genericRate: genericMatches / Math.max(1, contents.length),
      ctaRelevance: contents.some(c => c.cta && c.cta !== "Saiba mais") ? 1 : 0.5,
      businessFit: contents.filter(c => c.source !== "safe_generic_fallback").length / contents.length
    };
  }
}
