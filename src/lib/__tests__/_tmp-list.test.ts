import { test } from "bun:test";
import { auditSaasUserIdentity } from "../saas-user-identity-gate.server";
test("list", () => { const a = auditSaasUserIdentity(); console.log("OK:", a.ok, a.findings.length); for (const f of a.findings) console.log("F:", f.code, f.file, "::", f.evidence); });
