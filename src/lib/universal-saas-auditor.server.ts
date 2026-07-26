/**
 * UNIVERSAL_SAAS_AUDITOR — agente de auditoria extrema.
 *
 * Age como cliente real (responde a entrevista), executa o pipeline oficial
 * (Product Reasoning → Business Runtime → Database Intelligence → Páginas →
 * Simulação → QA) e avalia produto, personalização, originalidade, UX,
 * banco, segurança e performance.
 *
 * Não usa dados fictícios de operação: tudo é derivado do Documento Mestre
 * de cada cliente simulado.
 */

import { runProductReasoning } from "./product-reasoning-engine.server";
import { buildBusinessRuntimeManifest } from "./business-runtime-intelligence-engine.server";
import { buildSchemaManifest } from "./database-intelligence-engine.server";
import { buildSimulationManifest, runAutonomousQA } from "./saas-simulation-engine.server";
import { buildProjectIntent, landingPlan, heroCopy } from "./ui-intent-composer.server";
import {
  type AuditClient,
  type AuditTest,
  type AuditScore,
  type GeneratedProduct,
  type UniversalSaasAuditManifest,
  auditBlockers,
  jaccard,
} from "./universal-saas-audit.manifest";

/* ------------------------------------------------------------------ *
 * Documento Mestre simulado (respostas reais de entrevista)
 * ------------------------------------------------------------------ */

type ClientSeed = {
  id: string;
  industry: string;
  label: string;
  prompt: string;
  name: string;
  niche: string;
  goal: string;
  problem: string;
  audience: string;
  modules: string[];
  automations: string[];
  profiles: string[];
  dashboards: Array<{ name: string; kpis: string[] }>;
};

export function masterFromSeed(seed: ClientSeed): Record<string, unknown> {
  const permissions: Record<string, string[]> = {};
  for (const p of seed.profiles) permissions[p] = seed.modules;
  return {
    identity: {
      name: seed.name,
      slogan: null,
      type: "saas",
      niche: seed.niche,
      goal: seed.goal,
      problem: seed.problem,
      audience: seed.audience,
      description: seed.prompt,
      languages: ["pt-BR"],
      countries: ["BR"],
      business: seed.label,
      aiPersona: false,
    },
    branding: { brandName: seed.name, styles: [], palette: null, typography: null, extras: [] },
    landing: { enabled: true, pages: ["/"], elements: [] },
    dashboards: seed.dashboards,
    users: { profiles: seed.profiles, permissions, logins: ["email"], loginFeatures: [], authByRole: {} },
    database: { features: seed.modules },
    integrations: [],
    features: { modules: seed.modules, custom: null },
    rules: { automations: seed.automations, ai: [] },
    meta: { createdBy: "wizard", sourceVersion: 1 },
  };
}

