import { describe, it, expect } from "vitest";
import { extractPaymentKeyV2, extractMpPublicKeyV2, clampInstallmentsV2 } from "../payments";
import { TRANSPARENT_JS } from "../transparent-checkout";

const PK = "APP_USR-1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d";
const AT = "APP_USR-1234567890123456-110826-abcdef0123456789abcdef0123456789-123456789";

describe("checkout transparente", () => {
  it("Public Key não é confundida com Access Token", () => {
    expect(extractPaymentKeyV2(PK)).toBeNull();
    expect(extractPaymentKeyV2(`${PK} ${AT}`)?.secret).toBe(AT);
  });
  it("lê a Public Key colada junto", () => { expect(extractMpPublicKeyV2(`token ${AT} public ${PK}`)).toBe(PK); });
  it("parcelas limitadas de 1 a 12", () => {
    expect(clampInstallmentsV2(0)).toBe(1); expect(clampInstallmentsV2(18)).toBe(12); expect(clampInstallmentsV2("3")).toBe(3);
  });
  it("script da gaveta é JS válido e não envia número do cartão ao servidor", () => {
    expect(() => new Function(TRANSPARENT_JS)).not.toThrow();
    expect(TRANSPARENT_JS).not.toMatch(/cardNumber:num[^}]*charge/);
    expect(TRANSPARENT_JS).toContain("createCardToken");
  });
});
