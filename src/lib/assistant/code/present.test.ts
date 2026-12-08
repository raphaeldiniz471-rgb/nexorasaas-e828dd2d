import { describe, expect, it } from "vitest";
import { codeResultSchema, codeSummary, formatCell, formatMetric } from "./present";

const nb = (s: string) => s.replace(/\u00a0/g, " ");
const output = {
  metrics: [
    { label: "Líquido", value: 2801707, format: "money_cents" as const },
    { label: "Margem", value: 97.11, format: "percent" as const },
    { label: "Vendas", value: 15, format: "number" as const },
  ],
  table: { columns: ["Item", "Valor"], rows: [["A", 1234.5], ["B", null]] },
  notes: ["Taxas informadas pelo usuário."],
};

describe("apresentação do cálculo por código", () => {
  it("formata centavos, percentual e número sem alterar o valor", () => {
    const [money, percent, count] = output.metrics;
    if (!money || !percent || !count) throw new Error("Métricas ausentes");
    expect(nb(formatMetric(money))).toBe("R$ 28.017,07");
    expect(formatMetric(percent)).toBe("97,11%");
    expect(formatMetric(count)).toBe("15");
    expect(formatCell(1234.5)).toBe("1.234,5");
    expect(formatCell(null)).toBe("—");
  });
  it("resume em texto só o que a execução devolveu", () => {
    const text = nb(codeSummary(output));
    expect(text).toContain("- Líquido: R$ 28.017,07");
    expect(text).toContain("- Margem: 97,11%");
    expect(text).toContain("Tabela com 2 linha(s): Item, Valor.");
    expect(text).toContain("- Taxas informadas pelo usuário.");
  });
  it("recusa resultado fora do contrato", () => {
    const ok = { output, code: "return 1", attempts: 1, executionTimeMs: 4, logs: [] };
    expect(codeResultSchema.safeParse(ok).success).toBe(true);
    expect(codeResultSchema.safeParse({ ...ok, attempts: 4 }).success).toBe(false);
    expect(codeResultSchema.safeParse({ ...ok, output: { ...output, metrics: [] } }).success).toBe(false);
    expect(codeResultSchema.safeParse({ ...ok, output: { ...output, metrics: [{ label: "x", value: Infinity, format: "number" }] } }).success).toBe(false);
    expect(codeResultSchema.safeParse({ ...ok, extra: 1 }).success).toBe(false);
  });
});
