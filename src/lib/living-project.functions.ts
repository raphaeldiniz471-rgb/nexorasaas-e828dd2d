/**
 * NEXORA — Living Project Engine: server functions expostas ao frontend.
 * Nunca importa client.server no topo (regra do template).
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  analyzeProjectImpact,
  applyLivingUpdate,
} from "./living-project-engine.server";
import type { MasterAnswers } from "./master-document.server";

const inputSchema = z.object({
  projectId: z.string().uuid(),
  answers: z.record(z.string(), z.unknown()),
});

async function assertProjectOwnership(supabase: unknown, projectId: string, userId: string) {
  const { data } = await (supabase as {
    from: (t: string) => {
      select: (c: string) => { eq: (c: string, v: unknown) => { eq: (c: string, v: unknown) => { maybeSingle: () => Promise<{ data: { id: string } | null }> } } };
    };
  })
    .from("ai_builder_projects")
    .select("id")
    .eq("id", projectId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) throw new Error("PROJECT_NOT_FOUND");
}

/** Dry-run: retorna Diff + Impact sem persistir nada. */
export const analyzeLivingImpactFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => inputSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectOwnership(context.supabase, data.projectId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return analyzeProjectImpact(supabaseAdmin as never, {
      projectId: data.projectId,
      answers: data.answers as MasterAnswers,
    });
  });

/** Aplica alteração viva: novo MD versionado + regeneração seletiva + merge não-destrutivo. */
export const applyLivingUpdateFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => inputSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectOwnership(context.supabase, data.projectId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return applyLivingUpdate(supabaseAdmin as never, {
      projectId: data.projectId,
      userId: context.userId,
      answers: data.answers as MasterAnswers,
    });
  });

/** Lista as últimas alterações vivas (changelog) de um projeto. */
export const listLivingChangelogFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ projectId: z.string().uuid(), limit: z.number().int().min(1).max(50).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectOwnership(context.supabase, data.projectId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    type ChangelogRow = {
      id: string;
      from_master_version: number | null;
      to_master_version: number;
      changed_domains: string[];
      affected_modules: string[];
      affected_tables: string[];
      affected_routes: string[];
      affected_apis: string[];
      risk: string;
      regenerated: string[];
      applied: boolean;
      created_at: string;
    };
    const admin = supabaseAdmin as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          eq: (c: string, v: unknown) => {
            order: (c: string, o: { ascending: boolean }) => { limit: (n: number) => Promise<{ data: ChangelogRow[] | null }> };
          };
        };
      };
    };
    const { data: rows } = await admin
      .from("project_living_changelog")
      .select("id, from_master_version, to_master_version, changed_domains, affected_modules, affected_tables, affected_routes, affected_apis, risk, regenerated, applied, created_at")
      .eq("project_id", data.projectId)
      .order("created_at", { ascending: false })
      .limit(data.limit ?? 20);
    const entries: ChangelogRow[] = rows ?? [];
    return { entries };
  });
