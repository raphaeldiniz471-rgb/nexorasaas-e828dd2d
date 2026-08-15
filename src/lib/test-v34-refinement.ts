import { VisualRefinementEngine } from "./page-refinement-engine.server";

async function testV34() {
  console.log("🧪 Iniciando Stress Test V34...");
  
  const engine = new VisualRefinementEngine();
  
  const mockSpec = {
    projectId: "test-v34-001",
    blueprint: {
      pages: [
        {
          slug: "home",
          type: "landing",
          sections: [
            { kind: "hero", props: { title: "Teste" } } // Poucas seções -> Falha estrutural
          ]
        }
      ]
    },
    responsiveStrategy: { status: "failed" } // Falha responsiva
  };

  const md: any = {
    identity: {
      name: "Test Project",
      niche: "clinica",
      valueProposition: "Saúde em primeiro lugar"
    }
  };

  console.log("1. Executando Auditoria Inicial...");
  const audit = await engine.audit(mockSpec, null, md);
  console.log(`- Score Inicial: ${audit.score.overall}`);
  console.log(`- Problemas detectados: ${audit.issues.length}`);
  audit.issues.forEach(iss => console.log(`  [${iss.severity}] ${iss.code}: ${iss.reason}`));

  console.log("\n2. Iniciando Ciclos de Refinamento...");
  const report = await engine.refine("test-v34-001", mockSpec, md);
  
  console.log(`- Status Final: ${report.status}`);
  console.log(`- Score: ${report.initialScore} -> ${report.finalScore}`);
  console.log(`- Total Ciclos: ${report.totalCycles}`);
  
  report.cycles.forEach(c => {
    console.log(`  Ciclo ${c.iteration}: ${c.status} (Delta: ${c.delta})`);
    c.appliedFixes.forEach(f => console.log(`    Fix: ${f}`));
  });

  if (report.approved) {
    console.log("\n✅ V34_STABLE: Refinamento aprovado.");
  } else {
    console.log(`\n❌ V34_BLOCKED: ${report.status}`);
  }
}

testV34().catch(console.error);