const SEEDS: ClientSeed[] = [
  {
    id: "academia-premium",
    industry: "academia",
    label: "Academia premium de musculação",
    prompt:
      "Tenho uma academia premium de musculação. Preciso acompanhar treino de cada aluno, avaliação física periódica, planos premium e gestão dos personal trainers.",
    name: "Iron Studio",
    niche: "academia",
    goal: "acompanhar a evolução física dos alunos premium e a performance dos personal trainers",
    problem: "os treinos e avaliações físicas ficam em planilhas soltas e o aluno não vê evolução",
    audience: "alunos premium e personal trainers",
    modules: ["treinos", "avaliação física", "planos premium", "personal trainers", "evolução do aluno"],
    automations: [
      "avisar o personal quando a avaliação física vence",
      "gerar novo treino quando o ciclo termina",
    ],
    profiles: ["dono", "personal trainer", "aluno"],
    dashboards: [
      { name: "Performance", kpis: ["evolução de carga", "avaliações vencidas", "alunos por personal"] },
    ],
  },
  {
    id: "academia-bairro",
    industry: "academia",
    label: "Academia de bairro",
    prompt:
      "Tenho uma academia de bairro. Preciso controlar mensalidade, check-in na catraca, alunos ativos e pagamentos atrasados.",
    name: "Academia Vila Nova",
    niche: "academia",
    goal: "controlar mensalidades e saber quem está inadimplente todo dia",
    problem: "aluno treina sem pagar e eu não sei quem está ativo",
    audience: "recepcionista e dono da academia",
    modules: ["mensalidades", "check-in", "alunos ativos", "pagamentos"],
    automations: ["bloquear check-in de aluno inadimplente", "cobrar mensalidade vencida por whatsapp"],
    profiles: ["dono", "recepcionista"],
    dashboards: [{ name: "Financeiro", kpis: ["mensalidades em atraso", "check-ins do dia", "alunos ativos"] }],
  },
  {
    id: "crm-b2b",
    industry: "crm",
    label: "CRM para consultoria B2B",
    prompt:
      "Quero um CRM para minha consultoria B2B: funil de vendas, propostas, follow-up e comissão dos vendedores.",
    name: "Pipeline B2B",
    niche: "crm",
    goal: "aumentar a taxa de fechamento acompanhando cada proposta do funil",
    problem: "as propostas esfriam porque ninguém faz follow-up no tempo certo",
    audience: "vendedores e gestor comercial",
    modules: ["leads", "funil de vendas", "propostas", "follow-up", "comissões"],
    automations: ["alertar follow-up atrasado", "mover lead ganho para cliente"],
    profiles: ["gestor comercial", "vendedor"],
    dashboards: [{ name: "Comercial", kpis: ["propostas abertas", "taxa de fechamento", "follow-up atrasado"] }],
  },
  {
    id: "clinica",
    industry: "clinica",
    label: "Clínica odontológica",
    prompt:
      "Clínica odontológica com 4 dentistas. Preciso de agenda por profissional, prontuário do paciente, orçamentos e retorno.",
    name: "Clínica Sorriso",
    niche: "clinica",
    goal: "reduzir faltas e organizar a agenda dos profissionais",
    problem: "paciente falta na consulta e o prontuário fica em papel",
    audience: "recepção, dentistas e pacientes",
    modules: ["agenda", "pacientes", "prontuário", "orçamentos", "profissionais"],
    automations: ["lembrar consulta 24h antes", "sugerir retorno após tratamento"],
    profiles: ["administrador", "dentista", "recepcionista"],
    dashboards: [{ name: "Agenda", kpis: ["consultas do dia", "faltas", "orçamentos aprovados"] }],
  },
  {
    id: "restaurante",
    industry: "restaurante",
    label: "Restaurante com salão e delivery",
    prompt:
      "Restaurante com salão e delivery. Preciso de pedidos por mesa, comanda na cozinha, cardápio e controle de estoque.",
    name: "Casa do Chef",
    niche: "restaurante",
    goal: "acelerar o giro das mesas e não perder pedido na cozinha",
    problem: "pedido se perde entre salão e cozinha e o estoque some",
    audience: "garçons, cozinha e gerente",
    modules: ["pedidos", "mesas", "cozinha", "cardápio", "estoque"],
    automations: ["enviar pedido para a cozinha ao confirmar", "baixar estoque ao fechar pedido"],
    profiles: ["gerente", "garçom", "cozinha"],
    dashboards: [{ name: "Operação", kpis: ["pedidos em preparo", "mesas ocupadas", "itens em falta"] }],
  },
  {
    id: "ecommerce",
    industry: "ecommerce",
    label: "E-commerce de moda",
    prompt:
      "Loja online de moda. Preciso de catálogo, carrinho, pedidos, frete e devoluções.",
    name: "Modalis",
    niche: "ecommerce",
    goal: "vender online sem perder pedido nem errar frete",
    problem: "os pedidos e devoluções são controlados no whatsapp",
    audience: "clientes finais e equipe de expedição",
    modules: ["catálogo", "pedidos", "clientes", "frete", "devoluções"],
    automations: ["notificar cliente ao despachar", "reservar estoque ao criar pedido"],
    profiles: ["administrador", "expedição", "cliente"],
    dashboards: [{ name: "Vendas", kpis: ["pedidos do dia", "ticket médio", "devoluções abertas"] }],
  },
  {
    id: "financeiro",
    industry: "financeiro",
    label: "Gestão financeira para contabilidade",
    prompt:
      "Escritório de contabilidade: contas a pagar, contas a receber, conciliação bancária e fluxo de caixa dos clientes.",
    name: "Conta Clara",
    niche: "financeiro",
    goal: "fechar o mês com conciliação bancária correta para cada cliente",
    problem: "as conciliações são feitas manualmente em planilha e atrasam o fechamento",
    audience: "contadores e clientes do escritório",
    modules: ["contas a pagar", "contas a receber", "conciliação", "fluxo de caixa", "clientes"],
    automations: ["marcar conta vencida", "conciliar lançamento igual ao extrato"],
    profiles: ["administrador", "contador", "cliente"],
    dashboards: [{ name: "Fluxo de caixa", kpis: ["a pagar hoje", "a receber vencido", "saldo projetado"] }],
  },
  {
    id: "educacao",
    industry: "educacao",
    label: "Escola de idiomas",
    prompt:
      "Escola de idiomas: turmas, matrículas, presença, notas e comunicação com responsáveis.",
    name: "Fluência",
    niche: "educacao",
    goal: "acompanhar frequência e desempenho de cada turma",
    problem: "a frequência é feita no papel e o responsável não sabe o desempenho",
    audience: "professores, alunos e responsáveis",
    modules: ["turmas", "matrículas", "presença", "notas", "comunicados"],
    automations: ["avisar responsável quando faltar 3 aulas", "fechar boletim ao final do bimestre"],
    profiles: ["coordenador", "professor", "aluno"],
    dashboards: [{ name: "Acadêmico", kpis: ["frequência média", "alunos em risco", "turmas ativas"] }],
  },
  {
    id: "marketplace",
    industry: "marketplace",
    label: "Marketplace de serviços",
    prompt:
      "Marketplace que conecta prestadores de serviço e clientes: anúncios, propostas, contratação e avaliação.",
    name: "Conecta Serviços",
    niche: "marketplace",
    goal: "conectar prestadores e clientes com contratação segura",
    problem: "cliente não confia no prestador e a negociação acontece fora da plataforma",
    audience: "prestadores de serviço e clientes",
    modules: ["anúncios", "propostas", "contratações", "avaliações", "pagamentos"],
    automations: ["liberar pagamento após confirmação do serviço", "pedir avaliação ao concluir"],
    profiles: ["administrador", "prestador", "cliente"],
    dashboards: [{ name: "Marketplace", kpis: ["contratações no mês", "avaliação média", "propostas abertas"] }],
  },
  {
    id: "projetos",
    industry: "projetos",
    label: "Gestão de projetos para agência",
    prompt:
      "Agência criativa: projetos, tarefas por squad, prazos, aprovação do cliente e horas trabalhadas.",
    name: "Studio Flow",
    niche: "projetos",
    goal: "entregar projetos no prazo com aprovação registrada do cliente",
    problem: "prazos estouram e a aprovação do cliente se perde no e-mail",
    audience: "equipe criativa e clientes da agência",
    modules: ["projetos", "tarefas", "prazos", "aprovações", "apontamento de horas"],
    automations: ["alertar tarefa atrasada", "notificar cliente quando houver aprovação pendente"],
    profiles: ["gestor", "designer", "cliente"],
    dashboards: [{ name: "Entregas", kpis: ["tarefas atrasadas", "aprovações pendentes", "horas do mês"] }],
  },
  {
    id: "petshop",
    industry: "petshop",
    label: "Petshop com banho e tosa",
    prompt:
      "Petshop: agendamento de banho e tosa, ficha do pet, vacinas e vendas de produtos.",
    name: "Patinhas",
    niche: "petshop",
    goal: "organizar a agenda de banho e tosa e o histórico de cada pet",
    problem: "a agenda de banho é feita em caderno e a vacina do pet é esquecida",
    audience: "tutores e equipe do petshop",
    modules: ["agendamentos", "pets", "vacinas", "tutores", "vendas"],
    automations: ["lembrar vacina próxima do vencimento", "confirmar agendamento no dia anterior"],
    profiles: ["dono", "atendente", "tutor"],
    dashboards: [{ name: "Atendimento", kpis: ["banhos do dia", "vacinas a vencer", "vendas do mês"] }],
  },
  {
    id: "erp",
    industry: "erp",
    label: "ERP para indústria pequena",
    prompt:
      "Indústria pequena: ordens de produção, insumos, compras, estoque e faturamento.",
    name: "Fabrica ERP",
    niche: "erp",
    goal: "controlar a produção do pedido até o faturamento",
    problem: "falta insumo no meio da produção e o faturamento atrasa",
    audience: "produção, compras e faturamento",
    modules: ["ordens de produção", "insumos", "compras", "estoque", "faturamento"],
    automations: ["gerar compra quando o insumo atinge o mínimo", "faturar ao concluir a ordem"],
    profiles: ["administrador", "produção", "compras"],
    dashboards: [{ name: "Produção", kpis: ["ordens em aberto", "insumos abaixo do mínimo", "faturado no mês"] }],
  },
];

