import { MasterDocument } from "./master-document.server";
import { ProductExperienceEngine } from "./product-experience-intelligence-engine.server";
import { CreativeOrchestrator } from "./creative-orchestrator.server";
import { auditProductUX } from "./product-ux-quality-auditor.server";

async function testV36() {
  console.log("🚀 Iniciando Teste V36 — Product Experience Intelligence...");
  
  const mockMd: MasterDocument = {
    identity: {
      name: "Nexora CRM",
      type: "saas",
      goal: "Gerenciar leads e vendas",
      description: "Um CRM para pequenas empresas",
      niche: "vendas",
      languages: ["pt"],
      countries: ["BR"]
    },
    features: {
      modules: ["leads", "deals", "tasks"],
      custom: null
    },
    landing: { enabled: true, pages: [], elements: [] },
    meta: { sourcePrompt: "Crie um CRM de vendas", createdBy: "wizard", sourceVersion: 1 }
  } as any;

  const orchestrator = new CreativeOrchestrator();
  await orchestrator.initialize("test-v36", mockMd);
  
  const engine = new ProductExperienceEngine();
  const experience = await engine.process("test-v36", mockMd, orchestrator);
  
  console.log("✅ Produto Detectado:", experience.type);
  console.log("✅ Estratégia UX:", experience.strategy.navigationStructure);
  
  const spec = engine.adaptSpec({ blueprint: {} }, experience);
  const audit = auditProductUX(spec);
  
  console.log("✅ UX Score:", audit.score);
  console.log("✅ Auditoria UX:", audit.status);
  
  if (audit.status === "APPROVED") {
    console.log("🎉 V36 VALIDADO COM SUCESSO!");
  } else {
    console.error("❌ Falha na validação V36:", audit.findings);
  }
}

testV36().catch(console.error);
