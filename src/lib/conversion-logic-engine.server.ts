import { BusinessModel } from "./business-model-representation.server";

export interface ConversionStep {
  label: string;
  mentalState: string;
  objective: string;
}

export class ConversionLogicEngine {
  static derive(model: BusinessModel): ConversionStep[] {
    const steps: ConversionStep[] = [];
    
    // Logic mapping (non-fixed, derived from model)
    if (model.businessType.includes("restaurante") || model.businessType.includes("premium")) {
      steps.push({ label: "DESIRE", mentalState: "Interest in quality/atmosphere", objective: "Create emotional appeal" });
      steps.push({ label: "EXPERIENCE", mentalState: "Visual validation", objective: "Showcase environment/vibe" });
      steps.push({ label: "MENU", mentalState: "Specific product interest", objective: "Present offerings" });
      steps.push({ label: "TRUST", mentalState: "Social validation", objective: "Show proof of excellence" });
      steps.push({ label: "RESERVATION", mentalState: "Commitment", objective: "Final action" });
    } else if (model.businessType.includes("saas") || model.productComplexity === "high") {
      steps.push({ label: "PROBLEM", mentalState: "Pain identification", objective: "Agitate the problem" });
      steps.push({ label: "DEMONSTRATION", mentalState: "Solution discovery", objective: "Show how it works" });
      steps.push({ label: "MECHANISM", mentalState: "Technical understanding", objective: "Explain the unique process" });
      steps.push({ label: "PROOF", mentalState: "Risk reduction", objective: "Case studies/ROI" });
      steps.push({ label: "TRIAL", mentalState: "Action", objective: "Low-friction entry" });
    } else {
      // Default dynamic derivation logic
      steps.push({ label: "AWARENESS", mentalState: "Contextual orientation", objective: "Establish relevance" });
      steps.push({ label: "VALUE", mentalState: "Core benefit understanding", objective: "Show transformation" });
      steps.push({ label: "PROOF", mentalState: "Trust building", objective: "Eliminate skepticism" });
      steps.push({ label: "ACTION", mentalState: "Final decision", objective: "Clear conversion" });
    }

    return steps;
  }
}
