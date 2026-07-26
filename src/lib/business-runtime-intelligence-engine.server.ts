/**
 * BUSINESS RUNTIME INTELLIGENCE ENGINE
 *
 * Transforma decisões de PRODUTO em lógica OPERACIONAL real:
 *
 *   Documento Mestre → Product Reasoning → SaaS Blueprint
 *                    → **Business Runtime** → Database → Backend → Frontend → UI → QA
 *
 * "Esse SaaS precisa de um módulo financeiro"  →
 * "Esse SaaS possui entidades financeiras, regras, estados, permissões e
 *  workflows necessários para operar."
 *
 * Regra dura: nada entra no manifesto sem `why` + `evidence` apontando para
 * o Documento Mestre ou para o SaaS Blueprint Manifest.
 */
import {
  extractMasterDocument,
  getAudience,
  getAutomations,
  getCustomModules,
  getGoal,
  getIntegrations,
  getModules,
  getNiche,
  getProblem,
  getRoles,
  type Md,
} from "./master-document-accessors";
import type { ProductBlueprintManifest } from "./product-blueprint.manifest";
import {
  hasJustification,
  runtimeSlug,
  type BusinessAction,
  type BusinessAutomation,
  type BusinessEntity,
  type BusinessField,
  type BusinessPermission,
  type BusinessRelationship,
  type BusinessRuleDefinition,
  type BusinessRuntimeAudit,
  type BusinessRuntimeManifest,
  type BusinessStateTransition,
  type BusinessValidationRule,
  type BusinessWorkflow,
  type RuntimeReasoningEntry,
} from "./business-runtime.manifest";

const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const nameOf = (v: unknown): string =>
  typeof v === "string"
    ? v.trim()
    : s((v as { name?: string })?.name) || s((v as { role?: string })?.role);

const norm = (v: string) =>
  v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/* ------------------------------------------------------------------ *
 * Classificação semântica de módulos → natureza operacional.
 * Não é template: apenas interpreta o vocabulário escolhido pelo usuário.
 * ------------------------------------------------------------------ */

type Nature = "transactional" | "scheduling" | "catalog" | "inventory" | "people" | "content" | "generic";

const NATURE_HINTS: Array<{ nature: Nature; re: RegExp }> = [
  { nature: "transactional", re: /(financ|pagament|cobran|venda|pedido|fatur|caixa|receit|despes|assinatur|checkout|orcament|contrato)/ },
  { nature: "scheduling", re: /(agend|reserv|horari|consult|sessao|atendiment|calendar|escala|turno)/ },
  { nature: "inventory", re: /(estoq|invent|almox|insumo|suprim)/ },
  { nature: "catalog", re: /(produt|servico|cardapio|catalog|plano|item|menu)/ },
  { nature: "people", re: /(client|pacient|alun|lead|usuari|funcion|equipe|colaborad|fornecedor|membro|crm)/ },
  { nature: "content", re: /(conteud|aula|curso|post|document|arquiv|relatori|midia)/ },
];

function natureOf(label: string): Nature {
  const n = norm(label);
  for (const h of NATURE_HINTS) if (h.re.test(n)) return h.nature;
  return "generic";
}

/** Ciclo de vida derivado da natureza operacional da entidade. */
function lifecycleFor(nature: Nature): string[] {
  switch (nature) {
    case "transactional":
      return ["novo", "em_analise", "confirmado", "concluido", "cancelado"];
    case "scheduling":
      return ["solicitado", "confirmado", "em_andamento", "concluido", "cancelado"];
    case "inventory":
      return ["disponivel", "reservado", "em_falta", "descontinuado"];
    case "catalog":
      return ["rascunho", "ativo", "inativo"];
    case "people":
      return ["ativo", "inativo", "arquivado"];
    case "content":
      return ["rascunho", "publicado", "arquivado"];
    default:
      return ["ativo", "concluido", "cancelado"];
  }
}

