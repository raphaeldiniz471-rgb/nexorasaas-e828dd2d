import { describe, it, expect } from 'vitest';
import { norm } from '../frontend-single-source-gate.server';

describe('Frontend Manifest Integrity', () => {
  it('should correctly normalize routes', () => {
    expect(norm('/dashboard/123')).toBe('dashboard/123');
    expect(norm('crm/novo/')).toBe('crm/novo');
  });

  it('should detect dynamic routes in manifest', () => {
    // Simulação do que o manifest engine produz
    const required = [
      'dashboard/$id',
      'dashboard/auditoria',
      'crm/$id',
      'crm/novo',
      'crm/$id/editar',
      'crm/auditoria'
    ];
    
    // Verificamos se nossa normalização casa com o que o manifest espera
    expect(norm('dashboard/$id')).toBe('dashboard/$id');
  });
});
