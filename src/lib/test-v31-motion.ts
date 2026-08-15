import { applyMotionToBlock, decideMotionStrategy } from "./motion-strategy-engine.server";
import { auditMotionQuality } from "./project-motion-auditor.server";

// Mock minimal project context
const mockIntent: any = { 
  sophistication: "high", 
  modules: ["finance"], 
  linkIntent: { intentDetected: false } 
};
const mockDirection: any = {
  brand_identity: { design_style: "editorial", emotion: "professional" },
  image_direction: { niche_specific_prompt: "clean office" },
  layout_strategy: { structure: "bento", asymmetric_elements: true, bento_layouts: true },
  section_purpose: {}
};
const mockArch: any = { designLanguage: "minimal", rhythm: "airy", hero: "immersive", grid: "bento" };
const mockComposition: any = { 
  sections: { "hero0": { pattern: "immersive" } },
  global: { grid: "editorial", rhythm: "narrative" }
};

const strategy = decideMotionStrategy(mockIntent, mockDirection, mockArch, mockComposition);
console.log("Motion Strategy Personality:", strategy.personality);

const blockMotion = applyMotionToBlock({ kind: "hero" } as any, strategy, mockComposition.sections.hero0, 0);
console.log("Hero Motion Config:", JSON.stringify(blockMotion, null, 2));

const audit = auditMotionQuality(strategy, [{ props: { motion: blockMotion } }]);
console.log("Audit Result:", audit.status, "Score:", audit.score);

if (audit.status === "APPROVED" && strategy.personality === "luxury") {
  console.log("V31_VALIDATION_SUCCESS");
} else {
  console.log("V31_VALIDATION_INCOMPLETE");
}
