/**
 * Server fn de compatibilidade: migra metadados de páginas legadas antes do
 * render no builder autenticado. Não relaxa a validação — apenas reconstrói
 * rastreabilidade a partir de fontes documentais reais.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const migrateLegacyPagesForProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { projectId: string }) => d)
  .handler(async ({ data, context }) => {
    const { data: owned } = await context.supabase
      .from("ai_builder_projects")
      .select("id")
      .eq("id", data.projectId)
      .maybeSingle();
    if (!owned) return { total: 0, migrated: [], alreadyValid: [], blocked: [], hasSource: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { migrateLegacyPageMetadata } = await import("./legacy-page-metadata-migrator.server");
    return await migrateLegacyPageMetadata(supabaseAdmin as never, data.projectId);
  });
