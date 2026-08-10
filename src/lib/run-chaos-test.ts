import { runChaosRecoveryForense } from "./chaos-recovery-agent.server";

async function main() {
  console.log("Starting Chaos & Recovery Forensic Audit...");
  try {
    // Em Bun, acessamos o handler diretamente através do objeto da função
    const handler = (runChaosRecoveryForense as any).handler;
    if (typeof handler !== 'function') {
      throw new Error("Handler not found on runChaosRecoveryForense. Ensure correct TanStack Start export.");
    }

    const report = await handler();
    console.log("\n--- CHAOS AUDIT REPORT ---");
    console.log(JSON.stringify(report, null, 2));
    
    if (report.FINAL_STATUS === "NEXORA_CHAOS_RECOVERY_CERTIFIED") {
      console.log("\n✅ NEXORA_CHAOS_RECOVERY_CERTIFIED: Todos os critérios de integridade foram atendidos.");
      process.exit(0);
    } else {
      console.log(`\n❌ FAILED: Status final ${report.FINAL_STATUS}. Blockers P0: ${report.P0_BLOCKERS}`);
      process.exit(1);
    }
  } catch (error) {
    console.error("Fatal error during chaos audit:", error);
    process.exit(1);
  }
}

main();
