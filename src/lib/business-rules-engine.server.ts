/**
 * NEXORA — BUSINESS RULES ENGINE (Etapa 5).
 *
 * Transforma cada módulo gerado pelo Feature Engine em um MANIFESTO DE
 * NEGÓCIO contendo: objetivo, estados, eventos, regras, validações,
 * dependências, automações, permissões, integrações e KPIs.
 *
 * Fontes ÚNICAS (sem prompt bruto, sem templates fixos):
 *   • MasterDocument
 *   • ProjectArchitecture
 *   • FeatureEngineOutput (módulos + camadas)
 *
 * Executa APÓS o Feature Engine e ANTES das auditorias finais.
 */
import type { MasterDocument } from "./master-document.server";
import type { ProjectArchitecture } from "./project-architect-brain.server";
import type { FeatureEngineOutput, FeatureModule } from "./feature-engine.server";
import {
  getIntegrations,
  getAutomations,
  getAiFeatures,
  getRoles,
} from "./master-document-accessors";

// ─────────────────────────────────────────────────────────────────────────
// Tipos públicos
// ─────────────────────────────────────────────────────────────────────────
export type BusinessManifest = {
  moduleId: string;
  moduleName: string;
  objective: string;
  states: string[];              // máquina de estados quando aplicável
  transitions: Array<{ from: string; to: string; on: string }>;
  events: string[];
  rules: string[];               // regras de negócio (nicho + genéricas do módulo)
  validations: string[];
  dependencies: string[];        // outros módulos dos quais depende
  automations: string[];
  permissions: Record<string, Array<"read" | "create" | "update" | "delete" | "approve">>;
  integrations: string[];
  kpis: string[];
  origin: "master_document";
};

export type BusinessRulesOutput = {
  manifests: BusinessManifest[];
  coverage: {
    total: number;
    withStates: number;
    withEvents: number;
    withValidations: number;
    withAutomations: number;
    withDependencies: number;
  };
  signature: string;
};

export type BusinessRulesAudit = {
  ok: boolean;
  errors: string[];
  warnings: string[];
};

// ─────────────────────────────────────────────────────────────────────────
// Biblioteca de conhecimento por NICHO (comportamento de negócio apenas —
// nunca layouts, nunca componentes). Regras derivadas por match textual do
// nome do módulo. Extensível.
// ─────────────────────────────────────────────────────────────────────────
type NichePack = {
  match: RegExp;
  moduleRules: Array<{
    when: RegExp;                // casa com o nome do módulo
    states?: string[];
    transitions?: Array<{ from: string; to: string; on: string }>;
    rules?: string[];
    events?: string[];
    validations?: string[];
    automations?: string[];
  }>;
};

