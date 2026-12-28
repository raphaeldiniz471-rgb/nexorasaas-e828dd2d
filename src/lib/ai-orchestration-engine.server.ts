/**
 * NEXORA — Etapa 8: AI Orchestration Engine
 *
 * Cérebro que projeta a camada de INTELIGÊNCIA nativa de cada SaaS.
 * Cria agentes especializados, contexto, memória, ferramentas, segurança e
 * Quality Gate — 100% derivado do Documento Mestre + manifests anteriores.
 *
 * Entradas obrigatórias (falha se qualquer ausente):
 *   - MasterDocument
 *   - ProjectArchitecture
 *   - FeatureEngineOutput
 *   - BusinessRulesOutput
 *   - DatabaseManifest
 *   - FrontendManifest
 *
 * Saída: AIOrchestrationManifest → `spec.ai`
 */
import type { MasterDocument } from "./master-document.server";
import type { ProjectArchitecture } from "./project-architect-brain.server";
import type { FeatureEngineOutput, FeatureModule } from "./feature-engine.server";
import type { BusinessRulesOutput } from "./business-rules-engine.server";
import type { DatabaseManifest } from "./database-engine.server";
import type { FrontendManifest } from "./frontend-engine.server";
import {
  getName, getNiche, getGoal, getAudience, getRoles, getAiFeatures, getAutomations,
} from "./master-document-accessors";

// ─── Tipos públicos ─────────────────────────────────────────────────────
export type AIAgentTool = {
  name: string;
  action: "read" | "create" | "update" | "delete" | "report" | "flow" | "notify";
  target: string;              // entidade/módulo alvo
  requiresPermission: string;  // permissão exigida (role:capability)
};

export type AIAgentMemory = {
  short: string[];   // memória curta (turno)
  long: string[];    // memória longa (usuário/tenant)
  history: string;   // política de histórico
  preferences: string[]; // preferências por usuário
  scope: "user" | "tenant" | "global";
};

export type AIAgentSecurity = {
  allowedRoles: string[];       // quem pode invocar
  deniedActions: string[];      // ações proibidas
  auditLog: true;               // sempre auditar
  rateLimit: { perMinute: number; perDay: number };
  dataScope: "owner_only" | "tenant" | "role_based";
};

export type AIAgent = {
  id: string;                   // slug estável
  name: string;                 // rótulo humano
  role: string;                 // função (ex.: "Assistente de alunos")
  origin: "master_document";
  objective: string;
  audience: string[];           // perfis de usuário atendidos
  context: {
    modules: string[];          // módulos do SaaS acessíveis
    entities: string[];         // entidades DB acessíveis
    rules: string[];            // regras de negócio relevantes
    screens: string[];          // telas do frontend onde aparece
  };
  tools: AIAgentTool[];
  memory: AIAgentMemory;
  security: AIAgentSecurity;
  limitations: string[];        // fronteiras explícitas
  executableFlows: string[];    // fluxos que pode disparar
  triggers: string[];           // eventos que ativam o agente
  ui: {
    surface: "chat_dock" | "inline_assist" | "background";
    entryPoints: string[];      // rotas onde o agente vive
  };
};

export type AIQualityCheck = {
  agentId: string;
  alignedWithMasterDocument: boolean;
  hasContext: boolean;
  respectsPermissions: boolean;
  hasTools: boolean;
  hasLimits: boolean;
  errors: string[];
};

export type AIOrchestrationManifest = {
  origin: "master_document";
  niche: string;
  agents: AIAgent[];
  globalPolicies: {
    auditTable: string;              // tabela de auditoria de ações IA
    piiRedaction: boolean;
    humanInLoopFor: string[];        // ações que exigem confirmação humana
    defaultRateLimit: { perMinute: number; perDay: number };
  };
  qualityGate: {
    ok: boolean;
    checks: AIQualityCheck[];
    errors: string[];
  };
  coverage: {
    modulesCovered: number;
    modulesTotal: number;
    rolesCovered: number;
    rolesTotal: number;
  };
  signature: string;
};

// ─── Biblioteca de agentes por nicho (inspiração, nunca cópia) ─────────
type Suggestion = { role: string; keywords: RegExp; objective: string };

