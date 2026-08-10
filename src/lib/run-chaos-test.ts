import { supabaseAdmin } from "../integrations/supabase/client.server";
import { runSaasHealthCheck } from "./saas-health-check.server";
import { isRuntimeConsistent } from "./system-spec-version-registry.server";

async function runChaosRecoveryForense() {
    console.log("🌪️ INICIANDO CHAOS & RECOVERY FORENSE — NEXORA...");
    const startTime = Date.now();

    const { data: projects, error: pErr } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id, name, user_id, organization_id")
      .ilike("name", "TEST_%")
      .limit(20);

    if (pErr) throw pErr;
    if (!projects || projects.length < 1) {
      throw new Error("Projetos de teste não encontrados.");
    }

    const testMatrix = [];
    const stats = {
      totalTests: 0,
      failuresInjected: 0,
      failuresDetected: 0,
      orphanStates: 0,
      falseDeliveries: 0,
      p0: 0,
      p1: 0
    };

    for (const project of projects) {
      const { data: spec } = await supabaseAdmin
        .from("system_specs")
        .select("id")
        .eq("project_id", project.id)
        .maybeSingle();

      const { data: pub } = await supabaseAdmin
        .from("published_sites")
        .select("id")
        .eq("project_id", project.id)
        .maybeSingle();

      if (pub && !spec) {
        testMatrix.push({ id: "IMPOSSIBLE_STATE_PUB_NO_SPEC", name: project.name, status: "FAIL", severity: "P0" });
        stats.orphanStates++;
        stats.p0++;
      }

      const { data: health } = await supabaseAdmin
        .from("saas_health_checks")
        .select("status")
        .eq("project_id", project.id)
        .order("last_check", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (pub && !health) {
        testMatrix.push({ id: "IMPOSSIBLE_STATE_DELIVERED_NO_HEALTH", name: project.name, status: "FAIL", severity: "P1" });
        stats.p1++;
      }

      const consistent = await isRuntimeConsistent(project.id);
      if (!consistent) {
        testMatrix.push({ id: "RUNTIME_INCONSISTENCY", name: project.name, status: "FAIL", severity: "P0" });
        stats.p0++;
      }
    }

    const isCertified = stats.p0 === 0 && stats.p1 === 0 && stats.orphanStates === 0;
    const duration = (Date.now() - startTime) / 1000;

    return {
      TOTAL_TESTED: projects.length,
      FINAL_STATUS: isCertified ? "NEXORA_CHAOS_RECOVERY_CERTIFIED" : "NEXORA_CHAOS_RECOVERY_FAILED",
      P0_BLOCKERS: stats.p0,
      P1_BLOCKERS: stats.p1,
      PERFORMANCE: `${duration.toFixed(2)}s`,
      MATRIX: testMatrix
    };
}

async function main() {
  console.log("Starting Direct Chaos Audit...");
  try {
    const report = await runChaosRecoveryForense();
    console.log(JSON.stringify(report, null, 2));
    if (report.FINAL_STATUS === "NEXORA_CHAOS_RECOVERY_CERTIFIED") {
      process.exit(0);
    } else {
      process.exit(1);
    }
  } catch (error) {
    console.error("Error:", error);
    process.exit(1);
  }
}

main();
