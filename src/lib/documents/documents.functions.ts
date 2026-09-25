import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertLevel(userId: string) {
  const { resolveAssistantLevelState } = await import("@/lib/assistant-level.functions");
  const { levelAllows, capabilityDeniedMessage } = await import("@/lib/assistant/levels");
  const st = await resolveAssistantLevelState(userId);
  if (!levelAllows(st.maximum, "workbook_pdf")) throw new Error(capabilityDeniedMessage("workbook_pdf"));
}

export const createNexoraDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ request: z.string().min(8).max(2000) }).parse(i))
  .handler(async ({ data, context }) => {
    await assertLevel(context.userId);
    const { createDocument } = await import("./orchestrator.server");
    return createDocument(context.supabase as never, context.userId, data.request, null);
  });

export const runNexoraDocumentStep = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ jobId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { runJobStep } = await import("./orchestrator.server");
    const r = await runJobStep(context.supabase as never, data.jobId);
    return { state: String(r.state), progress: Number(r.progress ?? 0), error: (r as { error?: string }).error ?? null };
  });

export const retryNexoraDocumentJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ jobId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    // Recuperação: retoma da última etapa válida registrada no checkpoint.
    const { data: ev } = await context.supabase.from("nexora_document_job_events").select("state").eq("job_id", data.jobId).neq("level", "error").order("created_at", { ascending: false }).limit(1);
    const order = ["RESEARCHING", "PLANNING", "CREATING", "VISUALIZING", "LAYOUT", "RENDERING", "AUDITING"];
    const last = ev?.[0]?.state as string | undefined;
    const next = last ? order[Math.min(order.length - 1, order.indexOf(last) + 1)] ?? "RESEARCHING" : "RESEARCHING";
    const resume = last === "CREATING" || last === "CORRECTING" ? "CREATING" : next;
    await context.supabase.from("nexora_document_jobs").update({ state: resume, attempts: 0, error: null, locked_until: null }).eq("id", data.jobId);
    return { state: resume };
  });

export const editNexoraDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ documentId: z.string().uuid(), instruction: z.string().min(3).max(1000) }).parse(i))
  .handler(async ({ data, context }) => {
    await assertLevel(context.userId);
    const { editDocument } = await import("./orchestrator.server");
    return editDocument(context.supabase as never, context.userId, data.documentId, data.instruction);
  });

export const listNexoraDocuments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("nexora_documents").select("id,title,kind,audience,status,current_version,updated_at").order("updated_at", { ascending: false }).limit(50);
    return data ?? [];
  });

export const getNexoraDocument = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: doc } = await db.from("nexora_documents").select("*").eq("id", data.id).single();
    if (!doc) throw new Error("Documento não encontrado.");
    const [{ data: versions }, { data: current }, { data: jobs }, { data: assets }] = await Promise.all([
      db.from("nexora_document_versions").select("version,change_note,page_count,created_at").eq("document_id", data.id).order("version", { ascending: false }),
      db.from("nexora_document_versions").select("model,audit,page_count").eq("document_id", data.id).eq("version", doc.current_version).single(),
      db.from("nexora_document_jobs").select("id,state,progress,error,version,created_at").eq("document_id", data.id).order("created_at", { ascending: false }).limit(1),
      db.from("nexora_document_assets").select("kind,url,title,source,license,used_in").eq("document_id", data.id),
    ]);
    const job = jobs?.[0] ?? null;
    const { data: events } = job ? await db.from("nexora_document_job_events").select("state,level,message,created_at").eq("job_id", job.id).order("created_at", { ascending: true }) : { data: [] };
    return { doc, versions: versions ?? [], model: current?.model ?? null, audit: current?.audit ?? null, pageCount: current?.page_count ?? null, job, events: events ?? [], assets: assets ?? [] };
  });

export const getNexoraDocumentPdf = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), version: z.number().int() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: v } = await context.supabase.from("nexora_document_versions").select("pdf_base64").eq("document_id", data.id).eq("version", data.version).single();
    return { base64: (v?.pdf_base64 as string | null) ?? null };
  });
