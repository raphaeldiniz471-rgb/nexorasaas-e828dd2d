/**
 * NEXORA — ROLE CAPABILITY MATRIX (camada de autoridade por verbos).
 *
 * Fonte única para transformar PERMISSÕES REAIS em VERBOS DE EXPERIÊNCIA.
 * Toda experiência (quick actions, cards, widgets, KPIs, navegação, home)
 * DEVE declarar explicitamente os verbos que exige e ser filtrada aqui.
 *
 *   Perfil → Permissões → Verbos → Experiência
 *
 * Nunca:  Perfil → Módulo → Experiência.
 *
 * Não altera o Documento Mestre nem o motor de permissões
 * (`role-module-authority.server.ts`); apenas deriva capacidades a partir
 * dos verbos CRUD já resolvidos por ele.
 */
import type { CrudPermission, RoleAuthorityLevel } from "./role-module-authority.server";

// ─── Matriz oficial de verbos ───────────────────────────────────────────
export const EXPERIENCE_VERBS = [
  "create",
  "update",
  "delete",
  "read",
  "approve",
  "reject",
  "publish",
  "export",
  "import",
  "manage",
  "finance",
  "admin",
  "configure",
  "custom",
] as const;

export type ExperienceVerb = (typeof EXPERIENCE_VERBS)[number];

/** Verbos adicionais concedidos pela autoridade do perfil (nunca inventa CRUD). */
const AUTHORITY_VERBS: Record<RoleAuthorityLevel, ExperienceVerb[]> = {
  governance: ["manage", "finance", "admin", "configure", "export", "import", "publish", "reject"],
  management: ["manage", "finance", "export", "reject"],
  specialist: ["publish", "export"],
  operations: ["export"],
  self_service: [],
};

/** Verbos derivados diretamente dos CRUD declarados. */
const CRUD_DERIVED: Partial<Record<CrudPermission, ExperienceVerb[]>> = {
  approve: ["approve", "reject"],
  delete: ["delete"],
};

/**
 * Capacidades reais do perfil em um módulo. Um perfil só recebe verbos de
 * autoridade quando possui, no módulo, alguma permissão de escrita —
 * autoridade não cria acesso onde a permissão não existe.
 */
export function deriveCapabilities(
  perms: CrudPermission[],
  authority: RoleAuthorityLevel,
): Set<ExperienceVerb> {
  const caps = new Set<ExperienceVerb>();
  for (const p of perms) {
    caps.add(p as ExperienceVerb);
    for (const extra of CRUD_DERIVED[p] ?? []) caps.add(extra);
  }
  if (!caps.size) return caps;
  const writes = perms.some((p) => p === "create" || p === "update" || p === "delete" || p === "approve");
  if (writes) for (const v of AUTHORITY_VERBS[authority]) caps.add(v);
  else if (authority === "governance" || authority === "management") caps.add("export");
  return caps;
}

export const hasAll = (caps: Set<ExperienceVerb>, required: ExperienceVerb[]) =>
  required.every((v) => caps.has(v));

export const hasAny = (caps: Set<ExperienceVerb>, required: ExperienceVerb[]) =>
  required.some((v) => caps.has(v));

// ─── Categorias de Quick Action ─────────────────────────────────────────
export type QuickActionCategory =
  | "criar"
  | "editar"
  | "consultar"
  | "aprovar"
  | "financeiro"
  | "exportar"
  | "comunicacao"
  | "configuracao";

export const QUICK_ACTION_CATEGORY_VERBS: Record<QuickActionCategory, ExperienceVerb[]> = {
  criar: ["create"],
  editar: ["update"],
  consultar: ["read"],
  aprovar: ["approve"],
  financeiro: ["finance"],
  exportar: ["export"],
  comunicacao: ["manage"],
  configuracao: ["configure"],
};

export type QuickActionSpec = {
  label: string;
  category: QuickActionCategory;
  requiredVerbs: ExperienceVerb[];
};

/** Quick actions canônicas de um módulo, uma por categoria autorizada. */
export function quickActionsForModule(
  moduleName: string,
  caps: Set<ExperienceVerb>,
): QuickActionSpec[] {
  const candidates: QuickActionSpec[] = [
    { label: `Novo registro em ${moduleName}`, category: "criar", requiredVerbs: ["create"] },
    { label: `Editar ${moduleName}`, category: "editar", requiredVerbs: ["update"] },
    { label: `Aprovar pendências de ${moduleName}`, category: "aprovar", requiredVerbs: ["approve"] },
    { label: `Consultar ${moduleName}`, category: "consultar", requiredVerbs: ["read"] },
    { label: `Conciliar valores de ${moduleName}`, category: "financeiro", requiredVerbs: ["finance"] },
    { label: `Exportar dados de ${moduleName}`, category: "exportar", requiredVerbs: ["export"] },
    { label: `Notificar envolvidos em ${moduleName}`, category: "comunicacao", requiredVerbs: ["manage"] },
    { label: `Configurar ${moduleName}`, category: "configuracao", requiredVerbs: ["configure"] },
  ];
  return candidates.filter((c) => hasAll(caps, c.requiredVerbs));
}

