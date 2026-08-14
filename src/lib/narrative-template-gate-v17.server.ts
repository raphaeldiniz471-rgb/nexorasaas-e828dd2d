import { NarrativeFingerprint } from "./narrative-fingerprint-v17.server";

export class NarrativeTemplateGateV17 {
  private static history: NarrativeFingerprint[] = [];

  static audit(current: NarrativeFingerprint): { pass: boolean; reason?: string } {
    // Detectar repetição de sequência (Template residual)
    const isStandardSequence = current.sequence.join("->") === "hero->benefits->features->how-it-works->testimonials->faq->cta";
    if (isStandardSequence) {
      return { pass: false, reason: "TEMPLATE_RESIDUAL_SEQUENCE_DETECTED" };
    }

    // Detectar colisão com histórico (mesma narrativa para briefings diferentes)
    const collision = this.history.find(h => 
      h.sequence.join(",") === current.sequence.join(",") && 
      h.purposes.join(",") === current.purposes.join(",")
    );

    if (collision) {
      return { pass: false, reason: "NARRATIVE_COLLISION_DETECTED" };
    }

    // Generic content gate
    if (current.genericRate > 0.05) {
      return { pass: false, reason: "GENERIC_CONTENT_EXCESSIVE" };
    }

    this.history.push(current);
    if (this.history.length > 100) this.history.shift();

    return { pass: true };
  }
}
