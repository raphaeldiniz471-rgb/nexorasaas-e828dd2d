/**
 * NEXORA — REQUIREMENTS ANALYZER (determinístico, domínio-agnóstico).
 *
 * Constrói um RequirementsContract a partir de CONCEITOS citados/implicados no
 * prompt. Não há template por nicho: o mesmo algoritmo monta barbearia,
 * restaurante ou manutenção industrial. É o fallback quando o LLM não está
 * disponível e a base de validação semântica da saída do LLM.
 */
import {
  REQUIREMENTS_CONTRACT_VERSION,
  emptyScreenStates,
  requirementIdFactory,
  type ApiRequirement,
  type BusinessRuleRequirement,
  type Confidence,
  type EntityRequirement,
  type ExtractionType,
  type IntegrationRequirement,
  type NotificationRequirement,
  type PermissionRequirement,
  type RelationshipRequirement,
  type Requirement,
  type RequirementsContract,
  type RoleRequirement,
  type ScreenRequirement,
  type StateMachineRequirement,
  type WorkflowRequirement,
} from "./contract";
import { ACTOR_LEXICON, CONCEPTS, type Concept } from "./concept-lexicon";

export function normalizeText(s: string): string {
  return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** Trechos negados: "sem X", "não quero X", "não inclua X", "no X". */
export function extractNegations(prompt: string): string[] {
  const p = normalizeText(prompt);
  const out: string[] = [];
  const patterns = [
    /\bsem\s+([^.,;!?]{2,60})/g,
    /\bnao\s+(?:quero|queremos|precisa|precisamos|inclua|incluir|ter|tera|tem|havera|usar|use)\s+(?:de\s+)?([^.,;!?]{2,60})/g,
    /\bnothing\s+(?:about\s+)?([^.,;!?]{2,60})/g,
    /\bno\s+(?:online\s+)?(payments?|reports?|signup)\b/g,
  ];
  for (const re of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(p))) out.push(m[1]!.trim());
  }
  return out;
}

function evidenceFor(prompt: string, re: RegExp): string | null {
  const p = normalizeText(prompt);
  const m = p.match(re);
  if (!m || m.index == null) return null;
  const start = Math.max(0, m.index - 30);
  return prompt.slice(start, Math.min(prompt.length, m.index + m[0].length + 30)).trim();
}

type Detected = { concept: Concept; extraction: ExtractionType; evidence: string };

/** Conceitos explicitamente citados + implicados, respeitando negações. */
export function detectConcepts(prompt: string): Detected[] {
  const p = normalizeText(prompt);
  const negations = extractNegations(prompt);
  const negated = (c: Concept) => negations.some((n) => c.terms.test(normalizeText(n)));

  const found = new Map<string, Detected>();
  for (const c of CONCEPTS) {
    if (!c.terms.test(p)) continue;
    if (negated(c)) continue;
    found.set(c.canonical, { concept: c, extraction: "explicit", evidence: evidenceFor(prompt, c.terms) ?? prompt.slice(0, 120) });
  }
  // Inferências (1 nível): conceito citado implica conceitos de suporte.
  for (const d of [...found.values()]) {
    for (const implied of d.concept.implies ?? []) {
      if (found.has(implied)) continue;
      const c = CONCEPTS.find((x) => x.canonical === implied);
      if (!c || negated(c)) continue;
      found.set(implied, { concept: c, extraction: "inferred", evidence: d.evidence });
    }
  }
  // Junção OS × peças quando ambos existem.
  if (found.has("work_orders") && found.has("parts") && !found.has("work_order_parts")) {
    const c = CONCEPTS.find((x) => x.canonical === "work_order_parts")!;
    found.set("work_order_parts", { concept: c, extraction: "inferred", evidence: found.get("parts")!.evidence });
  }
  // Agenda real precisa de janela de disponibilidade e bloqueios.
  if (found.has("appointments")) {
    for (const support of ["business_hours", "time_blocks"]) {
      if (found.has(support)) continue;
      const c = CONCEPTS.find((x) => x.canonical === support)!;
      found.set(support, { concept: c, extraction: "assumed", evidence: found.get("appointments")!.evidence });
    }
    if (!found.has("professionals") && !found.has("technicians")) {
      const c = CONCEPTS.find((x) => x.canonical === "professionals")!;
      found.set("professionals", { concept: c, extraction: "inferred", evidence: found.get("appointments")!.evidence });
    }
  }
  return [...found.values()];
}

const CONF: Record<ExtractionType, Confidence> = { explicit: "HIGH", inferred: "MEDIUM", assumed: "LOW", unknown: "LOW" };