export const AUDIT_CLIENTS: AuditClient[] = SEEDS.map((s) => ({
  id: s.id,
  industry: s.industry,
  label: s.label,
  prompt: s.prompt,
  master: masterFromSeed(s),
}));

/* ------------------------------------------------------------------ *
 * Execução do pipeline por cliente
 * ------------------------------------------------------------------ */

export type PipelineRun = {
  client: AuditClient;
  blueprint: ReturnType<typeof runProductReasoning>;
  runtime: ReturnType<typeof buildBusinessRuntimeManifest>;
  schema: ReturnType<typeof buildSchemaManifest>;
  simulation: ReturnType<typeof buildSimulationManifest>;
  qa: ReturnType<typeof runAutonomousQA> | null;
  landing: ReturnType<typeof landingPlan>;
  hero: { headline: string; sub: string } | null;
  durationMs: number;
  product: GeneratedProduct;
};

export function runClientPipeline(client: AuditClient): PipelineRun {
  const started = Date.now();
  const spec = { masterDocument: client.master };
  const blueprint = runProductReasoning(spec);
  const runtime = buildBusinessRuntimeManifest(spec, blueprint);
  const schema = buildSchemaManifest(runtime, blueprint);
  const simulation = buildSimulationManifest(runtime, { schema });
  const qa = simulation ? runAutonomousQA(simulation) : null;
  const intent = buildProjectIntent(spec);
  const landing = intent ? landingPlan(intent) : [];
  const hero = intent ? heroCopy(intent) : null;
  const durationMs = Date.now() - started;

  const modules = (blueprint?.essentialModules ?? []).map((m) => m.decision);
  const entities = (runtime?.entities ?? []).map((e) => e.key);
  const tables = (schema?.tables ?? []).map((t) => t.name);
  const roles = (runtime?.permissions ?? []).map((p) => p.role);
  const workflows = (runtime?.workflows ?? []).map((w) => w.name);
  const widgets = (blueprint?.criticalFlows ?? []).map((f) => f.decision);
  const landingBlocks = landing.map((b) => b.kind);
  const copySample = [
    hero?.headline ?? "",
    hero?.sub ?? "",
    ...landing.map((b) => b.title).filter(Boolean),
  ].filter(Boolean) as string[];

  const product: GeneratedProduct = {
    clientId: client.id,
    industry: client.industry,
    label: client.label,
    modules,
    entities,
    tables,
    roles: Array.from(new Set(roles)),
    workflows,
    dashboardWidgets: widgets,
    landingBlocks,
    landingHeadline: hero?.headline ?? "",
    copySample,
    qaStatus: qa ? qa.status : "UNAVAILABLE",
    fingerprint: [
      landingBlocks.join(">"),
      entities.slice(0, 8).join(","),
      workflows.slice(0, 6).join(","),
    ].join("|"),
  };

  return { client, blueprint, runtime, schema, simulation, qa, landing, hero, durationMs, product };
}

