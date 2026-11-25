import writeExcelFile, { type CellObject, type Row, type SheetData } from "write-excel-file/browser";
import { excelColumn, rowFormula, type CompiledWorkbook } from "./spreadsheet";

export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const theme = { heading: "#123B42", paper: "#FFFFFF", alternate: "#EDF5F5", input: "#0000FF", formula: "#000000", linked: "#008000", border: "#CBDADC" };
const formats = { text: "@", number: '#,##0.00;(#,##0.00);"-"', currency: '"R$ "#,##0.00;("R$ "#,##0.00);"-"', percent: '0.0%;(0.0%);"-"', date: "dd/mm/yyyy" };
const heading = (value: string): CellObject => ({ value, type: String, fontWeight: "bold", textColor: theme.paper, backgroundColor: theme.heading, height: 28, wrap: true });

export async function exportWorkbookXlsx(workbook: CompiledWorkbook): Promise<string> {
  const { spec, rows } = workbook;
  const data: SheetData = [spec.columns.map((column) => heading(column.title))];
  rows.forEach((row, index) => {
    const output: Row = spec.columns.map((column, columnIndex): CellObject => {
      const base: CellObject = { format: formats[column.type], textColor: column.calculation ? theme.formula : theme.input, backgroundColor: index % 2 ? theme.alternate : theme.paper, borderColor: theme.border, bottomBorderStyle: "thin", height: 22, wrap: true };
      if (column.calculation) return { ...base, type: "Formula", value: rowFormula(column.calculation, index + 2) };
      const value = row[columnIndex];
      if (value === null || value === undefined) return base;
      return { ...base, value, type: value instanceof Date ? Date : typeof value === "number" ? Number : String };
    });
    data.push(output);
  });
  const last = rows.length + 1;
  data.push(spec.columns.map((column, index): CellObject => column.total === "sum"
    ? { type: "Formula", value: `=IF(COUNT(${excelColumn(index)}2:${excelColumn(index)}${last})=0,"",SUM(${excelColumn(index)}2:${excelColumn(index)}${last}))`, format: formats[column.type], fontWeight: "bold", textColor: theme.formula, backgroundColor: theme.alternate, height: 26 }
    : { type: String, value: index === 0 ? "Totais" : "", fontWeight: "bold", backgroundColor: theme.alternate }));
  const instructions: SheetData = [
    [heading(spec.title)],
    [{ value: spec.definition, wrap: true, height: 60 }],
    [{ value: spec.organization, wrap: true, height: 60 }],
    [{ value: "Entradas em azul; fórmulas em preto; resumo vinculado em verde. Campos vazios aguardam seus dados. Os dados preenchidos foram informados por você.", wrap: true, height: 48 }],
    [heading("Critérios do documento")],
    ...spec.qualityCriteria.map((criterion) => [{ value: criterion, wrap: true, height: 40 }]),
    [heading("Operações")],
    ...spec.columns.filter((column) => column.calculation).map((column) => [{ value: `${column.title}: ${column.calculation?.operation}; entradas: ${column.calculation?.inputs.map((input) => spec.columns[input]?.title ?? "").join(", ")}. Razão com denominador zero retorna zero; entrada ausente mantém o resultado vazio.`, wrap: true, height: 40 }]),
  ];
  const summary: SheetData = [[heading("Indicador"), heading("Total")]];
  spec.columns.forEach((column, index) => {
    if (column.total !== "sum") return;
    summary.push([{ type: String, value: column.title }, { type: "Formula", value: `=IF(COUNT('Dados'!${excelColumn(index)}2:${excelColumn(index)}${last})=0,"",'Dados'!${excelColumn(index)}${last + 1})`, format: formats[column.type], textColor: theme.linked }]);
  });
  const blob = await writeExcelFile([
    { sheet: "Orientações", data: instructions, columns: [{ width: 100 }], showGridLines: false },
    { sheet: "Dados", data, columns: spec.columns.map((column) => ({ width: Math.min(36, Math.max(18, column.title.length + 3)) })), stickyRowsCount: 1, showGridLines: false },
    { sheet: "Resumo", data: summary, columns: [{ width: 40 }, { width: 24 }], showGridLines: false },
  ], { fontFamily: "Arial", fontSize: 11 }).toBlob();
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  return btoa(binary);
}