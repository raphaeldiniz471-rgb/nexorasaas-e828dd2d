import { createServerFn } from "@tanstack/react-start";
import { runForensicValidation } from "./forensic-validator.server";
import { runBatch } from "./stress-test-executor.server";
import { z } from "zod";

export const executeStressTestCommand = createServerFn({ method: "POST" })
  .inputValidator(z.object({ batchSize: z.number().default(10) }))
  .handler(async ({ data }) => {
    console.log(`[SERVER_FN] Starting Nexora Forensic Validation & Stress Test (Batch: ${data.batchSize})...`);
    try {
      const results = await runForensicValidation();
      // Execução assíncrona do batch para não travar o worker
      runBatch(data.batchSize).catch(err => console.error("Batch background error:", err));
      return { success: true, results, status: "BATCH_ENQUEUED" };
    } catch (e) {
      console.error("[SERVER_FN] Error during test:", e);
      throw e;
    }
  });
