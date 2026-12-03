import { describe, expect, it } from "vitest";
import { compileEntitySchema, parseRequirements } from "../structure";
import { nativeSemanticPlan, validateSemantic } from "./semantic-contract";
import { planningHold } from "./business-contract";
import { withNativeBusiness } from "./native-business";
import { auditCompiledApp, compileSemanticApp } from "./visual-compiler";

/** Bloco 4: o leitor nativo (sem IA) atravessa a mesma trava em nichos diferentes, em pedido estruturado e em texto leigo. */
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const NICHES: Array<{ name: string; prompt: string; entities: string[] }> = [
  { name: "clínica", prompt: "SaaS de clínica.\nPacientes (Nome, Telefone, CPF).\nConsultas (Paciente, Data, Valor, Status: Agendada, Confirmada, Realizada).\nTelas: Meus Pacientes, Agenda de Consultas", entities: ["Pacientes", "Consultas"] },
  { name: "oficina", prompt: "SaaS de oficina mecânica com Ordens de serviço (Cliente, Veículo, Valor, Status: Aberta, Em andamento, Entregue) e Clientes (Nome, Telefone).", entities: ["Ordens de serviço", "Clientes"] },
  { name: "imobiliária", prompt: "Sistema de gestão para imobiliária.\nImóveis (Endereço, Valor, Tipo: Casa, Apartamento, Terreno, Status: Disponível, Reservado, Vendido).\nVisitas (Imóvel, Data, Interessado).\nTelas: Vitrine de Imóveis, Funil de Imóveis, Visitas", entities: ["Imóveis", "Visitas"] },
  { name: "academia", prompt: "SaaS para academia.\nAlunos (Nome, Telefone, Plano: Mensal, Anual).\nMensalidades (Aluno, Valor, Vencimento, Status: Pendente, Paga, Atrasada).", entities: ["Alunos", "Mensalidades"] },
  { name: "advocacia", prompt: "SaaS jurídico.\nProcessos (Número, Cliente, Vara, Status: Em andamento, Suspenso, Encerrado).\nPrazos (Processo, Data, Descrição).\nTelas: Processos, Quadro de Processos, Prazos, Login", entities: ["Processos", "Prazos"] },
  { name: "frota", prompt: "Sistema de gestão de frota.\nVeículos (Placa, Modelo, Quilometragem).\nManutenções (Veículo, Data, Custo, Status: Agendada, Em execução, Concluída).", entities: ["Veículos", "Manutenções"] },
  { name: "pet shop", prompt: "SaaS de pet shop.\nAnimais (Nome, Espécie, Tutor).\nBanhos (Animal, Data, Valor, Status: Marcado, Em atendimento, Pronto).\nTelas: Fila de Banhos, Animais", entities: ["Animais", "Banhos"] },
  { name: "escola", prompt: "SaaS escolar.\nTurmas (Nome, Turno: Manhã, Tarde, Noite).\nEstudantes (Nome, Turma, Responsável, Telefone).", entities: ["Turmas", "Estudantes"] },
  { name: "restaurante", prompt: "SaaS para restaurante.\nMesas (Número, Lugares).\nComandas (Mesa, Total, Status: Aberta, Fechada, Paga).\nTelas: Salão, Comandas", entities: ["Mesas", "Comandas"] },
  { name: "agência criativa", prompt: "SaaS de agência.\nPeças de Arte (Título, Formato: 1:1, 9:16, Status: Briefing, Em criação, Aprovada).\nCampanhas (Nome, Cliente, Início).", entities: ["Peças de arte", "Campanhas"] },
  { name: "construtora", prompt: "SaaS de obras.\nObras (Nome, Endereço, Orçamento, Fase: Fundação, Estrutura, Acabamento).\nMedições (Obra, Data, Valor).", entities: ["Obras", "Medições"] },
  { name: "eventos", prompt: "SaaS de eventos.\nEventos (Nome, Data, Local, Status: Planejado, Confirmado, Realizado).\nConvidados (Nome, Evento, E-mail).\nTelas: Agenda de Eventos, Lista de Convidados", entities: ["Eventos", "Convidados"] },
  { name: "leigo: salão", prompt: "Quero um SaaS para o meu salão de beleza. Preciso cadastrar clientes com nome e telefone. Cada atendimento tem cliente, data, valor e se está marcado, feito ou cancelado.", entities: [] },
  { name: "leigo: fretes", prompt: "Preciso de um SaaS para controlar meus fretes. Cada frete tem origem, destino, valor e se está aguardando, em rota ou entregue. Quero registrar motoristas com nome e telefone.", entities: [] },
];

describe("Bloco 4: estresse do leitor nativo por nicho", () => {
  for (const n of NICHES) it(`${n.name}: lê, valida, compila e gera tabelas protegidas`, () => {
    const req = parseRequirements(n.prompt);
    const plan = withNativeBusiness(nativeSemanticPlan(req, n.prompt), n.prompt);
    // Nada fantasma: cada cadastro nasce de uma palavra do pedido; os declarados são exatamente os escritos.
    if (n.entities.length) expect(req.entities.map((e) => e.label)).toEqual(n.entities);
    expect(req.entities.length).toBeGreaterThan(0);
    for (const e of req.entities) expect(plain(n.prompt)).toContain(plain(e.label).split(" ")[0]?.slice(0, 4) ?? "");
    expect(validateSemantic(plan.semantic, plan.requirements, n.prompt)).toEqual([]);
    expect(planningHold(plan.semantic)).toBeNull();
    for (const r of plan.semantic.business?.requirements ?? []) expect(n.prompt).toContain(r.evidence);
    const html = compileSemanticApp({ brand: "Teste", prompt: n.prompt, plan }) ?? "";
    expect(html).not.toBe("");
    expect(auditCompiledApp(html, plan, n.prompt)).toEqual([]);
    // Toda tabela: dono obrigatório, proteção por conta ligada, política só do dono e nenhuma permissão a visitante.
    const sql = compileEntitySchema("v2abcdef0123", req.entities).split("\n");
    const tables = sql.filter((s) => s.startsWith("create table"));
    expect(tables).toHaveLength(req.entities.length);
    for (const t of tables) {
      const name = t.match(/exists (public\.[a-z0-9_"]+) /)?.[1] ?? "";
      expect(name).not.toBe("");
      expect(t).toContain("user_id uuid not null");
      expect(sql).toContain(`alter table ${name} enable row level security;`);
      expect(sql.some((s) => s.startsWith("create policy") && s.includes(` on ${name} `) && s.includes("using (auth.uid() = user_id) with check (auth.uid() = user_id)"))).toBe(true);
    }
    expect(sql.some((s) => /\bto\s+(?:anon|public)\b/i.test(s))).toBe(false);
  });
});
