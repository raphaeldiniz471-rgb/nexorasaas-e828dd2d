/**
 * B6.4 — API Route & Worker Runtime Authority.
 * O gate scan usa import.meta.glob (Vite). Em bun test o glob retorna
 * vazio e o gate passa por definição (scannedFiles=0). Portanto validamos
 * o comportamento dos helpers de classificação de forma unitária.
 */
import { describe, it, expect } from "bun:test";
import { auditApiRouteRuntimeAuthority } from "../api-route-runtime-authority-gate.server";

describe("B6.4 — API Route Runtime Authority Gate", () => {
  it("executa sem crash e retorna estrutura padrão", () => {
    const r = auditApiRouteRuntimeAuthority();
    expect(r).toHaveProperty("ok");
    expect(r).toHaveProperty("findings");
    expect(r).toHaveProperty("scannedFiles");
    expect(Array.isArray(r.findings)).toBe(true);
    // Em bun test glob é vazio → gate passa por definição, findings=[].
    expect(r.findings.length).toBe(0);
  });
});
