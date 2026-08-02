import { test } from "bun:test";
import { auditSaasUserIdentity } from "../saas-user-identity-gate.server";
test("list", () => { for (const f of auditSaasUserIdentity().findings) console.log("F:", f.code, f.file, "::", f.evidence); });
