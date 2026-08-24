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
import { normalizeSemanticSystem, type RawPage } from "./codegen/semantic-normalizer";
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

  const rawPages = await loadRawPages(supabase, projectId);
  if (!rawPages.length) {
    return {
      ok: false,
      code: "NO_MATERIALIZED_PAGES",
      reason: "NO_MATERIALIZED_PAGES: projeto sem páginas materializadas — Preview e código não têm fonte comum.",
      ...EMPTY,
    };
  }

  let result;
  try {
    const system = normalizeSemanticSystem({
      projectName: opts.projectName ?? "Projeto Nexora",
      specVersion: (spec.version as number | undefined) ?? null,
      manifest,
      pages: rawPages,
    });
    result = compileSemanticSystem(system);
  } catch (e) {
    const err = e as Error;
    const code = e instanceof CodegenError ? e.code : "CODEGEN_BUILD_FAILED";
    return { ok: false, code, reason: err.message, ...EMPTY };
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

    if (!buildErr && row) {
      buildRow = row as { id: string };
      break;
    }
    lastReason = `BUILD_INSERT_FAILED: ${buildErr?.message ?? "unknown"}`;
    if (!/duplicate key|unique constraint/i.test(buildErr?.message ?? "")) break;
  }

  if (!buildRow) {
    return { ok: false, code: "CODEGEN_PERSISTENCE_FAILED", reason: lastReason || "BUILD_INSERT_FAILED", ...EMPTY };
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
      return {
        ok: false,
        code: "CODEGEN_PERSISTENCE_FAILED",
        reason: `FILES_INSERT_FAILED: ${error.message}`,
        ...EMPTY,
      };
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
    stats: result.stats as unknown as Record<string, unknown>,
  };
}
