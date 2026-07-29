/**
 * NEXORA — ROLE MODULE AUTHORITY.
 *
 * ÚNICA fonte oficial de "quais módulos cada perfil acessa e com quais
 * operações". Deriva exclusivamente do Documento Mestre:
 *
 *   md.users.profiles      → perfis declarados
 *   md.users.permissions   → verbos CRUD declarados por perfil
 *   md.features.modules    → módulos declarados (via ProjectArchitecture)
 *
 * Regras absolutas:
 *   - Nunca conceder módulo por padrão.
 *   - Nunca criar permissão fantasma ({}, [], null, placeholders).
 *   - Perfil sem verbos declarados no MD ⇒ NENHUM módulo.
 *   - Perfil só recebe módulos com afinidade real com suas responsabilidades.
 */
import type { MasterDocument } from "./master-document.server";

export type CrudPermission = "read" | "create" | "update" | "delete" | "approve";

export type RoleAuthorityLevel =
  | "governance"
  | "management"
  | "specialist"
  | "operations"
  | "self_service";

export type RoleModuleGrant = {
  module: string;
  score: number;
  reason: string;
  permissions: CrudPermission[];
};

export type RoleAccess = {
  role: string;
  authority: RoleAuthorityLevel;
  domains: string[];
  /** Verbos CRUD declarados no Documento Mestre (nunca inventados). */
  declared: CrudPermission[];
  grants: RoleModuleGrant[];
};

export type RoleModuleAccessMap = {
  roles: RoleAccess[];
  byRole: Record<string, RoleAccess>;
};