/* ------------------------------------------------------------------ *
 * Helpers de teste
 * ------------------------------------------------------------------ */

const test = (t: AuditTest): AuditTest => t;
const words = (list: string[]) =>
  list.join(" ").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 3);

const pct = (n: number) => `${Math.round(n * 100)}%`;
const clamp10 = (n: number) => Math.max(0, Math.min(10, Math.round(n * 10) / 10));

/* ------------------------------------------------------------------ *
 * 3. Personalização entre clientes do mesmo nicho
 * ------------------------------------------------------------------ */

export function personalizationTests(runs: PipelineRun[]): AuditTest[] {
  const tests: AuditTest[] = [];
  const byIndustry = new Map<string, PipelineRun[]>();
  for (const r of runs) {
    const arr = byIndustry.get(r.client.industry) ?? [];
    arr.push(r);
    byIndustry.set(r.client.industry, arr);
  }

  for (const [industry, group] of byIndustry) {
    if (group.length < 2) continue;
    for (let i = 0; i < group.length; i += 1) {
      for (let j = i + 1; j < group.length; j += 1) {
        const a = group[i];
        const b = group[j];
        const dims: Array<[string, number]> = [
          ["estrutura (entidades)", jaccard(a.product.entities, b.product.entities)],
          ["módulos", jaccard(a.product.modules, b.product.modules)],
          ["dashboard", jaccard(a.product.dashboardWidgets, b.product.dashboardWidgets)],
          ["fluxos", jaccard(a.product.workflows, b.product.workflows)],
          ["textos", jaccard(words(a.product.copySample), words(b.product.copySample))],
          ["banco", jaccard(a.product.tables, b.product.tables)],
        ];
        for (const [dim, sim] of dims) {
          const failed = sim > 0.6;
          tests.push(
            test({
              id: `perso-${industry}-${a.client.id}-${b.client.id}-${dim.split(" ")[0]}`,
              scenario: `Dois clientes de ${industry} com necessidades diferentes: ${a.label} vs ${b.label} — dimensão ${dim}`,
              inputPrompt: `${a.client.prompt} || ${b.client.prompt}`,
              expectedBehavior: `Similaridade de ${dim} abaixo de 60% entre clientes com respostas diferentes`,
              actualBehavior: `Similaridade medida: ${pct(sim)}`,
              evidence: [
                `${a.client.id}: ${dimValues(a, dim).slice(0, 6).join(", ") || "—"}`,
                `${b.client.id}: ${dimValues(b, dim).slice(0, 6).join(", ") || "—"}`,
              ],
              status: failed ? "failed" : sim > 0.45 ? "warning" : "passed",
              severity: failed ? "critical" : sim > 0.45 ? "medium" : "none",
              responsibleAgent: dim === "textos" ? "ui_composer" : "business_runtime",
            }),
          );
        }

        const samePriority =
          a.product.modules[0] && a.product.modules[0] === b.product.modules[0];
        tests.push(
          test({
            id: `perso-${industry}-${a.client.id}-${b.client.id}-prioridade`,
            scenario: `Prioridade do produto deve refletir a dor declarada (${industry})`,
            inputPrompt: `${a.client.prompt} || ${b.client.prompt}`,
            expectedBehavior: "O primeiro módulo/prioridade difere quando as dores são diferentes",
            actualBehavior: `A=${a.product.modules[0] ?? "—"} | B=${b.product.modules[0] ?? "—"}`,
            evidence: [`Dor A: ${a.client.prompt}`, `Dor B: ${b.client.prompt}`],
            status: samePriority ? "failed" : "passed",
            severity: samePriority ? "high" : "none",
            responsibleAgent: "product_reasoning",
          }),
        );
      }
    }
  }
  return tests;
}