/** Classifica uma quick action herdada (business rules) e valida os verbos. */
export function classifyQuickAction(label: string): QuickActionSpec {
  const t = normalize(label);
  const pick = (category: QuickActionCategory): QuickActionSpec => ({
    label,
    category,
    requiredVerbs: QUICK_ACTION_CATEGORY_VERBS[category],
  });
  if (/(nov[ao]|criar|cadastr|adicion|registrar|abrir|agendar|emitir)/.test(t)) return pick("criar");
  if (/(aprov|autoriz|validar|homolog|liberar)/.test(t)) return pick("aprovar");
  if (/(cobran|pagamento|financ|fatur|receb|reembols|conciliar)/.test(t)) return pick("financeiro");
  if (/(exportar|baixar|download|relatorio|imprimir)/.test(t)) return pick("exportar");
  if (/(notific|mensagem|enviar|comunic|whatsapp|email|lembrete)/.test(t)) return pick("comunicacao");
  if (/(configur|ajustar|parametr|integrar|permiss)/.test(t)) return pick("configuracao");
  if (/(editar|atualizar|alterar|reagendar|corrigir|encerrar|cancelar)/.test(t)) return pick("editar");
  return pick("consultar");
}

// ─── KPIs / Widgets ─────────────────────────────────────────────────────
export type KpiTier = "financeiro" | "gestao" | "operacao" | "pessoal";

const KPI_TIER_VERBS: Record<KpiTier, ExperienceVerb[]> = {
  financeiro: ["finance"],
  gestao: ["manage"],
  operacao: ["create"],
  pessoal: ["read"],
};

/** Verbos explícitos declarados pelo Feature Engine na fonte do KPI (#v=...#x=...). */
function parseVerbTag(text: string): { required: ExperienceVerb[]; denied: ExperienceVerb[] } | null {
  const m = /#v=([a-z,]*)#x=([a-z,]*)/.exec(text);
  if (!m) return null;
  const split = (v: string) => v.split(",").filter(Boolean) as ExperienceVerb[];
  return { required: split(m[1]), denied: split(m[2]) };
}

export function classifyKpi(text: string): { tier: KpiTier; requiredVerbs: ExperienceVerb[] } {
  const t = normalize(text);
  const tag = parseVerbTag(text);
  let tier: KpiTier = "pessoal";
  if (/(receita|lucro|faturamento|caixa|ticket|mrr|arr|margem|inadimplen|custo|despesa|pagamento|cobranca)/.test(t)) tier = "financeiro";
  else if (/(conversao|produtividade|taxa|meta|sla|churn|ocupacao|desempenho|ranking|volume total|media)/.test(t)) tier = "gestao";
  else if (/(agendamento|check|atendimento|fila|pendente|hoje|confirmac|tarefa|ordem|solicitac)/.test(t)) tier = "operacao";
  return { tier, requiredVerbs: tag?.required.length ? tag.required : KPI_TIER_VERBS[tier] };
}

export function kpiAllowed(text: string, caps: Set<ExperienceVerb>): boolean {
  const { requiredVerbs } = classifyKpi(text);
  const tag = parseVerbTag(text);
  if (tag?.denied.some((v) => caps.has(v))) return false;
  return hasAll(caps, requiredVerbs);
}

export type WidgetKindSpec = { requiredVerbs: ExperienceVerb[] };

export const WIDGET_VERBS: Record<string, ExperienceVerb[]> = {
  kpi: ["read"],
  trend: ["manage"],
  funnel: ["finance"],
  list: ["read"],
  approvals: ["approve"],
  finance: ["finance"],
};

export function widgetAllowed(kind: string, caps: Set<ExperienceVerb>): boolean {
  return hasAll(caps, WIDGET_VERBS[kind] ?? ["read"]);
}

// ─── Home interna por autoridade ────────────────────────────────────────
export const ROLE_HOME_BY_AUTHORITY: Record<RoleAuthorityLevel, { slug: string; title: string; intent: string }> = {
  governance: { slug: "gestao", title: "Gestão", intent: "Decidir com base em resultado, risco e conformidade." },
  management: { slug: "coordenacao", title: "Coordenação", intent: "Coordenar equipe, metas e execução do dia." },
  specialist: { slug: "operacao", title: "Operação", intent: "Executar o trabalho técnico e registrar entregas." },
  operations: { slug: "atendimento", title: "Atendimento", intent: "Receber, organizar e encaminhar demandas." },
  self_service: { slug: "minha-area", title: "Minha Área", intent: "Acompanhar meus dados, histórico e próximos passos." },
};

/** Rótulo de navegação orientado ao verbo dominante do perfil no módulo. */
export function navIntentLabel(moduleName: string, caps: Set<ExperienceVerb>): string {
  if (caps.has("configure")) return `Configurar ${moduleName}`;
  if (caps.has("finance")) return `Financeiro — ${moduleName}`;
  if (caps.has("approve")) return `Aprovações — ${moduleName}`;
  if (caps.has("manage")) return `Gerir ${moduleName}`;
  if (caps.has("create") || caps.has("update")) return `Registrar ${moduleName}`;
  return `Consultar ${moduleName}`;
}

export function dominantVerb(caps: Set<ExperienceVerb>): ExperienceVerb {
  for (const v of ["admin", "configure", "finance", "approve", "manage", "create", "update", "read"] as ExperienceVerb[]) {
    if (caps.has(v)) return v;
  }
  return "read";
}

function normalize(s: string): string {
  return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}
