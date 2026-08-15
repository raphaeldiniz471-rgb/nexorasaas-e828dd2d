/**
 * TEST V33 — RESPONSIVE INTELLIGENCE
 * 
 * Script de validação funcional para o motor V33.
 */
import { decideResponsiveStrategy, applyResponsiveToBlock } from "./responsive-intelligence-engine.server";
import { auditResponsiveQuality } from "./project-responsive-auditor.server";

async function testV33() {
  console.log("Starting V33 Validation...");

  const mockIntent: any = { sophistication: "high", niche: "SaaS de Gestão" };
  const mockMD: any = { brand_identity: { sophistication_level: "high" } };
  const mockArch: any = { designLanguage: "minimal" };
  const mockComp: any = { sections: {}, global: { grid: "12-column" } };

  const strategy = decideResponsiveStrategy(mockIntent, mockMD, mockArch, mockComp);
  
  if (!strategy.typography.fluid) throw new Error("V33_FAILED: Fluid typography should be active");
  if (strategy.layout.grid.mobile !== 1) throw new Error("V33_FAILED: Mobile grid should be 1 column");

  const mockBlocks = [
    { kind: "hero", props: {} },
    { kind: "features", props: {} }
  ];

  mockBlocks.forEach((b, i) => {
    b.props = { responsiveConfig: applyResponsiveToBlock(b as any, strategy, { pattern: "minimal", alignment: "center", hierarchy: "primary" } as any, i) };
  });

  const audit = auditResponsiveQuality(strategy, mockBlocks);
  if (audit.status !== "APPROVED") {
    console.error("V33 Audit Failed:", audit.findings);
    throw new Error("V33_AUDIT_FAILED");
  }

  console.log("V33_VALIDATION_SUCCESS: Responsive Intelligence Engine is Stable.");
}

testV33().catch(err => {
  console.error(err);
  process.exit(1);
});