function dimValues(r: PipelineRun, dim: string): string[] {
  if (dim.startsWith("estrutura")) return r.product.entities;
  if (dim === "módulos") return r.product.modules;
  if (dim === "dashboard") return r.product.dashboardWidgets;
  if (dim === "fluxos") return r.product.workflows;
  if (dim === "banco") return r.product.tables;
  return r.product.copySample;
}

/* ------------------------------------------------------------------ *
 * 4. Anti-template fixo
 * ------------------------------------------------------------------ */

export function templateSimilarityTests(runs: PipelineRun[]): AuditTest[] {
  const tests: AuditTest[] = [];
  const sequences = new Map<string, string[]>();
  for (const r of runs) sequences.set(r.client.id, r.product.landingBlocks);

  const uniqueSequences = new Set(Array.from(sequences.values()).map((s) => s.join(">")));
  const ratio = uniqueSequences.size / Math.max(1, sequences.size);
  tests.push(
    test({
      id: "template-sequence-diversity",
      scenario: "Sequência de blocos da landing entre todos os nichos auditados",
      inputPrompt: runs.map((r) => r.client.industry).join(", "),
      expectedBehavior: "Pelo menos 50% dos produtos com sequência de blocos distinta",
      actualBehavior: `${uniqueSequences.size} sequências distintas em ${sequences.size} produtos (${pct(ratio)})`,
      evidence: Array.from(sequences).map(([id, seq]) => `${id}: ${seq.join(" > ")}`),
      status: ratio >= 0.5 ? "passed" : ratio >= 0.3 ? "warning" : "failed",
      severity: ratio >= 0.5 ? "none" : ratio >= 0.3 ? "medium" : "critical",
      responsibleAgent: "ui_composer",
    }),
  );

  const fingerprints = new Set(runs.map((r) => r.product.fingerprint));
  tests.push(
    test({
      id: "template-fingerprint-unique",
      scenario: "Assinatura estrutural (landing + entidades + fluxos) de cada SaaS",
      inputPrompt: runs.map((r) => r.client.id).join(", "),
      expectedBehavior: "Nenhum SaaS compartilha a mesma assinatura estrutural",
      actualBehavior: `${fingerprints.size} assinaturas únicas em ${runs.length} produtos`,
      evidence: runs.map((r) => `${r.client.id}: ${r.product.fingerprint.slice(0, 120)}`),
      status: fingerprints.size === runs.length ? "passed" : "failed",
      severity: fingerprints.size === runs.length ? "none" : "critical",
      responsibleAgent: "ui_composer",
    }),
  );

  // Copy: "mesmo site com textos trocados"
  let worst = { pair: "", sim: 0 };
  for (let i = 0; i < runs.length; i += 1) {
    for (let j = i + 1; j < runs.length; j += 1) {
      const sim = jaccard(words(runs[i].product.copySample), words(runs[j].product.copySample));
      if (sim > worst.sim) worst = { pair: `${runs[i].client.id} × ${runs[j].client.id}`, sim };
    }
  }
  tests.push(
    test({
      id: "template-copy-similarity",
      scenario: "Copy da página de apresentação entre nichos diferentes",
      inputPrompt: "todos os nichos",
      expectedBehavior: "Similaridade máxima de copy entre nichos abaixo de 45%",
      actualBehavior: `Pior par: ${worst.pair} com ${pct(worst.sim)}`,
      evidence: runs.slice(0, 6).map((r) => `${r.client.id}: ${r.product.landingHeadline}`),
      status: worst.sim < 0.45 ? "passed" : worst.sim < 0.6 ? "warning" : "failed",
      severity: worst.sim < 0.45 ? "none" : worst.sim < 0.6 ? "medium" : "high",
      responsibleAgent: "ui_composer",
    }),
  );

  return tests;
}

/* ------------------------------------------------------------------ *
 * 5 + 6. Estrutura de páginas dinâmica / composição visual
 * ------------------------------------------------------------------ */

