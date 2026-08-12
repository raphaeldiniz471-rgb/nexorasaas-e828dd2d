import { describe, it, expect, vi } from 'vitest';
import { runApplicationPipeline } from '../application-engine.server';
import { classifyProjectIntent } from '../project-intent-classifier';

describe('Nexora Stability V3 — Baseline Requirements', () => {
  it('should maintain intent lock for application traces', async () => {
    const prompt = "Um aplicativo de controle de estoque simples";
    const initialSpec = { projectIntent: 'application' };
    
    // Simular o pipeline
    const outcome = await runApplicationPipeline(prompt, initialSpec);
    
    expect(outcome.intent).toBe('application');
    expect(outcome.spec.projectIntent).toBe('application');
    expect(outcome.application.interviewExecuted).toBe(false);
  });

  it('should block SaaS contamination in pure applications', async () => {
    // Injetar deliberadamente um token de contaminação structural
    const prompt = "Aplicativo To-Do";
    const contaminatedSpec = {
      projectIntent: 'application',
      blueprint: {
        pages: [
          { slug: 'landing', type: 'landing', title: 'Compre Agora', sections: [{ kind: 'pricing' }] }
        ]
      }
    };
    
    const outcome = await runApplicationPipeline(prompt, contaminatedSpec);
    expect(outcome.status).toBe('BLOCK_DELIVERY');
    expect(outcome.errorCode).toBe('APPLICATION_DELIVERY_BLOCKED');
  });

  it('should pass if domain tokens are used legitimately in context', async () => {
    const prompt = "Aplicativo de Finanças com faturamento e billing";
    const validAppSpec = {
      projectIntent: 'application',
      appName: 'FinanceApp',
      entities: [{ name: 'invoices', fields: ['amount', 'due_date'] }],
      blueprint: {
        pages: [
          { slug: 'dashboard', type: 'dashboard', sections: [{ kind: 'table', entity: 'invoices' }] }
        ]
      }
    };
    
    const outcome = await runApplicationPipeline(prompt, validAppSpec);
    // Deve passar se for puramente funcional e não marketing
    expect(outcome.status).toBe('APPROVED');
  });
});
