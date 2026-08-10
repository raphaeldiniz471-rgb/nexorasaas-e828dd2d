import { runUniversalForensicTest } from "./universal-forensic-test.server";

async function main() {
  console.log("Starting Universal Forensic Test...");
  try {
    const result = await runUniversalForensicTest({ data: {} });
    if (!result) {
      console.error("Test returned no result.");
      return;
    }
    console.log("FINAL STATUS:", result.status);
    console.log("OVERALL SCORE:", result.overall_score);
    console.log("DELIVERED:", result.delivered, "/", result.total);
    
    result.results.forEach((r: any) => {
      console.log(`- [${r.category}] ${r.status} (${r.duration}s) | URL: ${r.url || 'N/A'}`);
      if (r.error) console.error(`  Error: ${r.error}`);
    });
  } catch (err) {
    console.error("Test execution failed:", err);
  }
}

main();
