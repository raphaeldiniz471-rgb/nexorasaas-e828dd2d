import { runForensicValidation } from "./src/lib/forensic-validator.server";

export async function main() {
  console.log("Starting Nexora Forensic Validation...");
  const results = await runForensicValidation();
  console.log("Validation Results:", JSON.stringify(results, null, 2));
}

main().catch(console.error);
