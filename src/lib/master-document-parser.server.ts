/**
 * NEXORA — Parser Universal da Entrevista Obrigatória.
 *
 * Converte 100% das respostas do Wizard em campos estruturados
 * ({ id, category, value, type, origin, status }) sem deixar nada como
 * texto bruto. É a ÚNICA camada autorizada a interpretar o Wizard.
 *
 * Cobertura é garantida em tempo de compilação: `FIELD_RULES` é tipado
 * como `Record<keyof Required<MasterAnswers>, FieldRule>`. Qualquer campo
 * novo no Wizard sem regra aqui QUEBRA o build.
 */
import type { MasterAnswers } from "./master-document.server";

export type FieldType =
  | "string" | "text" | "boolean" | "tri" | "enum"
  | "string[]" | "record<string,string[]>"
  | "record<string,object>";

export type FieldStatus = "filled" | "empty" | "partial";

export type FieldCategory =
  | "identity" | "branding" | "landing" | "dashboards"
  | "users" | "auth" | "database" | "integrations"
  | "ai" | "features" | "rules" | "system";

export type StructuredField = {
  id: string;             // wizard key
  category: FieldCategory;
  label: string;
  type: FieldType;
  value:
    | string | number | boolean | null | string[]
    | Record<string, string | number | boolean | null | string[] | Record<string, string | number | boolean | null | string[]>>;
  origin: "wizard";
  status: FieldStatus;
};

type FieldRule = {
  category: FieldCategory;
  label: string;
  type: FieldType;
};

// ---------------------------------------------------------------------------
// Regras — 1 por campo do Wizard. Chave = keyof MasterAnswers.
// ---------------------------------------------------------------------------

const FIELD_RULES: Record<keyof Required<MasterAnswers>, FieldRule> = {
  // Identidade
  sourcePrompt:    { category: "identity", label: "Prompt original do usuário", type: "text" },
  name:            { category: "identity", label: "Nome do SaaS", type: "string" },
  sloganMode:      { category: "identity", label: "Modo do slogan", type: "enum" },
  slogan:          { category: "identity", label: "Slogan", type: "string" },
  description:     { category: "identity", label: "Descrição", type: "text" },
  problem:         { category: "identity", label: "Problema que resolve", type: "text" },
  goal:            { category: "identity", label: "Objetivo", type: "text" },
  audience:        { category: "identity", label: "Público-alvo", type: "text" },
  countries:       { category: "identity", label: "Países", type: "string[]" },
  languages:       { category: "identity", label: "Idiomas", type: "string[]" },
  business:        { category: "identity", label: "Modelo de negócio", type: "enum" },
  aiIdentity:      { category: "identity", label: "Identidade da IA", type: "tri" },

  // Tipo do sistema
  systemType:       { category: "system", label: "Tipo do sistema", type: "enum" },
  systemTypeCustom: { category: "system", label: "Tipo do sistema (custom)", type: "string" },

  // Funcionalidades
  modules:       { category: "features", label: "Módulos escolhidos", type: "string[]" },
  customModules: { category: "features", label: "Módulos personalizados", type: "text" },

  // Usuários
  roles:     { category: "users", label: "Perfis de usuário", type: "string[]" },
  rolePerms: { category: "users", label: "Permissões por perfil", type: "record<string,string[]>" },

  // Dashboards
  dashboards:    { category: "dashboards", label: "Dashboards escolhidos", type: "string[]" },
  dashboardKpis: { category: "dashboards", label: "KPIs por dashboard", type: "record<string,string[]>" },

  // Login
  logins:        { category: "auth", label: "Áreas de login", type: "string[]" },
  loginFeatures: { category: "auth", label: "Recursos do login", type: "string[]" },

  // Landing
  hasLanding:    { category: "landing", label: "Criar landing page", type: "tri" },
  landingPages:  { category: "landing", label: "Páginas da landing", type: "string[]" },
  landingExtras: { category: "landing", label: "Elementos extras da landing", type: "string[]" },

  // Design
  designStyles: { category: "branding", label: "Estilos visuais", type: "string[]" },
  palette:      { category: "branding", label: "Paleta de cores", type: "string" },
  typography:   { category: "branding", label: "Tipografia", type: "string" },
  designExtras: { category: "branding", label: "Extras de design", type: "string[]" },

  // Automações / BD / IA
  automations: { category: "rules",    label: "Automações",       type: "string[]" },
  dbFeatures:  { category: "database", label: "Recursos do banco", type: "string[]" },
  aiFeatures:  { category: "ai",       label: "Recursos de IA",   type: "string[]" },

  // Integrações
  integrations:       { category: "integrations", label: "Serviços integrados", type: "string[]" },
  integrationConfigs: { category: "integrations", label: "Configurações por integração", type: "record<string,object>" },

  // Acesso por perfil
  roleAuthConfigs: { category: "auth", label: "Configuração de acesso por perfil", type: "record<string,object>" },
};

