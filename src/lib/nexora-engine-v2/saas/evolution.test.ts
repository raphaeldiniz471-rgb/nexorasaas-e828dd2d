import { describe, expect, it } from "vitest";
import { parseRequirements } from "../structure";
import { nativeSemanticPlan } from "./semantic-contract";
import { auditCompiledApp, compileSemanticApp } from "./visual-compiler";
import { editV2 } from "../editor";
import { SAAS_RUNTIME } from "./runtime";
import { evolveContract, isSafeEvolutionStatement, pgCheckName, splitClauses } from "./evolution";
import { withNativeBusiness } from "./native-business";
import { businessBindings } from "./business-execution";

const prompt = "OmniClínica. Pacientes (Nome completo, CPF, Telefone, Diagnóstico clínico). Atendimentos (Paciente, Data, Valor da sessão, Status: Agendado / Em atendimento / Concluído). Prontuários (Paciente, Data da sessão, Conduta).";
const req = parseRequirements(prompt);
const P = "sx_v2aabbccddee";
const tables = Object.fromEntries(req.entities.map((e) => [e.slug, `${P}_${e.slug}`]));
const html = compileSemanticApp({ brand: "OmniClínica", prompt, plan: nativeSemanticPlan({ ...req, tables }, prompt) }) ?? "";
type Ent = { slug: string; label: string; view?: string; fields: Array<{ name: string; label: string; type: string; required: boolean; options?: string[] }> };
const data = (h: string) => JSON.parse(/id="nx-data">([\s\S]*?)<\/script>/.exec(h)?.[1] ?? "{}") as { key: string; ent: Ent[]; dash: Array<{ entity: string; kind: string; title: string }>; tables: Record<string, string>; home: string | null; tokens: { primary: string }; semantic: { screens: Array<{ id: string; label: string; kind: string; blocks: Array<{ text: string }> }> } };
const ent = (h: string, slug: string) => data(h).ent.find((e) => e.slug === slug);
const intact = (h: string) => {
  expect(h).toContain(`<script id="nx-runtime">${SAAS_RUNTIME}</script>`);
  expect(data(h).key).toBe(data(html).key);
  const d = data(h);
  expect(auditCompiledApp(h, { semantic: d.semantic as never, requirements: { entities: d.ent as never, routes: [], dash: d.dash as never } }, d.semantic.screens.flatMap((s) => s.blocks.map((b) => b.text)).join("\n"))).toEqual([]);
};

