import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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
    const summary = await buildAndPersistProjectCode(
      supabaseAdmin as never,
      data.projectId,
      context.userId,
      { projectName: (project as { name?: string }).name ?? "Projeto Nexora" },
    );
    return summary;
  });

/** Lista builds de código do projeto. */
export const listProjectCodeBuilds = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: builds } = await (supabaseAdmin as never as { from: (t: string) => any })
      .from("project_code_builds")
      .select("id,build_version,spec_version,file_count,total_bytes,generator_version,created_at")
      .eq("project_id", data.projectId)
      .eq("user_id", context.userId)
      .order("build_version", { ascending: false });
    return { builds: (builds ?? []) as Array<Record<string, unknown>> };
  });

/** Retorna os arquivos de uma build (padrão: a mais recente). */
export const listProjectFiles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), buildVersion: z.number().int().positive().optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as never as { from: (t: string) => any };

    let buildVersion = data.buildVersion ?? null;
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
    if (!buildVersion) return { buildVersion: null, files: [] as Array<Record<string, unknown>> };

    const { data: files } = await db
      .from("project_files")
      .select("id,path,language,content,bytes")
      .eq("project_id", data.projectId)
      .eq("user_id", context.userId)
      .eq("build_version", buildVersion)
      .order("path");

    return { buildVersion, files: (files ?? []) as Array<Record<string, unknown>> };
  });
