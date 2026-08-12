import { describe, it, expect } from 'vitest';
import { auditProjectContamination } from '../project-context-contamination-auditor.server';

describe('AI Builder V3 — Intent Purity Policy', () => {
  it('should allow legitimate domain terms in APPLICATION', async () => {
    const spec = {
      projectIntent: 'application',
      appName: 'Gestor Financeiro',
      entities: ['invoice', 'billing_record', 'payment_gateway'],
      description: 'App para controle de faturas e pagamentos'
    };
    
    const result = await auditProjectContamination('application', spec);
    expect(result.level).not.toBe('CONTAMINATED');
    expect(result.score).toBeLessThan(60);
  });

  it('should block real SaaS commercial contamination', async () => {
    const spec = {
      projectIntent: 'application',
      sourcePipeline: 'SAAS',
      blueprint: {
        pages: [
          { slug: 'landing', type: 'landing', title: 'Compre Agora' },
          { slug: 'pricing', type: 'marketing', sections: [{ kind: 'pricing_table' }] }
        ]
      }
    };
    
    const result = await auditProjectContamination('application', spec);
    expect(result.level).toBe('CONTAMINATED');
    expect(result.score).toBeGreaterThanOrEqual(60);
  });

  it('should block cross-project provenance leakage', async () => {
    const spec = {
      projectIntent: 'application',
      sourcePipeline: 'SAAS' // Evidência direta de contaminação de pipeline
    };
    
    const result = await auditProjectContamination('application', spec);
    expect(result.level).toBe('CONTAMINATED');
    expect(result.findings.some(f => f.key === 'provenance_violation')).toBe(true);
  });
});
