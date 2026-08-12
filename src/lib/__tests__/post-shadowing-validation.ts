import { evaluateProjectQualityGate } from "../project-quality-gate.server";
import { auditProjectContamination } from "../project-context-contamination-auditor.server";
import * as fs from 'fs';
import * as path from 'path';

async function runValidation() {
  console.log("=== NEXORA VALIDATION REPORT ===");

  // 1. Source Tree Integrity
  const srcFiles: string[] = [];
  const walk = (dir: string) => {
    const list = fs.readdirSync(dir);
    for (const file of list) {
      const p = path.join(dir, file);
      if (fs.statSync(p).isDirectory()) {
        if (!file.includes('node_modules') && !file.includes('integrations') && !file.includes('.git') && !file.includes('.lovable')) walk(p);
      } else {
        // Ignoramos .d.ts em src/types que são definições legítimas
        // Buscamos apenas arquivos .js que sombreiam arquivos .ts/.tsx
        if (file.endsWith('.js') || file.endsWith('.jsx')) {
            const base = p.substring(0, p.lastIndexOf('.'));
            if (fs.existsSync(base + '.ts') || fs.existsSync(base + '.tsx')) {
                srcFiles.push(p);
            }
        }
      }
    }
  };
  walk('src');
  console.log(`STALE_SHADOW_ARTIFACT = ${srcFiles.length === 0 ? "PASS" : "FAIL"}`);
  console.log(`Shadow artifacts found: ${srcFiles.length}`);
  if (srcFiles.length > 0) {
      console.log("Files:", srcFiles);
  }

  // 2. B6.3 Validation (Test detect shadow)
  const testFileTs = 'src/lib/shadow-test.ts';
  const testFileJs = 'src/lib/shadow-test.js';
  fs.writeFileSync(testFileTs, 'export const test = 1;');
  fs.writeFileSync(testFileJs, 'export const test = 1;');
  
  const shadowReport = await evaluateProjectQualityGate("test", { systemType: 'application' }, "test");
  console.log(`B6.3 DETECTION = ${shadowReport.errorCode === 'STALE_SHADOW_ARTIFACT' ? "PASS" : "FAIL"}`);
  
  if (fs.existsSync(testFileTs)) fs.unlinkSync(testFileTs);
  if (fs.existsSync(testFileJs)) fs.unlinkSync(testFileJs);

  // 3. Application Smoke Test (Legitimate terms)
  const financeSpec = {
    systemType: 'application',
    intention: { name: 'FinanceApp', niche: 'finance' },
    blueprint: {
      pages: [
        { slug: 'dashboard', type: 'dashboard', title: 'Finance Dashboard', sourcePipeline: 'APPLICATION' },
        { slug: 'billing', type: 'feature', title: 'Billing Management', sourcePipeline: 'APPLICATION' },
        { slug: 'pricing-config', type: 'feature', title: 'Pricing Engine', sourcePipeline: 'APPLICATION' }
      ]
    }
  };
  const financeAudit = await auditProjectContamination('application', financeSpec);
  console.log(`FINANCE_APPLICATION (billing/pricing) = ${financeAudit.level !== 'CONTAMINATED' ? "PASS" : "FAIL"} (Level: ${financeAudit.level})`);

  // 4. Real Contamination Protection
  const contaminatedSpec = {
    systemType: 'application',
    blueprint: {
      pages: [
        { slug: 'landing', type: 'landing', title: 'Marketing Hero', sourcePipeline: 'SAAS' },
        { slug: 'pricing', type: 'feature', title: 'Buy Now', sections: [{ kind: 'pricing_table', sourcePipeline: 'SAAS' }] }
      ]
    }
  };
  const contaminationAudit = await auditProjectContamination('application', contaminatedSpec);
  console.log(`CONTAMINATION_PROTECTION = ${contaminationAudit.level === 'CONTAMINATED' ? "PASS" : "FAIL"} (Score: ${contaminationAudit.score})`);

  console.log("=== VALIDATION COMPLETE ===");
}

runValidation().catch(console.error);