const NICHE_LIBRARY: Record<string, Suggestion[]> = {
  academia: [
    { role: "Assistente de alunos", keywords: /aluno|matr[íi]cula|treino|frequ[êe]ncia/i, objective: "Responder dúvidas dos alunos e sugerir próximos treinos." },
    { role: "Consultor de planos", keywords: /plano|assinatura|pagamento|contrato/i, objective: "Recomendar o plano adequado ao perfil e engajamento." },
    { role: "Assistente administrativo", keywords: /financeiro|caixa|receita|inadimpl/i, objective: "Automatizar cobrança, conciliação e relatórios operacionais." },
    { role: "Analisador de frequência", keywords: /check-?in|frequ[êe]ncia|presen[çc]a/i, objective: "Detectar quedas de frequência e sugerir retenção." },
  ],
  clinica: [
    { role: "Assistente de agenda", keywords: /agenda|consulta|hor[áa]rio/i, objective: "Otimizar encaixes e reduzir no-shows." },
    { role: "Organizador de pacientes", keywords: /paciente|prontu[áa]rio|hist[óo]rico/i, objective: "Consolidar histórico clínico e alertas de retorno." },
    { role: "Assistente administrativo", keywords: /financeiro|conv[êe]nio|pagamento/i, objective: "Automatizar cobranças, glosas e relatórios." },
  ],
  restaurante: [
    { role: "Assistente de pedidos", keywords: /pedido|comanda|mesa|delivery/i, objective: "Priorizar produção e prever tempo de entrega." },
    { role: "Atendimento inteligente", keywords: /cliente|reserva|atendimento/i, objective: "Responder clientes e capturar reservas 24/7." },
    { role: "Análise operacional", keywords: /estoque|custo|margem|opera[çc][ãa]o/i, objective: "Monitorar CMV, quebras e sugerir cardápio inteligente." },
  ],
  crm: [
    { role: "SDR IA", keywords: /lead|prospec/i, objective: "Prospectar e nutrir leads de forma autônoma." },
    { role: "Qualificador de leads", keywords: /lead|qualifica|score/i, objective: "Aplicar BANT/CHAMP e priorizar leads quentes." },
    { role: "Assistente comercial", keywords: /pipeline|proposta|neg[óo]cio/i, objective: "Acompanhar oportunidades e sugerir próximos passos." },
  ],
};

const GENERIC_FALLBACK: Suggestion[] = [
  { role: "Assistente operacional", keywords: /./, objective: "Guiar o usuário no dia-a-dia da plataforma." },
  { role: "Analista de dados", keywords: /./, objective: "Explicar métricas e sugerir ações a partir dos dados existentes." },
];

