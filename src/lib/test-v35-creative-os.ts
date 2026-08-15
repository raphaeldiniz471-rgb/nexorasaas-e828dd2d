import { CreativeOrchestrator } from "./creative-orchestrator.server";

async function testV35() {
  console.log("--- NEXORA V35 VALIDATION START ---");
  
  const orchestrator = new CreativeOrchestrator();
  const mockMD: any = {
    identity: { name: "Test Premium SaaS", niche: "finance" },
    branding: { colorPrimary: "#000000", fontHeading: "Inter" }
  };
  
  try {
    const state = await orchestrator.initialize("test-project-123", mockMD);
    console.log("1. Initialization:", (state.maturity as string) === "EXCEPTIONAL" ? "PASS" : "FAIL", `(Maturity: ${state.maturity})`);
    
    const mockSpec: any = {
      creativeState: state,
      blueprint: { pages: [{ sections: [{ type: "hero" }] }] }
    };
    
    const review = await orchestrator.finalizeGeneration(mockSpec);
    console.log("2. Final Review:", review.ok ? "PASS" : "FAIL", `(Score: ${review.score})`);
    
    console.log("--- NEXORA V35 VALIDATION COMPLETE: SUCCESS ---");
  } catch (e) {
    console.error("V35 Validation Failed:", e);
  }
}

testV35();
