/**
 * NEXORA V37 — TEST SUITE.
 * Validação autônoma do Design-to-Code Fidelity Engine.
 */
import { MasterDocument } from "./master-document.server";
import { CreativeOrchestrator } from "./creative-orchestrator.server";
import { DesignToCodeFidelityEngine } from "./design-to-code-fidelity-engine.server";

export async function testV37Fidelity() {
  console.log("🚀 Iniciando Teste V37 — Design-to-Code Fidelity...");

  const mockMD: MasterDocument = {
    identity: { name: "V37 Test", goal: "Test Fidelity", positioning: "premium", valueProposition: "High fidelity SaaS generator" },
    branding: { brandName: "V37", styles: ["Modern", "Minimalist"], colors: { primary: "#FF0000" } } as any,
    features: { modules: ["Auth", "Dashboard", "Settings", "Reports"] },
    rules: { automations: ["Email"], prohibitedElements: [] },
  } as any;

  const mockSpec = {
    designSystem: {
      tokens: {
        colors: { primary: "#0000FF" } // Divergência proposital
      }
    },
    blueprint: { pages: [] }
  };

  const orchestrator = new CreativeOrchestrator();
  await orchestrator.initialize("test-v37", mockMD);
  
  const engine = new DesignToCodeFidelityEngine();
  const state = await engine.process("test-v37", mockMD, mockSpec, orchestrator);

  console.log(`[V37 Test] Status: ${state.status}`);
  console.log(`[V37 Test] Score: ${state.score.total}`);
  console.log(`[V37 Test] Divergências: ${state.findings.length}`);
  
  state.findings.forEach(f => {
    console.log(`  - [${f.severity}] ${f.reason}`);
  });

  if (state.findings.length > 0 && state.score.total < 100) {
    console.log("✅ V37 Fidelity Engine detectou divergências corretamente.");
  } else {
    console.error("❌ V37 Fidelity Engine falhou em detectar divergências.");
  }
}
