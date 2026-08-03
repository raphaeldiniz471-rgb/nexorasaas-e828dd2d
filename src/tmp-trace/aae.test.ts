import { it } from "vitest";
import { auditAdapterAuthorityEnforcement } from "@/lib/adapter-authority-enforcement-gate.server";
it("aae", () => { const r = auditAdapterAuthorityEnforcement(); console.log(JSON.stringify(r.findings, null, 1), r.errors); });
