/**
 * NEXORA — PROJECT OVERVIEW BRAIN (bloco 1), PROJECT BRAIN (bloco 2)
 * e PROJECT MEMORY (bloco 18).
 *
 * Toda informação vem do estado real do projeto. Quando o dado não existe,
 * ele é reportado em `unavailable` — nunca inventado.
 */
import { loadProjectContext, type ProjectSnapshot } from "./context-engine.server";
import { report, type BrainReport, type Db, type Finding } from "./types";

export type ProjectOverview = {
  projectId: string;
  name: string | null;
  status: string | null;
  intent: string | null;
  progress: { total: number; completed: number; percent: number } | null;
  tasks: { planning: number; building: number; testing: number; completed: number; blocked: number } | null;
  errors: number;
  warnings: number;
  quality: Record<string, unknown> | null;
  deploy: { runtimeStatus: string | null; lastSynchronizedAt: string | null } | null;
  activity: { versions: number; lastVersionAt: string | null };
  pages: number;
  components: number;
};

export async function buildProjectOverview(db: Db, projectId: string): Promise<BrainReport<ProjectOverview>> {
  const snap = await loadProjectContext(db, projectId, [
    "project",
    "pages",
    "components",
    "tasks",
    "runtime",
    "history",
    "master_document",
  ]);

  const unavailable: string[] = [];
  const findings: Finding[] = [];

  if (!snap.project) {
    findings.push({ level: "error", code: "PROJECT_NOT_FOUND", message: "Projeto inexistente ou sem acesso." });
  }

  const tasks = snap.tasks ?? [];
  const count = (s: string) => tasks.filter((t) => t.state === s).length;
  const taskStats = tasks.length
    ? {
        planning: count("planning"),
        building: count("building"),
        testing: count("testing"),
        completed: count("completed"),
        blocked: count("blocked") + count("failed"),
      }
    : null;
  if (!taskStats) unavailable.push("tasks");

  const failed = tasks.filter((t) => t.state === "failed");
  for (const t of failed) {
    findings.push({ level: "error", code: "TASK_FAILED", message: `Tarefa falhou: ${t.title}` });
  }

  const audit = (snap.masterDocument?.["audit"] as Record<string, unknown> | undefined) ?? null;
  if (!audit) unavailable.push("quality");

  const progress = tasks.length
    ? {
        total: tasks.length,
        completed: count("completed"),
        percent: Math.round((count("completed") / tasks.length) * 100),
      }
    : null;
  if (!progress) unavailable.push("progress");

  if (!snap.runtime) unavailable.push("deploy");

  const overview: ProjectOverview = {
    projectId,
    name: snap.project?.["name"] ?? null,
    status: snap.project?.["status"] ?? null,
    intent: snap.project?.["experience_type"] ?? null,
    progress,
    tasks: taskStats,
    errors: findings.filter((f) => f.level === "error").length,
    warnings: findings.filter((f) => f.level === "warning").length,
    quality: audit,
    deploy: snap.runtime
      ? {
          runtimeStatus: snap.runtime["runtime_status"] ?? null,
          lastSynchronizedAt: snap.runtime["last_synchronized_at"] ?? null,
        }
      : null,
    activity: {
      versions: snap.history?.length ?? 0,
      lastVersionAt: snap.history?.[0]?.["created_at"] ?? null,
    },
    pages: snap.pages?.length ?? 0,
    components: snap.components?.length ?? 0,
  };

  return report("project_overview", overview, findings, unavailable);
}

export type ProjectKnowledge = {
  objective: string | null;
  requirements: number;
  architecture: Record<string, unknown> | null;
  pages: { slug: string; title: string; status: string }[];
  components: { type: string; count: number }[];
  decisions: { category: string; content: string; created_at: string }[];
  tasks: number;
  history: { version_number: number; prompt: string | null; created_at: string }[];
};

/** PROJECT BRAIN — conhecimento consolidado e real do projeto. */
export async function buildProjectBrain(db: Db, projectId: string): Promise<BrainReport<ProjectKnowledge>> {
  const snap = await loadProjectContext(db, projectId, [
    "project",
    "pages",
    "components",
    "requirements",
    "tasks",
    "memory",
    "history",
    "master_document",
  ]);

  const unavailable: string[] = [];
  const byType = new Map<string, number>();
  for (const c of snap.components ?? []) {
    const t = String(c["type"] ?? "unknown");
    byType.set(t, (byType.get(t) ?? 0) + 1);
  }

  const architecture = (snap.project?.["architecture_plan"] as Record<string, unknown> | null) ?? null;
  if (!architecture) unavailable.push("architecture");
  if (!(snap.memory ?? []).length) unavailable.push("decisions");

  const knowledge: ProjectKnowledge = {
    objective: snap.project?.["primary_goal"] ?? snap.project?.["source_prompt"] ?? null,
    requirements: snap.requirements?.length ?? 0,
    architecture,
    pages: (snap.pages ?? []).map((p) => ({
      slug: String(p["slug"]),
      title: String(p["title"] ?? p["slug"]),
      status: String(p["status"] ?? "unknown"),
    })),
    components: [...byType.entries()].map(([type, count]) => ({ type, count })),
    decisions: (snap.memory ?? []).slice(0, 50).map((m) => ({
      category: String(m["category"]),
      content: String(m["content"]),
      created_at: String(m["created_at"]),
    })),
    tasks: snap.tasks?.length ?? 0,
    history: (snap.history ?? []).map((h) => ({
      version_number: Number(h["version_number"]),
      prompt: (h["prompt"] as string) ?? null,
      created_at: String(h["created_at"]),
    })),
  };

  return report("project", knowledge, [], unavailable);
}

/** PROJECT MEMORY — persistência de decisões, regras e preferências. */
export async function rememberProjectFact(
  db: Db,
  userId: string,
  input: { projectId: string; category: string; content: string; metadata?: Record<string, unknown> },
) {
  const { data, error } = await db
    .from("project_memory")
    .insert({
      project_id: input.projectId,
      user_id: userId,
      category: input.category,
      content: input.content,
      metadata: input.metadata ?? {},
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function recallProjectMemory(db: Db, projectId: string, category?: string) {
  let q = db.from("project_memory").select("*").eq("project_id", projectId).order("created_at", { ascending: false });
  if (category) q = q.eq("category", category);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as Record<string, unknown>[];
}

export const ProjectBrain = { buildProjectOverview, buildProjectBrain, rememberProjectFact, recallProjectMemory };
export type { ProjectSnapshot };