// ─── Helpers ────────────────────────────────────────────────────────────
function slug(v: string): string {
  return v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function pickNicheKey(niche: string): string {
  const n = niche.toLowerCase();
  if (/academia|fitness|gym/.test(n)) return "academia";
  if (/cl[íi]nica|sa[úu]de|m[ée]dic/.test(n)) return "clinica";
  if (/restaurante|food|delivery/.test(n)) return "restaurante";
  if (/crm|vendas|comercial/.test(n)) return "crm";
  return "";
}
function toolsFor(module: FeatureModule): AIAgentTool[] {
  const tools: AIAgentTool[] = [];
  const entity = module.database.tables[0]?.name ?? module.id;
  tools.push({ name: `list_${module.id}`, action: "read", target: entity, requiresPermission: `${module.id}:read` });
  if (module.permissions && Object.values(module.permissions).some((c) => c.includes("create"))) {
    tools.push({ name: `create_${module.id}`, action: "create", target: entity, requiresPermission: `${module.id}:create` });
  }
  if (module.permissions && Object.values(module.permissions).some((c) => c.includes("update"))) {
    tools.push({ name: `update_${module.id}`, action: "update", target: entity, requiresPermission: `${module.id}:update` });
  }
  if (module.kpis.length) {
    tools.push({ name: `report_${module.id}`, action: "report", target: entity, requiresPermission: `${module.id}:read` });
  }
  if (module.flows.length) {
    tools.push({ name: `run_flow_${module.id}`, action: "flow", target: module.id, requiresPermission: `${module.id}:update` });
  }
  return tools;
}

// ─── Motor principal ────────────────────────────────────────────────────
export function buildAIOrchestrationManifest(
  md: MasterDocument,
  arch: ProjectArchitecture,
  features: FeatureEngineOutput,
  rules: BusinessRulesOutput,
  db: DatabaseManifest,
  fe: FrontendManifest,
): AIOrchestrationManifest {
  const niche = getNiche(md) || "generic";
  const roles = getRoles(md);
  const key = pickNicheKey(niche);
  const suggestions = (key ? NICHE_LIBRARY[key] : GENERIC_FALLBACK) ?? GENERIC_FALLBACK;

  const modules = features.modules;
  const aiHints = [...getAiFeatures(md), ...getAutomations(md)].map((s) => String(s).toLowerCase());

  const agents: AIAgent[] = [];
  const usedRoles = new Set<string>();

  for (const s of suggestions) {
    const related = modules.filter((m) => s.keywords.test(`${m.name} ${m.id}`));
    // Se não há hint no MD nem módulos relacionados, o agente é dispensado.
    const mdMatched = aiHints.some((h) => s.keywords.test(h));
    if (related.length === 0 && !mdMatched) continue;

    const targetModules = related.length ? related : modules.slice(0, 2);
    const agentId = slug(`${getName(md) || niche}-${s.role}`);
    const audience = roles.length ? roles : ["Administrador"];
    const rulesRefs = rules.manifests
      .filter((r) => targetModules.some((m) => m.id === r.moduleId))
      .flatMap((r) => r.rules.map((rr, i) => `${r.moduleId}:${i}:${String(rr).slice(0, 40)}`));

    agents.push({
      id: agentId,
      name: s.role,
      role: s.role,
      origin: "master_document",
      objective: s.objective,
      audience,
      context: {
        modules: targetModules.map((m) => m.id),
        entities: targetModules.flatMap((m) => m.database.tables.map((t) => t.name)),
        rules: rulesRefs,
        screens: fe.screens
          .filter((sc) => targetModules.some((m) => sc.origin === m.name || sc.origin === m.id))
          .map((sc) => sc.route),
      },
      tools: targetModules.flatMap(toolsFor),
      memory: {
        short: ["última pergunta", "última ação executada"],
        long: [`preferências de ${audience[0] ?? "usuário"}`, "objetivos declarados"],
        history: "persistir últimas 20 interações por usuário",
        preferences: ["idioma", "tom de voz", "canais preferidos"],
        scope: "user",
      },
      security: {
        allowedRoles: audience,
        deniedActions: ["delete_hard", "export_bulk_pii", "alter_schema"],
        auditLog: true,
        rateLimit: { perMinute: 20, perDay: 1000 },
        dataScope: "owner_only",
      },
      limitations: [
        "não pode alterar permissões nem papéis",
        "não pode acessar dados fora dos módulos declarados no contexto",
        "não executa deleções destrutivas sem confirmação humana",
      ],
      executableFlows: targetModules.flatMap((m) => m.flows).slice(0, 8),
      triggers: [
        ...(mdMatched ? ["match_md_ai_hint"] : []),
        "user_invocation",
        ...targetModules.flatMap((m) => m.kpis.slice(0, 1).map((k) => `kpi:${k}`)),
      ],
      ui: {
        surface: "chat_dock",
        entryPoints: fe.screens
          .filter((sc) => targetModules.some((m) => sc.origin === m.name || sc.origin === m.id))
          .slice(0, 5)
          .map((sc) => sc.route),
      },
    });
    usedRoles.add(s.role);
  }

  // Se nenhum agente foi criado (nicho fora da biblioteca), garante um core
  // agent operacional derivado dos módulos existentes.
  if (agents.length === 0 && modules.length) {
    const first = modules.slice(0, 3);
    agents.push({
      id: slug(`${getName(md) || niche}-assistente-operacional`),
      name: "Assistente operacional",
      role: "Assistente operacional",
      origin: "master_document",
      objective: `Guiar operadores nas rotinas de ${getGoal(md) || getName(md) || "produto"}.`,
      audience: roles.length ? roles : ["Administrador"],
      context: {
        modules: first.map((m) => m.id),
        entities: first.flatMap((m) => m.database.tables.map((t) => t.name)),
        rules: [],
        screens: fe.screens.slice(0, 6).map((sc) => sc.route),
      },
      tools: first.flatMap(toolsFor),
      memory: { short: [], long: [], history: "20 interações", preferences: [], scope: "user" },
      security: {
        allowedRoles: roles.length ? roles : ["Administrador"],
        deniedActions: ["delete_hard", "export_bulk_pii", "alter_schema"],
        auditLog: true,
        rateLimit: { perMinute: 20, perDay: 1000 },
        dataScope: "owner_only",
      },
      limitations: ["escopo operacional; sem ações administrativas"],
      executableFlows: first.flatMap((m) => m.flows).slice(0, 6),
      triggers: ["user_invocation"],
      ui: { surface: "chat_dock", entryPoints: fe.screens.slice(0, 3).map((sc) => sc.route) },
    });
  }

  // Quality Gate — valida cada agente
  const checks: AIQualityCheck[] = agents.map((a) => {
    const errors: string[] = [];
    const aligned = !!(a.objective && a.context.modules.length && a.audience.length);
    if (!aligned) errors.push("desalinhado do MD (objetivo/modules/audience vazios)");
    const hasContext = a.context.modules.length > 0 && a.context.entities.length > 0;
    if (!hasContext) errors.push("contexto insuficiente");
    const respectsPermissions = a.tools.every((t) => t.requiresPermission.includes(":"));
    if (!respectsPermissions) errors.push("ferramenta sem permissão declarada");
    const hasTools = a.tools.length > 0;
    if (!hasTools) errors.push("sem ferramentas");
    const hasLimits = a.limitations.length > 0 && !!a.security.rateLimit;
    if (!hasLimits) errors.push("sem limites definidos");
    return {
      agentId: a.id,
      alignedWithMasterDocument: aligned,
      hasContext,
      respectsPermissions,
      hasTools,
      hasLimits,
      errors,
    };
  });

  // Auditoria assegura correspondência a `db` para prevenir agente sem tabela real.
  const realTables = new Set(db.tables.map((t) => t.name));
  for (const a of agents) {
    const missing = a.context.entities.filter((e) => !realTables.has(e));
    if (missing.length) {
      const c = checks.find((x) => x.agentId === a.id);
      if (c) {
        c.hasContext = false;
        c.errors.push(`entidades fora do DatabaseManifest: ${missing.slice(0, 3).join(",")}`);
      }
    }
  }

  const errors = checks.flatMap((c) => c.errors.map((e) => `${c.agentId}: ${e}`));
  const ok = checks.length > 0 && checks.every((c) =>
    c.alignedWithMasterDocument && c.hasContext && c.respectsPermissions && c.hasTools && c.hasLimits,
  );

  const modulesCovered = new Set(agents.flatMap((a) => a.context.modules)).size;
  const rolesCovered = new Set(agents.flatMap((a) => a.audience)).size;

  const signature = [
    "ai",
    slug(niche),
    agents.length,
    modulesCovered,
    rolesCovered,
  ].join(":");

  return {
    origin: "master_document",
    niche,
    agents,
    globalPolicies: {
      auditTable: "ai_agent_audit_log",
      piiRedaction: true,
      humanInLoopFor: ["delete_hard", "export_bulk_pii", "payment_refund", "role_change"],
      defaultRateLimit: { perMinute: 20, perDay: 1000 },
    },
    qualityGate: { ok, checks, errors },
    coverage: {
      modulesCovered,
      modulesTotal: features.modules.length,
      rolesCovered,
      rolesTotal: getRoles(md).length,
    },
    signature,
  };
}

// ─── Auditoria bloqueante ───────────────────────────────────────────────
export function auditAIOrchestration(
  manifest: AIOrchestrationManifest,
  md: MasterDocument,
): { ok: boolean; errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (manifest.agents.length === 0) errors.push("nenhum agente de IA gerado");
  if (!manifest.qualityGate.ok) errors.push(...manifest.qualityGate.errors.slice(0, 6));
  if (manifest.agents.some((a) => a.audience.length === 0)) errors.push("agente sem audiência");
  if (manifest.agents.some((a) => a.security.dataScope === undefined)) errors.push("agente sem dataScope");
  if (manifest.globalPolicies.auditTable !== "ai_agent_audit_log") errors.push("auditoria ausente");

  const roles = getRoles(md);
  const covered = new Set(manifest.agents.flatMap((a) => a.audience));
  const missingRoles = roles.filter((r) => !covered.has(r));
  if (roles.length && missingRoles.length === roles.length) {
    errors.push(`nenhum agente atende os perfis do MD: ${roles.join(",")}`);
  } else if (missingRoles.length) {
    warnings.push(`perfis sem agente: ${missingRoles.join(",")}`);
  }

  const aud = getAudience(md);
  if (!aud && manifest.agents.length > 3) {
    warnings.push("MD sem audiência explícita — verifique escopo dos agentes");
  }

  return { ok: errors.length === 0, errors, warnings };
}
