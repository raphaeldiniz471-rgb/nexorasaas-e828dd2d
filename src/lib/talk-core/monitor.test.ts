import { describe, expect, it } from "vitest";
import { measuredState, requireMonitorOwner, telemetrySchema } from "./monitor";
import { readMonitor } from "./monitor.server";
describe("monitor proprietário", () => {
  it("recusa usuário sem role owner", async () => {
    const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: { role: "admin" } }) };
    await expect(requireMonitorOwner({ from: () => q }, "user")).rejects.toThrow("OWNER_ONLY");
  });
  it("aceita somente owner validado pelo servidor", async () => {
    const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: { role: "owner" } }) };
    await expect(requireMonitorOwner({ from: () => q }, "owner")).resolves.toBeUndefined();
  });
  it("estado ausente não vira sucesso", () => {
    expect(measuredState(undefined)).toBe("desconhecido");
    expect(measuredState("failed")).toBe("falha");
  });
  it("remove dados privados da telemetria", () => {
    const value = telemetrySchema.parse({ version: 1, rootId: "r", guardian: "assistant", kind: "plan_turn", verification: "contract", units: 1, verified: 1, failed: 0, ms: 12, peak: 1, token: "segredo" });
    expect(value).not.toHaveProperty("token");
  });
  it("falha de consulta fica indisponível", async () => {
    const q = { select: () => q, gte: () => q, order: () => q, eq: () => q, not: () => q, limit: async () => ({ error: { message: "segredo" }, data: null }) };
    const result = await readMonitor({ from: () => q });
    expect(result.modules.every((m) => !m.available)).toBe(true);
    expect(result.executionsAvailable).toBe(false);
    expect(JSON.stringify(result)).not.toContain("segredo");
  });
});