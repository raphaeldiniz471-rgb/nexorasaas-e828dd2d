import { describe, it, expect } from 'vitest';
import { runApplicationPipeline } from '../application-engine.server';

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
    // Score esperado: 70 + 50 + 30 = 150. Threshold para BLOCK_DELIVERY é 100.
    // O outcome.status deve ser BLOCK_DELIVERY.
    expect(outcome.status).toBe('BLOCK_DELIVERY');
  });

  it('should pass if domain tokens are used legitimately in context', async () => {
    const prompt = "Aplicativo de Finanças";
    const validAppSpec: any = {
      projectId: 'test-valid',
      projectIntent: 'application',
      appName: 'FinanceApp',
      // Termos como billing e pricing sozinhos não devem somar 100 pontos.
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
    
    const outcome = await runApplicationPipeline(prompt, validAppSpec);
    // Score esperado: ~10 (tokens isolados). Threshold 100. Deve ser APPROVED.
    expect(outcome.status).toBe('APPROVED');
  });
});
