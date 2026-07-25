import { test, expect } from "bun:test";
import { auditTenantProvisioningSpec } from "../tenant-provisioning-gate.server";

test("C1.1: aprova spec com tenant provisionado", () => {
  const a = auditTenantProvisioningSpec({
    tenantProvisioning: { projectId: "p1", organizationId: "o1", ownerId: "u1", ownerMembershipId: "m1" },
  });
  expect(a.ok).toBe(true);
  expect(a.organizationId).toBe("o1");
});

test("C1.1: bloqueia spec sem tenant", () => {
  const a = auditTenantProvisioningSpec({});
  expect(a.ok).toBe(false);
  expect(a.findings.some((f) => f.code === "SAAS_READY_WITHOUT_TENANT")).toBe(true);
});

test("C1.1: bloqueia tenant sem owner e sem membership", () => {
  const a = auditTenantProvisioningSpec({ tenantProvisioning: { organizationId: "o1" } });
  expect(a.ok).toBe(false);
  expect(a.findings.map((f) => f.code)).toEqual([
    "TENANT_WITHOUT_OWNER",
    "ORGANIZATION_WITHOUT_MEMBERSHIP",
  ]);
});
