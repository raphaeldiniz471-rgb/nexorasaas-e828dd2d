import { createServerFn } from "@tanstack/react-start";
import { runForensicValidation } from "./forensic-validator.server";
import { runBatch } from "./stress-test-executor.server";

export const executeStressTestCommand = createServerFn({ method: "POST" })
  .handler(async () => {
    console.log("[SERVER_FN] Starting Nexora Forensic Validation & Stress Test...");
    try {
      const results = await runForensicValidation();
      await runBatch(10); 
      return { success: true, results };
    } catch (e) {
      console.error("[SERVER_FN] Error during test:", e);
      throw e;
    }
  });
