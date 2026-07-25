/**
 * C4 — Server functions da materialização de artefatos.
 * Apenas o dono do projeto (ou admin Nexora) pode materializar/reverter.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import type { DatabaseManifest } from "./database-engine.server";
import {
  buildMaterializationPlan,
  listSchemaVersions,
  materializeProject,
  rollbackVersion,
} from "./saas-migration-engine.server";
import { auditMaterializationPlan, assertMaterializationReady } from "./artifact-materialization-gate.server";

async function assertProjectAccess(
  supabase: { from: (t: string) => { select: (c: string) => { eq: (c: string, v: unknown) => { maybeSingle: () => Promise<{ data: unknown }> } } } },
  projectId: string,
) {
  const { data } = await supabase.from("projects").select("id").eq("id", projectId).maybeSingle();
  if (!data) throw new Error("PROJECT_FORBIDDEN: projeto inexistente ou sem acesso");
}

const projectInput = z.object({ projectId: z.string().uuid(), organizationId: z.string().uuid().nullish() });

export const materializeSaasProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => projectInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase as never, data.projectId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: spec } = await supabaseAdmin
      .from("system_specs")
      .select("manifest")
      .eq("project_id", data.projectId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const manifest = (spec?.manifest as { database?: DatabaseManifest } | null)?.database ?? null;
    if (!manifest) return { ok: false as const, error: "DatabaseManifest ausente para o projeto" };

    const versions = await listSchemaVersions(data.projectId);
    const nextVersion = (versions[0]?.version ?? 0) + 1;
    const plan = buildMaterializationPlan({
      projectId: data.projectId,
      organizationId: data.organizationId ?? null,
      manifest,
      version: nextVersion,
    });
    const gate = auditMaterializationPlan({ plan, manifest });
    if (gate.blocked) return { ok: false as const, error: "MATERIALIZATION_BLOCKED", findings: gate.findings };
    assertMaterializationReady(gate);

    const result = await materializeProject({
      projectId: data.projectId,
      organizationId: data.organizationId ?? null,
      manifest,
      version: nextVersion,
    });
    return { ok: result.ok, result, findings: [] as typeof gate.findings, error: result.error };
  });

export const rollbackSaasSchema = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid(), version: z.number().int().positive() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase as never, data.projectId);
    const ok = await rollbackVersion(data.projectId, data.version);
    return { ok };
  });

export const listSaasSchemaVersions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase as never, data.projectId);
    return { versions: await listSchemaVersions(data.projectId) };
  });
