/**
 * Server functions do Documento Mestre — expostas ao frontend.
 * Nunca importa `client.server` no topo (regra do template).
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  buildMasterDocumentFromAnswers,
  persistMasterDocument,
  loadMasterDocument,
  auditMasterDocument,
  type MasterAnswers,
} from "./master-document.server";

const answersSchema = z.object({
  projectId: z.string().uuid(),
  answers: z.record(z.string(), z.unknown()),
  /** ORIGINAL_USER_PROMPT — prompt integral do usuário. */
  sourcePrompt: z.string().optional(),
});

/** Persiste as respostas do Wizard como Documento Mestre versionado. */
export const saveWizardMasterDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => answersSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Confirma posse do projeto
    const { data: proj, error: projErr } = await context.supabase
      .from("ai_builder_projects")
      .select("id")
      .eq("id", data.projectId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (projErr) throw projErr;
    if (!proj) throw new Error("PROJECT_NOT_FOUND");

    const answers = data.answers as MasterAnswers;
    // SOBERANIA DO PROMPT: preserva o prompt integral no Documento Mestre.
    const sourcePrompt = (answers.sourcePrompt ?? data.sourcePrompt ?? "").trim();
    if (!sourcePrompt) throw new Error("ORIGINAL_USER_PROMPT_REQUIRED");
    const document = buildMasterDocumentFromAnswers({ ...answers, sourcePrompt });
    const res = await persistMasterDocument(supabaseAdmin as never, {
      projectId: data.projectId,
      userId: context.userId,
      document,
    });
    return { id: res.id, version: res.version, valid: res.audit.valid, issues: res.audit.issues };
  });

/** Carrega o Documento Mestre de um projeto (para exibição). */
export const getMasterDocumentFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ projectId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: proj } = await context.supabase
      .from("ai_builder_projects")
      .select("id")
      .eq("id", data.projectId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!proj) throw new Error("PROJECT_NOT_FOUND");
    const row = await loadMasterDocument(supabaseAdmin as never, data.projectId);
    if (!row) return { exists: false as const };
    return {
      exists: true as const,
      id: row.id,
      version: row.version,
      status: row.status,
      document: row.document,
      audit: auditMasterDocument(row.document),
    };
  });
