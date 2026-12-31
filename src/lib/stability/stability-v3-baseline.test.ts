import { describe, it, expect } from 'vitest';
import { runApplicationPipeline } from '../application-engine.server';
import { auditProjectContamination } from '../project-context-contamination-auditor.server';

/**
 * NEXORA STABILITY V3 — BASELINE REQUIREMENTS
 * Estes testes validam o comportamento esperado do motor de aplicativos (ApplicationEngine).
 * O motor deve ser determinístico e imune a contaminação cruzada.
 */
describe('Nexora Stability V3 — Baseline Requirements', () => {
  it('should maintain intent lock for application traces', async () => {
    const prompt = "Um aplicativo de controle de estoque simples";
    const initialSpec = { projectIntent: 'application', projectId: 'test-lock' };
    
    const outcome = await runApplicationPipeline(prompt, initialSpec);
    
    expect(outcome.intent).toBe('application');
    expect(outcome.spec.projectIntent).toBe('application');
    expect(outcome.application.interviewExecuted).toBe(false);
  });

  it('should block SaaS contamination in pure applications', async () => {
    const prompt = "Aplicativo To-Do";
    const contaminatedSpec: any = {
      projectId: 'test-contamination',
      projectIntent: 'application',
      sourcePipeline: 'SAAS', // Peso 70
      blueprint: {
        pages: [
          { 
            slug: 'landing', 
            type: 'landing', // Peso 50
            title: 'Venda Mais', 
            sourcePipeline: 'SAAS',
            sections: [{ kind: 'pricing', sourcePipeline: 'SAAS' }] // Peso 30
          }
        ]
      }
    };
    
    const outcome = await runApplicationPipeline(prompt, contaminatedSpec);
    // Score total esperado: 70 + 50 + 30 = 150. Threshold = 100.
    expect(outcome.status).toBe('BLOCK_DELIVERY');
  });

  it('should not treat legitimate billing and invoice domain tokens as SaaS contamination', async () => {
    const validAppSpec: any = {
      projectId: 'test-valid',
      projectIntent: 'application',
      appName: 'FinanceApp',
      billing: "active",
      pricing: "standard",
      entities: [{ name: 'invoices', fields: [{ name: 'amount', type: 'number' }] }],
      blueprint: {
        pages: [
          {
            slug: 'dashboard',
            type: 'dashboard',
            title: 'Painel',
            sections: [{ kind: 'table', entity: 'invoices' }]
          }
        ]
      }
    };

    // Testa a regra de contaminação isoladamente: termos de domínio legítimos
    // não devem ser confundidos com proveniência ou estrutura SaaS injetada.
    const outcome = await auditProjectContamination("application", validAppSpec);
    expect(outcome.ok).toBe(true);
    expect(outcome.level).not.toBe("CONTAMINATED");
  });
});
