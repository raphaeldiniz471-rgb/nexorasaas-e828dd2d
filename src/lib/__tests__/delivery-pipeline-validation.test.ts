import { describe, it, expect } from 'vitest';
import { evaluateProjectQualityGate } from '../project-quality-gate.server';

describe('Delivery Pipeline Official Validation', () => {
  it('should pass the frontend manifest validation after route materialization', async () => {
    const mockSpec = {
      projectId: 'test-project',
      systemType: 'saas',
      blueprint: {
        pages: [
          { slug: 'dashboard', type: 'dashboard' },
          { slug: 'dashboard/$id', type: 'dashboard' },
          { slug: 'dashboard/auditoria', type: 'dashboard' },
          { slug: 'crm', type: 'product' },
          { slug: 'crm/novo', type: 'product' },
          { slug: 'crm/$id', type: 'product' },
          { slug: 'crm/$id/editar', type: 'product' },
          { slug: 'crm/auditoria', type: 'product' },
          { slug: 'login', type: 'auth' },
          { slug: 'signup', type: 'auth' }
        ]
      },
      frontend: {
        screens: [
          { route: 'dashboard/$id' },
          { route: 'dashboard/auditoria' },
          { route: 'crm/novo' },
          { route: 'crm/$id' },
          { route: 'crm/$id/editar' },
          { route: 'crm/auditoria' }
        ],
        navigation: {
          sidebar: {
            admin: [
              { route: 'dashboard/$id' },
              { route: 'crm/novo' }
            ]
          }
        }
      },
      frontendSource: 'manifest',
      modules: [{ id: 'crm', name: 'CRM' }],
      entities: [{ name: 'clientes' }],
      seed: []
    };

    const result = await evaluateProjectQualityGate('Criar um CRM premium', mockSpec);
    
    // Se ainda houver erros de missing pages, o teste falha
    const missingError = result.reasons.find(r => r.includes('frontend_manifest_pages_missing'));
    if (missingError) {
       console.error('STILL MISSING:', missingError);
    }
    
    expect(result.errorCode).not.toBe('frontend_manifest_pages_missing');
  });
});
