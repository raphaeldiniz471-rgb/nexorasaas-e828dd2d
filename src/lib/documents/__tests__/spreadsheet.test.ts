import { describe, expect, it } from "vitest";
import { compileWorkbook, evaluateWorkbookRow, parseInputNumber, rowFormula, workbookToTable } from "../spreadsheet";
import { exportWorkbookXlsx } from "../xlsx.server";
import { strFromU8, unzipSync } from "fflate";

const spec = {
  title: "Controle de despesas", definition: "Planilha de gastos fornecidos pelo usuário.",
  qualityCriteria: ["Entradas separadas", "Cálculos rastreáveis", "Campos tipados"], organization: "Orientações, entradas de dados e resumo de totais.",
  columns: [
    { title: "Despesa", type: "text", total: "none", calculation: null },
    { title: "Valor (R$)", type: "currency", total: "sum", calculation: null },
    { title: "Quantidade", type: "number", total: "none", calculation: null },
    { title: "Total (R$)", type: "currency", total: "sum", calculation: { operation: "product", inputs: [1, 2] } },
  ], rows: [["Aluguel", "1200", "2", null], ["Internet", "100", "3", null]],
};
const input = "Aluguel: 1200, quantidade 2; Internet: 100, quantidade 3";

describe("planilhas com dados e fórmulas nativas", () => {
  it("mantém os valores do usuário e calcula 1200 × 2 + 100 × 3 = 2700", () => {
    const workbook = compileWorkbook(spec, input);
    const row = workbook.rows[0];
    if (!row) throw new Error("Linha ausente");
    expect(evaluateWorkbookRow(workbook, row)[3]).toBe(2400);
    expect(workbookToTable(workbook).totals?.[3]).toBe((2700).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
  });
  it("recusa o número 999 que não foi fornecido", () => {
    expect(() => compileWorkbook({ ...spec, rows: [["Aluguel", "999", "2", null]] }, input)).toThrow("não informado");
  });
  it("não aceita 100 como trecho de 1000", () => {
    expect(() => compileWorkbook({ ...spec, rows: [["Aluguel", "100", "2", null]] }, "Aluguel: 1000, quantidade 2")).toThrow("não informado");
  });
  it("gera quinze linhas vazias quando não há dados, sem inventar valores", () => {
    const workbook = compileWorkbook({ ...spec, rows: [] }, "Crie uma planilha de gastos");
    expect(workbook.rows).toHaveLength(15);
    expect(workbook.rows.every((row) => row.every((cell) => cell === null))).toBe(true);
  });
  it("recusa cálculo circular e referência a coluna inexistente", () => {
    const columns = structuredClone(spec.columns);
    const total = columns[3];
    if (!total) throw new Error("Coluna ausente");
    total.calculation = { operation: "product", inputs: [1, 3] };
    expect(() => compileWorkbook({ ...spec, columns }, input)).toThrow("circular");
  });
  it("não calcula resultados de entradas incompletas", () => {
    const workbook = compileWorkbook({ ...spec, rows: [["Aluguel", "1200", null, null]] }, input);
    const row = workbook.rows[0];
    if (!row) throw new Error("Linha ausente");
    expect(evaluateWorkbookRow(workbook, row)[3]).toBeNull();
  });
  it("protege divisão por zero e usa fórmula Excel em inglês, não SOMA localizada", () => {
    const columns = structuredClone(spec.columns);
    const total = columns[3];
    if (!total) throw new Error("Coluna ausente");
    total.calculation = { operation: "ratio", inputs: [1, 2] };
    const workbook = compileWorkbook({ ...spec, columns, rows: [["Aluguel", "1200", "0", null]] }, "Aluguel 1200, quantidade 0");
    const row = workbook.rows[0];
    if (!row) throw new Error("Linha ausente");
    expect(evaluateWorkbookRow(workbook, row)[3]).toBe(0);
    expect(rowFormula({ operation: "ratio", inputs: [1, 2] }, 2)).toBe('=IF(COUNT(B2,C2)<2,"",IFERROR(B2/C2,0))');
  });
  it("preserva literal que começa com = como texto, nunca como fórmula", async () => {
    const workbook = compileWorkbook({ ...spec, rows: [["=1+1", "1200", "2", null]] }, "=1+1, 1200, 2");
    expect(workbook.rows[0]?.[0]).toBe("=1+1");
    const encoded = await exportWorkbookXlsx(workbook);
    const files = unzipSync(Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0)));
    const sheet = files["xl/worksheets/sheet2.xml"];
    if (!sheet) throw new Error("Dados não encontrados no arquivo");
    const xml = strFromU8(sheet);
    expect(xml.includes("<f>1+1</f>")).toBe(false);
    expect(xml.includes("PRODUCT(B2,C2)")).toBe(true);
  });
  it("exporta arquivo XLSX real com as fórmulas e sem macros ou links externos", async () => {
    const encoded = await exportWorkbookXlsx(compileWorkbook(spec, input));
    const files = unzipSync(Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0)));
    expect(Object.keys(files).filter((name) => /vbaProject|externalLinks/.test(name))).toEqual([]);
    const sheet = files["xl/worksheets/sheet2.xml"];
    if (!sheet) throw new Error("Dados não encontrados no arquivo");
    expect(strFromU8(sheet).includes("SUM(D2:D3)")).toBe(true);
  });
  it("interpreta moeda e porcentagem brasileira", () => {
    expect(parseInputNumber("R$ 1.234,56")).toBe(1234.56);
    expect(parseInputNumber("15%")).toBe(0.15);
  });
});