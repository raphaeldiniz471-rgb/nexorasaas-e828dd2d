import { decideArtDirection, applyArtDirectionToBlock } from "./art-direction-engine.server";
import { auditAssetRelevance } from "./project-asset-auditor.server";

// Mock data
const mockIntent: any = { 
  sophistication: "high", 
  niche: "SaaS de Tecnologia",
  modules: ["finance"],
  linkIntent: { intentDetected: true }
};
const mockDirection: any = {
  brand_identity: { personality: "innovative", design_style: "editorial", sophistication_level: "high" },
  layout_strategy: { structure: "bento", asymmetric_elements: true, bento_layouts: true },
};
const mockArch: any = { designLanguage: "minimal" };
const mockComp: any = { sections: { "hero0": { pattern: "cinematic", hierarchy: "primary" } }, global: {} };
const mockMotion: any = { personality: "luxury" };

// 1. Test Engine Decision
const artStrategy = decideArtDirection(mockIntent, mockDirection, mockArch, mockComp, mockMotion);
console.log("Art Direction Personality:", artStrategy.personality);
console.log("Visual Language Photography:", artStrategy.visualLanguage.photography);

// 2. Test Block Application
const assetConfig = applyArtDirectionToBlock({ kind: "hero" } as any, artStrategy, mockComp.sections.hero0, 0);
console.log("Hero Asset Role:", assetConfig.role);
console.log("Hero Aspect Ratio:", assetConfig.layout.aspectRatio);

// 3. Test Auditor
const audit = auditAssetRelevance(artStrategy, [{ props: { assetConfig } }], "SaaS");
console.log("Audit Status:", audit.status, "Score:", audit.score);

if (audit.status === "APPROVED" && assetConfig.role === "hero" && artStrategy.visualLanguage.photography === "product-interface") {
  console.log("V32_VALIDATION_SUCCESS");
} else {
  console.log("V32_VALIDATION_INCOMPLETE");
}
