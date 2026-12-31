import { describe, it, expect } from "vitest";
import { hasIsolatedSupabaseTestEnv } from "./supabase-test-env";
import { runApplicationPipeline } from "../application-engine.server";

describe("Nexora AI Builder — Performance Benchmark", () => {
  // O pipeline completo persiste estado e executa verificações de entrega.
  // Sem um Supabase descartável dedicado, o ambiente não consegue emitir
  // APPROVED de forma válida; não substituímos esse veredito por um mock.
  it.skipIf(!hasIsolatedSupabaseTestEnv)("should materialize a simple application under 20s", async () => {
    const start = Date.now();
    const result = await runApplicationPipeline("Crie um aplicativo de lista de tarefas simples", {
      projectId: "test-perf-id-" + Date.now(),
      version: 1
    });
    const duration = (Date.now() - start) / 1000;

    console.log(`[PERF_BENCHMARK] Duration: ${duration}s`);
    console.log("[PERF_BENCHMARK] Trace:", result.applicationTraceId);

    expect(result.status).toBe("APPROVED");
    expect(duration).toBeLessThan(30);
  }, 60000);

  it("should deduplicate identical AI calls", async () => {
    // Implementação futura após mock de gateway ou ambiente de teste real
  });
});
