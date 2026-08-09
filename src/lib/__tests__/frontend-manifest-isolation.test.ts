import { describe, it, expect } from 'vitest';
import { screensForModule } from '../frontend-engine.server';

const arch: any = { entities: [], signature: 'sig' };

function mod(id: string, opts: { entity?: boolean; audit?: boolean } = {}): any {
  return {
    id,
    name: id.toUpperCase(),
    origin: 'master_document',
    database: { tables: [] },
    backend: { serverFns: [], validation: [], middleware: [] },
    frontend: { routes: [], pages: [], forms: [] },
    dashboard: { layout: 'table', widgets: [] },
    logs: opts.audit ? ['auditoria de alterações'] : [],
    permissions: { admin: ['read', 'create', 'update', 'delete'] },
  };
}

const routes = (m: any, a: any = arch) => screensForModule(m, a).map((s) => s.route);

describe('Frontend Manifest — isolamento por projeto', () => {
  it('TESTE A — projeto sem CRM não exige rotas de CRM', () => {
    const r = routes(mod('agenda'));
    expect(r.some((x) => x.startsWith('/crm'))).toBe(false);
    expect(r).toContain('/agenda');
    expect(r).toContain('/agenda/novo');
  });

  it('TESTE A — módulo sem auditoria não exige rota de auditoria', () => {
    expect(routes(mod('agenda'))).not.toContain('/agenda/auditoria');
  });

  it('TESTE B — projeto com CRM exige rotas de CRM derivadas da spec', () => {
    const crm = mod('crm', { audit: true });
    const archWithEntity: any = { entities: [{ origin: 'CRM', fields: [] }], signature: 'sig' };
    const r = routes(crm, archWithEntity);
    expect(r).toContain('/crm');
    expect(r).toContain('/crm/novo');
    expect(r).toContain('/crm/$id/editar');
    expect(r).toContain('/crm/auditoria');
  });

  it('não injeta rotas da plataforma Nexora em módulos alheios', () => {
    const r = routes(mod('financeiro'));
    expect(r).not.toContain('/dashboard/$id');
    expect(r).not.toContain('/dashboard/auditoria');
  });
});
