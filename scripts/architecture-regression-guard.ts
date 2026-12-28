/**
 * NEXORA — PERMANENT ARCHITECTURE REGRESSION GUARD
 *
 * Execute após qualquer alteração em: Resolver, ArchitectureContract,
 * MasterDocument, PagePlanner, Composer, Template system, Navigation, Publishing.
 *
 *   bun scripts/architecture-regression-guard.ts
 *
 * Encadeia: Resolver tests + E2E tests + Adversarial tests + Snapshots.
 */
import { spawnSync } from "child_process";

const SUITES = [
  { name: "Resolver tests", script: "scripts/architecture-resolver-tests.ts" },
  { name: "E2E tests", script: "scripts/architecture-e2e-validation.ts" },
  { name: "Adversarial + Regression snapshots", script: "scripts/architecture-adversarial-validation.ts" },
];

let failed = 0;
for (const suite of SUITES) {
  const res = spawnSync("bun", [suite.script], { encoding: "utf8" });
  const out = `${res.stdout ?? ""}${res.stderr ?? ""}`;
  const regression = /REGRESSION_DETECTED/.test(out);
  const ok = res.status === 0 && !/Final Status:\s*FAIL|RESULTADO: (\d+)\/\1\b(?!)/.test(out) && !regression;
  console.log(`${ok ? "PASS" : "FAIL"} — ${suite.name}`);
  if (!ok) {
    failed++;
    console.log(out.split("\n").slice(-30).join("\n"));
  }
}

console.log(`\nREGRESSION GUARD: ${SUITES.length - failed}/${SUITES.length} suítes aprovadas`);
console.log(failed === 0 ? "Final Status: PASS" : "Final Status: REGRESSION_DETECTED");
if (failed) process.exitCode = 1;
