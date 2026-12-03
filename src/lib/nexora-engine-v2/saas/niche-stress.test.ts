import { describe, expect, it } from "vitest";
import { compileEntitySchema, parseRequirements } from "../structure";
import { nativeSemanticPlan, validateSemantic } from "./semantic-contract";
import { planningHold } from "./business-contract";
import { nativeHold, withNativeBusiness } from "./native-business";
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
  { name: "assistência com telas", prompt: "SaaS de assistência técnica de celular. Aparelhos (Modelo, Defeito, Cliente, Valor, Status: Recebido, Em conserto, Pronto, Entregue).\nTelas: Bancada, Fila de Aparelhos, Histórico de Aparelhos, Relatórios, Planos", entities: ["Aparelhos"] },
  { name: "leigo: padaria", prompt: "Quero um sistema SaaS pra minha padaria. Eu vendo pães e bolos e quero anotar as encomendas: nome do cliente, o que pediu, dia da entrega e quanto custou. Também quero saber quanto faturei no mês.", entities: ["Encomendas"] },
  { name: "leigo: dentista", prompt: "Sou dentista e preciso de um SaaS simples. Quero guardar meus pacientes (nome, telefone, convênio) e os orçamentos de cada paciente com valor e situação: enviado, aprovado, recusado. Me avise por WhatsApp todo dia.", entities: ["Pacientes", "Orçamentos"] },
  { name: "leigo: RH", prompt: "Plataforma SaaS de RH para pequenas empresas. Colaboradores com nome, cargo, salário e data de admissão. Férias de cada colaborador com início, fim e status (solicitada, aprovada, negada).", entities: ["Férias", "Colaboradores"] },
  { name: "construtora", prompt: "SaaS de obras.\nObras (Nome, Endereço, Orçamento, Fase: Fundação, Estrutura, Acabamento).\nMedições (Obra, Data, Valor).", entities: ["Obras", "Medições"] },
  { name: "eventos", prompt: "SaaS de eventos.\nEventos (Nome, Data, Local, Status: Planejado, Confirmado, Realizado).\nConvidados (Nome, Evento, E-mail).\nTelas: Agenda de Eventos, Lista de Convidados", entities: ["Eventos", "Convidados"] },
  { name: "leigo: salão", prompt: "Quero um SaaS para o meu salão de beleza. Preciso cadastrar clientes com nome e telefone. Cada atendimento tem cliente, data, valor e se está marcado, feito ou cancelado.", entities: ["Clientes", "Atendimentos"] },
  { name: "leigo: fretes", prompt: "Preciso de um SaaS para controlar meus fretes. Cada frete tem origem, destino, valor e se está aguardando, em rota ou entregue. Quero registrar motoristas com nome e telefone.", entities: ["Motoristas", "Fretes"] },
];

const shape = (p: string) => parseRequirements(p).entities.map((e) => `${e.label}[${e.fields.map((f) => f.label + (f.options ? "=" + f.options.join("|") : "")).join(", ")}]`);