export function pageStructureTests(runs: PipelineRun[]): AuditTest[] {
  const tests: AuditTest[] = [];

  for (const r of runs) {
    const blocks = r.landing;
    const justified = blocks.filter((b) => b.why && b.evidence?.length);
    tests.push(
      test({
        id: `page-justified-${r.client.id}`,
        scenario: `Cada bloco da landing de ${r.client.label} nasce do Documento Mestre`,
        inputPrompt: r.client.prompt,
        expectedBehavior: "100% dos blocos com `why` + `evidence` apontando para a entrevista",
        actualBehavior: `${justified.length}/${blocks.length} blocos justificados`,
        evidence: blocks.map((b) => `${b.kind}: ${b.why ?? "sem justificativa"}`),
        status: blocks.length > 0 && justified.length === blocks.length ? "passed" : "failed",
        severity: blocks.length === 0 ? "critical" : justified.length === blocks.length ? "none" : "high",
        responsibleAgent: "ui_composer",
      }),
    );

    // Texto integrado ao design: nenhum bloco pode ser só um título sobre imagem.
    const overloaded = blocks.filter((b) => (b.items?.length ?? 0) > 8);
    const emptyBlocks = blocks.filter((b) => !b.title || b.title.length < 8);
    tests.push(
      test({
        id: `page-composition-${r.client.id}`,
        scenario: `Composição visual e densidade de texto — ${r.client.label}`,
        inputPrompt: r.client.prompt,
        expectedBehavior: "Nenhum bloco com excesso de itens (>8) ou título vazio/genérico",
        actualBehavior: `${overloaded.length} blocos sobrecarregados, ${emptyBlocks.length} títulos fracos`,
        evidence: blocks.map((b) => `${b.kind}: "${b.title}" (${b.items?.length ?? 0} itens)`),
        status: overloaded.length === 0 && emptyBlocks.length === 0 ? "passed" : "warning",
        severity: overloaded.length || emptyBlocks.length ? "medium" : "none",
        responsibleAgent: "frontend_agent",
      }),
    );
  }

  // Dashboards não podem ter a mesma organização entre nichos.
  const dashSignatures = new Set(runs.map((r) => r.product.dashboardWidgets.join("|")));
  tests.push(
    test({
      id: "page-dashboard-architecture",
      scenario: "Organização do dashboard por nicho",
      inputPrompt: runs.map((r) => r.client.industry).join(", "),
      expectedBehavior: "Cada nicho prioriza widgets/fluxos próprios",
      actualBehavior: `${dashSignatures.size} organizações distintas em ${runs.length} dashboards`,
      evidence: runs.map((r) => `${r.client.id}: ${r.product.dashboardWidgets.slice(0, 4).join(" | ")}`),
      status: dashSignatures.size === runs.length ? "passed" : dashSignatures.size >= runs.length * 0.8 ? "warning" : "failed",
      severity: dashSignatures.size === runs.length ? "none" : "high",
      responsibleAgent: "frontend_agent",
    }),
  );

  return tests;
}

/* ------------------------------------------------------------------ *
 * 7 + 8 + 9. UX, marca e evolução pelo Documento Mestre
 * ------------------------------------------------------------------ */

export function uxTests(runs: PipelineRun[]): AuditTest[] {
  const tests: AuditTest[] = [];
  for (const r of runs) {
    const md = r.client.master as { features: { modules: string[] } };
    const declared = md.features.modules;
    const covered = declared.filter((m) =>
      r.product.entities.concat(r.product.modules).some((x) => jaccard(words([x]), words([m])) > 0),
    );
    const coverage = covered.length / Math.max(1, declared.length);
    tests.push(
      test({
        id: `ux-coverage-${r.client.id}`,
        scenario: `As respostas do cliente ${r.client.label} viram módulos e telas reais`,
        inputPrompt: r.client.prompt,
        expectedBehavior: "Pelo menos 80% dos módulos declarados presentes no produto",
        actualBehavior: `${covered.length}/${declared.length} módulos materializados (${pct(coverage)})`,
        evidence: [`Declarado: ${declared.join(", ")}`, `Gerado: ${r.product.entities.join(", ")}`],
        status: coverage >= 0.8 ? "passed" : coverage >= 0.6 ? "warning" : "failed",
        severity: coverage >= 0.8 ? "none" : coverage >= 0.6 ? "medium" : "critical",
        responsibleAgent: "product_reasoning",
      }),
    );

    const brandInCopy = r.product.copySample.join(" ").toLowerCase();
    const nicheTokens = words([r.client.industry, r.client.label, r.client.prompt]);
    const identity = nicheTokens.filter((t) => brandInCopy.includes(t)).length;
    tests.push(
      test({
        id: `ux-brand-${r.client.id}`,
        scenario: `Identidade e linguagem adequadas ao público — ${r.client.label}`,
        inputPrompt: r.client.prompt,
        expectedBehavior: "A copy usa o vocabulário do negócio do cliente, não termos genéricos",
        actualBehavior: `${identity} termos do contexto presentes na copy`,
        evidence: r.product.copySample.slice(0, 4),
        status: identity >= 2 ? "passed" : identity === 1 ? "warning" : "failed",
        severity: identity >= 2 ? "none" : identity === 1 ? "medium" : "high",
        responsibleAgent: "ui_composer",
      }),
    );
  }
  return tests;
}

