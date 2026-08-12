import { describe, it, expect } from 'vitest';
import { auditProjectContamination, sanitizeApplicationSpec } from '../project-context-contamination-auditor.server';

describe('Project Context Contamination Auditor — Score Engine', () => {
  it('should block real contamination (score >= 100)', async () => {
    const spec = {
      projectIntent: 'application',
      sourcePipeline: 'SAAS',
      blueprint: {
        pages: [
          { 
            slug: 'landing', 
            type: 'landing', 
            sourcePipeline: 'SAAS',
            sections: [{ kind: 'pricing', sourcePipeline: 'SAAS' }] 
          }
        ]
      }
    };
    
    const result = await auditProjectContamination('application', spec);
    // Score: 70 (sourcePipeline) + 50 (page landing) + 30 (section pricing) = 150
    expect(result.level).toBe('CONTAMINATED');
    expect(result.ok).toBe(false);
    expect(result.score).toBeGreaterThanOrEqual(100);
  });

  it('should allow legitimate domain tokens (score < 40)', async () => {
    const spec = {
      projectIntent: 'application',
      appName: 'BillingApp',
      entities: [{ name: 'invoices' }],
      blueprint: {
        pages: [
          { 
            slug: 'dashboard', 
            type: 'dashboard', 
            sections: [{ kind: 'table', title: 'Billing History' }] 
          }
        ]
      }
    };
    
    const result = await auditProjectContamination('application', spec);
    // Score: ~5-10 (billing token).
    expect(result.level).toBe('SAFE');
    expect(result.ok).toBe(true);
    expect(result.score).toBeLessThan(40);
  });

  it('should warn on suspicious clusters (40 <= score < 100)', async () => {
    const spec = {
      projectIntent: 'application',
      blueprint: {
        pages: [
          { 
            slug: 'pricing', 
            type: 'dashboard', 
            sections: [{ kind: 'pricing', sourcePipeline: 'APPLICATION' }] 
          }
        ]
      }
    };
    
    const result = await auditProjectContamination('application', spec);
    // Score: 30 (section pricing) + tokens...
    expect(result.level).toBe('WARNING');
    expect(result.ok).toBe(true);
  });

  it('should sanitize contaminated specs', async () => {
    const spec = {
      landing: { sourcePipeline: 'SAAS' },
      blueprint: {
        pages: [
          { slug: 'landing', type: 'marketing', sourcePipeline: 'SAAS' },
          { slug: 'dashboard', type: 'dashboard', sourcePipeline: 'APPLICATION' }
        ]
      }
    };
    
    const clean = sanitizeApplicationSpec(spec);
    expect(clean.landing).toBeUndefined();
    expect(clean.blueprint.pages).toHaveLength(1);
    expect(clean.blueprint.pages[0].slug).toBe('dashboard');
  });
});