describe("Bloco 4: defeitos de leitura achados no estresse", () => {
  it("opções de qualquer campo ficam no campo e param no próximo campo real", () => {
    expect(shape("SaaS com Imóveis (Endereço, Valor, Tipo: Casa, Apartamento, Terreno, Status: Disponível, Vendido).")).toEqual(["Imóveis[Endereço, Valor, Tipo=Casa|Apartamento|Terreno, Status=Disponível|Vendido]"]);
    expect(shape("SaaS com Clientes (Nome, Tipo: PF, PJ, Telefone, E-mail).")).toEqual(["Clientes[Nome, Tipo=PF|PJ, Telefone, E-mail]"]);
  });
  it("campo citado dentro de um cadastro não cria outro cadastro com campos inventados", () => {
    expect(shape("SaaS de assistência. Aparelhos (Modelo, Defeito, Cliente, Valor, Status: Recebido, Pronto).")).toEqual(["Aparelhos[Modelo, Defeito, Cliente, Valor, Status=Recebido|Pronto]"]);
  });
  it("frase leiga antes dos parênteses não vira nome do cadastro; 'de cada X' liga ao dono", () => {
    const p = "Sou dentista e preciso de um SaaS simples. Quero guardar meus pacientes (nome, telefone, convênio) e os orçamentos de cada paciente com valor e situação: enviado, aprovado, recusado.";
    expect(shape(p)).toEqual(["Pacientes[Nome, Telefone, Convênio]", "Orçamentos[Paciente, Valor, Situação=enviado|aprovado|recusado]"]);
    const plan = withNativeBusiness(nativeSemanticPlan(parseRequirements(p), p), p);
    expect(plan.semantic.business?.relations.map((r) => [r.from.entity, r.to])).toEqual([["Orçamentos", "Pacientes"]]);
  });
  it("'status (a, b, c)' é campo com opções, nunca um cadastro; a palavra do dono é o nome", () => {
    const p = "Plataforma SaaS de RH. Colaboradores com nome, cargo, salário e data de admissão. Férias de cada colaborador com início, fim e status (solicitada, aprovada, negada).";
    expect(shape(p).sort()).toEqual(["Colaboradores[Nome, Cargo, Salário, Data de admissão]", "Férias[Colaborador, Início, Fim, Status=solicitada|aprovada|negada]"]);
    expect(parseRequirements(p).entities.find((e) => e.label === "Colaboradores")?.singular).toBe("Colaborador");
    expect(shape("SaaS de hotel com reservas e funcionários.").map((x) => x.split("[")[0])).toEqual(["Reservas", "Funcionários"]);
  });
  it("lista depois de dois-pontos vira cadastro e 'quanto faturei' vira total do valor real", () => {
    const req = parseRequirements("Quero um sistema SaaS pra minha padaria. Eu vendo pães e bolos e quero anotar as encomendas: nome do cliente, o que pediu, dia da entrega e quanto custou. Também quero saber quanto faturei no mês.");
    expect(req.entities.map((e) => [e.label, e.fields.map((f) => `${f.label}:${f.type}`)])).toEqual([["Encomendas", ["Nome do cliente:text", "O que pediu:text", "Dia da entrega:date", "Quanto custou:money"]]]);
    expect(req.dash).toEqual([{ entity: "encomendas", kind: "sum_money", title: "Total · Encomendas" }]);
  });
  it("ação de outra pessoa não vira campo; 'cada animal' vira Animais; título com lista usa singular correto", () => {
    expect(shape("Plataforma SaaS de cursos online onde eu cadastro cursos com título, preço e carga horária, e os alunos se matriculam.")).toEqual(["Cursos[Título, Preço, Carga horária]"]);
    expect(shape("SaaS de gestão de fazenda. Cada animal tem brinco, raça e peso.").map((x) => x.split("[")[0])).toEqual(["Animais"]);
    expect(parseRequirements("SaaS de locação.\n\nLocações:\n- Equipamento\n- Cliente\n- Retirada\n- Devolução\n").entities.map((e) => [e.singular, e.fields.map((f) => f.type)])).toEqual([["Locação", ["text", "text", "date", "date"]]]);
  });
  it("lista de telas na mesma linha, depois de uma frase, é respeitada", () => {
    const p = "SaaS contábil. Empresas (Razão social, CNPJ). Obrigações de cada empresa com tipo, vencimento e status (pendente, entregue, atrasada). Telas: Carteira de Empresas, Quadro de Obrigações.";
    const plan = withNativeBusiness(nativeSemanticPlan(parseRequirements(p), p), p);
    expect(plan.semantic.screens.filter((s) => s.entity).map((s) => s.label)).toEqual(["Carteira de Empresas", "Quadro de Obrigações"]);
  });
  it("pedido que não diz o que registrar vira uma pergunta simples, nunca um sistema vazio", () => {
    const p = "Quero um SaaS bem bonito e moderno para o meu negócio crescer.";
    const plan = withNativeBusiness(nativeSemanticPlan(parseRequirements(p), p), p);
    expect(nativeHold(plan, [])?.kind).toBe("needs_input");
  });
  it("lista depois de 'gestão de' vira um cadastro por nome; formato pedido em prosa vira tela sobre cadastro real", () => {
    expect(shape("SaaS para transportadora com gestão de motoristas, veículos e entregas.").map((x) => x.split("[")[0])).toEqual(["Motoristas", "Veículos", "Entregas"]);
    const p = "SaaS para fotógrafos. Ensaios (Cliente, Data, Status: Agendado, Editando, Entregue). Quero uma galeria de ensaios e uma fila de edição.";
    const plan = withNativeBusiness(nativeSemanticPlan(parseRequirements(p), p), p);
    expect(plan.semantic.screens.filter((s) => s.entity).map((s) => [s.label, s.composition?.zones.at(-1)?.content])).toEqual([["Ensaios", "records"], ["Galeria de ensaios", "gallery"], ["Fila de edição", "queue"]]);
    expect(validateSemantic(plan.semantic, plan.requirements, p)).toEqual([]);
  });
  it("número de processo é identificador em texto, não quantidade", () => {
    const sql = compileEntitySchema("v2abcdef0123", parseRequirements("SaaS jurídico com Processos (Número, Cliente, Vara).").entities);
    expect(sql).toContain("numero text");
  });
});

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
