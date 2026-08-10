import { runUniversalForensicTest } from "./universal-forensic-test.server";

async function main() {
  console.log("Starting Universal Forensic Test...");
  const result = await runUniversalForensicTest({ data: {} });
  console.log("FINAL STATUS:", result.status);
  console.log("SCORE:", result.overall_score);
  console.log("DELIVERED:", result.delivered, "/", result.total);
  process.exit(0);
}

main().catch(err => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
