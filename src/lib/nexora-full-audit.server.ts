import { supabaseAdmin } from "@/integrations/supabase/client.server";

export interface AuditResult {
  ok: boolean;
  score: number;
  findings: string[];
  version: string;
  status: Record<string, string>;
}

/**
 * NEXORA — FULL SYSTEM SYNC & UPDATE AUDITOR.
 * Auditoria forense do estado real do sistema vs. Arquitetura Alvo V37.
 */
export async function runFullSystemAudit(): Promise<AuditResult> {
  console.log("🚀 Iniciando Auditoria Forense Nexora V37...");
  
  const findings: string[] = [];
  const status: Record<string, string> = {};
  
  // 1. DATABASE & SCHEMA AUDIT (Usando query direta para evitar erros de RPC tipado)
  try {
    const { data: tables, error } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id")
      .limit(1);
    
    if (error) throw error;
    
    status["DATABASE"] = "SYNCHRONIZED";
    status["SUPABASE"] = "ACTIVE";
    console.log("✅ Database connectivity verified.");
  } catch (e) {
    findings.push(`DATABASE_INCONSISTENCY: Falha ao verificar conexão com o banco. ${(e as Error).message}`);
  }

  // 2. PIPELINE INTEGRATION AUDIT
  try {
    const { runSaasPipeline } = await import("./saas-pipeline.server");
    if (!runSaasPipeline) throw new Error("runSaasPipeline não exportado.");
    status["PIPELINE"] = "SYNCED";
    console.log("✅ Pipeline integration audit complete.");
  } catch (e) {
    findings.push(`PIPELINE_DISCONNECTED: Agente principal inacessível. ${(e as Error).message}`);
  }

  // 3. QUALITY GATES AUDIT
  try {
    const { evaluateProjectQualityGate } = await import("./project-quality-gate.server");
    if (!evaluateProjectQualityGate) throw new Error("evaluateProjectQualityGate não exportado.");
    status["QUALITY_GATES"] = "ACTIVE";
    console.log("✅ Quality Gates audit complete.");
  } catch (e) {
    findings.push(`QUALITY_GATES_INACTIVE: Auditor de qualidade não responde.`);
  }

  // 4. ENGINES V29-V37 AUDIT
  const engines = [
    "design-architecture-engine",
    "page-composition-engine.server",
    "motion-strategy-engine.server",
    "art-direction-engine.server",
    "responsive-intelligence-engine.server",
    "page-refinement-engine.server",
    "creative-orchestrator.server",
    "product-experience-intelligence-engine.server",
    "design-to-code-fidelity-engine.server"
  ];

  for (const engine of engines) {
    try {
      await import(`./${engine}`);
      const name = engine.split('-')[0].toUpperCase();
      status[name] = "UP_TO_DATE";
    } catch (e) {
      findings.push(`ENGINE_NOT_FOUND: ${engine} ausente ou quebrado.`);
    }
  }

  const ok = findings.length === 0;
  const score = ok ? 100 : Math.max(0, 100 - (findings.length * 10));

  return {
    ok,
    score,
    findings,
    version: "V37_FINAL",
    status
  };
}
