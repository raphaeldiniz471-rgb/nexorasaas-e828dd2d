import { test, expect } from "bun:test";
import { auditBusinessRuntimeConsumers } from "../business-runtime-consumer-audit.server";

test("consumer audit — B4/B4.1 (só valida quando o glob de Vite está disponível)", () => {
  const r = auditBusinessRuntimeConsumers();
  const globUnavailable = r.errors.some((e) => e.includes("static_scan_unavailable"));
  if (globUnavailable) {
    expect(r.errors.length).toBeGreaterThan(0);
    return;
  }
  if (!r.ok) {
    console.log(
      "Findings:\n" +
        r.findings
          .map((f) => `${f.code}@${f.file}${f.handler ? `#${f.handler}` : ""}: ${f.evidence}`)
          .join("\n"),
    );
  }
  expect(r.findings.length).toBe(0);
  expect(r.ok).toBe(true);
  // Handlers críticos migrados para o Runtime:
  const critical = ["syncEntityDefs", "computeKpis", "generateRecordImage", "saveRecord", "deleteRecord"];
  for (const name of critical) {
    const h = r.handlers.find((x) => x.name === name);
    expect(h).toBeDefined();
    expect(h!.usesFactory).toBe(true);
    expect(h!.usesDecision).toBe(true);
    expect(h!.usesAdapter).toBe(true);
  }
});