const FINAL_STATES = new Set(["concluido", "cancelado", "arquivado", "descontinuado", "inativo"]);

/** Campos essenciais por natureza — todos justificados pela operação. */
function fieldsFor(nature: Nature, label: string, evidence: string[], actorEntity: string | null): BusinessField[] {
  const base: BusinessField[] = [
    {
      name: "titulo",
      label: "Identificação",
      type: "text",
      required: true,
      why: `Todo registro de ${label} precisa ser reconhecível pelo operador.`,
      evidence,
    },
  ];
  const add = (f: Omit<BusinessField, "evidence">) => base.push({ ...f, evidence });

  if (nature === "transactional") {
    add({ name: "valor", label: "Valor", type: "money", required: true, why: `${label} movimenta dinheiro e precisa de valor auditável.` });
    add({ name: "vencimento", label: "Vencimento", type: "date", required: false, why: `Controle de prazo é o que torna ${label} operacional.` });
  }
  if (nature === "scheduling") {
    add({ name: "inicio", label: "Início", type: "datetime", required: true, why: `${label} ocupa um horário — sem início não há agenda.` });
    add({ name: "fim", label: "Fim", type: "datetime", required: true, why: `Sem término não é possível detectar conflito de horário.` });
  }
  if (nature === "inventory") {
    add({ name: "quantidade", label: "Quantidade", type: "number", required: true, why: `${label} controla saldo físico.` });
    add({ name: "minimo", label: "Mínimo", type: "number", required: false, why: "Nível mínimo dispara reposição automática." });
  }
  if (nature === "catalog") {
    add({ name: "preco", label: "Preço", type: "money", required: true, why: `${label} é oferecido ao cliente e precisa de preço.` });
  }
  if (nature === "people") {
    add({ name: "contato", label: "Contato", type: "text", required: true, why: `Sem canal de contato não é possível operar ${label}.` });
  }
  if (nature === "content") {
    add({ name: "conteudo", label: "Conteúdo", type: "long_text", required: true, why: `${label} existe para armazenar conteúdo real.` });
  }
  if (actorEntity && nature !== "people") {
    add({
      name: `${actorEntity}_id`,
      label: "Responsável/Cliente",
      type: "reference",
      required: false,
      why: `${label} só faz sentido vinculado a quem é atendido.`,
      references: actorEntity,
    } as Omit<BusinessField, "evidence">);
  }
  base.push({
    name: "status",
    label: "Status",
    type: "enum",
    required: true,
    why: `Estado operacional de ${label} é decidido pelo Business Runtime.`,
    evidence,
  });
  return base;
}

/* ------------------------------------------------------------------ *
 * Permissões
 * ------------------------------------------------------------------ */

type RoleKind = "admin" | "staff" | "customer";

function roleKind(role: string): RoleKind {
  const n = norm(role);
  if (/(admin|owner|dono|gestor|gerent|diretor|propriet)/.test(n)) return "admin";
  if (/(client|pacient|alun|consumid|comprad|convidad|usuario final)/.test(n)) return "customer";
  return "staff";
}

const ACTIONS_BY_KIND: Record<RoleKind, BusinessAction[]> = {
  admin: ["create", "read", "update", "delete", "approve", "export"],
  staff: ["create", "read", "update"],
  customer: ["read"],
};

/* ------------------------------------------------------------------ *
 * Engine
 * ------------------------------------------------------------------ */

