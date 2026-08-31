import { describe, it, expect } from 'vitest';
import { runApplicationPipeline } from '@/lib/application-engine.server';
const prompts = [
 'cria um aplicativo de barbearia',
 'aplicativo de delivery de comida',
 'app de academia com treinos e alunos',
 'aplicativo de clínica odontológica com agendamentos',
 'app de controle financeiro pessoal',
 'aplicativo de petshop com banho e tosa',
 'app de gestão de imobiliária',
 'aplicativo de escola com alunos e notas',
 'app para salão de beleza',
 'aplicativo de oficina mecânica',
];
describe('stress', () => {
 for (const p of prompts) {
  it(p, async () => {
   const r: any = await runApplicationPipeline(p, {});
   expect(r).toBeTruthy();
   console.log(p, '=>', JSON.stringify({ok: r.ok ?? r.status, blocked: r.blocked, err: r.error, screens: r.application?.screens?.length}).slice(0,400));
  }, 120000);
 }
});
