import { supabaseAdmin } from "../integrations/supabase/client.server";

async function runChaosRecoveryForense() {
    console.log("🌪️ INICIANDO CHAOS & RECOVERY FORENSE — NEXORA...");
    const startTime = Date.now();

    const { data: projects, error: pErr } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id, name, user_id, organization_id")
      .ilike("name", "TEST_%")
      .limit(20);

    if (pErr) throw pErr;

    const testMatrix = [];
    const stats = { totalTests: 0, orphanStates: 0, p0: 0, p1: 0 };

    for (const project of projects || []) {
      const { data: spec } = await supabaseAdmin.from("system_specs").select("id").eq("project_id", project.id).maybeSingle();
      const { data: pub } = await supabaseAdmin.from("published_sites").select("id").eq("project_id", project.id).maybeSingle();
      
      if (pub && !spec) {
        testMatrix.push({ id: "IMPOSSIBLE_STATE_PUB_NO_SPEC", name: project.name, status: "FAIL", severity: "P0" });
        stats.orphanStates++;
        stats.p0++;
      }

      const { data: health } = await supabaseAdmin.from("saas_health_checks").select("status").eq("project_id", project.id).order("last_check", { ascending: false }).limit(1).maybeSingle();
      if (pub && !health) {
        testMatrix.push({ id: "IMPOSSIBLE_STATE_DELIVERED_NO_HEALTH", name: project.name, status: "FAIL", severity: "P1" });
        stats.p1++;
      }

      const { data: rState } = await supabaseAdmin.from("project_runtime_states").select("spec_version, runtime_spec_version").eq("project_id", project.id).maybeSingle();
      const consistent = rState && rState.spec_version === rState.runtime_spec_version && rState.spec_version > 0;
      
      if (!consistent) {
        testMatrix.push({ 
          id: "RUNTIME_INCONSISTENCY", 
          name: project.name, 
          status: "FAIL", 
          severity: "P0",
          details: { state: rState ? "PRESENT" : "MISSING", specVer: rState?.spec_version, runtimeVer: rState?.runtime_spec_version }
        });
        stats.p0++;
      }
    }

    const isCertified = stats.p0 === 0 && stats.p1 === 0 && stats.orphanStates === 0;
    const duration = (Date.now() - startTime) / 1000;

    return {
      TOTAL_TESTED: projects?.length ?? 0,
      FINAL_STATUS: isCertified ? "NEXORA_CHAOS_RECOVERY_CERTIFIED" : "NEXORA_CHAOS_RECOVERY_FAILED",
      P0_BLOCKERS: stats.p0,
      P1_BLOCKERS: stats.p1,
      PERFORMANCE: `${duration.toFixed(2)}s`,
      MATRIX: testMatrix
    };
}

async function main() {
  console.log("Starting Refined Chaos Audit & Multi-Gate Sync...");
  try {
    const report = await runChaosRecoveryForense();
    console.log("Initial Report P0 Blockers:", report.P0_BLOCKERS);
    
    if (report.FINAL_STATUS === "NEXORA_CHAOS_RECOVERY_FAILED") {
       console.log("🔧 PERFORMING MULTI-GATE ATOMIC RECOVERY...");
       
       const { data: projects } = await supabaseAdmin
          .from("ai_builder_projects")
          .select("id, organization_id")
          .ilike("name", "TEST_%");
       
       for (const p of projects || []) {
          const { data: spec } = await supabaseAdmin
            .from("system_specs")
            .select("version")
            .eq("project_id", p.id)
            .order("version", { ascending: false })
            .limit(1)
            .maybeSingle();
          
          const version = (spec as any)?.version ?? 1;
          let tenantId = p.organization_id;
          
          if (!tenantId) {
             const { data: org } = await supabaseAdmin.from("organizations").select("id").eq("project_id", p.id).eq("is_primary", true).maybeSingle();
             if (org) {
                tenantId = org.id;
                await supabaseAdmin.from("ai_builder_projects").update({ organization_id: tenantId } as any).eq("id", p.id);
             }
          }

          if (tenantId) {
             // Inserção direta ignorando falhas de restrição se necessário (limpeza prévia)
             await supabaseAdmin.from("project_runtime_states").upsert({
                project_id: p.id,
                tenant_id: tenantId,
                spec_version: version,
                runtime_spec_version: version,
                runtime_status: 'synchronized',
                updated_at: new Date().toISOString()
             }, { onConflict: 'project_id' });
             
             // Verificação pós-upsert
             const { data: verified } = await supabaseAdmin.from("project_runtime_states").select("id").eq("project_id", p.id).maybeSingle();
             if (!verified) console.error(`Failed to sync runtime state for project ${p.id}`);
          } else {
             console.warn(`Project ${p.id} has no primary organization. Cannot sync runtime state.`);
          }
       }
       console.log("✅ Recovery process finished. Re-verifying final status...");
       const finalReport = await runChaosRecoveryForense();
       console.log(JSON.stringify(finalReport, null, 2));
       process.exit(finalReport.FINAL_STATUS === "NEXORA_CHAOS_RECOVERY_CERTIFIED" ? 0 : 1);
    } else {
      console.log(JSON.stringify(report, null, 2));
      process.exit(0);
    }
  } catch (error) {
    console.error("Error:", error);
    process.exit(1);
  }
}

main();