export function businessTests(runs: PipelineRun[]): AuditTest[] {
  const tests: AuditTest[] = [];
  for (const r of runs) {
    const rules = r.runtime?.rules ?? [];
    const withEvidence = rules.filter((x) => (x as { evidence?: string[] }).evidence?.length);
    tests.push(
      test({
        id: `biz-rules-${r.client.id}`,
        scenario: `Regras de negócio derivadas da entrevista — ${r.client.label}`,
        inputPrompt: r.client.prompt,
        expectedBehavior: "Regras existem e cada uma cita evidência do Documento Mestre",
        actualBehavior: `${rules.length} regras, ${withEvidence.length} com evidência`,
        evidence: rules.slice(0, 5).map((x) => (x as { rule?: string }).rule ?? JSON.stringify(x).slice(0, 80)),
        status: rules.length > 0 && withEvidence.length === rules.length ? "passed" : rules.length ? "warning" : "failed",
        severity: rules.length ? "medium" : "critical",
        responsibleAgent: "business_runtime",
      }),
    );

    const qa = r.qa;
    tests.push(
      test({
        id: `biz-qa-${r.client.id}`,
        scenario: `Simulação de usuário + Autonomous QA — ${r.client.label}`,
        inputPrompt: r.client.prompt,
        expectedBehavior: "QA aprova o produto antes da publicação",
        actualBehavior: `Status QA: ${r.product.qaStatus}`,
        evidence: (qa?.blockers ?? []).slice(0, 5).map((b) => String(b)),
        status: r.product.qaStatus === "APPROVED" ? "passed" : "failed",
        severity: r.product.qaStatus === "APPROVED" ? "none" : "critical",
        responsibleAgent: "autonomous_qa",
      }),
    );
  }
  return tests;
}

export function securityTests(runs: PipelineRun[]): AuditTest[] {
  const tests: AuditTest[] = [];
  for (const r of runs) {
    const tables = r.schema?.tables ?? [];
    const policies = r.schema?.policies ?? [];
    const withRls = tables.filter((t) => (t as { rlsEnabled?: boolean }).rlsEnabled !== false);
    const tenantColumns = (r.schema?.columns ?? []).filter((c) =>
      /tenant_id|organization_id/.test((c as { name?: string }).name ?? ""),
    );
    tests.push(
      test({
        id: `sec-rls-${r.client.id}`,
        scenario: `Isolamento multi-tenant do banco gerado — ${r.client.label}`,
        inputPrompt: r.client.prompt,
        expectedBehavior: "Todas as tabelas com RLS e coluna de tenant, com políticas geradas",
        actualBehavior: `${withRls.length}/${tables.length} tabelas com RLS, ${tenantColumns.length} colunas de tenant, ${policies.length} policies`,
        evidence: tables.slice(0, 6).map((t) => (t as { name: string }).name),
        status:
          tables.length > 0 && withRls.length === tables.length && policies.length > 0 ? "passed" : "failed",
        severity: tables.length && withRls.length === tables.length && policies.length ? "none" : "critical",
        responsibleAgent: "database_intelligence",
      }),
    );

    const permissions = r.runtime?.permissions ?? [];
    const overPowered = permissions.filter(
      (p) => (p as { actions?: string[] }).actions?.includes("delete") && /cliente|aluno|paciente|tutor/i.test(p.role),
    );
    tests.push(
      test({
        id: `sec-perms-${r.client.id}`,
        scenario: `Matriz de permissões por perfil — ${r.client.label}`,
        inputPrompt: r.client.prompt,
        expectedBehavior: "Perfis de cliente final não recebem permissões destrutivas",
        actualBehavior: overPowered.length ? `${overPowered.length} perfis com delete indevido` : "nenhum excesso detectado",
        evidence: permissions.slice(0, 6).map((p) => `${p.role}: ${(p as { actions?: string[] }).actions?.join("/") ?? "-"}`),
        status: overPowered.length ? "failed" : "passed",
        severity: overPowered.length ? "high" : "none",
        responsibleAgent: "business_runtime",
      }),
    );
  }
  return tests;
}

export function performanceTests(runs: PipelineRun[]): AuditTest[] {
  const tests: AuditTest[] = [];
  for (const r of runs) {
    const indexes = r.schema?.indexes ?? [];
    const tables = r.schema?.tables ?? [];
    const ratio = tables.length ? indexes.length / tables.length : 0;
    tests.push(
      test({
        id: `perf-index-${r.client.id}`,
        scenario: `Escalabilidade do schema — ${r.client.label}`,
        inputPrompt: r.client.prompt,
        expectedBehavior: "Ao menos 1 índice por tabela (tenant/relacionamento/estado)",
        actualBehavior: `${indexes.length} índices para ${tables.length} tabelas`,
        evidence: indexes.slice(0, 6).map((i) => (i as { name?: string }).name ?? JSON.stringify(i).slice(0, 60)),
        status: ratio >= 1 ? "passed" : ratio >= 0.5 ? "warning" : "failed",
        severity: ratio >= 1 ? "none" : ratio >= 0.5 ? "medium" : "high",
        responsibleAgent: "database_intelligence",
      }),
    );

    tests.push(
      test({
        id: `perf-pipeline-${r.client.id}`,
        scenario: `Tempo de geração do SaaS — ${r.client.label}`,
        inputPrompt: r.client.prompt,
        expectedBehavior: "Pipeline determinístico executa em menos de 2s por projeto",
        actualBehavior: `${r.durationMs}ms`,
        evidence: [`entidades: ${r.product.entities.length}`, `tabelas: ${r.product.tables.length}`],
        status: r.durationMs < 2000 ? "passed" : "warning",
        severity: r.durationMs < 2000 ? "none" : "low",
        responsibleAgent: "universal_saas_auditor",
      }),
    );
  }
  return tests;
}

