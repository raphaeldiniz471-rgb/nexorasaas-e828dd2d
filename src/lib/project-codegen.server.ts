/**
 * NEXORA — PROJECT CODEGEN PERSISTENCE (server-only).
 *
 * Materializa `system_specs.manifest` em arquivos de código reais
 * (`generateSystemCode`) e persiste em `project_code_builds` + `project_files`
 * com versionamento incremental por projeto.
 *
 * O SystemRenderEngine permanece intacto: esta camada é aditiva.
 */
import { generateSystemCode, CODEGEN_VERSION, type GeneratedFile } from "./codegen/system-codegen";

type Supa = {
  from: (t: string) => any;
};

export type CodeBuildSummary = {
  ok: boolean;
  reason?: string;
  buildId?: string;
  buildVersion?: number;
  specVersion?: number | null;
  fileCount: number;
  totalBytes: number;
  paths: string[];
};

/** Gera e persiste uma nova build de código para o projeto. */
export async function buildAndPersistProjectCode(
  supabase: Supa,
  projectId: string,
  userId: string,
  opts: { projectName?: string } = {},
): Promise<CodeBuildSummary> {
  const empty = { fileCount: 0, totalBytes: 0, paths: [] as string[] };

  const { data: spec } = await supabase
    .from("system_specs")
    .select("id,version,manifest,user_id")
    .eq("project_id", projectId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!spec || !spec.manifest) return { ok: false, reason: "NO_SPEC", ...empty };

  const owner = (spec.user_id as string | undefined) ?? userId;
  const manifest = spec.manifest as Record<string, unknown>;

  let result;
  try {
    result = generateSystemCode(manifest, opts.projectName ?? "Projeto Nexora");
  } catch (e) {
    return { ok: false, reason: `CODEGEN_FAILED: ${(e as Error).message}`, ...empty };
  }
  if (!result.files.length) return { ok: false, reason: "NO_FILES_EMITTED", ...empty };

  const { data: prev } = await supabase
    .from("project_code_builds")
    .select("build_version")
    .eq("project_id", projectId)
    .order("build_version", { ascending: false })
    .limit(1)
    .maybeSingle();
  const buildVersion = ((prev?.build_version as number | undefined) ?? 0) + 1;

  const { data: buildRow, error: buildErr } = await supabase
    .from("project_code_builds")
    .insert({
      project_id: projectId,
      user_id: owner,
      spec_id: spec.id as string,
      spec_version: (spec.version as number) ?? null,
      build_version: buildVersion,
      file_count: result.stats.fileCount,
      total_bytes: result.stats.totalBytes,
      generator_version: CODEGEN_VERSION,
      summary: result.stats,
    })
    .select("id")
    .single();

  if (buildErr || !buildRow) {
    return { ok: false, reason: `BUILD_INSERT_FAILED: ${buildErr?.message ?? "unknown"}`, ...empty };
  }
  const buildId = buildRow.id as string;

  const rows = result.files.map((f: GeneratedFile) => ({
    project_id: projectId,
    user_id: owner,
    build_id: buildId,
    build_version: buildVersion,
    path: f.path,
    language: f.language,
    content: f.content,
    bytes: f.content.length,
  }));

  // Insere em lotes para não exceder limites de payload.
  for (let i = 0; i < rows.length; i += 40) {
    const chunk = rows.slice(i, i + 40);
    const { error } = await supabase.from("project_files").insert(chunk);
    if (error) {
      return { ok: false, reason: `FILES_INSERT_FAILED: ${error.message}`, ...empty };
    }
  }

  return {
    ok: true,
    buildId,
    buildVersion,
    specVersion: (spec.version as number) ?? null,
    fileCount: result.stats.fileCount,
    totalBytes: result.stats.totalBytes,
    paths: result.files.map((f) => f.path),
  };
}