const NICHE_LIBRARY: Record<string, NichePack> = {
  academia: {
    match: /(academia|fitness|gym|treino)/i,
    moduleRules: [
      {
        when: /(aluno|matr[ií]cula|estudante|membro)/i,
        states: ["prospect", "matriculado", "ativo", "inadimplente", "bloqueado", "cancelado"],
        transitions: [
          { from: "prospect", to: "matriculado", on: "matricula_confirmada" },
          { from: "matriculado", to: "ativo", on: "pagamento_confirmado" },
          { from: "ativo", to: "inadimplente", on: "pagamento_vencido" },
          { from: "inadimplente", to: "bloqueado", on: "atraso_maior_que_limite" },
          { from: "inadimplente", to: "ativo", on: "pagamento_regularizado" },
          { from: "ativo", to: "cancelado", on: "cancelamento_solicitado" },
        ],
        rules: [
          "Bloquear acesso quando o plano estiver vencido.",
          "Impedir check-in duplicado no mesmo dia.",
          "Limitar frequência diária conforme o plano.",
          "Calcular data de vencimento a partir da matrícula.",
          "Renovar plano automaticamente quando marcado como recorrente.",
        ],
        events: ["aluno_cadastrado", "plano_renovado", "checkin_realizado", "aluno_bloqueado"],
        validations: ["CPF válido", "e-mail único", "plano existente", "data de nascimento coerente"],
        automations: ["notificar vencimento", "gerar cobrança recorrente", "bloquear catraca ao vencer"],
      },
      {
        when: /(plano|assinatura|mensalidade)/i,
        states: ["ativo", "vencido", "renovado", "cancelado"],
        rules: ["Não permitir plano com preço zero.", "Preservar histórico ao alterar valores."],
      },
    ],
  },
  clinica: {
    match: /(cl[ií]nica|consult[óo]rio|sa[úu]de|medic|odonto)/i,
    moduleRules: [
      {
        when: /(consulta|agendamento|agenda)/i,
        states: ["solicitada", "confirmada", "em_andamento", "concluida", "cancelada", "faltou"],
        transitions: [
          { from: "solicitada", to: "confirmada", on: "confirmacao" },
          { from: "confirmada", to: "em_andamento", on: "checkin" },
          { from: "em_andamento", to: "concluida", on: "encerramento" },
          { from: "confirmada", to: "cancelada", on: "cancelamento" },
        ],
        rules: [
          "Não permitir consulta sem paciente vinculado.",
          "Validar conflito de horário do profissional.",
          "Exigir prontuário para concluir a consulta.",
        ],
        events: ["consulta_agendada", "consulta_confirmada", "consulta_concluida"],
        validations: ["horário disponível", "profissional ativo", "paciente cadastrado"],
        automations: ["lembrete 24h antes", "atualizar agenda ao cancelar"],
      },
      { when: /(paciente|prontu[áa]rio)/i, rules: ["Prontuário é imutável após assinatura eletrônica."] },
    ],
  },
  restaurante: {
    match: /(restaurante|delivery|food|cardapio|bar)/i,
    moduleRules: [
      {
        when: /(pedido|comanda|order)/i,
        states: ["criado", "pago", "preparando", "pronto", "entregue", "finalizado", "cancelado"],
        transitions: [
          { from: "criado", to: "pago", on: "pagamento" },
          { from: "pago", to: "preparando", on: "aceite_cozinha" },
          { from: "preparando", to: "pronto", on: "finalizado_cozinha" },
          { from: "pronto", to: "entregue", on: "entrega" },
          { from: "entregue", to: "finalizado", on: "confirmacao" },
        ],
        rules: [
          "Pedido não pode ser entregue antes de estar pronto.",
          "Mesa não pode ser encerrada com itens pendentes.",
          "Atualizar estoque a cada item vendido.",
        ],
        events: ["pedido_criado", "pedido_pago", "pedido_entregue"],
        automations: ["disparar impressão na cozinha", "notificar cliente quando pronto"],
      },
    ],
  },
  petshop: {
    match: /(pet|petshop|banho|tosa|veterin)/i,
    moduleRules: [
      {
        when: /(banho|tosa|servi[çc]o)/i,
        states: ["agendado", "checkin", "em_andamento", "concluido", "entregue"],
        rules: [
          "Banho não pode iniciar antes do check-in.",
          "Animal deve possuir cadastro completo.",
        ],
        events: ["checkin_realizado", "servico_concluido"],
        automations: ["notificar tutor ao concluir"],
      },
    ],
  },
  mercado: {
    match: /(mercado|supermercado|varejo|loja|estoque)/i,
    moduleRules: [
      {
        when: /(produto|estoque|invent[áa]rio)/i,
        rules: [
          "Não vender produto sem estoque.",
          "Atualizar estoque automaticamente após venda.",
          "Registrar histórico de movimentação (entrada/saída).",
        ],
        events: ["produto_vendido", "estoque_ajustado"],
        automations: ["alerta de estoque baixo", "reposição sugerida"],
      },
    ],
  },
  imobiliaria: {
    match: /(imobili[áa]ria|im[óo]vel|aluguel|loca[çc][ãa]o)/i,
    moduleRules: [
      {
        when: /(im[óo]vel|contrato|loca[çc][ãa]o)/i,
        states: ["disponivel", "reservado", "alugado", "manutencao", "inativo"],
        rules: [
          "Imóvel alugado não pode ser reservado.",
          "Contrato exige vistoria de entrada.",
        ],
      },
    ],
  },
  escola: {
    match: /(escola|educa[çc][ãa]o|curso|ensino)/i,
    moduleRules: [
      {
        when: /(matr[ií]cula|aluno)/i,
        states: ["inscrito", "matriculado", "ativo", "trancado", "concluido"],
        rules: [
          "Aluno trancado não conta na frequência.",
          "Somente concluir turma quando 100% das aulas registradas.",
        ],
      },
    ],
  },
  advocacia: {
    match: /(advocacia|jur[íi]dico|escrit[óo]rio de advogados|processos?)/i,
    moduleRules: [
      {
        when: /(processo|caso)/i,
        states: ["captado", "peticao_inicial", "em_andamento", "sentenciado", "encerrado"],
        rules: [
          "Movimentação exige prazo cadastrado.",
          "Encerramento requer honorários quitados.",
        ],
      },
    ],
  },
};

