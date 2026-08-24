import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type CodeBuildRow = {
  id: string;
  build_version: number;
  spec_version: number | null;
  file_count: number;
  total_bytes: number;
  generator_version: string;
  created_at: string;
};

export type ProjectFileRow = {
  id: string;
  path: string;
  language: string;
  content: string;
  bytes: number;
};

/** Gera (ou regenera) o código-fonte real do projeto a partir do SystemSpec. */
export const generateProjectCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: project } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id,name,user_id")
      .eq("id", data.projectId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!project) throw new Error("Projeto não encontrado");

    const { buildAndPersistProjectCode } = await import("./project-codegen.server");
    const s = await buildAndPersistProjectCode(supabaseAdmin as never, data.projectId, context.userId, {
      projectName: (project as { name?: string }).name ?? "Projeto Nexora",
    });
    return {
      ok: s.ok,
      reason: s.reason ?? null,
      buildVersion: s.buildVersion ?? null,
      specVersion: s.specVersion ?? null,
      fileCount: s.fileCount,
      totalBytes: s.totalBytes,
      paths: s.paths,
    };
  });

/** Lista builds de código do projeto. */
export const listProjectCodeBuilds = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as { from: (t: string) => any };
    const { data: builds } = await db
      .from("project_code_builds")
      .select("id,build_version,spec_version,file_count,total_bytes,generator_version,created_at")
      .eq("project_id", data.projectId)
      .eq("user_id", context.userId)
      .order("build_version", { ascending: false });
    const rows = (builds ?? []) as CodeBuildRow[];
    return {
      builds: rows.map((b) => ({
        id: String(b.id),
        buildVersion: Number(b.build_version),
        specVersion: b.spec_version === null ? null : Number(b.spec_version),
        fileCount: Number(b.file_count),
        totalBytes: Number(b.total_bytes),
        generatorVersion: String(b.generator_version),
        createdAt: String(b.created_at),
      })),
    };
  });

/** Retorna os arquivos de uma build (padrão: a mais recente). */
export const listProjectFiles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), buildVersion: z.number().int().positive().optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as { from: (t: string) => any };

    let buildVersion: number | null = data.buildVersion ?? null;
    if (!buildVersion) {
      const { data: latest } = await db
        .from("project_code_builds")
        .select("build_version")
        .eq("project_id", data.projectId)
        .eq("user_id", context.userId)
        .order("build_version", { ascending: false })
        .limit(1)
        .maybeSingle();
      buildVersion = (latest?.build_version as number | undefined) ?? null;
    }
    if (!buildVersion) {
      return { buildVersion: null as number | null, files: [] as ProjectFileRow[] };
    }

    const { data: files } = await db
      .from("project_files")
      .select("id,path,language,content,bytes")
      .eq("project_id", data.projectId)
      .eq("user_id", context.userId)
      .eq("build_version", buildVersion)
      .order("path");

    const rows = (files ?? []) as ProjectFileRow[];
    return {
      buildVersion: buildVersion as number | null,
      files: rows.map((f) => ({
        id: String(f.id),
        path: String(f.path),
        language: String(f.language),
        content: String(f.content),
        bytes: Number(f.bytes),
      })),
    };
  });

/** Estado da build corrente (defasada? última falha?). */
export const getCodeBuildStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: project } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id")
      .eq("id", data.projectId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!project) throw new Error("Projeto não encontrado");

    const { getProjectCodeStatus } = await import("./project-codegen.server");
    return await getProjectCodeStatus(supabaseAdmin as never, data.projectId);
  });

/** Rollback para uma build anterior (histórico preservado). */
export const rollbackCodeBuild = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), buildVersion: z.number().int().positive() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: project } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id")
      .eq("id", data.projectId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!project) throw new Error("Projeto não encontrado");

    const { rollbackProjectCode } = await import("./project-codegen.server");
    const r = await rollbackProjectCode(supabaseAdmin as never, data.projectId, data.buildVersion);
    return { ok: r.ok, reason: r.reason ?? null, buildVersion: r.buildVersion ?? null, fileCount: r.fileCount };
  });
