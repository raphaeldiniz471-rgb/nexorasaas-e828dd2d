import { describe, it, expect } from 'vitest';
import { runApplicationPipeline } from '../application-engine.server';
import { classifyProjectIntent } from '../project-intent-classifier';

describe('FinanceFlow E2E Audit', () => {
  const prompt = "Crie um aplicativo chamado FinanceFlow. É um aplicativo pessoal de controle financeiro. O usuário deve possuir autenticação. Deve existir dashboard financeiro com saldo, receitas, despesas e saldo mensal. O usuário deve conseguir criar, editar, visualizar e excluir receitas e despesas. Deve existir categorização de transações. Deve existir busca e filtros. Cada usuário deve acessar exclusivamente seus próprios dados. Os dados devem ser persistidos em banco real. Implementar autenticação, autorização e RLS. A interface deve ser responsiva para celular e desktop. Criar navegação entre Dashboard, Transações, Categorias e Configurações. Não criar SaaS. Não executar entrevista SaaS. Materializar diretamente como APPLICATION.";

  it('deve classificar corretamente como APPLICATION e travar a intenção', () => {
    const intent = classifyProjectIntent(prompt);
    expect(intent).toBe('application');
  });

  it('deve materializar FinanceFlow sem entrevista SaaS', async () => {
    const result = await runApplicationPipeline(prompt, {});
    
    expect(result.status).toBe('APPROVED');
    expect(result.intent).toBe('application');
    expect(result.application.interviewExecuted).toBe(false);
    expect(result.application.engine).toBe('ApplicationEngine');
    
    // Validar presença de tabelas financeiras na spec
    const tables = (result.spec.applicationDatabase as any).tables.map((t: any) => t.table);
    expect(tables).toContain('transactions');
    expect(tables).toContain('categories');
    
    // Validar RLS
    const rlsOk = (result.spec.applicationDatabase as any).tables.every((t: any) => t.rls.enabled);
    expect(rlsOk).toBe(true);
    
    // Validar UI
    const screens = (result.spec.applicationUi as any).screens.map((s: any) => s.route);
    // Em APPLICATION, a rota principal '/' é o dashboard.
    expect(screens).toContain('/');
    expect(screens).toContain('/transactions');
  });
});
