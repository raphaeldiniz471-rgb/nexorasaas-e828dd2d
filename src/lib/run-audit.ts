import { runForensicValidation } from "./forensic-validator.server";
import { supabase } from "@/integrations/supabase/client";

async function main() {
  console.log("Starting Nexora Forensic Validation & Initial Stress Test...");
  try {
    // 1. Validação Forense Inicial
    const results = await runForensicValidation();
    console.log("Forensic Results:", JSON.stringify(results, null, 2));

    // 2. Tentar rodar o batch via stress-test-executor
    // Importação dinâmica para evitar loops de carregamento
    const { runBatch } = await import("./stress-test-executor.server");
    await runBatch(5); // Começar com 5 para verificação rápida

  } catch (e) {
    console.error("Validation failed with error:", e);
    process.exit(1);
  }
}

main();
