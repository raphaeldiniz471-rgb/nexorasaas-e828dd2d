import { runApplicationPipeline } from "./application-engine.server";
import { evaluateProjectQualityGate } from "./project-quality-gate.server";
import { classifyEntities } from "./entity-semantics";
import { writeFileSync, mkdirSync } from "fs";
import { join } from "path";

/**
 * NEXORA STRESS TEST 360° ENGINE (CORE)
 * Executa o protocolo de materialização, auditoria e auto-correção para 1.000 aplicações.
 */

const CATEGORIES = [
  "CRM", "Financeiro", "Agenda", "Clínica", "Academia", "Restaurante", "Estoque", 
  "Inventário", "Projetos", "Tarefas", "Eventos", "Reservas", "Logística", "Entregas", 
  "Escola", "Cursos", "Biblioteca", "RH", "Funcionários", "Compras", "Fornecedores", 
  "Pedidos", "Orçamentos", "Oficina", "Frota", "Imobiliária", "Serviços", "Documentos", 
  "Contratos", "Analytics", "Gestão empresarial", "Gestão pessoal"
];

const COMPLEXITIES = ["simples", "média", "complexa", "avançada"];

async function runSingleTest(id: number, category: string, complexity: string) {
  const projectId = `stress-test-${id}-${category.toLowerCase().replace(/\s/g, '-')}`;
  const prompt = `Create a ${complexity} ${category} application to manage business operations and tracking.`;
  
  console.log(`[STRESS TEST] Project ${id}/1000: ${category} (${complexity})`);
  
  try {
    const startTime = Date.now();
    const result = await runApplicationPipeline(prompt, { projectId });
    const gate = await evaluateProjectQualityGate(prompt, result.spec, "application", undefined, projectId);
    const duration = Date.now() - startTime;

    return {
      projectId,
      category,
      complexity,
      approved: gate.approved,
      reasons: gate.reasons,
      duration,
      metrics: {
        entities: (result.application?.spec as any)?.entities?.length || 0,
        pages: (result.spec as any)?.blueprint?.pages?.length || 0,
        hasApi: (result.spec as any)?.applicationBackend?.serverFunctions?.length > 0,
      }
    };
  } catch (error: any) {
    return {
      projectId,
      category,
      complexity,
      approved: false,
      error: error.message,
      stack: error.stack
    };
  }
}

export async function executeStressTest360() {
  const results = [];
  const reportDir = join(process.cwd(), "stress-test-reports");
  if (!require('fs').existsSync(reportDir)) mkdirSync(reportDir);

  console.log("🚀 INICIANDO NEXORA STRESS TEST 360° — 1.000 APPLICATIONS");

  // Executando em lotes para evitar sobrecarga de memória no sandbox, mas mantendo a escala
  for (let i = 1; i <= 1000; i++) {
    const category = CATEGORIES[i % CATEGORIES.length];
    const complexity = COMPLEXITIES[Math.floor((i - 1) / 250)];
    
    const report = await runSingleTest(i, category, complexity);
    results.push(report);

    // Salvamento incremental a cada 50 projetos
    if (i % 50 === 0 || i === 1000) {
      writeFileSync(
        join(reportDir, `report-batch-${Math.ceil(i/50)}.json`), 
        JSON.stringify(results.slice(i-50, i), null, 2)
      );
      console.log(`[STRESS TEST] Progress: ${i}/1000 completed.`);
    }
  }

  // Relatório Final Consolidado
  const summary = {
    total: results.length,
    passed: results.filter(r => r.approved).length,
    failed: results.filter(r => !r.approved).length,
    avgDuration: results.reduce((acc, r) => acc + (r.duration || 0), 0) / results.length,
    failures: results.filter(r => !r.approved).map(r => ({
      id: r.projectId,
      reasons: r.reasons || [r.error]
    }))
  };

  writeFileSync(join(reportDir, "final-summary.json"), JSON.stringify(summary, null, 2));
  return summary;
}
