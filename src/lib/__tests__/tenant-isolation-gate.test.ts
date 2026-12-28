import { test, expect } from "bun:test";
import { auditTenantIsolation } from "../tenant-isolation-gate.server";

const okTable = {
  name: "clients",
  origin: "domain",
  rls: true,
  columns: [
    { name: "id" }, { name: "tenant_id" }, { name: "owner_id" }, { name: "nome" },
  ],
  indexes: [{ name: "clients_tenant_idx", columns: ["tenant_id"] }],
  policies: [{ using: "tenant_id = ...", withCheck: "tenant_id = ..." }],
};

test("C1: aprova tabela com tenant_id + policy + índice", () => {
  const audit = auditTenantIsolation({ database: { tables: [okTable] } });
  expect(audit.ok).toBe(true);
  expect(audit.findings.length).toBe(0);
  expect(audit.scanned).toBe(1);
});

test("C1: bloqueia tabela sem tenant_id", () => {
  const bad = { ...okTable, columns: [{ name: "id" }, { name: "owner_id" }] };
  const audit = auditTenantIsolation({ database: { tables: [bad] } });
  expect(audit.ok).toBe(false);
  expect(audit.findings.some((f) => f.code === "TABLE_WITHOUT_TENANT_ID")).toBe(true);
});

test("C1: bloqueia tabela sem policy filtrando por tenant_id", () => {
  const bad = { ...okTable, policies: [{ using: "owner_id = auth.uid()" }] };
  const audit = auditTenantIsolation({ database: { tables: [bad] } });
  expect(audit.findings.some((f) => f.code === "TABLE_WITHOUT_TENANT_POLICY")).toBe(true);
});

test("C1: bloqueia tabela sem índice por tenant_id", () => {
  const bad = { ...okTable, indexes: [{ name: "clients_owner_idx", columns: ["owner_id"] }] };
  const audit = auditTenantIsolation({ database: { tables: [bad] } });
  expect(audit.findings.some((f) => f.code === "TABLE_WITHOUT_TENANT_INDEX")).toBe(true);
});

test("C1: ignora tabelas de infraestrutura", () => {
  const infra = { name: "audit_log", origin: "audit", columns: [{ name: "id" }] };
  const audit = auditTenantIsolation({ database: { tables: [infra] } });
  expect(audit.scanned).toBe(0);
  expect(audit.ok).toBe(true);
});
