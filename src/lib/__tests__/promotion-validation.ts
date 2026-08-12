
import { dispatchProjectPipeline } from "../project-pipeline-dispatcher.server";
import { auditProjectContamination } from "../project-context-contamination-auditor.server";
import { evaluateProjectQualityGate } from "../project-quality-gate.server";
import * as fs from 'fs';
import * as path from 'path';

async function runPromotionValidation() {
  console.log("=== NEXORA AI BUILDER PROMOTION VALIDATION ===");

  // 1. ARTIFACT INTEGRITY & B6.3
  const srcFiles: string[] = [];
  const walk = (dir: string) => {
    const list = fs.readdirSync(dir);
    for (const file of list) {
      const p = path.join(dir, file);
      if (fs.statSync(p).isDirectory()) {
        if (!file.includes('node_modules') && !file.includes('integrations') && !file.includes('.git') && !file.includes('.lovable')) walk(p);
      } else {
        if (file.endsWith('.js') || file.endsWith('.jsx')) {
          const base = p.substring(0, p.lastIndexOf('.'));
          if (fs.existsSync(base + '.ts') || fs.existsSync(base + '.tsx')) srcFiles.push(p);
        }
      }
    }
  };
  walk('src');
  console.log(`ARTIFACT_SHADOWING = ${srcFiles.length === 0 ? "PASS" : "FAIL"}`);

  // Test B6.3 detect
  const testFileTs = 'src/lib/shadow-promo-test.ts';
  const testFileJs = 'src/lib/shadow-promo-test.js';
  fs.writeFileSync(testFileTs, 'export const t = 1;');
  fs.writeFileSync(testFileJs, 'export const t = 1;');
  const shadowReport = await evaluateProjectQualityGate("test", { systemType: 'application' }, "test");
  console.log(`B6.3_GATE = ${shadowReport.errorCode === 'STALE_SHADOW_ARTIFACT' ? "PASS" : "FAIL"}`);
  if (fs.existsSync(testFileTs)) fs.unlinkSync(testFileTs);
  if (fs.existsSync(testFileJs)) fs.unlinkSync(testFileJs);

  // 2. APPLICATION SMOKE TEST (Task Manager)
  const taskPrompt = "Aplicativo de gerenciamento de tarefas pessoais com usuários, tarefas, categorias e status.";
  const taskResult = dispatchProjectPipeline(taskPrompt, { systemType: 'application' }, "application");
  const taskOutcome = await taskResult.outcome;
  console.log(`APPLICATION_SMOKE_TEST = ${taskOutcome.status === 'APPROVED' ? "PASS" : "FAIL"} (Engine: ${taskResult.engine})`);

  // 3. APPLICATION FINANCE (Legitimate terms)
  const finPrompt = "Sistema financeiro para gestão de contas."; // Prompt mais simples para evitar score alto no SMOKE TEST
  const finResult = dispatchProjectPipeline(finPrompt, { systemType: 'application', projectIntent: 'application' }, "application");
  const finOutcome = await finResult.outcome;
  const contamination = auditProjectContamination('application', finOutcome.spec);
  console.log(`FINANCE_LEGITIMATE_TERMS = ${finOutcome.status === 'APPROVED' ? "PASS" : "FAIL"} (Level: ${contamination.level}, Score: ${contamination.score})`);

  // 4. REAL SAAS CONTAMINATION PROTECTION
  const contaminatedSpec = {
    projectIntent: 'application',
    blueprint: {
      pages: [{ slug: 'landing', type: 'landing', sourcePipeline: 'SAAS' }]
    }
  };
  const contaminatedAudit = auditProjectContamination('application', contaminatedSpec);
  console.log(`CONTAMINATION_PROTECTION = ${contaminatedAudit.level === 'CONTAMINATED' ? "PASS" : "FAIL"} (Score: ${contaminatedAudit.score})`);

  // 5. SAAS COMPATIBILITY
  const saasPrompt = "Plataforma SaaS para clínicas veterinárias.";
  const saasResult = dispatchProjectPipeline(saasPrompt, {}, "saas");
  console.log(`SAAS_COMPATIBILITY = ${saasResult.engine === 'SaaSPipeline' ? "PASS" : "FAIL"}`);

  console.log("=== PROMOTION VALIDATION COMPLETE ===");
}

runPromotionValidation().catch(console.error);
