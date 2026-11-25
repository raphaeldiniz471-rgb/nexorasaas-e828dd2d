import { z } from "zod";

export const workbookSchema = z.object({
  title: z.string().trim().min(3).max(120),
  definition: z.string().min(10).max(1500),
  qualityCriteria: z.array(z.string().min(3).max(400)).min(3).max(10),
  organization: z.string().min(10).max(1500),
  columns: z.array(z.object({
    title: z.string().trim().min(1).max(80),
    type: z.enum(["text", "number", "currency", "percent", "date"]),
    total: z.enum(["sum", "none"]),
    calculation: z.object({ operation: z.enum(["sum", "difference", "product", "ratio"]), inputs: z.array(z.number().int().min(0).max(11)).min(2).max(6) }).nullable(),
  })).min(2).max(12),
  rows: z.array(z.array(z.union([z.string().max(300), z.number().finite().transform(String)]).nullable())).max(200),
});
export type WorkbookSpec = z.infer<typeof workbookSchema>;
export type CellValue = string | number | Date | null;
export type CompiledWorkbook = { spec: WorkbookSpec; rows: CellValue[][] };

export function parseInputNumber(literal: string): number {
  const clean = literal.replace(/R\$|\s|%/g, "");
  if (!/^[+-]?\d+(?:[.,]\d+)*$/.test(clean)) throw new Error("Célula numérica inválida.");
  const numeric = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
  const value = Number(numeric);
  if (!Number.isFinite(value)) throw new Error("Valor numérico não finito.");
  return literal.includes("%") ? value / 100 : value;
}

function literalExists(literal: string, input: string): boolean {
  const escaped = literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "u").test(input);
}

export function compileWorkbook(raw: unknown, userInput: string): CompiledWorkbook {
  const spec = workbookSchema.parse(raw);
  if (new Set(spec.columns.map((column) => column.title.toLowerCase())).size !== spec.columns.length) throw new Error("Colunas repetidas.");
  spec.columns.forEach((column, index) => {
    if (["text", "date"].includes(column.type) && (column.total === "sum" || column.calculation)) throw new Error("Operação incompatível com a coluna.");
    if (!column.calculation) return;
    if (["difference", "ratio"].includes(column.calculation.operation) && column.calculation.inputs.length !== 2) throw new Error("Operação exige dois operandos.");
    if (column.calculation.inputs.some((input) => input >= index || !["number", "currency", "percent"].includes(spec.columns[input]?.type ?? ""))) throw new Error("Referência inválida ou circular.");
  });
  const rows = (spec.rows.length ? spec.rows : Array.from({ length: 15 }, () => spec.columns.map(() => null))).map((row) => {
    if (row.length !== spec.columns.length) throw new Error("Quantidade de células não corresponde às colunas.");
    return row.map((literal, index): CellValue => {
      const column = spec.columns[index];
      if (!column || column.calculation || literal === null || literal === "") return null;
      if (!literalExists(literal, userInput)) throw new Error("A planilha contém dado não informado pelo usuário.");
      if (["number", "currency", "percent"].includes(column.type)) return parseInputNumber(literal);
      if (column.type === "date") {
        const br = literal.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        const iso = br ? `${br[3]}-${br[2]}-${br[1]}` : literal;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error("Data inválida.");
        const date = new Date(`${iso}T12:00:00Z`);
        if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== iso) throw new Error("Data inválida.");
        return date;
      }
      return literal;
    });
  });
  return { spec, rows };
}

export function excelColumn(index: number): string {
  let value = index + 1, label = "";
  while (value > 0) { value -= 1; label = String.fromCharCode(65 + value % 26) + label; value = Math.floor(value / 26); }
  return label;
}

export function rowFormula(calculation: NonNullable<WorkbookSpec["columns"][number]["calculation"]>, row: number): string {
  const refs = calculation.inputs.map((index) => `${excelColumn(index)}${row}`);
  const expression = calculation.operation === "sum" ? `SUM(${refs.join(",")})` : calculation.operation === "product" ? `PRODUCT(${refs.join(",")})` : calculation.operation === "difference" ? `${refs[0]}-${refs[1]}` : `IFERROR(${refs[0]}/${refs[1]},0)`;
  return `=IF(COUNT(${refs.join(",")})<${refs.length},"",${expression})`;
}

/** PDF values mirror supported formulas; money is rounded only at display, not guessed by AI. */
export function evaluateWorkbookRow(workbook: CompiledWorkbook, row: CellValue[]): CellValue[] {
  const values = [...row];
  workbook.spec.columns.forEach((column, index) => {
    if (!column.calculation) return;
    const inputs = column.calculation.inputs.map((input) => values[input]);
    if (inputs.some((input) => typeof input !== "number")) { values[index] = null; return; }
    const numbers = inputs.filter((input): input is number => typeof input === "number");
    const first = numbers[0] ?? 0, second = numbers[1] ?? 0;
    values[index] = column.calculation.operation === "sum" ? numbers.reduce((sum, value) => sum + value, 0) : column.calculation.operation === "product" ? numbers.reduce((product, value) => product * value, 1) : column.calculation.operation === "difference" ? first - second : second === 0 ? 0 : first / second;
  });
  return values;
}

export function workbookToTable(workbook: CompiledWorkbook) {
  const evaluated = workbook.rows.map((row) => evaluateWorkbookRow(workbook, row));
  const display = (value: CellValue, index: number): string => {
    if (value === null) return "";
    if (value instanceof Date) return value.toLocaleDateString("pt-BR", { timeZone: "UTC" });
    if (typeof value !== "number") return value;
    const type = workbook.spec.columns[index]?.type;
    return type === "currency" ? value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : type === "percent" ? value.toLocaleString("pt-BR", { style: "percent", maximumFractionDigits: 1 }) : value.toLocaleString("pt-BR", { maximumFractionDigits: 4 });
  };
  const totals = workbook.spec.columns.map((column, index) => {
    if (column.total !== "sum") return "";
    const numbers = evaluated.map((row) => row[index]).filter((value): value is number => typeof value === "number");
    return numbers.length ? display(numbers.reduce((sum, value) => sum + value, 0), index) : "";
  });
  return { title: workbook.spec.title, columns: workbook.spec.columns.map((column) => column.title), rows: evaluated.map((row) => row.map(display)), totals: totals.some(Boolean) ? totals : null, notes: "Dados fornecidos pelo usuário. Campos vazios aguardam preenchimento; cálculos executados pela Nexora." };
}