import { describe, expect, it } from "vitest";
import { assertConversationOwner, superviseRead } from "./integration";

describe("integração real reutiliza operações", () => {
  it("executa uma vez e não registra conteúdo privado", async () => {
    let calls = 0;
    const result = await superviseRead("assistant", "plan", async () => { calls++; return { reply: "privado" }; }, (v) => !!v.reply);
    expect(calls).toBe(1);
    expect(result.output.reply).toBe("privado");
    expect(result.telemetry.verified).toBe(1);
    expect(JSON.stringify(result.telemetry)).not.toContain("privado");
  });
  it("preserva falhas sem tentar novamente", async () => {
    let calls = 0;
    await expect(superviseRead("assistant", "plan", async () => { calls++; throw new Error("indisponível"); }, () => true)).rejects.toThrow("indisponível");
    expect(calls).toBe(1);
  });
  it("recusa saída que não atende ao contrato", async () => {
    await expect(superviseRead("data", "read", async () => null, (v) => v !== null)).rejects.toThrow();
  });
  it("recusa conversa alheia antes de persistir", async () => {
    const filters: string[][] = [];
    const query = { select: () => query, eq: (k: string, v: string) => { filters.push([k, v]); return query; }, maybeSingle: async () => ({ data: null }) };
    await expect(assertConversationOwner({ from: () => query }, "conversation", "current-user")).rejects.toThrow("FORBIDDEN");
    expect(filters).toEqual([["id", "conversation"], ["user_id", "current-user"]]);
  });
});