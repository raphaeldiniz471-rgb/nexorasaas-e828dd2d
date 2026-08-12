import { runApplicationPipeline } from "./application-engine.server";
import { evaluateProjectQualityGate } from "./project-quality-gate.server";
import { supabase } from "@/integrations/supabase/client";

const CATEGORIES = [
  "CRM", "Financeiro", "Agenda", "Clínica", "Academia", "Restaurante", "Estoque", 
  "Inventário", "Projetos", "Tarefas", "Eventos", "Reservas", "Logística", 
  "Entregas", "Escola", "Cursos", "Biblioteca", "RH", "Funcionários", 
  "Compras", "Fornecedores", "Pedidos", "Orçamentos", "Oficina", "Frota", 
  "Imobiliária", "Serviços", "Documentos", "Contratos", "Analytics", 
  "Gestão empresarial", "Gestão pessoal"
];

const COMPLEXITIES = ["simples", "média", "complexa", "avançada"];

async function runBatch(size: number) {
  console.log(`[STRESS TEST] Starting batch of ${size} projects...`);
  
  for (let i = 0; i < size; i++) {
    const category = CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];
    const complexity = COMPLEXITIES[Math.floor(Math.random() * COMPLEXITIES.length)];
    const projectId = `stress-${Date.now()}-${i}`;
    const prompt = `Create a ${complexity} ${category} application with focus on efficiency and multi-tenant isolation. Include settings and profile management.`;

    console.log(`[STRESS TEST] [${i+1}/${size}] Project: ${projectId} | Category: ${category}`);
    
    try {
      const spec = await runApplicationPipeline(prompt, { projectId });
      const gate = await evaluateProjectQualityGate(prompt, spec.spec, "application", undefined, projectId);
      
      // Registrar no banco (Fila de auditoria)
      await supabase.from('nexora_job_queue').insert({
        project_id: projectId,
        task_type: 'audit_360',
        payload: { 
          prompt, 
          category, 
          complexity, 
          approved: gate.approved, 
          reasons: gate.reasons,
          evidence: gate.evidence
        },
        status: gate.approved ? 'completed' : 'failed'
      });

      if (!gate.approved) {
        console.error(`[STRESS TEST] [FAIL] Project ${projectId}: ${JSON.stringify(gate.reasons)}`);
        // Aqui o protocolo ROOT CAUSE entraria para investigação profunda se necessário
      }
    } catch (error) {
      console.error(`[STRESS TEST] [ERROR] Project ${projectId}:`, error);
      await supabase.from('nexora_job_queue').insert({
        project_id: projectId,
        task_type: 'audit_360',
        status: 'error',
        payload: { error: String(error) }
      });
    }
  }
}

// Executar o primeiro lote de 10 para validação antes dos 1000 totais
async function main() {
  console.log("=== NEXORA STRESS TEST 360° ENGINE START ===");
  await runBatch(10);
  console.log("=== BATCH COMPLETED. CHECK nexora_job_queue FOR RESULTS ===");
}

main();
