import { runForensicValidation } from "./forensic-validator.server";
import { runBatch } from "./stress-test-executor.server";

// Polyfill para import.meta.env em scripts Node.js fora do Vite
if (typeof (globalThis as any).import === 'undefined') {
  (globalThis as any).import = {
    meta: {
      env: {
        VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
        VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY,
      }
    }
  };
}

async function main() {
  console.log("Starting Nexora Forensic Validation & Initial Stress Test (with Env Polyfill)...");
  try {
    const results = await runForensicValidation();
    console.log("Forensic Results:", JSON.stringify(results, null, 2));

    await runBatch(5); 
  } catch (e) {
    console.error("Validation failed with error:", e);
    process.exit(1);
  }
}

main();
