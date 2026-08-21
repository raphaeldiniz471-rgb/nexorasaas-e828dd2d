/**
 * Execução completa da análise financeira com persistência e proveniência.
 * Ordem obrigatória: validar -> extrair -> normalizar -> brain -> persistir -> (só então) consumir cota IA.
 */
import { runFinancialPipeline, buildUiAnalysis, type FinanceUiAnalysis } from "./financial-analysis.server";
import { DOCUMENT_STATE_MESSAGES } from "./financial-document-state.server";

const FINANCIAL_PIPELINE_VERSION = "FINANCIAL_INTEGRITY_V6";

type SupabaseLike = {
  from: (t: string) => any;
};

export type ExecuteInput = {
  base64: string;
  fileName: string;
  mimeType?: string;
  userId: string;
  supabase: SupabaseLike;
  consumeQuota: () => Promise<boolean>;
};

export type ExecuteOutput =
  | { ok: true; analysis: FinanceUiAnalysis; duplicate?: boolean }
  | { ok: false; status: string; document_id: string | null; message: string };

export async function executeFinanceAnalysis(input: ExecuteInput): Promise<ExecuteOutput> {
  const { supabase, userId } = input;

  // 1. Ingestão real (validação + extração)
  const { ingestion, bytes, transactions, context, layoutConfidence, unparsedRows } = await runFinancialPipeline({
    base64: input.base64,
    fileName: input.fileName,
    mimeType: input.mimeType,
  });

  // 1.1 IDEMPOTÊNCIA — documento já processado (mesmo checksum, mesmo usuário)
  type ExistingDoc = { id: string; processing_status: string | null };
  let existingDoc: ExistingDoc | null = null;
  if (ingestion.checksum) {
    const { data } = await supabase
      .from("finance_documents")
      .select("id, processing_status")
      .eq("user_id", userId)
      .eq("checksum", ingestion.checksum)
      .maybeSingle();
    existingDoc = (data as ExistingDoc | null) ?? null;
  }
  if (existingDoc) {
    const { data: prev } = await supabase
      .from("finance_analyses")
      .select("analysis_result")
      .eq("user_id", userId)
      .eq("document_id", existingDoc.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const previous = (prev as { analysis_result?: FinanceUiAnalysis } | null)?.analysis_result;
    if (previous?.pipelineVersion === FINANCIAL_PIPELINE_VERSION) {
      // DOCUMENT_DUPLICATE: reutiliza a análise existente, nunca duplica transações.
      return { ok: true, analysis: { ...previous, status: "DOCUMENT_DUPLICATE" }, duplicate: true };
    }
  }

  // 2. Persistir documento original em storage privado
  const storagePath = `${userId}/${ingestion.checksum || Date.now()}-${input.fileName.replace(/[^\w.\-]/g, "_")}`;
  let uploaded = false;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.storage
      .from("finance-documents")
      .upload(storagePath, bytes as unknown as ArrayBuffer, {
        contentType: ingestion.mimeType || "application/octet-stream",
        upsert: true,
      });
    uploaded = !error;
    if (error) ingestion.warnings.push(`STORAGE_UPLOAD_FAILED: ${error.message}`);
  } catch (e: unknown) {
    ingestion.warnings.push(`STORAGE_UPLOAD_FAILED: ${(e as Error)?.message ?? "unknown"}`);
  }

  const readable = ingestion.status === "EXTRACTED" || ingestion.status === "DOCUMENT_INCOMPLETE";
  const hasData = readable && transactions.length > 0;
  const docStatus = ingestion.status === "EXTRACTED" && !hasData ? "NO_VERIFIABLE_DATA" : ingestion.status;

  const docPayload = {
    user_id: userId,
    file_name: input.fileName,
    storage_path: uploaded ? storagePath : null,
    mime_type: ingestion.mimeType,
    file_size: ingestion.fileSize,
    checksum: ingestion.checksum || null,
    detected_format: ingestion.format,
    page_count: ingestion.pageCount,
    ocr_used: ingestion.ocrUsed,
    processing_status: docStatus,
    processing_error: ingestion.error ?? null,
  };

  // REPROCESSAMENTO: falha anterior reaproveita a mesma linha (nunca duplica documento).
  const { data: doc } = existingDoc
    ? await supabase.from("finance_documents").update(docPayload).eq("id", existingDoc.id).eq("user_id", userId).select("id").maybeSingle()
    : await supabase.from("finance_documents").insert(docPayload).select("id").maybeSingle();

  const documentId: string | null = doc?.id ?? existingDoc?.id ?? null;


  if (!hasData || !context) {
    return {
      ok: false,
      status: docStatus,
      document_id: documentId,
      message: DOCUMENT_STATE_MESSAGES[docStatus] ?? ingestion.error ?? docStatus,
    };
  }

  // 3. Amarrar proveniência ao documento persistido
  for (const t of transactions) t.source_document_id = documentId;

  // 4. ANALYSIS GATE — antes da cota: documento incompleto não consome crédito
  //    e nunca produz análise apresentada como concluída.
  const preliminary = buildUiAnalysis({
    documentId,
    transactions,
    context,
    status: "COMPLETED",
    documentText: ingestion.fullText,
    pages: ingestion.pages,
    totalPages: ingestion.pageCount,
    pagesWithoutText: ingestion.pagesWithoutText,
    format: ingestion.format,
    layoutConfidence,
    extraUnparsedRows: unparsedRows,
    ingestionStatus: ingestion.status,
  });

  if (!preliminary.gate.allowed) {
    await supabase
      .from("finance_documents")
      .update({ processing_status: preliminary.integrity.state, processing_error: preliminary.gate.reason })
      .eq("id", documentId)
      .eq("user_id", userId);
    return {
      ok: false,
      status: preliminary.integrity.state,
      document_id: documentId,
      message: preliminary.gate.message,
    };
  }

  // 5. Só agora consumir a cota de IA (leitura integral validada)
  const quotaOk = await input.consumeQuota();
  if (!quotaOk) return { ok: false, status: "LIMIT_REACHED", document_id: documentId, message: "LIMIT_REACHED" };

  const analysis = preliminary;

  const persistedStatus = analysis.status === "NEEDS_REVIEW" ? "needs_review" : "completed";

  await supabase.from("finance_analyses").insert({
    user_id: userId,
    document_id: documentId,
    file_url: uploaded ? storagePath : input.fileName,
    file_name: input.fileName,
    status: persistedStatus,
    processing_status: analysis.status,
    analysis_result: JSON.parse(JSON.stringify(analysis)),
    bank_name: context.statement.institution,
    period: analysis.period,
    period_start: analysis.period_start,
    period_end: analysis.period_end,
    tx_count: transactions.length,
    warnings: JSON.parse(JSON.stringify(ingestion.warnings)),
  });

  return { ok: true, analysis };
}
