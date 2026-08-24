/**
 * NEXORA — ECOSSISTEMA DO PROJETO (helpers server-only).
 * Nenhum dado simulado: todos os cálculos usam o estado persistido.
 */
type Db = { from: (t: string) => any; rpc?: (fn: string, args?: Record<string, unknown>) => any };

export type ProjectGuard = {
  id: string;
  name: string;
  user_id: string;
  organization_id: string | null;
  current_version_id: string | null;
  published_version_id: string | null;
  published_version_number: number | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  status: string | null;
  category: string | null;
};

/** Garante que o projeto pertence ao usuário autenticado. Fonte: banco. */
export async function assertProjectOwner(db: Db, projectId: string, userId: string): Promise<ProjectGuard> {
  const { data } = await db
    .from("ai_builder_projects")
    .select(
      "id,name,user_id,organization_id,current_version_id,published_version_id,published_version_number,published_at,created_at,updated_at,status,category",
    )
    .eq("id", projectId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) throw new Error("PROJECT_NOT_FOUND_OR_FORBIDDEN");
  return data as ProjectGuard;
}

export async function recordAudit(
  db: Db,
  input: {
    projectId: string | null;
    organizationId?: string | null;
    userId: string;
    action: string;
    entity: string;
    entityId?: string | null;
    result?: string;
    metadata?: Record<string, unknown>;
  },
) {
  await db.from("project_audit_events").insert({
    project_id: input.projectId,
    organization_id: input.organizationId ?? null,
    user_id: input.userId,
    action: input.action,
    entity: input.entity,
    entity_id: input.entityId ?? null,
    result: input.result ?? "ok",
    metadata: input.metadata ?? {},
  });
}

/** Configurações do projeto (cria com defaults reais na primeira leitura). */
export async function ensureProjectSettings(db: Db, projectId: string, userId: string) {
  const { data } = await db.from("project_settings").select("*").eq("project_id", projectId).maybeSingle();
  if (data) return data;
  const { data: created } = await db
    .from("project_settings")
    .insert({ project_id: projectId, user_id: userId })
    .select("*")
    .maybeSingle();
  return created ?? { project_id: projectId, user_id: userId, auto_publish: false, seo: {}, preferences: {} };
}

/** Validação estática de habilidade importada. Nunca executa o código. */
export function analyseSkillManifest(raw: string, sourceUrl: string) {
  const risky: string[] = [];
  const patterns: [RegExp, string][] = [
    [/child_process|execSync|spawnSync/i, "EXECUCAO_DE_PROCESSO"],
    [/eval\s*\(|new\s+Function\s*\(/i, "AVALIACAO_DINAMICA"],
    [/service_role|SERVICE_ROLE_KEY/i, "TENTATIVA_DE_CHAVE_PRIVILEGIADA"],
    [/process\.env/i, "LEITURA_DE_AMBIENTE"],
    [/rm\s+-rf|DROP\s+TABLE|TRUNCATE\s+/i, "OPERACAO_DESTRUTIVA"],
    [/fetch\((['"`])https?:\/\/(?!raw\.githubusercontent|api\.github)/i, "EGRESSO_NAO_AUTORIZADO"],
  ];
  for (const [re, code] of patterns) if (re.test(raw)) risky.push(code);

  let manifest: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object") manifest = parsed as Record<string, unknown>;
  } catch {
    // manifesto textual (SKILL.md) — permitido, apenas não estruturado
  }

  const allowed = [
    "READ_PROJECT",
    "WRITE_PROJECT",
    "READ_FILES",
    "WRITE_FILES",
    "RUN_BUILD",
    "RUN_TESTS",
    "READ_DATABASE",
    "WRITE_DATABASE",
    "READ_DOMAINS",
    "MANAGE_DOMAINS",
  ];
  const requested = Array.isArray(manifest.permissions) ? (manifest.permissions as unknown[]).map(String) : [];
  const invalid = requested.filter((p) => !allowed.includes(p));
  if (invalid.length) risky.push("PERMISSAO_DESCONHECIDA");

  const status = risky.length ? "QUARANTINED" : "VALIDATED";
  return {
    status,
    manifest,
    permissions: requested.filter((p) => allowed.includes(p)),
    tools: Array.isArray(manifest.tools) ? manifest.tools : [],
    dependencies: Array.isArray(manifest.dependencies) ? manifest.dependencies : [],
    validation: {
      sourceUrl,
      bytes: raw.length,
      risky,
      invalidPermissions: invalid,
      checkedAt: new Date().toISOString(),
      sandboxExecuted: false,
    },
  };
}

/** Consistência real entre estados persistidos. */
export async function computeIntegrity(db: Db, projectId: string, project: ProjectGuard) {
  const [{ data: versions }, { data: builds }, { data: published }, { data: runtime }] = await Promise.all([
    db.from("ai_builder_versions").select("id,version_number").eq("project_id", projectId).order("version_number", { ascending: false }).limit(1),
    db.from("project_code_builds").select("id,build_version,status,spec_version").eq("project_id", projectId).order("build_version", { ascending: false }).limit(1),
    db.from("published_sites").select("id,slug,is_published,updated_at").eq("project_id", projectId).maybeSingle(),
    db.from("project_runtime_states").select("spec_version,runtime_status").eq("project_id", projectId).maybeSingle(),
  ]);

  const latestVersion = versions?.[0] ?? null;
  const latestBuild = builds?.[0] ?? null;
  const issues: { code: string; detail: string }[] = [];

  if (project.current_version_id && latestVersion && project.current_version_id !== latestVersion.id) {
    issues.push({ code: "CURRENT_VERSION_DRIFT", detail: "current_version_id não aponta para a versão mais recente." });
  }
  if (latestBuild?.status && latestBuild.status !== "success") {
    issues.push({ code: "BUILD_FAILED", detail: `Última build (v${latestBuild.build_version}) está ${latestBuild.status}.` });
  }
  if (runtime?.spec_version && latestBuild?.spec_version && runtime.spec_version !== latestBuild.spec_version) {
    issues.push({ code: "CODE_STALE", detail: "Código gerado é de uma versão anterior do projeto." });
  }
  if (published && project.published_version_number == null) {
    issues.push({ code: "PUBLISHED_VERSION_UNKNOWN", detail: "Existe publicação sem versão registrada." });
  }

  return {
    latestVersion,
    latestBuild,
    published: published ?? null,
    runtime: runtime ?? null,
    ok: issues.length === 0,
    issues,
  };
}