describe("Motor de evolução do SaaS pelo chat", () => {
  it("renomear preserva operandos e destinos de alertas, baixa e criação entre cadastros", () => {
    const p = "Produtos (Nome, Estoque, Preço). Vendas (Nome, Produto, Quantidade, Total, Status: Pendente / Pago). Lançamentos (Nome, Valor, Venda).";
    const plan = withNativeBusiness(nativeSemanticPlan(parseRequirements(p), p), p);
    const b = plan.semantic.business;
    const relation = b?.relations.find((r) => r.from.entity === "Vendas" && r.to === "Produtos");
    if (!b || !relation) throw new Error("Vínculo de teste ausente");
    b.rules = [{ id: "estoque_baixo", entity: "Produtos", when: "record_change", left: "Estoque", operator: "lt", right: { field: "Preço", literal: null, evidence: null }, effect: "alert", message: "Conferir estoque" }];
    b.effects = [
      { id: "baixa", kind: "adjust", entity: "Vendas", relation: relation.id, quantity: "Quantidade", target: "Estoque", direction: "decrease", when: { field: "Status", value: "Pago" }, evidence: p },
      { id: "lancar", kind: "create", entity: "Vendas", target: "Lançamentos", when: { field: "Status", value: "Pago" }, set: [{ field: "Valor", from: "field", value: "Total" }], evidence: p },
    ];
    const before = businessBindings(b, plan.requirements);
    const result = evolveContract({ ent: plan.requirements.entities, routes: plan.requirements.routes, dash: plan.requirements.dash ?? [], tables: null, semantic: plan.semantic, home: null },
      "Renomeie o campo Estoque para Saldo em Produtos; renomeie o campo Preço para Custo em Produtos; renomeie o campo Quantidade para Unidades em Vendas; renomeie o campo Total para Valor final em Vendas; renomeie o campo Status para Etapa em Vendas; renomeie o campo Valor para Montante em Lançamentos; renomeie Lançamentos para Financeiro");
    expect(result.missing).toEqual([]);
    expect(result.changes).toHaveLength(7);
    expect(businessBindings(result.state.semantic.business, { ...plan.requirements, entities: result.state.ent })).toEqual(before);
    expect(result.schema).toBeNull();
  });
  it("preserva vínculos existentes e recusa retirar o campo que os sustenta", () => {
    const p = "Tutores (Nome, Telefone, CPF). Pets (Nome, Tutor, Espécie).";
    const req = parseRequirements(p);
    const tables = Object.fromEntries(req.entities.map((e) => [e.slug, `${P}_${e.slug}`]));
    const plan = withNativeBusiness(nativeSemanticPlan({ ...req, tables }, p), p);
    expect(plan.semantic.business?.relations).toHaveLength(1);
    const original = compileSemanticApp({ brand: "PetGestor", prompt: p, plan });
    if (!original) throw new Error("Contrato de teste inválido");
    const before = businessBindings(plan.semantic.business, plan.requirements);
    const renamed = editV2(original, "Renomeie o campo CPF para Documento em Tutores");
    expect(renamed.missing).toEqual([]);
    expect(ent(renamed.html, "tutores")?.fields.find((f) => f.name === "cpf")?.label).toBe("Documento");
    const saved = JSON.parse(/id="nx-data">([\s\S]*?)<\/script>/.exec(renamed.html)?.[1] ?? "{}");
    expect(businessBindings(saved.semantic.business, { ...plan.requirements, entities: saved.ent })).toEqual(before);
    const parent = editV2(renamed.html, "Renomeie Tutores para Responsáveis");
    expect(parent.missing).toEqual([]);
    const next = JSON.parse(/id="nx-data">([\s\S]*?)<\/script>/.exec(parent.html)?.[1] ?? "{}");
    expect(businessBindings(next.semantic.business, { ...plan.requirements, entities: next.ent })).toEqual(before);
    const expanded = editV2(parent.html, "Adicione a tela Arquivos com Nome, Autor, Origem");
    expect(expanded.missing).toEqual([]);
    expect(ent(expanded.html, "arquivos")?.fields.map((f) => f.label)).toEqual(["Nome", "Autor", "Origem"]);
    const screens = JSON.parse(/id="nx-data">([\s\S]*?)<\/script>/.exec(expanded.html)?.[1] ?? "{}").semantic.screens;
    expect(screens.find((s: { id: string }) => s.id === "ent_arquivos")?.composition.zones.some((z: { content: string }) => z.content === "records")).toBe(true);
    const removed = editV2(original, "Remova o campo Tutor de Pets");
    expect(removed.html).toBe(original);
    expect(removed.schema).toBeNull();
    expect(removed.missing.length).toBeGreaterThan(0);
  });
  it("edita o 16º cadastro e o 20º campo sem perder chave, tabelas ou runtime", () => {
    const labels = Array.from({ length: 15 }, (_, i) => `Registros ${i + 1}`);
    const p = labels.map((label) => `${label} (Nome, Telefone)`).join(". ");
    const req = parseRequirements(p);
    expect(req.entities).toHaveLength(15);
    const ts = Object.fromEntries(req.entities.map((e) => [e.slug, `${P}_${e.slug}`]));
    const original = compileSemanticApp({ brand: "Gestor", prompt: p, plan: nativeSemanticPlan({ ...req, tables: ts }, p) });
    if (!original) throw new Error("Contrato de teste inválido");
    const fields = ["Nome", ...Array.from({ length: 19 }, (_, i) => `Detalhe ${i + 1}`)];
    const added = editV2(original, `Adicione a tela Arquivos com ${fields.join(", ")}`);
    expect(added.missing).toEqual([]);
    expect(data(added.html).ent).toHaveLength(16);
    expect(ent(added.html, "arquivos")?.fields.map((f) => f.label)).toEqual(fields);
    expect(data(added.html).key).toBe(data(original).key);
    for (const [slug, table] of Object.entries(ts)) expect(data(added.html).tables[slug]).toBe(table);
    for (const sql of added.schema?.statements ?? []) expect(isSafeEvolutionStatement(P, sql)).toBe(true);
    const renamed = editV2(added.html, "Renomeie o campo Detalhe 19 para Observação final em Arquivos");
    expect(renamed.missing).toEqual([]);
    expect(ent(renamed.html, "arquivos")?.fields.at(-1)).toMatchObject({ name: "detalhe_19", label: "Observação final" });
    expect(renamed.schema).toBeNull();
    expect(renamed.html).toContain(`<script id="nx-runtime">${SAAS_RUNTIME}</script>`);
    const full = editV2(renamed.html, "Adicione a tela Extras com Nome, Telefone");
    expect(full.html).toBe(renamed.html);
    expect(full.missing.join(" ")).toContain("16 cadastros");
  });

  it("nomina todos os campos excedentes ao criar ou ampliar uma tela", () => {
    const fields = ["Nome", ...Array.from({ length: 21 }, (_, i) => `Detalhe ${i + 1}`)];
    const created = editV2(html, `Adicione a tela Arquivos com ${fields.join(", ")}`);
    expect(ent(created.html, "arquivos")?.fields).toHaveLength(20);
    expect(created.missing.join(" ")).toContain("Detalhe 20, Detalhe 21");
    const expanded = editV2(created.html, "Adicione os campos Autor, Origem em Arquivos");
    expect(expanded.html).toBe(created.html);
    expect(expanded.missing.join(" ")).toContain("Autor, Origem");
  });

  it("cria tela nova com campos reais, menu, rota e tabela própria com dono", () => {
    const r = editV2(html, "Adicione a tela de Fornecedores com Nome, CNPJ, Telefone e Categoria");
    const f = ent(r.html, "fornecedores");
    expect(f?.fields.map((x) => x.label)).toEqual(["Nome", "CNPJ", "Telefone", "Categoria"]);
    expect(f?.fields[0]?.required).toBe(true);
    expect(r.html).toContain('href="#s-ent_fornecedores"');
    expect(data(r.html).tables["fornecedores"]).toBe(`${P}_fornecedores`);
    expect(r.schema?.statements[0]).toMatch(new RegExp(`^create table if not exists public\\.${P}_fornecedores .*user_id uuid not null default auth\\.uid\\(\\)`));
    expect(r.schema?.statements.some((s) => s.includes("enable row level security"))).toBe(true);
    intact(r.html);
  });

  it("tela sem campos e fora do léxico pede os campos em vez de inventar", () => {
    const r = editV2(html, "crie a tela Exames");
    expect(r.html).toBe(html);
    expect(r.missing[0]).toContain("diga os campos");
  });

  it("campo com opções vira seleção na tela e coluna aditiva com regra das opções", () => {
    const r = editV2(html, "adicione o campo Convênio (opções: Unimed, Bradesco, Particular) em Pacientes");
    expect(ent(r.html, "pacientes")?.fields.at(-1)).toMatchObject({ name: "convenio", type: "status", options: ["Unimed", "Bradesco", "Particular"], required: false });
    expect(r.html).toMatch(/<select[^>]*name="convenio"[^>]*><option>Unimed<\/option><option>Bradesco<\/option><option>Particular<\/option>/);
    expect(r.schema?.statements).toEqual([`alter table public.${P}_pacientes add column if not exists convenio text check (convenio is null or convenio in ('Unimed', 'Bradesco', 'Particular'));`]);
    intact(r.html);
  });

  it("campo em R$ vira moeda", () => {
    const r = editV2(html, "adicione o campo Valor do pacote (R$) na tela de Pacientes");
    expect(ent(r.html, "pacientes")?.fields.at(-1)).toMatchObject({ label: "Valor do pacote", type: "money" });
    expect(r.schema?.statements[0]).toContain("valor_do_pacote numeric(14,2) check (valor_do_pacote >= 0)");
  });

  it("muda a anatomia da tela e recusa composição sem dado para sustentá-la", () => {
    const md = editV2(html, "Mostre Pacientes em Master-Detail");
    expect(ent(md.html, "pacientes")?.view).toBe("master_detail");
    expect(md.html).toContain("data-nx-master");
    expect(md.schema).toBeNull();
    const tl = editV2(html, "Transforme Pacientes em linha do tempo");
    expect(tl.html).toBe(html);
    expect(tl.missing[0]).toContain("campo de data");
    const kb = editV2(html, "mude Pacientes para kanban");
    expect(kb.missing[0]).toContain("diga as etapas");
  });

  it("etapas do Kanban mudam colunas e a regra do banco sem apagar registros antigos", () => {
    const r = editV2(html, "As colunas do funil de atendimentos devem ser: Triagem, Em consulta, Aguardando retorno e Concluído");
    expect(ent(r.html, "atendimentos")?.fields.find((f) => f.name === "status")?.options).toEqual(["Triagem", "Em consulta", "Aguardando retorno", "Concluído"]);
    expect(r.html).toContain('data-col="Triagem"');
    expect(r.html).not.toContain('data-col="Agendado"');
    const n = pgCheckName(`${P}_atendimentos`, "status");
    expect(r.schema?.statements).toEqual([`alter table public.${P}_atendimentos drop constraint if exists ${n};`, `alter table public.${P}_atendimentos add constraint ${n} check (status is null or status in ('Triagem', 'Em consulta', 'Aguardando retorno', 'Concluído')) not valid;`]);
    expect(r.changes[0]).toContain("continuam salvos");
    const add = editV2(html, "adicione a etapa Faltou depois de Agendado no kanban de Atendimentos");
    expect(ent(add.html, "atendimentos")?.fields.find((f) => f.name === "status")?.options).toEqual(["Agendado", "Faltou", "Em atendimento", "Concluído"]);
  });

  it("remover campo obrigatório some da tela, libera a coluna e não apaga dados", () => {
    const step = editV2(html, "deixe o campo CPF obrigatório em Pacientes");
    const r = editV2(step.html, "remova o campo Nome completo de Pacientes");
    expect(ent(r.html, "pacientes")?.fields.map((f) => f.name)).toEqual(["cpf", "telefone", "diagnostico_clinico"]);
    expect(r.schema?.statements).toEqual([`alter table public.${P}_pacientes alter column nome_completo drop not null;`]);
    expect(r.schema?.statements.some((s) => /drop column|drop table/.test(s))).toBe(false);
    const only = editV2(html, "remova o campo Nome completo de Pacientes");
    expect(only.html).toBe(html);
    expect(only.missing[0]).toContain("único campo obrigatório");
  });

  it("renomear tela e campo mantém endereço, chave e tabela", () => {
    const r = editV2(html, "Renomeie Atendimentos para Consultas e renomeie o campo Telefone para Celular em Pacientes");
    expect(ent(r.html, "atendimentos")?.label).toBe("Consultas");
    expect(ent(r.html, "pacientes")?.fields.find((f) => f.name === "telefone")?.label).toBe("Celular");
    expect(data(r.html).tables).toEqual(tables);
    expect(r.html).toContain(">Consultas</span></a>");
    expect(r.schema).toBeNull();
    intact(r.html);
  });

  it("remover tela tira do menu mas mantém a tabela ligada; tela de acesso e último cadastro ficam", () => {
    const r = editV2(html, "Remova a tela de Prontuários");
    expect(ent(r.html, "prontuarios")).toBeUndefined();
    expect(r.html).not.toContain('href="#s-ent_prontuarios"');
    expect(data(r.html).tables["prontuarios"]).toBe(`${P}_prontuarios`);
    expect(editV2(html, "remova a tela de login").missing[0]).toContain("tela de acesso");
    intact(r.html);
  });

  it("indicador de faturamento soma o campo de valor real; contagem já existente não duplica", () => {
    const r = editV2(html, "Adicione um indicador de Faturamento Total (R$) no dashboard");
    expect(data(r.html).dash).toEqual([{ entity: "atendimentos", kind: "sum_money", title: "Faturamento Total" }]);
    expect(r.html).toContain('data-kpi="atendimentos:sum_money"');
    expect(editV2(html, "coloque um card com o total de Pacientes no painel").missing[0]).toContain("já mostra o total");
  });

  it("tela inicial após entrar, ordem do menu e textos públicos", () => {
    const home = editV2(html, "Abra direto na tela de Atendimentos quando entrar");
    expect(data(home.html).home).toBe("ent_atendimentos");
    expect(home.html).toMatch(/href="#s-ent_atendimentos" data-nx-login/);
    const mv = editV2(html, "Coloque Prontuários como a primeira opção do menu");
    const nav = [...mv.html.matchAll(/class="nx-nav" href="#s-([^"]+)"/g)].map((m) => m[1]).slice(0, 4);
    expect(nav[0]).toBe("ent_prontuarios");
    const tx = editV2(html, "Mude o slogan da apresentação para A plataforma definitiva de fisioterapia");
    expect(tx.html).toContain('<p class="nx-lead">A plataforma definitiva de fisioterapia</p>');
    const login = editV2(html, "mude o título da tela de login para Bem-vindo de volta");
    expect(login.html).toContain("<h1>Bem-vindo de volta</h1>");
    intact(tx.html);
  });

  it("um pedido com várias ordens aplica todas e cor só vem da frase de cor", () => {
    const r = editV2(html, "Remova a tela de Prontuários e deixe o campo Telefone obrigatório em Pacientes, depois mude a cor principal para #dc2626");
    expect(r.changes).toHaveLength(3);
    expect(data(r.html).tokens.primary).toBe("#dc2626");
    const opt = editV2(html, "adicione o campo Faixa (opções: Azul, Verde) em Pacientes");
    expect(data(opt.html).tokens.primary).toBe(data(html).tokens.primary);
    expect(splitClauses("adicione o campo A em X, remova o campo B e mude X para kanban")).toHaveLength(3);
  });

  it("pedido fora do alcance explica o que o chat faz, sem mexer no app", () => {
    const r = editV2(html, "adicione um botão de exportar");
    expect(r.html).toBe(html);
    expect(r.missing[0]).toContain("telas");
  });

  it("SQL de evolução só passa na lista branca do próprio prefixo", () => {
    for (const s of [
      ...editV2(html, "Adicione a tela de Fornecedores com Nome e Telefone").schema?.statements ?? [],
      ...editV2(html, "etapas de Atendimentos: A, B").schema?.statements ?? [],
    ]) expect(isSafeEvolutionStatement(P, s)).toBe(true);
    expect(isSafeEvolutionStatement(P, `drop table public.${P}_pacientes;`)).toBe(false);
    expect(isSafeEvolutionStatement(P, `alter table public.${P}_pacientes drop column nome;`)).toBe(false);
    expect(isSafeEvolutionStatement(P, `alter table public.sx_v2ffffffffff_pacientes add column if not exists x text;`)).toBe(false);
    expect(isSafeEvolutionStatement(P, `alter table public.${P}_pacientes alter column user_id drop not null;`)).toBe(false);
    expect(isSafeEvolutionStatement(P, `alter table public.${P}_pacientes add column if not exists x text; delete from public.${P}_pacientes;`)).toBe(false);
  });

  it("nome da regra CHECK segue o corte de 63 caracteres do Postgres", () => {
    expect(pgCheckName("sx_v2aabbccddee_atendimentos", "status")).toBe("sx_v2aabbccddee_atendimentos_status_check");
    const n = pgCheckName("sx_v2aabbccddee_" + "a".repeat(40), "b".repeat(30));
    expect(n.length).toBe(63);
    expect(n.endsWith("_check")).toBe(true);
  });

  it("entende as formas comuns de pedir cada operação", () => {
    const run = (p: string) => editV2(html, p);
    expect(ent(run("Crie um módulo de Exames com Paciente, Tipo, Data e Resultado (texto longo)").html, "exames")?.fields.map((f) => f.type)).toEqual(["text", "text", "date", "longtext"]);
    expect(ent(run("Quero uma nova aba de Despesas: Descrição, Valor (R$), Vencimento").html, "despesas")?.fields.map((f) => f.type)).toEqual(["longtext", "money", "date"]);
    expect(ent(run("Coloque o campo Plano de saúde em Pacientes").html, "pacientes")?.fields.at(-1)?.label).toBe("Plano de saúde");
    expect(ent(run("Inclua os campos Peso, Altura e Pressão em Prontuários").html, "prontuarios")?.fields.slice(-3).map((f) => f.label)).toEqual(["Peso", "Altura", "Pressão"]);
    expect(ent(run("Tire o campo CPF de Pacientes").html, "pacientes")?.fields.some((f) => f.name === "cpf")).toBe(false);
    expect(ent(run("Deixe Atendimentos em formato de tabela").html, "atendimentos")?.view).toBe("table");
    expect(ent(run("Exiba Prontuários como cards").html, "prontuarios")?.view).toBe("cards");
    expect(ent(run("Troque o nome da tela Prontuários para Evoluções").html, "prontuarios")?.label).toBe("Evoluções");
    expect(ent(run("A tela Pacientes agora se chama Clientes").html, "pacientes")?.label).toBe("Clientes");
    const mv = run("Mova Prontuários para antes de Pacientes").html;
    const order = [...mv.matchAll(/class="nx-nav" href="#s-([^"]+)"/g)].map((m) => m[1]);
    expect(order.indexOf("ent_prontuarios")).toBeLessThan(order.indexOf("ent_pacientes"));
    expect(data(run("Defina Atendimentos como tela inicial").html).home).toBe("ent_atendimentos");
    expect(data(run("Abra o sistema direto no Painel").html).home).toBe("painel");
    expect(ent(run("etapas de Atendimentos: Novo, Em andamento, Finalizado").html, "atendimentos")?.fields.find((f) => f.name === "status")?.options).toEqual(["Novo", "Em andamento", "Finalizado"]);
    expect(data(run("Troque a cor principal para #0d9488").html).tokens.primary).toBe("#0d9488");
    const withKpi = run("Adicione um indicador de Faturamento Total no painel").html;
    expect(data(editV2(withKpi, "Remova o indicador Faturamento Total").html).dash).toEqual([]);
    expect(run("deixe a interface mais compacta").changes[0]).toContain("compacta");
    const mixed = ent(run("Adicione a tela de Fornecedores com Nome, CNPJ, Telefone e Categoria (opções: Equipamentos, Insumos, Serviços)").html, "fornecedores");
    expect(mixed?.fields.map((f) => f.label)).toEqual(["Nome", "CNPJ", "Telefone", "Categoria"]);
    expect(mixed?.fields.at(-1)?.options).toEqual(["Equipamentos", "Insumos", "Serviços"]);
    expect(ent(run("adicione os campos Plano e Convênio com opções Unimed, Bradesco e Particular em Pacientes").html, "pacientes")?.fields.slice(-2).map((f) => [f.label, f.options ?? null])).toEqual([["Plano", null], ["Convênio", ["Unimed", "Bradesco", "Particular"]]]);
  });
});