function findNichePack(niche: string | null | undefined): NichePack | null {
  if (!niche) return null;
  for (const key of Object.keys(NICHE_LIBRARY)) {
    if (NICHE_LIBRARY[key].match.test(niche)) return NICHE_LIBRARY[key];
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────────────
// Detecção genérica (usada quando o nicho não tem pack específico ou
// quando o módulo não casa com regra específica do pack).
// ─────────────────────────────────────────────────────────────────────────
function hasField(mod: FeatureModule, ...needles: string[]): boolean {
  const cols = mod.database.tables.flatMap((t) => t.columns.map((c) => c.name.toLowerCase()));
  return needles.some((n) => cols.some((c) => c.includes(n)));
}

function genericStates(mod: FeatureModule): string[] {
  const name = mod.name.toLowerCase();
  if (/(pedido|order|venda|cobran[çc]a|pagamento)/.test(name))
    return ["rascunho", "confirmado", "em_processamento", "concluido", "cancelado"];
  if (/(agendamento|reserva|consulta|sess[ãa]o)/.test(name))
    return ["solicitado", "confirmado", "em_andamento", "concluido", "cancelado"];
  if (/(tarefa|task|projeto|ticket|chamado)/.test(name))
    return ["aberto", "em_andamento", "aguardando", "concluido", "arquivado"];
  if (hasField(mod, "status", "state", "situacao")) return ["ativo", "inativo", "arquivado"];
  return [];
}

function genericEvents(mod: FeatureModule): string[] {
  const base = mod.id;
  return [`${base}_criado`, `${base}_atualizado`, `${base}_removido`];
}

function genericValidations(mod: FeatureModule): string[] {
  const v: string[] = [];
  if (hasField(mod, "email")) v.push("e-mail em formato válido");
  if (hasField(mod, "cpf")) v.push("CPF válido");
  if (hasField(mod, "cnpj")) v.push("CNPJ válido");
  if (hasField(mod, "telefone", "phone")) v.push("telefone com DDD");
  if (hasField(mod, "data", "date", "_at")) v.push("datas coerentes (início ≤ fim)");
  if (hasField(mod, "preco", "price", "valor", "amount")) v.push("valor numérico não-negativo");
  v.push("evitar duplicidade em campos únicos");
  v.push("respeitar permissões do papel autenticado");
  return v;
}

function genericAutomations(mod: FeatureModule, autos: string[]): string[] {
  const out: string[] = [];
  const n = mod.name.toLowerCase();
  if (/(pagamento|cobran|fatura|assinatura)/.test(n)) out.push("gerar cobrança recorrente", "notificar vencimento");
  if (/(agendamento|reserva|consulta)/.test(n)) out.push("lembrete antes do horário");
  if (/(pedido|order)/.test(n)) out.push("notificar cliente em cada transição");
  // reuso das automações declaradas no MD (quando relevantes ao módulo)
  for (const a of autos) {
    if (a && a.toLowerCase().split(/\s+/).some((w) => n.includes(w))) out.push(a);
  }
  return Array.from(new Set(out));
}

function deriveDependencies(mod: FeatureModule, arch: ProjectArchitecture): string[] {
  const deps = new Set<string>();
  const cols = mod.database.tables.flatMap((t) => t.columns);
  for (const c of cols) {
    if (c.ref) deps.add(c.ref);
    if (/user|owner/.test(c.name)) deps.add("auth.users");
  }
  const n = mod.name.toLowerCase();
  const pairs: Array<[RegExp, string]> = [
    [/pagamento|cobran|financ/i, "Clientes"],
    [/pedido|order/i, "Estoque"],
    [/estoque/i, "Produtos"],
    [/agenda|consulta|reserva/i, "Usuários"],
    [/matr[ií]cula|aluno/i, "Planos"],
  ];
  for (const [re, target] of pairs) {
    if (re.test(n) && arch.modules.some((m) => m.toLowerCase().includes(target.toLowerCase()))) {
      deps.add(target);
    }
  }
  return Array.from(deps);
}

function buildTransitionsFromStates(states: string[]): Array<{ from: string; to: string; on: string }> {
  if (states.length < 2) return [];
  const out: Array<{ from: string; to: string; on: string }> = [];
  for (let i = 0; i < states.length - 1; i++) {
    out.push({ from: states[i], to: states[i + 1], on: `avancar_para_${states[i + 1]}` });
  }
  return out;
}

// ─────────────────────────────────────────────────────────────────────────
// Núcleo — constrói manifestos
// ─────────────────────────────────────────────────────────────────────────
export function buildBusinessManifests(
  md: MasterDocument,
  arch: ProjectArchitecture,
  featureEngine: FeatureEngineOutput,
): BusinessRulesOutput {
  const niche = arch.niche || md.identity?.niche || null;
  const pack = findNichePack(niche);
  const mdAutos = getAutomations(md);
  const mdIntegrations = getIntegrations(md);
  const mdAi = getAiFeatures(md);
  const roles = getRoles(md).length ? getRoles(md) : arch.roles;

  const manifests: BusinessManifest[] = featureEngine.modules.map((mod) => {
    const nicheRule = pack?.moduleRules.find((r) => r.when.test(mod.name));
    const states = nicheRule?.states ?? genericStates(mod);
    const transitions = nicheRule?.transitions ?? buildTransitionsFromStates(states);
    const events = Array.from(new Set([...(nicheRule?.events ?? []), ...genericEvents(mod)]));
    const validations = Array.from(new Set([...(nicheRule?.validations ?? []), ...genericValidations(mod)]));
    const automations = Array.from(new Set([...(nicheRule?.automations ?? []), ...genericAutomations(mod, mdAutos)]));
    const rules = nicheRule?.rules ?? [];
    if (!rules.length) {
      // regras mínimas derivadas do próprio módulo (sem template genérico)
      rules.push(`Somente papéis autorizados podem operar ${mod.name}.`);
      if (states.length) rules.push(`Transições de estado em ${mod.name} devem respeitar a máquina definida.`);
      if (hasField(mod, "owner_id")) rules.push(`Cada registro de ${mod.name} pertence a um único dono (owner_id).`);
    }

    // Fonte única: permissões vêm do Role Module Authority (via Feature Engine).
    // Nunca criar permissão fantasma para papéis sem acesso ao módulo.
    const permissions: BusinessManifest["permissions"] = {};
    for (const [r, list] of Object.entries(mod.permissions)) {
      if (Array.isArray(list) && list.length) permissions[r] = list.slice();
    }

    const integrations = Array.from(
      new Set([...(mod.integrations ?? []), ...mdIntegrations.filter((i) =>
        (i || "").toLowerCase().split(/\s+/).some((w) => mod.name.toLowerCase().includes(w)),
      )]),
    );

    const objective = md.identity?.goal
      ? `${mod.name}: viabilizar "${md.identity.goal}" no domínio ${niche ?? "definido pelo cliente"}.`
      : `${mod.name}: cobrir o fluxo real de negócio no domínio ${niche ?? "definido pelo cliente"}.`;

    return {
      moduleId: mod.id,
      moduleName: mod.name,
      objective,
      states,
      transitions,
      events,
      rules,
      validations,
      dependencies: deriveDependencies(mod, arch),
      automations,
      permissions,
      integrations,
      kpis: mod.kpis,
      origin: "master_document",
    };
  });

  const coverage = {
    total: manifests.length,
    withStates: manifests.filter((m) => m.states.length > 0).length,
    withEvents: manifests.filter((m) => m.events.length > 0).length,
    withValidations: manifests.filter((m) => m.validations.length > 0).length,
    withAutomations: manifests.filter((m) => m.automations.length > 0).length,
    withDependencies: manifests.filter((m) => m.dependencies.length > 0).length,
  };

  const sig = manifests
    .map((m) => `${m.moduleId}:${m.states.length}:${m.rules.length}:${m.events.length}`)
    .join("|");
  const signature = `bre_${sig.length}_${Array.from(sig).reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7).toString(16)}`;

  // registra IA global do MD (para os agentes conhecerem o repertório)
  if (mdAi.length && manifests[0]) {
    manifests[0].automations = Array.from(new Set([...manifests[0].automations, ...mdAi.map((a) => `IA: ${a}`)]));
  }

  return { manifests, coverage, signature };
}

// ─────────────────────────────────────────────────────────────────────────
// Auditoria — bloqueia entrega se módulo estiver incompleto
// ─────────────────────────────────────────────────────────────────────────
export function auditBusinessRules(
  out: BusinessRulesOutput,
  featureEngine: FeatureEngineOutput,
): BusinessRulesAudit {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (out.manifests.length !== featureEngine.modules.length) {
    errors.push(
      `manifests=${out.manifests.length} != modules=${featureEngine.modules.length}: cobertura incompleta`,
    );
  }

  for (const m of out.manifests) {
    if (!m.rules.length) errors.push(`${m.moduleId}: sem regras de negócio`);
    if (!m.events.length) errors.push(`${m.moduleId}: sem eventos`);
    if (!m.validations.length) errors.push(`${m.moduleId}: sem validações`);
    if (!Object.keys(m.permissions).length) errors.push(`${m.moduleId}: sem permissões por papel`);
    // estados são condicionais — avisamos mas não bloqueamos quando não aplicável
    if (!m.states.length) warnings.push(`${m.moduleId}: sem máquina de estados (verificar se aplicável)`);
    if (!m.dependencies.length) warnings.push(`${m.moduleId}: sem dependências detectadas`);
    if (!m.automations.length) warnings.push(`${m.moduleId}: sem automações`);
  }

  return { ok: errors.length === 0, errors, warnings };
}
