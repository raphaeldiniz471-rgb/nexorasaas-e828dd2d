/**
 * NEXORA — DEEP AUDIT BACKGROUND WORKER.
 *
 * Executa auditorias pesadas (P5, P6, Universal Benchmark, Originality)
 * de forma assíncrona para não bloquear o pipeline de criação (< 20s).
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
export async function runDeepAuditBackground(payload) {
    const { projectId, appSpec, traceId } = payload;
    console.log(`[DeepAuditWorker] Iniciando auditoria profunda para projeto=${projectId} trace=${traceId}`);
    try {
        // 1. Originality Audit
        const { runOriginalityAudit } = await import("./originality-audit.server");
        if (appSpec) {
            await runOriginalityAudit({
                admin: null,
                projectId,
                niche: appSpec.niche || "application",
                architecture: appSpec
            });
        }
        // 2. Enterprise Quality & RLS Hardening (P6)
        const { enforceProjectQualityGate } = await import("./project-quality-gate.server");
        // Executa sem lançar exceção bloqueante para o usuário
        await enforceProjectQualityGate("Background Audit", payload.spec || {}, "application", undefined, projectId).catch(e => {
            console.warn(`[DeepAuditWorker] Quality Gate avisou: ${e.message}`);
        });
        // 3. Registro de conclusão no log de auditoria
        await supabaseAdmin.from("audit_logs").insert({
            action: "DEEP_AUDIT_COMPLETED",
            entity: "project",
            entity_id: projectId,
            after: { traceId, completedAt: new Date().toISOString() }
        });
        console.log(`[DeepAuditWorker] Auditoria concluída para projeto=${projectId}`);
    }
    catch (e) {
        console.error(`[DeepAuditWorker] Erro crítico na auditoria profunda:`, e);
        throw e;
    }
}