export function buildBusinessRuntimeManifest(
  specOrMd: unknown,
  blueprint?: ProductBlueprintManifest | null,
): BusinessRuntimeManifest | null {
  const md: Md | null =
    (specOrMd as Md | null)?.identity && (specOrMd as Md).features
      ? (specOrMd as Md)
      : extractMasterDocument(specOrMd);
  if (!md) return null;

  const history: RuntimeReasoningEntry[] = [];
  const log = (stage: string, decision: string, why: string, evidence: string[]) =>
    history.push({ stage, decision, why, evidence });

  const goal = getGoal(md);
  const problem = getProblem(md);
  const audience = getAudience(md);
  const niche = getNiche(md);
  const roles = getRoles(md).map(nameOf).filter(Boolean);
  const automationsMd = getAutomations(md).map(s).filter(Boolean);
  const integrations = getIntegrations(md).map(s).filter(Boolean);

  // Módulos validados pelo Blueprint têm prioridade; MD é fallback legado.
  const modules: Array<{ label: string; evidence: string[]; users: string[]; pain: string }> =
    blueprint?.essentialModules?.length
      ? blueprint.essentialModules.map((m) => ({
          label: m.decision,
          evidence: m.evidence,
          users: m.users,
          pain: m.pain,
        }))
      : getModules(md)
          .map(s)
          .filter(Boolean)
          .map((label) => ({
            label,
            evidence: [`features.modules: ${label}`],
            users: roles,
            pain: problem || goal,
          }));

  /* 1. Entidades ---------------------------------------------------- */
  const entities: BusinessEntity[] = [];
  const seen = new Set<string>();

  // Entidade-ator: só existe se um perfil real do MD a exige.
  const actorRole = roles.find((r) => roleKind(r) === "customer");
  let actorEntity: string | null = null;
  if (actorRole) {
    const key = runtimeSlug(actorRole);
    actorEntity = key;
    seen.add(key);
    entities.push({
      key,
      label: actorRole,
      purpose: `Registrar e operar os dados de ${actorRole}, público atendido pelo sistema.`,
      module: "identidade",
      fields: fieldsFor("people", actorRole, [`users.profiles: ${actorRole}`], null),
      lifecycle: lifecycleFor("people"),
      actors: roles.filter((r) => roleKind(r) !== "customer"),
      why: `${actorRole} é perfil declarado no briefing e precisa existir como registro operável.`,
      evidence: [`users.profiles: ${actorRole}`, ...(audience ? [`Público-alvo: ${audience}`] : [])],
    });
  }

  for (const m of modules) {
    const key = runtimeSlug(m.label);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const nature = natureOf(m.label);
    const operators = (m.users.length ? m.users : roles).filter((r) => roleKind(r) !== "customer");
    entities.push({
      key,
      label: m.label,
      purpose: m.pain
        ? `Operar ${m.label} para resolver: ${m.pain}.`
        : `Operar ${m.label} em função do objetivo: ${goal || problem}.`,
      module: key,
      fields: fieldsFor(nature, m.label, m.evidence, actorEntity),
      lifecycle: lifecycleFor(nature),
      actors: operators.length ? operators : roles,
      why: `Módulo ${m.label} validado no SaaS Blueprint exige registros próprios para funcionar.`,
      evidence: m.evidence,
    });
  }
  for (const e of entities) log("entity", e.label, e.why, e.evidence);

  /* 2. Relacionamentos ---------------------------------------------- */
  const relationships: BusinessRelationship[] = [];
  if (actorEntity) {
    for (const e of entities) {
      if (e.key === actorEntity) continue;
      if (!e.fields.some((f) => f.references === actorEntity)) continue;
      relationships.push({
        from: actorEntity,
        to: e.key,
        type: "one_to_many",
        why: `Cada ${actorEntity} gera múltiplos registros de ${e.label}.`,
        evidence: e.evidence,
      });
    }
  }
  const transactional = entities.filter((e) => natureOf(e.label) === "transactional");
  const catalog = entities.filter((e) => ["catalog", "inventory"].includes(natureOf(e.label)));
  for (const t of transactional) {
    for (const c of catalog) {
      relationships.push({
        from: t.key,
        to: c.key,
        type: "many_to_many",
        why: `${t.label} consome itens de ${c.label} — a operação exige o vínculo.`,
        evidence: [...t.evidence, ...c.evidence],
      });
    }
  }
  for (const r of relationships) log("relationship", `${r.from}→${r.to}`, r.why, r.evidence);

  /* 3. Estados ------------------------------------------------------- */
  const admins = roles.filter((r) => roleKind(r) === "admin");
  const staff = roles.filter((r) => roleKind(r) !== "customer");
  const states: BusinessStateTransition[] = [];
  for (const e of entities) {
    const cycle = e.lifecycle;
    cycle.forEach((state, i) => {
      const final = FINAL_STATES.has(state) || i === cycle.length - 1;
      const next = final ? [] : cycle.slice(i + 1).filter((n) => n !== state);
      states.push({
        entity: e.key,
        state,
        entryCondition:
          i === 0
            ? `Registro de ${e.label} criado com os campos obrigatórios preenchidos.`
            : `Estado anterior (${cycle[i - 1]}) concluído sem pendências.`,
        exitCondition: final
          ? `Estado final: ${e.label} não sofre novas transições automáticas.`
          : `Operador autorizado confirma a etapa e o registro segue para ${next[0]}.`,
        requiredPermissions: (state === "cancelado" ? admins : staff).length
          ? state === "cancelado"
            ? admins
            : staff
          : roles,
        next,
        final,
        why: `Ciclo de vida de ${e.label} precisa de estados explícitos para ser auditável.`,
        evidence: e.evidence,
      });
    });
  }
  for (const st of states.filter((x) => !x.final)) log("state", `${st.entity}:${st.state}`, st.why, st.evidence);

  /* 4. Regras de negócio --------------------------------------------- */
  const businessRules: BusinessRuleDefinition[] = [];
  for (const t of transactional) {
    businessRules.push({
      rule: `Um registro de ${t.label} não pode ser concluído sem valor confirmado.`,
      reason: `${t.label} movimenta dinheiro; concluir sem confirmação gera prejuízo real.`,
      evidence: t.evidence,
      affectedEntities: [t.key],
    });
  }
  for (const e of entities.filter((x) => natureOf(x.label) === "scheduling")) {
    businessRules.push({
      rule: `Um horário de ${e.label} não pode ser reservado se já existir conflito no mesmo intervalo.`,
      reason: "Sobreposição de agenda quebra a operação e gera atendimento duplicado.",
      evidence: e.evidence,
      affectedEntities: [e.key],
    });
  }
  for (const e of entities.filter((x) => natureOf(x.label) === "inventory")) {
    businessRules.push({
      rule: `${e.label} não pode ficar com quantidade negativa.`,
      reason: "Saldo negativo indica venda sem lastro físico.",
      evidence: e.evidence,
      affectedEntities: [e.key],
    });
  }
  for (const a of automationsMd) {
    businessRules.push({
      rule: a,
      reason: "Regra/automação declarada explicitamente no briefing.",
      evidence: [`rules.automations: ${a}`],
      affectedEntities: entities
        .filter((e) => norm(a).includes(norm(e.label).slice(0, 5)))
        .map((e) => e.key)
        .slice(0, 3),
    });
  }
  if (roles.length > 1) {
    businessRules.push({
      rule: "Cada perfil só acessa os dados permitidos pela matriz de permissões.",
      reason: "Perfis distintos foram declarados; acesso indevido viola o isolamento por tenant.",
      evidence: roles.map((r) => `users.profiles: ${r}`),
      affectedEntities: entities.map((e) => e.key),
    });
  }
  for (const r of businessRules) log("business_rule", r.rule, r.reason, r.evidence);

  /* 5. Workflows e automações ---------------------------------------- */
  const workflows: BusinessWorkflow[] = [];
  for (const e of entities) {
    const cycle = e.lifecycle;
    workflows.push({
      entity: e.key,
      trigger: `${e.label} criado`,
      conditions: ["Campos obrigatórios preenchidos", "Ator autenticado com permissão de criação"],
      actions: [
        "validar_regras_de_negocio",
        `definir_status:${cycle[0]}`,
        "registrar_historico",
        "atualizar_kpis",
      ],
      result: `${e.label} disponível para operação no estado ${cycle[0]}.`,
      why: `Sem fluxo de criação, ${e.label} nasce inconsistente.`,
      evidence: e.evidence,
    });
    const finalState = cycle[cycle.length - 1];
    workflows.push({
      entity: e.key,
      trigger: `${e.label} atualizado para estado final`,
      conditions: [`Estado anterior válido na cadeia de ${e.label}`, "Permissão de atualização confirmada"],
      actions: ["validar_transicao", `definir_status:${finalState}`, "registrar_historico", "notificar_responsavel"],
      result: `${e.label} encerrado com trilha de auditoria completa.`,
      why: `Encerramento de ${e.label} precisa ser rastreável e notificado.`,
      evidence: e.evidence,
    });
  }
  for (const w of workflows) log("workflow", `${w.trigger}`, w.why, w.evidence);

  const automations: BusinessAutomation[] = automationsMd.map((a, i) => {
    const target = entities.find((e) => norm(a).includes(norm(e.label).slice(0, 5))) ?? entities[0];
    return {
      id: `automation_${i + 1}_${runtimeSlug(a).slice(0, 24) || "regra"}`,
      trigger: a,
      actions: ["avaliar_condicao", "executar_acao", "registrar_historico", "notificar_usuario"],
      entity: target?.key ?? "",
      why: "Automação pedida no briefing precisa de gatilho, execução e retorno visível.",
      evidence: [`rules.automations: ${a}`],
    };
  });
  for (const it of integrations) {
    automations.push({
      id: `integration_${runtimeSlug(it)}`,
      trigger: `Evento sincronizado com ${it}`,
      actions: ["validar_credenciais", "sincronizar_dados", "registrar_historico"],
      entity: entities[0]?.key ?? "",
      why: `Integração ${it} escolhida no briefing precisa de fluxo de sincronização real.`,
      evidence: [`integrations: ${it}`],
    });
  }
  for (const a of automations) log("automation", a.trigger, a.why, a.evidence);

  /* 6. Permissões ----------------------------------------------------- */
  const permissions: BusinessPermission[] = [];
  for (const role of roles) {
    const kind = roleKind(role);
    for (const e of entities) {
      const isOwnData = kind === "customer";
      permissions.push({
        role,
        entity: e.key,
        actions: ACTIONS_BY_KIND[kind],
        scope: isOwnData ? "own" : "tenant",
        why:
          kind === "admin"
            ? `${role} administra a operação e responde por ${e.label}.`
            : kind === "customer"
              ? `${role} acessa somente os próprios registros de ${e.label}.`
              : `${role} executa as operações permitidas em ${e.label}, sem acesso administrativo.`,
        evidence: [`users.profiles: ${role}`, ...e.evidence.slice(0, 2)],
      });
    }
  }
  for (const p of permissions.slice(0, 20)) log("permission", `${p.role}@${p.entity}`, p.why, p.evidence);

  /* 7. Validações ----------------------------------------------------- */
  const validationRules: BusinessValidationRule[] = [];
  for (const e of entities) {
    for (const f of e.fields.filter((x) => x.required)) {
      validationRules.push({
        entity: e.key,
        field: f.name,
        rule: `${f.label} é obrigatório em ${e.label}.`,
        why: f.why,
        evidence: f.evidence,
      });
    }
    validationRules.push({
      entity: e.key,
      field: "status",
      rule: `Status de ${e.label} deve pertencer a: ${e.lifecycle.join(", ")}.`,
      why: `Estados fora do ciclo tornam ${e.label} inauditável.`,
      evidence: e.evidence,
    });
  }

  const signature = `br:${runtimeSlug(niche || "saas")}:${entities.length}:${businessRules.length}:${states.length}:${permissions.length}`;

  return {
    entities,
    relationships,
    businessRules,
    states,
    workflows,
    automations,
    permissions,
    validationRules,
    reasoningHistory: history,
    source: "master_document+product_blueprint",
    signature,
    generatedAt: new Date().toISOString(),
  };
}