// ── normalização ────────────────────────────────────────────────────────
const norm = (s: string) =>
  (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const tokens = (s: string) =>
  norm(s).split(/[^a-z0-9]+/).filter((t) => t.length > 2);

// ── verbos MD → CRUD ────────────────────────────────────────────────────
const VERB_MAP: Array<[RegExp, CrudPermission]> = [
  [/visual|ler|leitur|consult|ver$|view|read/, "read"],
  [/cadastr|criar|create|inclu|adicion|novo/, "create"],
  [/edit|atualiz|update|alter/, "update"],
  [/exclu|delet|remov|apagar/, "delete"],
  [/aprov|approve|autoriz|validar/, "approve"],
];

export function normalizePermissionVerbs(raw: string[] | undefined): CrudPermission[] {
  const out = new Set<CrudPermission>();
  for (const v of raw ?? []) {
    const n = norm(v);
    if (!n) continue;
    for (const [re, perm] of VERB_MAP) if (re.test(n)) out.add(perm);
  }
  // Operações derivadas exigem leitura para existir interface coerente.
  if (out.size && !out.has("read")) out.add("read");
  return (["read", "create", "update", "delete", "approve"] as CrudPermission[])
    .filter((p) => out.has(p));
}

// ── classificação de perfis ─────────────────────────────────────────────
const ROLE_RULES: Array<{
  re: RegExp;
  authority: RoleAuthorityLevel;
  domains: string[];
}> = [
  { re: /(administrador|admin|proprietari|owner|dono|diretor|ceo|socio|fundador)/, authority: "governance", domains: ["governanca", "relatorios", "financeiro", "usuarios", "configuracoes", "integracoes", "auditoria"] },
  { re: /(gerente|supervisor|coordenador|lider|manager|gestor)/, authority: "management", domains: ["relatorios", "operacao", "equipe", "agenda", "clientes"] },
  { re: /(financ|contab|caixa|cobranc|tesour|billing)/, authority: "specialist", domains: ["financeiro", "pagamentos", "assinaturas", "relatorios"] },
  { re: /(professor|instrutor|educador|pedagog|tutor|coach|personal|treinador)/, authority: "specialist", domains: ["ensino", "treinos", "avaliacoes", "agenda", "alunos"] },
  { re: /(medic|enfermeir|veterinari|dentist|odonto|terapeut|nutricion|psicolog)/, authority: "specialist", domains: ["saude", "prontuario", "consultas", "agenda", "pacientes"] },
  { re: /(vendedor|comercial|sdr|closer|corretor|sales)/, authority: "specialist", domains: ["vendas", "crm", "clientes", "propostas", "pipeline"] },
  { re: /(suporte|atendente|helpdesk|support)/, authority: "operations", domains: ["suporte", "chat", "tickets", "notificacoes", "clientes"] },
  { re: /(recepcion|secretari|front|checkin|check-in)/, authority: "operations", domains: ["agenda", "checkin", "matriculas", "clientes"] },
  { re: /(funcionari|operador|tecnic|estoquista|garcom|barbeiro|cabeleireir|colaborador|staff)/, authority: "operations", domains: ["operacao", "agenda", "clientes", "tarefas"] },
  { re: /(cliente|aluno|paciente|membro|assinante|hospede|usuario final|consumidor)/, authority: "self_service", domains: ["autoatendimento", "perfil", "agenda", "pagamentos"] },
];

export function classifyRole(role: string): { authority: RoleAuthorityLevel; domains: string[] } {
  const n = norm(role);
  for (const r of ROLE_RULES) if (r.re.test(n)) return { authority: r.authority, domains: r.domains };
  // Perfil personalizado: responsabilidades derivam dos próprios termos.
  return { authority: "operations", domains: tokens(role) };
}

// ── classificação de módulos ────────────────────────────────────────────
const MODULE_DOMAINS: Array<[RegExp, string[]]> = [
  [/(dashboard|painel|visao geral|overview)/, ["governanca", "relatorios"]],
  [/(usuari|permiss|acesso|equipe|funcionari|colaborador|rh)/, ["usuarios", "governanca", "equipe"]],
  [/(configura|settings|preferenc|parametr)/, ["configuracoes", "governanca"]],
  [/(integra|api|webhook|conector)/, ["integracoes", "governanca"]],
  [/(auditor|log|compliance|seguranc)/, ["auditoria", "governanca"]],
  [/(relatori|report|analytic|bi|indicador|metric)/, ["relatorios"]],
  [/(financ|faturamento|contas|caixa|contabil|cobranc)/, ["financeiro"]],
  [/(pagament|checkout|boleto|pix|cartao)/, ["pagamentos", "financeiro", "autoatendimento"]],
  [/(assinatur|plano|subscription|mensalidade)/, ["assinaturas", "financeiro", "autoatendimento"]],
  [/(crm|lead|funil|pipeline|proposta|orcament|venda)/, ["vendas", "crm", "clientes"]],
  [/(cliente|contato|paciente|aluno|membro|tutor)/, ["clientes", "autoatendimento"]],
  [/(agenda|agendament|calendari|horari|reserva|consulta|sessao|aula)/, ["agenda"]],
  [/(checkin|check-in|presenc|frequenc|acesso catraca|portaria)/, ["checkin", "operacao"]],
  [/(matricul|inscric|contrato|cadastro de aluno)/, ["matriculas", "operacao", "clientes"]],
  [/(treino|exercicio|ficha|workout|plano de treino)/, ["treinos", "ensino", "autoatendimento"]],
  [/(avalia|antropometr|prova|nota|desempenho|feedback)/, ["avaliacoes", "ensino"]],
  [/(prontuari|anamnese|exame|receita|historico clinic)/, ["prontuario", "saude"]],
  [/(chat|mensage|conversa|whatsapp|atendimento)/, ["chat", "suporte", "autoatendimento"]],
  [/(notifica|alerta|aviso)/, ["notificacoes", "autoatendimento"]],
  [/(automa|workflow|fluxo automat)/, ["automacoes", "governanca"]],
  [/(estoque|produto|inventari|almoxarif)/, ["estoque", "operacao"]],
  [/(curso|aula|conteudo|trilha|modulo educacional)/, ["ensino", "autoatendimento"]],
  [/(perfil|conta|meus dados)/, ["perfil", "autoatendimento"]],
  [/(upload|arquivo|documento|midia)/, ["operacao"]],
  [/(\bia\b|inteligencia artificial|assistente|copilot)/, ["ia", "governanca"]],
  [/(tarefa|kanban|projeto|ordem de servic|os\b|chamado|ticket)/, ["tarefas", "operacao", "suporte"]],
];

const GOVERNANCE_ONLY = /(usuari|permiss|configura|integra|auditor|api|automa|assinatur|plano)/;
const SELF_SCOPE = /(perfil|conta|meus|treino|avalia|agenda|pagament|curso|aula|chat|notifica|assinatur|documento|consulta|matricul|checkin|check-in|pedido)/;

export function moduleDomains(moduleName: string): string[] {
  const n = norm(moduleName);
  const out = new Set<string>();
  for (const [re, doms] of MODULE_DOMAINS) if (re.test(n)) doms.forEach((d) => out.add(d));
  if (!out.size) tokens(moduleName).forEach((t) => out.add(t));
  return Array.from(out);
}

// ── afinidade perfil × módulo ───────────────────────────────────────────
const CAP: Record<RoleAuthorityLevel, number> = {
  governance: 9,
  management: 7,
  specialist: 5,
  operations: 4,
  self_service: 4,
};

function affinity(
  role: string,
  authority: RoleAuthorityLevel,
  roleDomains: string[],
  moduleName: string,
): { score: number; reason: string } {
  const mDomains = moduleDomains(moduleName);
  const mNorm = norm(moduleName);
  const rTokens = new Set([...tokens(role), ...roleDomains]);
  let score = 0;
  const why: string[] = [];

  const domainHits = mDomains.filter((d) => roleDomains.includes(d));
  if (domainHits.length) {
    score += 4 * domainHits.length;
    why.push(`domínios em comum: ${domainHits.join(", ")}`);
  }
  const tokenHits = tokens(moduleName).filter((t) => rTokens.has(t));
  if (tokenHits.length) {
    score += 3 * tokenHits.length;
    why.push(`termos do perfil: ${tokenHits.join(", ")}`);
  }

  const isGovernance = GOVERNANCE_ONLY.test(mNorm) || mDomains.includes("governanca");
  const isSelf = SELF_SCOPE.test(mNorm) || mDomains.includes("autoatendimento");

  switch (authority) {
    case "governance":
      if (isGovernance) { score += 5; why.push("módulo de governança do negócio"); }
      if (mDomains.includes("relatorios") || mDomains.includes("financeiro")) { score += 3; why.push("supervisão financeira/analítica"); }
      if (isSelf && !isGovernance && !mDomains.includes("relatorios")) { score -= 5; why.push("escopo de autoatendimento não pertence à governança"); }
      break;
    case "management":
      if (mDomains.includes("relatorios")) { score += 4; why.push("acompanhamento de resultados da equipe"); }
      if (mDomains.includes("operacao") || mDomains.includes("agenda") || mDomains.includes("clientes") || mDomains.includes("equipe")) { score += 3; why.push("coordenação operacional"); }
      if (GOVERNANCE_ONLY.test(mNorm)) { score -= 5; why.push("configuração global é exclusiva da governança"); }
      break;
    case "specialist":
      if (isGovernance) { score -= 6; why.push("sem responsabilidade de governança"); }
      if (mDomains.includes("agenda")) { score += 2; why.push("execução agendada do atendimento"); }
      break;
    case "operations":
      if (isGovernance) { score -= 6; why.push("sem responsabilidade de governança"); }
      if (mDomains.includes("agenda") || mDomains.includes("checkin") || mDomains.includes("clientes") || mDomains.includes("operacao")) { score += 3; why.push("rotina operacional diária"); }
      if (mDomains.includes("relatorios")) { score -= 3; why.push("análise consolidada não pertence à operação"); }
      break;
    case "self_service":
      if (isSelf) { score += 5; why.push("escopo pessoal do próprio usuário"); }
      else { score -= 9; why.push("módulo interno não exposto ao usuário final"); }
      if (isGovernance && !isSelf) { score -= 5; why.push("gestão interna bloqueada"); }
      break;
  }

  return { score, reason: why.join(" · ") || "sem afinidade declarada" };
}

// ── elegibilidade estrutural (escopo do perfil) ─────────────────────────
/**
 * Um módulo é elegível quando pertence ao escopo de responsabilidade do
 * perfil. Não concede acesso: apenas impede que a cobertura mínima viole
 * separação de responsabilidades.
 */
export function moduleEligibleForAuthority(
  authority: RoleAuthorityLevel,
  moduleName: string,
): boolean {
  const n = norm(moduleName);
  const doms = moduleDomains(moduleName);
  const isGovernance = GOVERNANCE_ONLY.test(n) || doms.includes("governanca");
  const isSelf = SELF_SCOPE.test(n) || doms.includes("autoatendimento");
  if (authority === "self_service") return isSelf;
  if (authority !== "governance" && isGovernance) return false;
  return true;
}

export class RoleModuleCoverageError extends Error {
  code = "ROLE_MODULE_COVERAGE_FAILED" as const;
  constructor(public roles: string[], public modules: string[]) {
    super(
      `ROLE_MODULE_COVERAGE_FAILED: perfis sem módulos elegíveis: ${roles.join(", ")}. ` +
        `Módulos declarados: ${modules.join(", ") || "(nenhum)"}`,
    );
    this.name = "RoleModuleCoverageError";
  }
}

/** Cobertura mínima por autoridade — garante dashboard não vazio. */
const MIN_COVERAGE: Record<RoleAuthorityLevel, number> = {
  governance: 3,
  management: 3,
  specialist: 2,
  operations: 2,
  self_service: 2,
};

// ── API pública ─────────────────────────────────────────────────────────
export function resolveRoleModuleAccess(
  md: MasterDocument,
  modules: string[],
  extraRoles: string[] = [],
): RoleModuleAccessMap {
  const declaredRoles = (md.users?.profiles ?? []).filter((r) => r && r.trim());
  const allRoles = [...declaredRoles];
  for (const e of extraRoles) {
    if (!allRoles.some((r) => norm(r) === norm(e))) allRoles.push(e);
  }

  const roles: RoleAccess[] = allRoles.map((role) => {
    const { authority, domains } = classifyRole(role);
    const rawVerbs =
      md.users?.permissions?.[role] ??
      md.users?.permissions?.[
        Object.keys(md.users?.permissions ?? {}).find((k) => norm(k) === norm(role)) ?? ""
      ];
    // Perfis-base de identidade (owner/admin) não vêm da entrevista: recebem
    // o conjunto de verbos do perfil de governança declarado, quando existir.
    let declared = normalizePermissionVerbs(rawVerbs);
    if (!declared.length && !declaredRoles.some((r) => norm(r) === norm(role))) {
      const govSource = declaredRoles.find((r) => classifyRole(r).authority === "governance");
      declared = govSource
        ? normalizePermissionVerbs(md.users?.permissions?.[govSource])
        : [];
    }

    // Sem verbos declarados ⇒ nenhum módulo. Nunca conceder por padrão.
    if (!declared.length) {
      return { role, authority, domains, declared: [], grants: [] };
    }

    const ranked = modules
      .map((m) => ({ module: m, ...affinity(role, authority, domains, m) }))
      .sort((a, b) => b.score - a.score || a.module.localeCompare(b.module));

    const picked = ranked.filter((x) => x.score > 0).slice(0, CAP[authority]);

    // Cobertura mínima: nenhum perfil válido pode terminar sem módulos por
    // limitação do algoritmo de afinidade. Completa com os módulos de maior
    // afinidade relativa que sejam ELEGÍVEIS ao escopo do perfil.
    if (picked.length < MIN_COVERAGE[authority]) {
      for (const cand of ranked) {
        if (picked.length >= MIN_COVERAGE[authority]) break;
        if (picked.some((p) => p.module === cand.module)) continue;
        if (!moduleEligibleForAuthority(authority, cand.module)) continue;
        picked.push({
          ...cand,
          reason:
            `${cand.reason} · cobertura mínima do perfil "${role}" (${authority}): ` +
            `módulo elegível de maior afinidade relativa`,
        });
      }
    }

    const grants: RoleModuleGrant[] = picked.map((x) => ({
      module: x.module,
      score: x.score,
      reason: x.reason,
      permissions: scopePermissions(authority, x.module, declared),
    }));

    return { role, authority, domains, declared, grants };
  });

  // Cobertura de módulos: módulo declarado no MD precisa ter ao menos um
  // responsável. Escolhe o perfil de MAIOR AFINIDADE real (não o de maior
  // autoridade), evitando concentrar todos os módulos em um único perfil.
  const ORDER: RoleAuthorityLevel[] = ["governance", "management", "specialist", "operations", "self_service"];
  for (const m of modules) {
    if (roles.some((r) => r.grants.some((g) => g.module === m))) continue;
    const candidates = roles
      .filter((r) => r.declared.length)
      .map((r) => ({
        r,
        eligible: moduleEligibleForAuthority(r.authority, m),
        score: affinity(r.role, r.authority, r.domains, m).score,
      }))
      .sort(
        (a, b) =>
          Number(b.eligible) - Number(a.eligible) ||
          b.score - a.score ||
          a.r.grants.length - b.r.grants.length ||
          ORDER.indexOf(a.r.authority) - ORDER.indexOf(b.r.authority),
      );
    const owner = candidates[0]?.r;
    if (!owner) continue;
    owner.grants.push({
      module: m,
      score: 0,
      reason: `módulo "${m}" declarado no Documento Mestre sem perfil afim — responsabilidade atribuída ao perfil de maior aderência (${owner.role} / ${owner.authority})`,
      permissions: scopePermissions(owner.authority, m, owner.declared),
    });
  }

  // Validação bloqueante: perfil com verbos declarados NUNCA pode terminar
  // sem módulos. Falha aqui, nunca no Frontend Engine.
  const uncovered = modules.length
    ? roles.filter((r) => r.declared.length && r.grants.length === 0).map((r) => r.role)
    : [];
  if (uncovered.length) throw new RoleModuleCoverageError(uncovered, modules);

  const byRole: Record<string, RoleAccess> = {};
  for (const r of roles) byRole[r.role] = r;
  return { roles, byRole };
}


/** Restringe os verbos declarados conforme a responsabilidade real no módulo. */
function scopePermissions(
  authority: RoleAuthorityLevel,
  moduleName: string,
  declared: CrudPermission[],
): CrudPermission[] {
  const n = norm(moduleName);
  let allowed = declared.slice();
  if (authority === "self_service") {
    allowed = allowed.filter((p) => p === "read" || p === "create" || p === "update");
  }
  if (authority === "operations" || authority === "specialist") {
    allowed = allowed.filter((p) => p !== "approve");
  }
  if (/(relatori|report|analytic|auditor|dashboard|painel)/.test(n)) {
    allowed = allowed.filter((p) => p === "read" || p === "approve");
  }
  return allowed.length ? allowed : ["read"];
}

/** Conveniência: mapa módulo → { role: permissions } sem chaves fantasmas. */
export function permissionsForModule(
  access: RoleModuleAccessMap,
  moduleName: string,
): Record<string, CrudPermission[]> {
  const out: Record<string, CrudPermission[]> = {};
  for (const r of access.roles) {
    const g = r.grants.find((x) => x.module === moduleName);
    if (g && g.permissions.length) out[r.role] = g.permissions.slice();
  }
  return out;
}
