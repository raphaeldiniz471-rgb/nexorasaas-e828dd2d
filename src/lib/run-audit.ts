import { runForensicValidation } from "./forensic-validator.server";

async function main() {
  console.log("Starting Nexora Forensic Validation...");
  try {
    const results = await runForensicValidation();
    console.log("Validation Results:", JSON.stringify(results, null, 2));
  } catch (e) {
    console.error("Validation failed with error:", e);
    process.exit(1);
  }
}

main();
