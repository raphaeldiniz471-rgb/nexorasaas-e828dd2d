/**
 * NEXORA — PERSISTÊNCIA DO CODEGEN SEMÂNTICO (server-only).
 *
 * Fonte da verdade: `builder_pages` + `page_components` (o MESMO que o Preview
 * lê e que o Chat Edit Engine muta) + `system_specs.manifest` (contrato de
 * dados: entidades, permissões, flows, tokens).
 *
 * Pipeline: normalizar contrato → compilar código → versionar atomicamente →
 * persistir arquivos imutáveis. Falha = erro explícito e bloqueante, nunca
 * build "vazia válida".
 */
import { compileSemanticSystem, CODEGEN_VERSION } from "./codegen/semantic-codegen";
import { normalizeSemanticSystem, type RawPage, type RawRuntime } from "./codegen/semantic-normalizer";
import { CodegenError } from "./codegen/semantic-contract";
import type { GeneratedFile } from "./codegen/file-types";

type Supa = {
  from: (t: string) => any;
  rpc: (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
};

export type CodeBuildSummary = {
  ok: boolean;
  reason?: string;
  code?: string;
  buildId?: string;
  buildVersion?: number;
  specVersion?: number | null;
  fileCount: number;
  totalBytes: number;
  paths: string[];
  stats?: Record<string, unknown>;
};

const EMPTY = { fileCount: 0, totalBytes: 0, paths: [] as string[] };

/** Carrega o contrato materializado (fonte comum com o Preview). */
async function loadRawPages(supabase: Supa, projectId: string): Promise<RawPage[]> {
  const { data: pages } = await supabase
    .from("builder_pages")
    .select("id,slug,title,order_index,meta")
    .eq("project_id", projectId)
    .order("order_index", { ascending: true });

  const list = (pages ?? []) as Array<{ id: string; slug: string; title: string; order_index: number; meta: Record<string, unknown> | null }>;
  if (!list.length) return [];

  const { data: comps } = await supabase
    .from("page_components")
    .select("page_id,type,content,order_index")
    .in("page_id", list.map((p) => p.id))
    .order("order_index", { ascending: true });

  const byPage = new Map<string, Array<{ type: string; content: Record<string, unknown> | null; order_index: number }>>();
  for (const c of (comps ?? []) as Array<{ page_id: string; type: string; content: Record<string, unknown> | null; order_index: number }>) {
    byPage.set(c.page_id, [...(byPage.get(c.page_id) ?? []), { type: c.type, content: c.content, order_index: c.order_index }]);
  }

  return list.map((p, i) => ({
    id: p.id,
    slug: String(p.slug ?? ""),
    title: String(p.title ?? p.slug ?? ""),
    order_index: typeof p.order_index === "number" ? p.order_index : i,
    meta: p.meta ?? null,
    components: byPage.get(p.id) ?? [],
  }));
}

/**
 * Carrega as linhas de runtime que o Preview consome (roles, permissões,
 * estados, flows). São a fonte de verdade quando existirem — o manifest pode
 * estar defasado após edições no Chat Edit Engine.
 */
async function loadRuntime(supabase: Supa, specId: string): Promise<RawRuntime> {
  const table = async (name: string) => {
    const { data } = await supabase.from(name).select("*").eq("spec_id", specId);
    return (data ?? []) as Array<Record<string, unknown>>;
  };
  const [roles, permissions, states, flows] = await Promise.all([
    table("system_roles"),
    table("system_permissions"),
    table("system_states"),
    table("system_flows"),
  ]);
  return { roles, permissions, states, flows };
}

/** Registra uma build reprovada — falha nunca fica invisível na auditoria. */
async function recordFailure(
  supabase: Supa,
  args: { projectId: string; userId: string; specId?: string | null; specVersion?: number | null; code: string; reason: string },
): Promise<void> {
  try {
    const { data: next } = await supabase.rpc("nexora_next_code_build_version", { _project_id: args.projectId });
    await supabase.from("project_code_builds").insert({
      project_id: args.projectId,
      user_id: args.userId,
      spec_id: args.specId ?? null,
      spec_version: args.specVersion ?? null,
      build_version: typeof next === "number" ? next : 0,
      status: "failed",
      failure_code: args.code,
      failure_detail: args.reason.slice(0, 2000),
      file_count: 0,
      total_bytes: 0,
      generator_version: CODEGEN_VERSION,
      summary: {},
    });
  } catch {
    /* auditoria de falha nunca deve mascarar o erro original */
  }
}


/**
 * Reaplica, sobre o código recém-compilado, as operações que o usuário fez
 * pelo Chat Edit. Mutação in-place nos arquivos; retorna o log do que voltou.
 */
async function replayChatEdits(
  supabase: Supa,
  projectId: string,
  files: GeneratedFile[],
): Promise<string[]> {
  const { data: current } = await supabase
    .from("project_code_builds")
    .select("summary")
    .eq("project_id", projectId)
    .in("status", ["success", "superseded"])
    .order("build_version", { ascending: false })
    .limit(1)
    .maybeSingle();

  const summary = (current?.summary as Record<string, unknown> | null) ?? null;
  const ops = Array.isArray(summary?.["chatEditOps"]) ? (summary!["chatEditOps"] as unknown[]) : [];
  if (!ops.length) return [];

  const { applyCodeEdit } = await import("./code-chat-edit.server");
  const outcome = applyCodeEdit(files, ops as never);
  outcome.files.forEach((f, i) => {
    if (files[i]) files[i].content = f.content;
  });
  return outcome.changes;
}

/** Gera e persiste uma nova build de código real para o projeto. */
export async function buildAndPersistProjectCode(
  supabase: Supa,
  projectId: string,
  userId: string,
  opts: { projectName?: string } = {},
): Promise<CodeBuildSummary> {
  const { data: spec } = await supabase
    .from("system_specs")
    .select("id,version,manifest,user_id")
    .eq("project_id", projectId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!spec || !spec.manifest) return { ok: false, code: "NO_SPEC", reason: "NO_SPEC", ...EMPTY };

  const owner = (spec.user_id as string | undefined) ?? userId;
  const manifest = spec.manifest as Record<string, unknown>;

  const specId = (spec.id as string | undefined) ?? null;
  const specVersion = (spec.version as number | undefined) ?? null;

  let rawPages = await loadRawPages(supabase, projectId);
  if (!rawPages.length) {
    const { materializeProjectPages } = await import("./materialize-project.server");
    const recovered = await materializeProjectPages(supabase as never, projectId, owner);
    if (recovered.ok) rawPages = await loadRawPages(supabase, projectId);
  }
  if (!rawPages.length) {
    const reason = "NO_MATERIALIZED_PAGES: projeto sem páginas materializadas — Preview e código não têm fonte comum.";
    await recordFailure(supabase, { projectId, userId: owner, specId, specVersion, code: "NO_MATERIALIZED_PAGES", reason });
    return { ok: false, code: "NO_MATERIALIZED_PAGES", reason, ...EMPTY };
  }

  const runtime = specId ? await loadRuntime(supabase, specId) : {};

  let result;
  try {
    const system = normalizeSemanticSystem({
      projectName: opts.projectName ?? "Projeto Nexora",
      specVersion,
      manifest,
      pages: rawPages,
      runtime,
    });
    result = compileSemanticSystem(system);
  } catch (e) {
    const err = e as Error;
    const code = e instanceof CodegenError ? e.code : "CODEGEN_BUILD_FAILED";
    await recordFailure(supabase, { projectId, userId: owner, specId, specVersion, code, reason: err.message });
    return { ok: false, code, reason: err.message, ...EMPTY };
  }

  // REGERAÇÃO NÃO APAGA EDIÇÃO — as operações aplicadas via Chat Edit ficam
  // registradas na build corrente e são reaplicadas sobre o código recém
  // compilado. Sem isso, recompilar sobrescreveria o trabalho do usuário.
  const replay = await replayChatEdits(supabase, projectId, result.files);
  if (replay.length) {
    (result.stats as unknown as Record<string, unknown>)["chatEditsReplayed"] = replay;
  }




  // Versionamento com retry: o número é reservado pelo RPC e o INSERT confirma.
  // Em corrida, a violação de unicidade dispara nova tentativa (nunca build perdida).
  let buildVersion = 0;
  let buildRow: { id: string } | null = null;
  let lastReason = "";
  for (let attempt = 0; attempt < 8 && !buildRow; attempt++) {
    const { data: nextVersion, error: versionErr } = await supabase.rpc("nexora_next_code_build_version", {
      _project_id: projectId,
    });
    if (versionErr || typeof nextVersion !== "number") {
      lastReason = `VERSION_RPC_FAILED: ${versionErr?.message ?? "retorno inválido"}`;
      continue;
    }
    buildVersion = nextVersion + attempt;

    const { data: row, error: buildErr } = await supabase
      .from("project_code_builds")
      .insert({
        project_id: projectId,
        user_id: owner,
        spec_id: specId,
        spec_version: specVersion,
        build_version: buildVersion,
        status: "success",
        file_count: result.stats.fileCount,
        total_bytes: result.stats.totalBytes,
        generator_version: CODEGEN_VERSION,
        summary: result.stats,

      })
      .select("id")
      .single();

    if (!buildErr && row) {
      buildRow = row as { id: string };
      break;
    }
    lastReason = `BUILD_INSERT_FAILED: ${buildErr?.message ?? "unknown"}`;
    if (!/duplicate key|unique constraint/i.test(buildErr?.message ?? "")) break;
  }

  if (!buildRow) {
    const reason = lastReason || "BUILD_INSERT_FAILED";
    await recordFailure(supabase, { projectId, userId: owner, specId, specVersion, code: "CODEGEN_PERSISTENCE_FAILED", reason });
    return { ok: false, code: "CODEGEN_PERSISTENCE_FAILED", reason, ...EMPTY };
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

  for (let i = 0; i < rows.length; i += 40) {
    const chunk = rows.slice(i, i + 40);
    const { error } = await supabase.from("project_files").insert(chunk);
    if (error) {
      const reason = `FILES_INSERT_FAILED: ${error.message}`;
      await supabase
        .from("project_code_builds")
        .update({ status: "failed", failure_code: "CODEGEN_PERSISTENCE_FAILED", failure_detail: reason.slice(0, 2000) })
        .eq("id", buildId);
      return { ok: false, code: "CODEGEN_PERSISTENCE_FAILED", reason, ...EMPTY };
    }
  }

  // Builds anteriores de sucesso passam a "superseded" — o histórico continua
  // recuperável (rollback), mas só existe uma build corrente.
  await supabase
    .from("project_code_builds")
    .update({ status: "superseded" })
    .eq("project_id", projectId)
    .eq("status", "success")
    .neq("id", buildId);

  return {
    ok: true,
    buildId,
    buildVersion,
    specVersion,

    fileCount: result.stats.fileCount,
    totalBytes: result.stats.totalBytes,
    paths: result.files.map((f) => f.path),
    stats: result.stats as unknown as Record<string, unknown>,
  };
}

/**
 * Estado da build corrente: aponta se o código persistido está DEFASADO em
 * relação à versão atual do SystemSpec (edições feitas após a última geração).
 */
export async function getProjectCodeStatus(
  supabase: Supa,
  projectId: string,
): Promise<{
  specVersion: number | null;
  buildVersion: number | null;
  buildSpecVersion: number | null;
  stale: boolean;
  lastFailure: { code: string; detail: string | null } | null;
}> {
  const { data: spec } = await supabase
    .from("system_specs")
    .select("version")
    .eq("project_id", projectId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: latest } = await supabase
    .from("project_code_builds")
    .select("build_version,spec_version,status,failure_code,failure_detail")
    .eq("project_id", projectId)
    .order("build_version", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: success } = await supabase
    .from("project_code_builds")
    .select("build_version,spec_version")
    .eq("project_id", projectId)
    .in("status", ["success", "superseded"])
    .order("build_version", { ascending: false })
    .limit(1)
    .maybeSingle();

  const specVersion = (spec?.version as number | undefined) ?? null;
  const buildVersion = (success?.build_version as number | undefined) ?? null;
  const buildSpecVersion = (success?.spec_version as number | undefined) ?? null;
  const stale =
    buildVersion === null ||
    (specVersion !== null && buildSpecVersion !== null && buildSpecVersion < specVersion);

  const failureCode = latest?.failure_code as string | undefined;
  return {
    specVersion,
    buildVersion,
    buildSpecVersion,
    stale,
    lastFailure: failureCode ? { code: failureCode, detail: (latest?.failure_detail as string | null) ?? null } : null,
  };
}

/** Rollback: promove uma build anterior a corrente sem perder o histórico. */
export async function rollbackProjectCode(
  supabase: Supa,
  projectId: string,
  buildVersion: number,
): Promise<{ ok: boolean; reason?: string; buildVersion?: number; fileCount: number }> {
  const { data: target } = await supabase
    .from("project_code_builds")
    .select("id,build_version,file_count,status")
    .eq("project_id", projectId)
    .eq("build_version", buildVersion)
    .maybeSingle();

  if (!target) return { ok: false, reason: "BUILD_NOT_FOUND", fileCount: 0 };
  if ((target.status as string) === "failed") return { ok: false, reason: "BUILD_FAILED_CANNOT_ROLLBACK", fileCount: 0 };

  const { count } = await supabase
    .from("project_files")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId)
    .eq("build_version", buildVersion);
  if (count === 0) return { ok: false, reason: "BUILD_HAS_NO_FILES", fileCount: 0 };

  await supabase
    .from("project_code_builds")
    .update({ status: "superseded" })
    .eq("project_id", projectId)
    .eq("status", "success");

  const { error } = await supabase
    .from("project_code_builds")
    .update({ status: "success" })
    .eq("id", target.id as string);
  if (error) return { ok: false, reason: `ROLLBACK_FAILED: ${error.message}`, fileCount: 0 };

  return { ok: true, buildVersion, fileCount: Number(target.file_count ?? 0) };
}
