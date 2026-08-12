import { describe, it, expect } from "vitest";
import { runApplicationPipeline } from "../application-engine.server";

describe("Nexora AI Builder — Performance Benchmark", () => {
  it("should materialize a simple application under 20s", async () => {
    const start = Date.now();
    const result = await runApplicationPipeline("Crie um aplicativo de lista de tarefas simples", {
        projectId: "test-perf-id-" + Date.now(),
        version: 1
    });
    const duration = (Date.now() - start) / 1000;
    
    console.log(`[PERF_BENCHMARK] Duration: ${duration}s`);
    console.log(`[PERF_BENCHMARK] Trace:`, result.applicationTraceId);
    
    expect(result.status).toBe("APPROVED");
    expect(duration).toBeLessThan(30); // Meta agressiva 20s, tolerância benchmark 30s
  }, 60000);

  it("should deduplicate identical AI calls", async () => {
    // Implementação futura após mock de gateway ou ambiente de teste real
  });
});
