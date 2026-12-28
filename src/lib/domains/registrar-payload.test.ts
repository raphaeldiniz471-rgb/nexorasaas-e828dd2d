import { describe, expect, it } from "vitest";
import { buildCustomerPayload, edgeRecords, edgeStateToStatus, registrarStatusToState, splitDomain, splitPhone } from "./registrar-payload";

describe("registro de domínio", () => {
  it("separa nome e extensão, inclusive .com.br", () => {
    expect(splitDomain("Loja.com.br")).toEqual({ name: "loja", extension: "com.br" });
  });
  it("formata telefone brasileiro", () => {
    expect(splitPhone("+55 (11) 98765-4321")).toEqual({ country_code: "+55", area_code: "11", subscriber_number: "987654321" });
  });
  it("envia CPF para pessoa física e CNPJ para empresa", () => {
    const base = { name: "Ana Souza", email: "A@X.com", phone: "11987654321", address: "Rua A, 10", city: "SP", zip: "01000-000" };
    expect(buildCustomerPayload({ ...base, type: "pf", document: "123.456.789-00" }).additional_data).toEqual({ social_security_number: "12345678900" });
    expect(buildCustomerPayload({ ...base, type: "pj", document: "12.345.678/0001-99" }).additional_data).toEqual({ company_registration_number: "12345678000199" });
  });
  it("só considera ativo quando o registrador confirma", () => {
    expect(registrarStatusToState("ACT")).toBe("ACTIVE");
    expect(registrarStatusToState("REQ")).toBe("REGISTERING");
    expect(registrarStatusToState("FAI")).toBe("FAILED");
  });
});

describe("borda e SSL", () => {
  it("www usa CNAME da borda e raiz usa os IPs", () => {
    const r = edgeRecords({ token: "t1", cnameTarget: "sites.mynexora.org", apexIps: ["1.1.1.1"], fallbackIp: "185.158.133.1" });
    expect(r).toContainEqual({ type: "CNAME", name: "www", value: "sites.mynexora.org" });
    expect(r).toContainEqual({ type: "A", name: "@", value: "1.1.1.1" });
    expect(r).toContainEqual({ type: "TXT", name: "_nexora", value: "nexora-verify=t1" });
  });
  it("domínio só fica ativo com hostname e certificado ativos", () => {
    expect(edgeStateToStatus("active", "active")).toEqual({ status: "active", ssl: "issued" });
    expect(edgeStateToStatus("active", "pending_validation").status).toBe("verifying");
    expect(edgeStateToStatus("pending", "validation_timed_out").status).toBe("failed");
  });
});
