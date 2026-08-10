import { createClient } from '@supabase/supabase-js';
import { runSaasHealthCheck } from "./saas-health-check.server.js";
import { runFunctionalGate } from "./project-functional-gate.server.js";
import { loadBusinessRuntime } from "./business-runtime-factory.server.js";
import { resolveSaasAccess } from "./saas-access.server.js";

// Simular admin localmente para o script bun
const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''; 

const supabaseAdmin = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false }
});

async function runAudit() {
  const startTime = Date.now();
  console.log("🚀 INICIANDO AUDITORIA FUNCIONAL DOS 20 SAAS...");

  try {
    const { data: projects, error: pErr } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id, name, user_id, source_prompt, category")
      .ilike("name", "TEST_%")
      .order("created_at", { ascending: false })
      .limit(20);

    if (pErr || !projects?.length) {
      console.error("Projetos não encontrados:", pErr?.message);
      return;
    }

    const finalReport: any = {
      TOTAL_TESTED: projects.length,
      TOTAL_FUNCTIONAL: 0,
      TOTAL_PARTIAL: 0,
      TOTAL_FAILED: 0,
      TOTAL_FALSE_DELIVERIES: 0,
      RESULTS: []
    };

    for (const project of projects) {
      console.log(`\n--- Auditando: ${project.name} (${project.id}) ---`);
      const pResult: any = { 
        id: project.id, 
        name: project.name,
        scores: {},
        checks: {}
      };

      try {
        // 1. Auth & Session
        try {
          const access = await resolveSaasAccess({ supabase: supabaseAdmin, authUserId: project.user_id });
          pResult.checks.AUTH = access.saasUserId ? "PASS" : "FAIL";
        } catch (e) { pResult.checks.AUTH = "FAIL"; }

        // 2. Health
        const health = await runSaasHealthCheck({ supabase: supabaseAdmin, projectId: project.id });
        pResult.checks.DELIVERY = health.ok ? "PASS" : "FAIL";
        pResult.checks.DATABASE = health.databaseStatus === "healthy" ? "PASS" : "FAIL";
        pResult.checks.RUNTIME_SYNC = health.runtimeStatus === "healthy" ? "PASS" : "FAIL";

        // 3. Frontend Gate
        const { data: spec } = await supabaseAdmin.from("system_specs").select("manifest").eq("project_id", project.id).order("version", { ascending: false }).limit(1).maybeSingle();
        if (spec?.manifest) {
          const fGate = runFunctionalGate(spec.manifest);
          pResult.checks.FRONTEND = fGate.status === "APPROVED" ? "PASS" : "PARTIAL";
          pResult.scores.functionality = fGate.score;
        } else {
          pResult.checks.FRONTEND = "FAIL";
          pResult.scores.functionality = 0;
        }

        // 4. Business Runtime
        try {
          const runtime = await loadBusinessRuntime({ supabase: supabaseAdmin, projectId: project.id });
          pResult.checks.BUSINESS_LOGIC = runtime.runtime.ruleCount > 0 ? "PASS" : "FAIL";
        } catch (e) { pResult.checks.BUSINESS_LOGIC = "FAIL"; }

        // Consolidação
        const passCount = [
          pResult.checks.AUTH === "PASS",
          pResult.checks.DATABASE === "PASS",
          pResult.checks.BUSINESS_LOGIC === "PASS",
          pResult.checks.FRONTEND === "PASS",
          pResult.checks.DELIVERY === "PASS"
        ].filter(Boolean).length;
        
        pResult.finalScore = Math.round((passCount / 5) * 100);
        
        if (pResult.finalScore >= 90) {
          pResult.status = "FUNCTIONALLY_VERIFIED";
          finalReport.TOTAL_FUNCTIONAL++;
        } else if (pResult.finalScore >= 70) {
          pResult.status = "FUNCTIONALLY_PARTIAL";
          finalReport.TOTAL_PARTIAL++;
        } else {
          pResult.status = "FUNCTIONALLY_FAILED";
          finalReport.TOTAL_FAILED++;
        }

        finalReport.RESULTS.push(pResult);
        console.log(`Score: ${pResult.finalScore}% | Status: ${pResult.status}`);
      } catch (err) {
        console.error(`Falha no projeto ${project.name}:`, err);
      }
    }

    const duration = (Date.now() - startTime) / 1000;
    console.log("\n====================================================");
    console.log("📊 RELATÓRIO FINAL: NEXORA FUNCTIONAL SAAS CERTIFICATION");
    console.log("====================================================");
    console.log(`TOTAL TESTADOS: ${finalReport.TOTAL_TESTED}`);
    console.log(`TOTAL FUNCIONAIS (100%): ${finalReport.TOTAL_FUNCTIONAL}`);
    console.log(`TOTAL PARCIAIS: ${finalReport.TOTAL_PARTIAL}`);
    console.log(`TOTAL FALHAS: ${finalReport.TOTAL_FAILED}`);
    console.log(`DURAÇÃO: ${duration.toFixed(2)}s`);
    console.log("====================================================");
  } catch (globalErr) {
    console.error("ERRO GLOBAL NA AUDITORIA:", globalErr);
  }
}

runAudit();