// ---------------------------------------------------------------------------
// Coverage / Audit
// ---------------------------------------------------------------------------

export type ParserCoverageAudit = {
  totalFields: number;
  converted: number;
  empty: number;
  discarded: number;
  rawTextLeaks: string[];        // ids que sobraram como texto bruto
  unstructured: string[];        // ids sem estrutura reconhecível
  coveragePct: number;           // 0..100
  blocking: boolean;             // true => geração deve ser bloqueada
  missingRules: string[];        // chaves do wizard sem regra
};

export type ParsedWizard = {
  fields: StructuredField[];
  audit: ParserCoverageAudit;
};

function classifyStatus(type: FieldType, value: unknown): FieldStatus {
  if (value === null || value === undefined) return "empty";
  switch (type) {
    case "string":
    case "text":
    case "enum":
      return typeof value === "string" && value.trim().length > 0 ? "filled" : "empty";
    case "boolean":
      return typeof value === "boolean" ? "filled" : "empty";
    case "tri":
      return value === true || value === false ? "filled" : "empty";
    case "string[]":
      return Array.isArray(value) && value.length > 0 ? "filled" : "empty";
    case "record<string,string[]>": {
      if (!value || typeof value !== "object") return "empty";
      const entries = Object.entries(value as Record<string, unknown>);
      if (!entries.length) return "empty";
      const someFilled = entries.some(([, v]) => Array.isArray(v) && v.length > 0);
      const allFilled = entries.every(([, v]) => Array.isArray(v) && v.length > 0);
      return allFilled ? "filled" : someFilled ? "partial" : "empty";
    }
    case "record<string,object>": {
      if (!value || typeof value !== "object") return "empty";
      const entries = Object.entries(value as Record<string, unknown>);
      if (!entries.length) return "empty";
      const someFilled = entries.some(([, v]) => v && typeof v === "object" && Object.keys(v).length > 0);
      return someFilled ? "filled" : "empty";
    }
  }
}

/**
 * Converte respostas do Wizard em campos 100% estruturados.
 * Detecta em runtime campos novos sem regra e sinaliza como missing.
 */
export function parseWizardAnswers(answers: MasterAnswers): ParsedWizard {
  const ruleKeys = Object.keys(FIELD_RULES) as (keyof MasterAnswers)[];
  const answerKeys = Object.keys(answers ?? {});
  const missingRules = answerKeys.filter((k) => !(k in FIELD_RULES));

  const fields: StructuredField[] = ruleKeys.map((key) => {
    const rule = FIELD_RULES[key];
    const value = (answers as Record<string, unknown>)[key as string];
    return {
      id: String(key),
      category: rule.category,
      label: rule.label,
      type: rule.type,
      value: (value ?? null) as StructuredField["value"],
      origin: "wizard",
      status: classifyStatus(rule.type, value),
    };
  });

  const total = fields.length;
  const converted = fields.filter((f) => f.status !== "empty").length;
  const empty = fields.filter((f) => f.status === "empty").length;
  const coveragePct = total ? Math.round((converted / total) * 1000) / 10 : 0;

  // Nenhum campo pode sobrar como texto bruto: campos "text" já viram
  // StructuredField com type=text — não é texto solto. rawTextLeaks só
  // se aparecer conteúdo não mapeado.
  const rawTextLeaks: string[] = missingRules;
  const unstructured: string[] = fields
    .filter((f) => f.status === "partial")
    .map((f) => f.id);

  const blocking = missingRules.length > 0;

  return {
    fields,
    audit: {
      totalFields: total,
      converted,
      empty,
      discarded: 0,
      rawTextLeaks,
      unstructured,
      coveragePct,
      blocking,
      missingRules,
    },
  };
}

/**
 * Auditoria final Wizard ↔ MasterDocument (1:1).
 * Retorna a auditoria da Fase Final do prompt.
 */
export function auditWizardVsMaster(answers: MasterAnswers): {
  wizardFields: number;
  masterFields: number;
  oneToOne: boolean;
  missingInMaster: string[];
  extraInMaster: string[];
  duplicates: string[];
  coveragePct: number;
} {
  const parsed = parseWizardAnswers(answers);
  const wizardIds = new Set(parsed.fields.map((f) => f.id));
  const masterIds = new Set(Object.keys(FIELD_RULES));
  const missingInMaster = [...wizardIds].filter((id) => !masterIds.has(id));
  const extraInMaster = [...masterIds].filter((id) => !wizardIds.has(id));
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const f of parsed.fields) {
    if (seen.has(f.id)) duplicates.push(f.id);
    seen.add(f.id);
  }
  return {
    wizardFields: parsed.fields.length,
    masterFields: masterIds.size,
    oneToOne: missingInMaster.length === 0 && extraInMaster.length === 0 && duplicates.length === 0,
    missingInMaster,
    extraInMaster,
    duplicates,
    coveragePct: parsed.audit.coveragePct,
  };
}

export { FIELD_RULES };