const titleize = (name: string) => name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

function productNameFrom(prompt: string): string {
  const quoted = prompt.match(/["“'']([^"”'']{2,40})["”'']/);
  if (quoted?.[1]) return quoted[1].trim();
  const named = prompt.match(/(?:chamado|chamada|nome(?:ado)?)[\s:]+["“']?([\p{L}0-9][\w -]{1,30})/iu);
  if (named?.[1]) return named[1].trim();
  const domain = prompt.match(
    /\b(barbearia|salao|salão|clinica|clínica|petshop|pet shop|oficina|academia|restaurante|escola|hotel|pousada|imobiliaria|imobiliária|loja|manutenc\p{L}*|consultoria)\b/iu,
  );
  return domain?.[1] ? `${titleize(domain[1])} App` : "Aplicativo";
}

function businessDomainFrom(prompt: string): string {
  const p = normalizeText(prompt);
  const m = p.match(/\b(?:para|de|da|do)\s+(?:uma?\s+)?((?:empresa de\s+)?[a-z]{4,}(?:\s+[a-z]{4,})?)/);
  return m?.[1]?.trim() || "negócio";
}

export function analyzePrompt(prompt: string, opts: { traceId: string; startedAt?: number } = { traceId: "req" }): RequirementsContract {
  const started = opts.startedAt ?? Date.now();
  const p = normalizeText(prompt);
  const nextId = requirementIdFactory();
  const requirements: Requirement[] = [];
  const addReq = (
    kind: Requirement["kind"],
    statement: string,
    confidence: Confidence,
    extraction: ExtractionType,
    evidence: string,
  ): string => {
    const id = nextId();
    requirements.push({ id, kind, statement, confidence, sourceTrace: { source: "user_prompt", evidence, extractionType: extraction } });
    return id;
  };

  const negations = extractNegations(prompt);
  const detected = detectConcepts(prompt);

  // ── PRODUTO ──────────────────────────────────────────────────────────────
  const productReq = addReq("product", `Produto solicitado: ${prompt.trim().slice(0, 200)}`, "HIGH", "explicit", prompt.slice(0, 160));

  // ── ENTIDADES ────────────────────────────────────────────────────────────
  const names = new Set(detected.map((d) => d.concept.canonical));
  const entities: EntityRequirement[] = detected.map((d) => {
    const reqId = addReq("entity", `O produto precisa gerenciar ${d.concept.canonical} (${d.concept.description}).`, CONF[d.extraction], d.extraction, d.evidence);
    const refs = (d.concept.refs ?? []).filter((r) => names.has(r.to));
    const fields = [
      ...d.concept.fields.map((f) => ({ name: f.name, type: f.type, required: Boolean(f.required), unique: Boolean(f.unique), justification: reqId })),
      ...refs.map((r) => ({ name: r.field, type: `ref:${r.to}`, required: Boolean(r.required), unique: false, justification: reqId })),
    ];
    return {
      name: d.concept.canonical,
      description: d.concept.description,
      fields,
      requiredFields: fields.filter((f) => f.required).map((f) => f.name),
      optionalFields: fields.filter((f) => !f.required).map((f) => f.name),
      uniqueFields: fields.filter((f) => f.unique).map((f) => f.name),
      relationships: refs.map((r) => r.to),
      constraints: refs.filter((r) => r.required).map((r) => `${r.field} obrigatório e existente em ${r.to}`),
      lifecycle: d.concept.lifecycle ?? [],
      confidence: CONF[d.extraction],
      requirementId: reqId,
      sourceTrace: { source: "user_prompt", evidence: d.evidence, extractionType: d.extraction },
    };
  });

  // Baseline mínimo somente quando nada foi identificado.
  if (!entities.length) {
    const reqId = addReq("entity", "Sem conceitos identificáveis: registro genérico operável.", "LOW", "assumed", prompt.slice(0, 120));
    entities.push({
      name: "records",
      description: "Registro operacional genérico",
      fields: [
        { name: "title", type: "text", required: true, unique: false, justification: reqId },
        { name: "description", type: "text", required: false, unique: false, justification: reqId },
        { name: "status", type: "text", required: false, unique: false, justification: reqId },
      ],
      requiredFields: ["title"],
      optionalFields: ["description", "status"],
      uniqueFields: [],
      relationships: [],
      constraints: [],
      lifecycle: [],
      confidence: "LOW",
      requirementId: reqId,
      sourceTrace: { source: "system_default", evidence: prompt.slice(0, 120), extractionType: "assumed" },
    });
  }

  // ── RELACIONAMENTOS ──────────────────────────────────────────────────────
  const relationships: RelationshipRequirement[] = [];
  for (const e of entities) {
    for (const f of e.fields.filter((x) => x.type.startsWith("ref:"))) {
      const to = f.type.slice(4);
      relationships.push({
        id: `REL-${relationships.length + 1}`,
        from: e.name,
        to,
        field: f.name,
        type: "many-to-one",
        required: f.required,
        requirementId: addReq("relationship", `${e.name}.${f.name} referencia ${to} (many-to-one).`, e.confidence, "inferred", e.sourceTrace.evidence),
      });
    }
  }

  // ── ATORES E ROLES ───────────────────────────────────────────────────────
  const detectedRoles = ACTOR_LEXICON.filter((a) => a.terms.test(p)).map((a) => a.role);
  const roleNames = [...new Set(detectedRoles.length ? detectedRoles : ["admin"])];
  if (!roleNames.includes("admin")) roleNames.unshift("admin");

  const actions = ["read", "create", "update", "delete"] as const;
  const permissions: PermissionRequirement[] = [];
  const permReq = addReq("permission", "Cada entidade exige permissões verificáveis por role.", "HIGH", "inferred", prompt.slice(0, 120));
  const roleOwnsEntity = (role: string, entity: string) => {
    if (role === "admin") return true;
    if (role === "customer") return ["appointments", "orders", "reviews", "tickets"].includes(entity);
    if (role === "technician") return ["work_orders", "work_order_parts", "parts", "equipment"].includes(entity);
    if (role === "professional") return ["appointments", "clients", "services"].includes(entity);
    if (role === "teacher") return ["classes", "grades", "attendance", "students"].includes(entity);
    return ["appointments", "orders", "clients", "tasks", "work_orders"].includes(entity);
  };
  for (const e of entities) {
    for (const action of actions) {
      const roles = roleNames.filter(
        (r) => roleOwnsEntity(r, e.name) && !(r !== "admin" && action === "delete"),
      );
      permissions.push({ permission: `${e.name}.${action}`, entity: e.name, action, roles, requirementId: permReq });
    }
  }

  const screensForRole = (role: string) => (role === "admin" ? ["dashboard", ...entities.map((e) => e.name)] : entities.filter((e) => roleOwnsEntity(role, e.name)).map((e) => e.name));
  const roles: RoleRequirement[] = roleNames.map((role) => ({
    role,
    description: ACTOR_LEXICON.find((a) => a.role === role)?.description ?? "Usuário do sistema",
    permissions: permissions.filter((x) => x.roles.includes(role)).map((x) => x.permission),
    accessibleScreens: screensForRole(role),
    allowedActions: role === "admin" ? ["manage_all"] : ["read_assigned", "update_assigned"],
    restrictions: role === "admin" ? [] : ["Somente registros atribuídos ou próprios"],
    confidence: detectedRoles.includes(role) ? "HIGH" : "MEDIUM",
    requirementId: addReq("user", `O sistema possui o ator ${role}.`, detectedRoles.includes(role) ? "HIGH" : "MEDIUM", detectedRoles.includes(role) ? "explicit" : "inferred", prompt.slice(0, 120)),
  }));

  // ── ESTADOS ──────────────────────────────────────────────────────────────
  const states: StateMachineRequirement[] = entities
    .filter((e) => e.lifecycle.length > 0)
    .map((e) => {
      const reqId = addReq("state", `${e.name} possui ciclo de vida: ${e.lifecycle.join(" → ")}.`, e.confidence, "inferred", e.sourceTrace.evidence);
      return {
        entity: e.name,
        field: "status",
        states: e.lifecycle,
        initial: e.lifecycle[0]!,
        transitions: e.lifecycle.slice(0, -1).map((from, i) => ({
          from,
          to: e.lifecycle[i + 1]!,
          allowedRoles: roleNames.filter((r) => roleOwnsEntity(r, e.name)),
        })),
        requirementId: reqId,
      };
    });

  // ── WORKFLOWS ────────────────────────────────────────────────────────────
  const workflows: WorkflowRequirement[] = [];
  for (const st of states) {
    const entity = entities.find((e) => e.name === st.entity)!;
    const actor = roleNames.find((r) => roleOwnsEntity(r, entity.name) && r !== "admin") ?? "admin";
    workflows.push({
      id: `WF-${workflows.length + 1}`,
      name: `Create${titleize(entity.name).replace(/\s/g, "")}`,
      trigger: `${actor} inicia o registro de ${entity.name}`,
      actor,
      steps: [
        `Selecionar dados obrigatórios (${entity.requiredFields.join(", ") || "campos principais"})`,
        ...entity.relationships.map((r) => `Selecionar ${r} relacionado`),
        "Validar regras de negócio no servidor",
        `Persistir ${entity.name} com status ${st.initial}`,
      ],
      conditions: entity.constraints,
      actions: [`create ${entity.name}`],
      result: `${entity.name} criado com status ${st.initial}`,
      failureStates: ["validação falhou", "permissão negada", "conflito de dados"],
      entities: [entity.name, ...entity.relationships],
      confidence: entity.confidence,
      requirementId: addReq("workflow", `Fluxo de criação de ${entity.name}.`, entity.confidence, "inferred", entity.sourceTrace.evidence),
    });
    for (let i = 0; i < st.transitions.length; i++) {
      const t = st.transitions[i]!;
      workflows.push({
        id: `WF-${workflows.length + 1}`,
        name: `${titleize(t.to).replace(/\s/g, "")}${titleize(entity.name).replace(/\s/g, "")}`,
        trigger: `${entity.name} em ${t.from}`,
        actor: t.allowedRoles[0] ?? "admin",
        steps: [`Verificar permissão`, `Validar transição ${t.from} → ${t.to}`, `Atualizar status`],
        conditions: [`status atual = ${t.from}`],
        actions: [`update ${entity.name}.status = ${t.to}`],
        result: `${entity.name} em ${t.to}`,
        failureStates: ["transição inválida", "permissão negada"],
        entities: [entity.name],
        confidence: entity.confidence,
        requirementId: addReq("workflow", `Transição ${t.from} → ${t.to} de ${entity.name}.`, entity.confidence, "inferred", entity.sourceTrace.evidence),
      });
    }
  }
  if (!workflows.length && entities[0]) {
    const e = entities[0];
    workflows.push({
      id: "WF-1",
      name: `Create${titleize(e.name).replace(/\s/g, "")}`,
      trigger: `admin cria ${e.name}`,
      actor: "admin",
      steps: ["Preencher formulário", "Validar no servidor", "Persistir"],
      conditions: [],
      actions: [`create ${e.name}`],
      result: `${e.name} criado`,
      failureStates: ["validação falhou"],
      entities: [e.name],
      confidence: e.confidence,
      requirementId: addReq("workflow", `Fluxo de criação de ${e.name}.`, e.confidence, "inferred", e.sourceTrace.evidence),
    });
  }

  // ── REGRAS DE NEGÓCIO (feature ≠ regra) ──────────────────────────────────
  const businessRules: BusinessRuleRequirement[] = [];
  const addRule = (r: Omit<BusinessRuleRequirement, "ruleId" | "requirementId">, conf: Confidence, evidence: string) => {
    businessRules.push({
      ...r,
      ruleId: `RULE-${businessRules.length + 1}`,
      requirementId: addReq("rule", r.description, conf, "inferred", evidence),
    });
  };
  for (const e of entities) {
    addRule(
      {
        description: `Cada registro de ${e.name} é acessível apenas ao tenant/usuário proprietário.`,
        trigger: `leitura ou escrita em ${e.name}`,
        conditions: ["usuário autenticado"],
        action: "aplicar isolamento por RLS",
        severity: "CRITICAL",
        enforcementLayer: "DATABASE_AND_BACKEND",
        entities: [e.name],
      },
      e.confidence,
      e.sourceTrace.evidence,
    );
  }
  if (names.has("appointments")) {
    addRule(
      {
        description: "Um profissional não pode ter dois agendamentos sobrepostos no mesmo intervalo.",
        trigger: "criação ou remarcação de appointments",
        conditions: ["mesmo professional_id", "intervalos sobrepostos"],
        action: "rejeitar com HORARIO_INDISPONIVEL",
        severity: "CRITICAL",
        enforcementLayer: "DATABASE_AND_BACKEND",
        entities: ["appointments"],
      },
      "HIGH",
      evidenceFor(prompt, /agendament|agenda|appointment/) ?? prompt.slice(0, 120),
    );
  }
  if (names.has("work_orders")) {
    addRule(
      {
        description: "Técnico só pode modificar ordens de serviço atribuídas a ele.",
        trigger: "update em work_orders",
        conditions: ["role = technician", "work_orders.technician_id = usuário atual"],
        action: "negar atualização fora da atribuição",
        severity: "CRITICAL",
        enforcementLayer: "DATABASE_AND_BACKEND",
        entities: ["work_orders"],
      },
      "HIGH",
      evidenceFor(prompt, /ordem de servic|ordens de servic|work ?order/) ?? prompt.slice(0, 120),
    );
    addRule(
      {
        description: "Ordem de serviço fechada não pode ser editada sem permissão de administrador.",
        trigger: "update em work_orders com status closed",
        conditions: ["status = closed"],
        action: "exigir role admin",
        severity: "HIGH",
        enforcementLayer: "DATABASE_AND_BACKEND",
        entities: ["work_orders"],
      },
      "MEDIUM",
      prompt.slice(0, 120),
    );
  }
  if (names.has("parts") && (names.has("work_orders") || names.has("costs"))) {
    addRule(
      {
        description: "Peças utilizadas afetam o custo total do atendimento.",
        trigger: "inserção em work_order_parts",
        conditions: ["quantidade > 0"],
        action: "recalcular total_cost da ordem de serviço",
        severity: "HIGH",
        enforcementLayer: "DATABASE_AND_BACKEND",
        entities: ["work_order_parts", "work_orders"],
      },
      "HIGH",
      evidenceFor(prompt, /pec|peç|part/) ?? prompt.slice(0, 120),
    );
  }
  if (names.has("commissions")) {
    addRule(
      {
        description: "A comissão do profissional depende do serviço realizado.",
        trigger: "conclusão de um atendimento",
        conditions: ["serviço concluído"],
        action: "calcular comissão a partir do preço do serviço e da taxa do profissional",
        severity: "HIGH",
        enforcementLayer: "BACKEND",
        entities: ["commissions"],
      },
      "HIGH",
      evidenceFor(prompt, /comiss/) ?? prompt.slice(0, 120),
    );
  }
  if (names.has("products") || names.has("parts")) {
    addRule(
      {
        description: "Estoque não pode ficar negativo após uma baixa.",
        trigger: "baixa de estoque",
        conditions: ["stock >= quantidade solicitada"],
        action: "rejeitar operação quando o estoque for insuficiente",
        severity: "HIGH",
        enforcementLayer: "DATABASE_AND_BACKEND",
        entities: [names.has("products") ? "products" : "parts"],
      },
      "MEDIUM",
      prompt.slice(0, 120),
    );
  }

  // ── TELAS ────────────────────────────────────────────────────────────────
  const wantsReports = /\brelatori|\bdashboard\b|\bindicador|\bproductivid|\bprodutivid|\bmetricas?\b|\banalytics\b|\bacompanhar (custos|resultados)/.test(p);
  const reportsNegated = negations.some((n) => /relatori|report/.test(normalizeText(n)));
  const screens: ScreenRequirement[] = [];
  const pushScreen = (s: Omit<ScreenRequirement, "requirementId">, conf: Confidence, evidence: string) =>
    screens.push({ ...s, requirementId: addReq("screen", `Tela ${s.name} (${s.purpose}).`, conf, "inferred", evidence) });

  pushScreen(
    {
      screenId: "dashboard",
      name: "Dashboard",
      route: "/dashboard",
      purpose: "Visão operacional consolidada",
      actors: roleNames,
      dataSources: entities.map((e) => e.name),
      actions: ["ver indicadores", "navegar para módulos"],
      components: ["KpiCards", "RecentActivity"],
      permissions: entities.map((e) => `${e.name}.read`),
      states: emptyScreenStates("os indicadores"),
      emptyState: "Sem dados suficientes para indicadores",
      loadingState: "Skeleton de cards",
      errorState: "Falha ao carregar indicadores",
    },
    "HIGH",
    prompt.slice(0, 120),
  );
  for (const e of entities) {
    pushScreen(
      {
        screenId: `${e.name}-list`,
        name: titleize(e.name),
        route: `/${e.name.replace(/_/g, "-")}`,
        purpose: `Gerenciar ${e.name}`,
        actors: roleNames.filter((r) => roleOwnsEntity(r, e.name)),
        dataSources: [e.name, ...e.relationships],
        actions: ["listar", "buscar", "criar", "editar", "excluir"],
        components: ["DataTable", "EntityForm", "ConfirmDialog"],
        permissions: [`${e.name}.read`, `${e.name}.create`, `${e.name}.update`, `${e.name}.delete`],
        states: emptyScreenStates(e.name),
        emptyState: `Nenhum registro de ${e.name}`,
        loadingState: "Skeleton de tabela",
        errorState: "Falha ao carregar registros",
      },
      e.confidence,
      e.sourceTrace.evidence,
    );
  }
  if (wantsReports && !reportsNegated) {
    pushScreen(
      {
        screenId: "reports",
        name: "Reports",
        route: "/reports",
        purpose: "Custos, produtividade e histórico",
        actors: ["admin"],
        dataSources: entities.map((e) => e.name),
        actions: ["filtrar período", "exportar"],
        components: ["Chart", "SummaryTable"],
        permissions: entities.map((e) => `${e.name}.read`),
        states: emptyScreenStates("os relatórios"),
        emptyState: "Sem dados no período",
        loadingState: "Skeleton de gráfico",
        errorState: "Falha ao gerar relatório",
      },
      "MEDIUM",
      evidenceFor(prompt, /relatori|produtivid|custos|dashboard/) ?? prompt.slice(0, 120),
    );
  }

  // ── API ──────────────────────────────────────────────────────────────────
  const apiRequirements: ApiRequirement[] = [];
  for (const e of entities) {
    const base = `/${e.name.replace(/_/g, "-")}`;
    const ops: [ApiRequirement["method"], string, PermissionRequirement["action"]][] = [
      ["GET", base, "read"],
      ["POST", base, "create"],
      ["PATCH", `${base}/:id`, "update"],
      ["DELETE", `${base}/:id`, "delete"],
    ];
    for (const [method, path, action] of ops) {
      apiRequirements.push({
        id: `API-${apiRequirements.length + 1}`,
        method,
        path,
        actor: permissions.find((x) => x.permission === `${e.name}.${action}`)?.roles[0] ?? "admin",
        permission: `${e.name}.${action}`,
        input: method === "GET" ? ["filtros", "paginação"] : e.fields.map((f) => f.name),
        output: method === "GET" ? `lista de ${e.name}` : `${e.name} afetado`,
        validation: e.requiredFields.map((f) => `${f} obrigatório`),
        errors: ["401 não autenticado", "403 sem permissão", "404 não encontrado", "422 validação"],
        businessRules: businessRules.filter((r) => r.entities.includes(e.name)).map((r) => r.ruleId),
        requirementId: addReq("api", `${method} ${path} para ${e.name}.`, e.confidence, "inferred", e.sourceTrace.evidence),
      });
    }
  }

  // ── INTEGRAÇÕES / NOTIFICAÇÕES ───────────────────────────────────────────
  const integrations: IntegrationRequirement[] = [];
  const addIntegration = (provider: string, purpose: string, required: IntegrationRequirement["required"], evidence: string) =>
    integrations.push({
      provider,
      purpose,
      required,
      credentials: ["unresolved"],
      events: [],
      inputs: [],
      outputs: [],
      failureBehavior: "registrar falha e não bloquear a operação principal",
      requirementId: addReq("integration", `Integração ${provider}: ${purpose} (${required}).`, required === "required" ? "HIGH" : "LOW", required === "required" ? "explicit" : "assumed", evidence),
    });
  const negatedPayment = negations.some((n) => /pagament|payment|checkout/.test(normalizeText(n)));
  if (/whatsapp|zap\b/.test(p)) addIntegration("whatsapp", "avisos e confirmações", "required", evidenceFor(prompt, /whatsapp/) ?? prompt.slice(0, 120));
  if (/\be-?mail\b|email/.test(p)) addIntegration("email", "comunicação transacional", "required", evidenceFor(prompt, /e-?mail/) ?? prompt.slice(0, 120));
  if (!negatedPayment && /pagament|pix|cart(ao|ão) de credito|checkout|payment/.test(p))
    addIntegration("payment", "cobrança online", "required", evidenceFor(prompt, /pagament|pix|checkout|payment/) ?? prompt.slice(0, 120));
  if (/google calendar|calendario externo/.test(p)) addIntegration("calendar", "sincronização de agenda", "required", prompt.slice(0, 120));

  const notifications: NotificationRequirement[] = [];
  const wantsNotifications = /notific|lembret|aviso|alerta|confirmac/.test(p) || names.has("appointments");
  if (wantsNotifications) {
    const channel: NotificationRequirement["channel"] = /whatsapp/.test(p) ? "whatsapp" : /e-?mail/.test(p) ? "email" : "unresolved";
    const evidence = evidenceFor(prompt, /notific|lembret|confirmac|agendament/) ?? prompt.slice(0, 120);
    const events = names.has("appointments")
      ? [
          { event: "appointment_created", timing: "imediato", condition: "agendamento criado" },
          { event: "appointment_reminder", timing: "24h antes", condition: "agendamento confirmado" },
          { event: "appointment_cancelled", timing: "imediato", condition: "agendamento cancelado" },
        ]
      : [{ event: "status_changed", timing: "imediato", condition: "mudança de status relevante" }];
    for (const e of events)
      notifications.push({
        ...e,
        channel,
        recipient: "cliente",
        templateRequirement: "template com dados do registro e ação de confirmação",
        requirementId: addReq("notification", `Notificação ${e.event} via ${channel}.`, channel === "unresolved" ? "MEDIUM" : "HIGH", "inferred", evidence),
      });
  }

  // ── AUTH / MULTI-TENANCY / NFR ───────────────────────────────────────────
  const authNegated = /sem login|sem autenticacao|sem cadastro|nao quero cadastro/.test(p);
  const explicitAuth = /login|autenticac|conta propria|cada funcionario|senha|oauth|magic link|convite/.test(p);
  const strategies: string[] = [];
  if (/oauth|google/.test(p)) strategies.push("oauth_google");
  if (/magic link/.test(p)) strategies.push("magic_link");
  if (/convite|invite/.test(p)) strategies.push("invite");
  if (/senha|password|email/.test(p)) strategies.push("email_password");
  const multiTenant = /multi[-\s]*tenant|varias? empresas|filiais|unidades|organizac|franquia|workspace/.test(p);

  const nonFunctionalRequirements: { id: string; category: string; statement: string; confidence: Confidence }[] = [];
  const nfr = (category: string, re: RegExp, statement: string) => {
    if (!re.test(p)) return;
    nonFunctionalRequirements.push({ id: addReq("nonfunctional", statement, "HIGH", "explicit", evidenceFor(prompt, re) ?? prompt.slice(0, 120)), category, statement, confidence: "HIGH" });
  };
  nfr("performance", /rapid|performance|desempenho|lento/, "Respostas rápidas nas telas operacionais");
  nfr("security", /seguranc|segur[oa]|lgpd|privacidade/, "Controle de acesso e proteção de dados sensíveis");
  nfr("responsive", /responsiv|celular|mobile|tablet/, "Interface responsiva mobile-first");
  nfr("accessibility", /acessibilidade|acessivel|wcag/, "Acessibilidade em formulários e navegação");
  nfr("auditability", /auditor|historico de alterac|log de/, "Trilha de auditoria das alterações críticas");
  nfr("realtime", /tempo real|realtime|ao vivo/, "Atualização em tempo real das listas operacionais");
  nfr("offline", /offline|sem internet/, "Operação degradada sem conexão");
  nfr("scalability", /escala|escalabilidade|muitos usuarios/, "Escalar volume de registros e usuários");

  // ── CONFLITOS / SUPOSIÇÕES / PERGUNTAS ───────────────────────────────────
  const conflicts: RequirementsContract["conflicts"] = [];
  if (/somente administradores? podem excluir clientes/.test(p) && /clientes? podem excluir sua propria conta/.test(p)) {
    conflicts.push({
      conflictId: "CONFLICT-1",
      requirements: [productReq],
      description: "Exclusão de clientes restrita ao administrador conflita com autoexclusão de conta pelo cliente.",
      severity: "HIGH",
    });
  }
  if (authNegated && explicitAuth) {
    conflicts.push({
      conflictId: `CONFLICT-${conflicts.length + 1}`,
      requirements: [productReq],
      description: "O prompt pede acesso sem login e ao mesmo tempo contas individuais.",
      severity: "HIGH",
    });
  }

  const assumptions: string[] = [];
  const openQuestions: RequirementsContract["openQuestions"] = [];
  if (!authNegated && !strategies.length) {
    strategies.push("unresolved");
    openQuestions.push({
      id: "Q-1",
      question: "Qual estratégia de autenticação deve ser usada (e-mail/senha, convite, OAuth)?",
      classification: "NON_BLOCKING",
      conservativeDecision: "Assumir e-mail/senha com convite para equipe até definição.",
    });
    assumptions.push("Autenticação por e-mail/senha assumida por padrão (estratégia não especificada).");
  }
  if (multiTenant) assumptions.push("Isolamento por tenant aplicado porque o produto cita múltiplas unidades/organizações.");
  if (!wantsReports) assumptions.push("Relatórios não foram solicitados e não serão gerados como feature principal.");
  for (const d of detected.filter((x) => x.extraction !== "explicit"))
    assumptions.push(`${d.concept.canonical} foi ${d.extraction === "inferred" ? "inferido" : "assumido"} a partir do restante do pedido.`);

  // ── FEATURES ─────────────────────────────────────────────────────────────
  const features = [
    ...entities.map((e) => ({
      id: `FEAT-${e.name}`,
      name: `Gestão de ${e.name}`,
      confidence: e.confidence,
      requirementId: addReq("feature", `CRUD completo de ${e.name}.`, e.confidence, "inferred", e.sourceTrace.evidence),
    })),
    ...(wantsReports && !reportsNegated
      ? [{ id: "FEAT-reports", name: "Relatórios operacionais", confidence: "MEDIUM" as Confidence, requirementId: addReq("feature", "Relatórios de custos e produtividade.", "MEDIUM", "inferred", prompt.slice(0, 120)) }]
      : []),
    ...(wantsNotifications
      ? [{ id: "FEAT-notifications", name: "Notificações de eventos", confidence: "MEDIUM" as Confidence, requirementId: addReq("feature", "Notificações de eventos do fluxo.", "MEDIUM", "inferred", prompt.slice(0, 120)) }]
      : []),
  ];

  const lowConfidence = requirements.filter((r) => r.confidence === "LOW").map((r) => r.id);
  const score = Math.round(
    (requirements.filter((r) => r.confidence === "HIGH").length * 1 + requirements.filter((r) => r.confidence === "MEDIUM").length * 0.6) /
      Math.max(1, requirements.length) *
      100,
  );

  return {
    metadata: {
      contractVersion: REQUIREMENTS_CONTRACT_VERSION,
      generatedAt: new Date().toISOString(),
      prompt,
      intent: "application",
      engine: "deterministic",
      traceId: opts.traceId,
      durationMs: Date.now() - started,
    },
    product: {
      productName: productNameFrom(prompt),
      productType: "application",
      businessDomain: businessDomainFrom(prompt),
      primaryGoal: `Operar ${entities.map((e) => e.name).slice(0, 4).join(", ")} com controle de acesso`,
      targetUsers: roleNames,
      mainProblem: "Operação controlada hoje fora de um sistema único",
      coreValue: "Centralizar dados, fluxos e permissões do negócio",
      explicit: detected.filter((d) => d.extraction === "explicit").map((d) => d.concept.canonical),
      inferred: detected.filter((d) => d.extraction === "inferred").map((d) => d.concept.canonical),
      assumed: detected.filter((d) => d.extraction === "assumed").map((d) => d.concept.canonical),
      unknown: [...(negatedPayment ? ["pagamento online"] : []), ...(strategies.includes("unresolved") ? ["estratégia de autenticação"] : [])],
    },
    requirements,
    users: roleNames,
    roles,
    entities,
    relationships,
    features,
    workflows,
    businessRules,
    states,
    screens,
    navigation: ["dashboard", ...entities.map((e) => e.name), ...(wantsReports && !reportsNegated ? ["reports"] : [])],
    apiRequirements,
    integrations,
    notifications,
    permissions,
    authentication: {
      required: !authNegated,
      strategies,
      authenticationStrategy: strategies.length && !strategies.includes("unresolved") ? "resolved" : "unresolved",
      sessionRequirements: ["sessão persistente com refresh"],
      passwordReset: /senha|password|recuperar/.test(p),
      invites: /convite|invite/.test(p),
      requirementId: addReq("auth", authNegated ? "Acesso sem autenticação." : "Autenticação obrigatória por usuário.", "HIGH", authNegated ? "explicit" : "inferred", prompt.slice(0, 120)),
    },
    authorization: { model: "rbac", enforcement: ["DATABASE", "BACKEND", "FRONTEND"] },
    dataRequirements: {
      tables: entities.map((e) => e.name),
      uniqueConstraints: entities.flatMap((e) => e.uniqueFields.map((f) => `${e.name}.${f}`)),
      foreignKeys: relationships.map((r) => `${r.from}.${r.field} → ${r.to}.id`),
      indexes: relationships.map((r) => `${r.from}(${r.field})`),
      nullableFields: entities.flatMap((e) => e.optionalFields.map((f) => `${e.name}.${f}`)),
      tenantIsolation: multiTenant ? "required" : "user_isolation",
      auditRequirements: nonFunctionalRequirements.some((n) => n.category === "auditability") ? ["registrar alterações críticas com autor e horário"] : [],
    },
    nonFunctionalRequirements,
    constraints: negations.map((n) => `Excluído pelo usuário: ${n}`),
    assumptions,
    openQuestions,
    conflicts,
    confidence: { overall: score >= 75 ? "HIGH" : score >= 50 ? "MEDIUM" : "LOW", score, lowConfidenceRequirements: lowConfidence },
    excluded: negations,
  };
}