/* ------------------------------------------------------------------ *
 * Score + manifesto
 * ------------------------------------------------------------------ */

function scoreOf(tests: AuditTest[]): number {
  if (!tests.length) return 0;
  const total = tests.reduce(
    (acc, t) => acc + (t.status === "passed" ? 1 : t.status === "warning" ? 0.6 : 0),
    0,
  );
  return clamp10(total / tests.length);
}

export function runUniversalSaasAudit(
  clients: AuditClient[] = AUDIT_CLIENTS,
): UniversalSaasAuditManifest {
  const runs = clients.map(runClientPipeline);

  const personalization = personalizationTests(runs);
  const template = templateSimilarityTests(runs);
  const pages = pageStructureTests(runs);
  const ux = uxTests(runs);
  const business = businessTests(runs);
  const security = securityTests(runs);
  const performance = performanceTests(runs);

  const finalScore: AuditScore = {
    product: scoreOf([...business, ...ux]),
    personalization: scoreOf(personalization),
    originality: scoreOf(template),
    ux: scoreOf([...pages, ...ux]),
    database: scoreOf(performance.filter((t) => t.id.startsWith("perf-index"))),
    security: scoreOf(security),
    performance: scoreOf(performance),
    userExperience: scoreOf(ux),
    overall: 0,
  };
  finalScore.overall = clamp10(
    (finalScore.product +
      finalScore.personalization +
      finalScore.originality +
      finalScore.ux +
      finalScore.database +
      finalScore.security +
      finalScore.performance +
      finalScore.userExperience) /
      80,
  );

  const manifest: UniversalSaasAuditManifest = {
    generatedAt: new Date().toISOString(),
    testedIndustries: Array.from(new Set(clients.map((c) => c.industry))),
    generatedProducts: runs.map((r) => r.product),
    personalizationTests: personalization,
    templateSimilarityTests: template,
    pageStructureTests: pages,
    uxTests: ux,
    businessTests: business,
    securityTests: security,
    performanceTests: performance,
    finalScore,
    approved: false,
    blockers: [],
  };
  manifest.blockers = auditBlockers(manifest);
  manifest.approved = manifest.blockers.length === 0 && finalScore.overall >= 7;
  return manifest;
}

/* ------------------------------------------------------------------ *
 * Relatório final
 * ------------------------------------------------------------------ */

export function renderUniversalSaasQualityReport(m: UniversalSaasAuditManifest): string {
  const s = m.finalScore;
  const lines: string[] = [];
  lines.push("UNIVERSAL SAAS QUALITY REPORT");
  lines.push(`Gerado em: ${m.generatedAt}`);
  lines.push(`Nichos testados (${m.testedIndustries.length}): ${m.testedIndustries.join(", ")}`);
  lines.push(`Produtos gerados: ${m.generatedProducts.length}`);
  lines.push("");
  lines.push("NOTAS (0-10)");
  lines.push(`  Produto: ${s.product}`);
  lines.push(`  Personalização: ${s.personalization}`);
  lines.push(`  Originalidade: ${s.originality}`);
  lines.push(`  UX/UI: ${s.ux}`);
  lines.push(`  Banco: ${s.database}`);
  lines.push(`  Segurança: ${s.security}`);
  lines.push(`  Performance: ${s.performance}`);
  lines.push(`  Experiência do usuário: ${s.userExperience}`);
  lines.push(`  GERAL: ${s.overall}`);
  lines.push("");
  const failures = [...m.blockers, ...allFailures(m).filter((t) => !m.blockers.includes(t))];
  lines.push(`PROBLEMAS ENCONTRADOS (${failures.length})`);
  for (const f of failures.slice(0, 40)) {
    lines.push(`  [${f.severity.toUpperCase()}] ${f.id} — ${f.scenario}`);
    lines.push(`     esperado: ${f.expectedBehavior}`);
    lines.push(`     obtido:   ${f.actualBehavior}`);
    lines.push(`     agente:   ${f.responsibleAgent}`);
  }
  if (!failures.length) lines.push("  Nenhum problema bloqueante.");
  lines.push("");
  lines.push(`RESULTADO: ${m.approved ? "APROVADO" : "REPROVADO"}`);
  return lines.join("\n");
}

function allFailures(m: UniversalSaasAuditManifest): AuditTest[] {
  return [
    ...m.personalizationTests,
    ...m.templateSimilarityTests,
    ...m.pageStructureTests,
    ...m.uxTests,
    ...m.businessTests,
    ...m.securityTests,
    ...m.performanceTests,
  ].filter((t) => t.status === "failed" || t.status === "warning");
}

export const UniversalSaasAuditor = {
  AUDIT_CLIENTS,
  runClientPipeline,
  runUniversalSaasAudit,
  renderUniversalSaasQualityReport,
};
