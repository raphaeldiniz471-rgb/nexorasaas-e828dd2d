/**
 * NEXORA — PROJECT BRAINS (Fase 1) — contratos compartilhados.
 *
 * Camada de inteligência do Criador de Projetos. Todos os cérebros leem
 * SOMENTE dados reais do projeto (Supabase + motores já existentes).
 * Nenhum dado sintético é produzido.
 */

/** Cliente Supabase já autenticado (RLS como o usuário). */
export type Db = {
  from: (table: string) => any;
  rpc?: (fn: string, args?: Record<string, unknown>) => any;
};

export type BrainId =
  | "project_overview"
  | "project"
  | "requirements"
  | "architecture"
  | "architecture_map"
  | "design"
  | "ux"
  | "component"
  | "frontend"
  | "backend"
  | "database"
  | "auth"
  | "api"
  | "integration"
  | "agent"
  | "agent_supervisor"
  | "context_engine"
  | "project_memory"
  | "requirements_system"
  | "task_system"
  | "task_dependency_graph"
  | "change_impact"
  | "component_intelligence"
  | "database_intelligence"
  | "api_intelligence"
  // ── Fase 2 (blocos 26-50) ────────────────────────────────────────────────
  | "testing"
  | "regression"
  | "debug"
  | "auto_fix"
  | "security"
  | "security_gate"
  | "quality"
  | "quality_gate"
  | "responsive"
  | "performance"
  | "seo"
  | "accessibility"
  | "version"
  | "diff"
  | "rollback"
  | "environment"
  | "deployment"
  | "post_deploy"
  | "domain"
  | "domain_manager"
  | "domain_health";

export type Finding = {
  level: "info" | "warning" | "error";
  code: string;
  message: string;
};

export type BrainReport<T = Record<string, unknown>> = {
  brain: BrainId;
  ok: boolean;
  /** dados reais coletados; vazio quando o projeto ainda não tem o dado */
  data: T;
  findings: Finding[];
  /** o que o cérebro NÃO conseguiu avaliar por ausência de dado real */
  unavailable: string[];
};

export const report = <T>(
  brain: BrainId,
  data: T,
  findings: Finding[] = [],
  unavailable: string[] = [],
): BrainReport<T> => ({
  brain,
  ok: !findings.some((f) => f.level === "error"),
  data,
  findings,
  unavailable,
});

export type TaskLayer = "database" | "backend" | "frontend" | "testing" | "deploy";
export type TaskState = "planning" | "building" | "testing" | "completed" | "blocked" | "failed";

export const TASK_LAYER_ORDER: TaskLayer[] = ["database", "backend", "frontend", "testing", "deploy"];
