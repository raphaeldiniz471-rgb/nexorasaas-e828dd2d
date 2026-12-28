/**
 * NEXORA — CONTEXT ENGINE (bloco 17).
 *
 * Recupera SOMENTE o contexto relevante para uma tarefa/pergunta.
 * Nunca carrega o projeto inteiro sem necessidade: cada escopo é opt-in.
 */
import type { Db } from "./types";

export type ContextScope =
  | "project"
  | "pages"
  | "components"
  | "requirements"
  | "tasks"
  | "memory"
  | "history"
  | "runtime"
  | "master_document";

export type ProjectSnapshot = {
  projectId: string;
  project?: Record<string, any> | null;
  pages?: Record<string, any>[];
  components?: Record<string, any>[];
  requirements?: Record<string, any>[];
  tasks?: Record<string, any>[];
  memory?: Record<string, any>[];
  history?: Record<string, any>[];
  runtime?: Record<string, any> | null;
  masterDocument?: Record<string, any> | null;
  loadedScopes: ContextScope[];
};

const RELEVANCE: Record<string, ContextScope[]> = {
  design: ["project", "pages", "components"],
  ux: ["project", "pages", "components"],
  frontend: ["project", "pages", "components"],
  backend: ["project", "master_document", "requirements"],
  database: ["project", "master_document"],
  auth: ["project", "master_document"],
  api: ["project", "master_document"],
  architecture: ["project", "pages", "master_document", "requirements"],
  overview: ["project", "pages", "tasks", "runtime", "history"],
  planning: ["project", "requirements", "tasks", "memory"],
};

/** Deriva os escopos mínimos para um tipo de tarefa (fallback conservador). */
export function scopesForTask(kind: string): ContextScope[] {
  const key = Object.keys(RELEVANCE).find((k) => kind.toLowerCase().includes(k));
  return key ? RELEVANCE[key]! : ["project"];
}

/** Carrega apenas os escopos pedidos. Dados 100% reais, sem placeholders. */
export async function loadProjectContext(
  db: Db,
  projectId: string,
  scopes: ContextScope[],
): Promise<ProjectSnapshot> {
  const snap: ProjectSnapshot = { projectId, loadedScopes: [] };
  const want = new Set(scopes);

  if (want.has("project")) {
    const { data } = await db.from("ai_builder_projects").select("*").eq("id", projectId).maybeSingle();
    snap.project = data ?? null;
    snap.loadedScopes.push("project");
  }

  if (want.has("pages") || want.has("components")) {
    const { data: pages } = await db
      .from("builder_pages")
      .select("*")
      .eq("project_id", projectId)
      .order("order_index", { ascending: true });
    const loadedPages: Record<string, any>[] = pages ?? [];
    snap.pages = loadedPages;
    snap.loadedScopes.push("pages");

    if (want.has("components") && loadedPages.length) {
      const ids = loadedPages.map((p: any) => p.id);
      const { data: comps } = await db
        .from("page_components")
        .select("*")
        .in("page_id", ids)
        .order("order_index", { ascending: true });
      snap.components = comps ?? [];
      snap.loadedScopes.push("components");
    } else if (want.has("components")) {
      snap.components = [];
      snap.loadedScopes.push("components");
    }
  }

  if (want.has("requirements")) {
    const { data } = await db
      .from("project_requirements")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false });
    snap.requirements = data ?? [];
    snap.loadedScopes.push("requirements");
  }

  if (want.has("tasks")) {
    const { data } = await db
      .from("project_tasks")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: true });
    snap.tasks = data ?? [];
    snap.loadedScopes.push("tasks");
  }

  if (want.has("memory")) {
    const { data } = await db
      .from("project_memory")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(200);
    snap.memory = data ?? [];
    snap.loadedScopes.push("memory");
  }

  if (want.has("history")) {
    const { data } = await db
      .from("ai_builder_versions")
      .select("id, version_number, prompt, created_at")
      .eq("project_id", projectId)
      .order("version_number", { ascending: false })
      .limit(30);
    snap.history = data ?? [];
    snap.loadedScopes.push("history");
  }

  if (want.has("runtime")) {
    const { data } = await db
      .from("project_runtime_states")
      .select("*")
      .eq("project_id", projectId)
      .maybeSingle();
    snap.runtime = data ?? null;
    snap.loadedScopes.push("runtime");
  }

  if (want.has("master_document")) {
    const { data } = await db
      .from("project_master_documents")
      .select("*")
      .eq("project_id", projectId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    snap.masterDocument = data ?? null;
    snap.loadedScopes.push("master_document");
  }

  return snap;
}

export const ContextEngine = { scopesForTask, loadProjectContext };
