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
    const { data: ev } = await context.supabase.from("nexora_document_job_events").select("state").eq("job_id", data.jobId).neq("level", "error").in("state", ["RESEARCHING", "PLANNING", "CREATING", "VISUALIZING", "LAYOUT", "RENDERING", "AUDITING", "CORRECTING"]).order("created_at", { ascending: false }).limit(1);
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

/** Restaurar: copia uma versão antiga como NOVA versão (nada é apagado). */
export const restoreNexoraDocumentVersion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ documentId: z.string().uuid(), version: z.number().int().min(1) }).parse(i))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: doc } = await db.from("nexora_documents").select("id,current_version").eq("id", data.documentId).single();
    if (!doc) throw new Error("Documento não encontrado.");
    const { data: v } = await db.from("nexora_document_versions").select("model,fingerprints,pdf_base64,page_count,audit").eq("document_id", doc.id).eq("version", data.version).single();
    if (!v?.pdf_base64) throw new Error("Essa versão não tem PDF pronto para restaurar.");
    const version = Number(doc.current_version) + 1;
    const { error } = await db.from("nexora_document_versions").insert({ document_id: doc.id, user_id: context.userId, version, model: v.model, fingerprints: v.fingerprints, pdf_base64: v.pdf_base64, page_count: v.page_count, audit: v.audit, change_note: `Restaurada da v${data.version}` });
    if (error) throw new Error("Não foi possível restaurar a versão.");
    await db.from("nexora_documents").update({ current_version: version, status: "DONE", updated_at: new Date().toISOString() }).eq("id", doc.id);
    return { version };
  });

/** Duplicar: novo documento a partir da versão atual (histórico original intacto). */
export const duplicateNexoraDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ documentId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: doc } = await db.from("nexora_documents").select("*").eq("id", data.documentId).single();
    if (!doc) throw new Error("Documento não encontrado.");
    const { data: v } = await db.from("nexora_document_versions").select("model,fingerprints,pdf_base64,page_count,audit").eq("document_id", doc.id).eq("version", doc.current_version).single();
    if (!v?.pdf_base64) throw new Error("Aguarde o PDF ficar pronto para duplicar.");
    const { data: copy, error } = await db.from("nexora_documents").insert({ user_id: context.userId, workspace_id: doc.workspace_id, title: `${doc.title} (cópia)`, request: doc.request, kind: doc.kind, audience: doc.audience, level: doc.level, status: "DONE", current_version: 1, spec: doc.spec }).select("id").single();
    if (error || !copy) throw new Error("Não foi possível duplicar.");
    await db.from("nexora_document_versions").insert({ document_id: copy.id, user_id: context.userId, version: 1, model: v.model, fingerprints: v.fingerprints, pdf_base64: v.pdf_base64, page_count: v.page_count, audit: v.audit, change_note: `Duplicado de "${doc.title}" v${doc.current_version}` });
    return { documentId: copy.id };
  });

/** Comparar duas versões: capítulos, imagens, exercícios, páginas e nota. */
export const compareNexoraDocumentVersions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ documentId: z.string().uuid(), a: z.number().int(), b: z.number().int() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: rows } = await context.supabase.from("nexora_document_versions").select("version,model,page_count,audit").eq("document_id", data.documentId).in("version", [data.a, data.b]);
    const pick = (n: number) => {
      const r = rows?.find((x) => x.version === n);
      const m = (r?.model ?? {}) as { chapters?: { title: string; fingerprint?: string; images?: unknown[] }[]; exercises?: unknown[] };
      return { version: n, pages: r?.page_count ?? null, score: (r?.audit as { score?: number } | null)?.score ?? null, chapters: (m.chapters ?? []).map((c) => ({ title: c.title, fp: c.fingerprint ?? "" })), images: (m.chapters ?? []).reduce((t, c) => t + (c.images?.length ?? 0), 0), exercises: m.exercises?.length ?? 0 };
    };
    const A = pick(data.a), B = pick(data.b);
    const fa = new Map(A.chapters.map((c) => [c.title, c.fp]));
    return { a: A, b: B, added: B.chapters.filter((c) => !fa.has(c.title)).map((c) => c.title), removed: A.chapters.filter((c) => !B.chapters.some((x) => x.title === c.title)).map((c) => c.title), changed: B.chapters.filter((c) => fa.has(c.title) && fa.get(c.title) !== c.fp).map((c) => c.title) };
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

/** Entrega a apostila concluída no chat: copia o PDF para os arquivos do Assistente (idempotente). */
export const deliverNexoraDocumentToChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ documentId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: existing } = await db.from("assistant_artifacts").select("id,filename").eq("user_id", context.userId).contains("metadata", { document_id: data.documentId }).limit(1);
    if (existing?.[0]) return { ready: true, id: existing[0].id as string, filename: existing[0].filename as string };
    const { data: doc } = await db.from("nexora_documents").select("title,current_version").eq("id", data.documentId).single();
    if (!doc?.current_version) return { ready: false, id: null, filename: null };
    const { data: v } = await db.from("nexora_document_versions").select("pdf_base64,page_count").eq("document_id", data.documentId).eq("version", doc.current_version).single();
    if (!v?.pdf_base64) return { ready: false, id: null, filename: null };
    const title = String(doc.title ?? "Apostila Nexora").slice(0, 120);
    const filename = `${title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "apostila"}.pdf`;
    const { data: art, error } = await db.from("assistant_artifacts").insert({
      user_id: context.userId, conversation_id: null, kind: "pdf", title, filename, content_text: title,
      content_base64: v.pdf_base64 as string,
      metadata: { document_id: data.documentId, version: doc.current_version, page_count: v.page_count, format: "workbook" },
    }).select("id,filename").single();
    if (error || !art) throw new Error("Não consegui anexar o PDF ao chat.");
    return { ready: true, id: art.id as string, filename: art.filename as string };
  });