/* ------------------------------------------------------------------ *
 * Auditoria bloqueante
 * ------------------------------------------------------------------ */

export function auditBusinessRuntime(
  manifest: BusinessRuntimeManifest | null,
  opts?: { databaseTables?: string[] },
): BusinessRuntimeAudit {
  const errors: string[] = [];
  const warnings: string[] = [];
  const checks: Record<string, boolean> = {};

  if (!manifest) {
    return {
      ok: true,
      errors: [],
      warnings: ["business_runtime: sem Documento Mestre (modo legado)"],
      checks: { legacy: true },
    };
  }

  const keys = new Set(manifest.entities.map((e) => e.key));

  // ❌ entidade sem propósito / justificativa / campos / atores
  const badEntities = manifest.entities.filter(
    (e) => !e.purpose.trim() || !hasJustification(e) || e.fields.length === 0 || e.actors.length === 0,
  );
  checks.entities_purposeful = badEntities.length === 0 && manifest.entities.length > 0;
  if (!manifest.entities.length) errors.push("business_runtime: nenhuma entidade de negócio derivada do Blueprint");
  for (const e of badEntities) errors.push(`entidade_sem_proposito: ${e.key}`);

  // campos referenciando entidade inexistente
  const badRefs = manifest.entities.flatMap((e) =>
    e.fields.filter((f) => f.type === "reference" && f.references && !keys.has(f.references)).map((f) => `${e.key}.${f.name}→${f.references}`),
  );
  checks.references_resolvable = badRefs.length === 0;
  for (const r of badRefs) errors.push(`referencia_inexistente: ${r}`);

  // relacionamentos válidos
  const badRel = manifest.relationships.filter((r) => !keys.has(r.from) || !keys.has(r.to) || !hasJustification(r));
  checks.relationships_valid = badRel.length === 0;
  for (const r of badRel) errors.push(`relacionamento_invalido: ${r.from}→${r.to}`);

  // ❌ regra sem evidence
  const badRules = manifest.businessRules.filter(
    (r) => !r.rule.trim() || !r.reason.trim() || !r.evidence.length,
  );
  checks.rules_evidenced = badRules.length === 0;
  for (const r of badRules) errors.push(`regra_sem_evidencia: ${r.rule || "(vazia)"}`);
  const orphanRules = manifest.businessRules.filter((r) => r.affectedEntities.some((e) => !keys.has(e)));
  for (const r of orphanRules) errors.push(`regra_com_entidade_inexistente: ${r.rule}`);
  checks.rules_target_real_entities = orphanRules.length === 0;

  // ❌ estado sem transição válida
  const stateIndex = new Map<string, Set<string>>();
  for (const st of manifest.states) {
    if (!stateIndex.has(st.entity)) stateIndex.set(st.entity, new Set());
    stateIndex.get(st.entity)!.add(st.state);
  }
  const badStates: string[] = [];
  for (const st of manifest.states) {
    if (!keys.has(st.entity)) badStates.push(`${st.entity}:${st.state} (entidade inexistente)`);
    else if (!st.final && st.next.length === 0) badStates.push(`${st.entity}:${st.state} (sem transição de saída)`);
    else if (st.next.some((n) => !stateIndex.get(st.entity)?.has(n))) badStates.push(`${st.entity}:${st.state} (transição para estado inexistente)`);
    else if (!st.entryCondition.trim() || !st.exitCondition.trim()) badStates.push(`${st.entity}:${st.state} (condição ausente)`);
  }
  const entitiesWithoutStates = manifest.entities.filter((e) => !stateIndex.has(e.key));
  for (const e of entitiesWithoutStates) badStates.push(`${e.key} (ciclo de vida ausente)`);
  checks.states_complete = badStates.length === 0;
  for (const b of badStates) errors.push(`estado_invalido: ${b}`);

  // ❌ workflow impossível
  const badWorkflows = manifest.workflows.filter(
    (w) => !keys.has(w.entity) || !w.trigger.trim() || w.actions.length === 0 || !w.result.trim() || !hasJustification(w),
  );
  const statusActionsInvalid = manifest.workflows.filter((w) =>
    w.actions
      .filter((a) => a.startsWith("definir_status:"))
      .some((a) => !stateIndex.get(w.entity)?.has(a.split(":")[1])),
  );
  checks.workflows_executable = badWorkflows.length === 0 && statusActionsInvalid.length === 0;
  for (const w of badWorkflows) errors.push(`workflow_impossivel: ${w.trigger}`);
  for (const w of statusActionsInvalid) errors.push(`workflow_estado_inexistente: ${w.trigger}`);

  const badAutomations = manifest.automations.filter(
    (a) => !a.trigger.trim() || a.actions.length === 0 || !hasJustification(a) || (a.entity && !keys.has(a.entity)),
  );
  checks.automations_valid = badAutomations.length === 0;
  for (const a of badAutomations) errors.push(`automacao_invalida: ${a.id}`);

  // ❌ permissão conflitante
  const permMap = new Map<string, BusinessPermission>();
  const conflicts: string[] = [];
  for (const p of manifest.permissions) {
    if (!keys.has(p.entity)) conflicts.push(`${p.role}@${p.entity} (entidade inexistente)`);
    if (!hasJustification(p)) conflicts.push(`${p.role}@${p.entity} (sem justificativa)`);
    if (!p.actions.length) conflicts.push(`${p.role}@${p.entity} (sem ações)`);
    const k = `${p.role}::${p.entity}`;
    const prev = permMap.get(k);
    if (prev && (prev.scope !== p.scope || prev.actions.join(",") !== p.actions.join(","))) {
      conflicts.push(`${p.role}@${p.entity} (definição duplicada divergente)`);
    }
    permMap.set(k, p);
  }
  const uncovered = manifest.entities.filter((e) => !manifest.permissions.some((p) => p.entity === e.key));
  for (const e of uncovered) conflicts.push(`${e.key} (nenhum perfil autorizado)`);
  checks.permissions_consistent = conflicts.length === 0;
  for (const c of conflicts) errors.push(`permissao_conflitante: ${c}`);

  // ❌ banco incapaz de suportar a lógica
  if (opts?.databaseTables?.length) {
    const tables = new Set(opts.databaseTables.map((t) => runtimeSlug(t)));
    const missing = manifest.entities.filter(
      (e) => ![...tables].some((t) => t === e.key || t.endsWith(`_${e.key}`) || t.includes(e.key)),
    );
    checks.database_supports_runtime = missing.length === 0;
    for (const m of missing) errors.push(`banco_incompativel: entidade ${m.key} sem tabela correspondente`);
  } else {
    checks.database_supports_runtime = true;
  }

  // validações
  const badValidations = manifest.validationRules.filter((v) => !keys.has(v.entity) || !hasJustification(v) || !v.rule.trim());
  checks.validations_valid = badValidations.length === 0;
  for (const v of badValidations) errors.push(`validacao_invalida: ${v.entity}.${v.field ?? "-"}`);

  checks.reasoning_traced = manifest.reasoningHistory.length > 0;
  if (!manifest.reasoningHistory.length) errors.push("business_runtime: reasoningHistory vazio");

  if (!manifest.automations.length) warnings.push("business_runtime: nenhuma automação declarada no briefing");
  if (manifest.relationships.length === 0) warnings.push("business_runtime: nenhum relacionamento entre entidades");

  return { ok: errors.length === 0, errors, warnings, checks };
}

/** Entidades do Runtime que o Database Manifest deve materializar. */
export function runtimeEntityKeys(manifest: BusinessRuntimeManifest | null): string[] {
  return manifest?.entities.map((e) => e.key) ?? [];
}
