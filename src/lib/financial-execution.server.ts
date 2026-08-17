/**
 * Execução completa da análise financeira com persistência e proveniência.
 * Ordem obrigatória: validar -> extrair -> normalizar -> brain -> persistir -> (só então) consumir cota IA.
 */
import { runFinancialPipeline, buildUiAnalysis, type FinanceUiAnalysis } from "./financial-analysis.server";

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
  | { ok: true; analysis: FinanceUiAnalysis }
  | { ok: false; status: string; document_id: string | null; message: string };

export async function executeFinanceAnalysis(input: ExecuteInput): Promise<ExecuteOutput> {
  const { supabase, userId } = input;

  // 1. Ingestão real (validação + extração)
  const { ingestion, bytes, transactions, context } = await runFinancialPipeline({
    base64: input.base64,
    fileName: input.fileName,
    mimeType: input.mimeType,
  });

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

  const hasData = ingestion.status === "EXTRACTED" && transactions.length > 0;
  const docStatus = ingestion.status === "EXTRACTED" && !hasData ? "NO_VERIFIABLE_DATA" : ingestion.status;

  const { data: doc } = await supabase
    .from("finance_documents")
    .insert({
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
    })
    .select("id")
    .maybeSingle();

  const documentId: string | null = doc?.id ?? null;

  if (!hasData || !context) {
    return {
      ok: false,
      status: docStatus,
      document_id: documentId,
      message: ingestion.error ?? docStatus,
    };
  }

  // 3. Amarrar proveniência ao documento persistido
  for (const t of transactions) t.source_document_id = documentId;

  // 4. Só agora consumir a cota de IA (existem dados verificáveis)
  const quotaOk = await input.consumeQuota();
  if (!quotaOk) return { ok: false, status: "LIMIT_REACHED", document_id: documentId, message: "LIMIT_REACHED" };

  const analysis = buildUiAnalysis({ documentId, transactions, context, status: "COMPLETED" });

  await supabase.from("finance_analyses").insert({
    user_id: userId,
    document_id: documentId,
    file_url: uploaded ? storagePath : input.fileName,
    file_name: input.fileName,
    status: "completed",
    processing_status: "COMPLETED",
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
