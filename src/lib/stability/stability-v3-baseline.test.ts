import { describe, it, expect, vi } from 'vitest';
import { runApplicationPipeline } from '../application-engine.server';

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
      blueprint: {
        pages: [
          { 
            slug: 'landing', 
            type: 'landing', 
            title: 'Venda Mais', 
            sourcePipeline: 'SAAS',
            sections: [{ kind: 'pricing', sourcePipeline: 'SAAS' }] 
          }
        ]
      }
    };
    
    const outcome = await runApplicationPipeline(prompt, contaminatedSpec);
    // Score esperado: 50 (page landing) + 30 (section pricing) + 70 (sourcePipeline) = 150
    // Threshold agora é 100. Deve bloquear.
    expect(outcome.status).toBe('BLOCK_DELIVERY');
    expect(outcome.errorCode).toBe('APPLICATION_DELIVERY_BLOCKED');
  });

  it('should pass if domain tokens are used legitimately in context', async () => {
    const prompt = "Aplicativo de Finanças com faturamento e billing";
    const validAppSpec: any = {
      projectId: 'test-valid',
      projectIntent: 'application',
      appName: 'FinanceApp',
      entities: [{ name: 'invoices', fields: [{ name: 'amount', type: 'number' }] }],
      blueprint: {
        pages: [
          { slug: 'dashboard', type: 'dashboard', title: 'Painel', sections: [{ kind: 'table', entity: 'invoices' }] }
        ]
      }
    };
    
    const outcome = await runApplicationPipeline(prompt, validAppSpec);
    // Score esperado: 10 (tokens billing/faturamento). Threshold 100. Deve passar.
    expect(outcome.status).toBe('APPROVED');
  });
});
