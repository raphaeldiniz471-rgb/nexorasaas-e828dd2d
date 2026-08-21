/**
 * NEXORA — ÍNDICE DE FIXTURES FINANCEIRAS VERSIONADAS
 *
 * Fixtures sintéticas (nenhum dado pessoal real), commitadas no repositório.
 * Regenerar: bun scripts/finance-fixture-generator.ts
 */
import { readFileSync } from "node:fs";

export const FIXTURE_ROOT = "tests/fixtures/finance";

export const FINANCE_FIXTURES: Record<string, string> = {
  // padrão
  "extrato.pdf": "pdf/standard/simple.pdf",
  "simple.pdf": "pdf/standard/simple.pdf",
  "complex.pdf": "pdf/standard/complex.pdf",
  "precision.pdf": "pdf/standard/precision.pdf",
  "semantics.pdf": "pdf/standard/semantics.pdf",
  "mismatch.pdf": "pdf/standard/mismatch.pdf",
  "dates.pdf": "pdf/standard/dates.pdf",
  "duplicate.pdf": "pdf/standard/duplicate.pdf",
  "multiline.pdf": "pdf/standard/multiline.pdf",
  "headers-footers.pdf": "pdf/standard/headers-footers.pdf",
  "nodata.pdf": "pdf/standard/nodata.pdf",
  // multipágina
  "multipage.pdf": "pdf/multi-page/multipage.pdf",
  "large.pdf": "pdf/multi-page/large.pdf",
  // leitura incompleta
  "scanned.pdf": "pdf/incomplete/scanned.pdf",
  "partial-pages.pdf": "pdf/incomplete/partial-pages.pdf",
  // terminologia
  "terminology-salario.pdf": "pdf/terminology/salario-gastos-saldo-restante.pdf",
  "terminology-creditos.pdf": "pdf/terminology/creditos-debitos-saldo.pdf",
  "terminology-entradas.pdf": "pdf/terminology/entradas-saidas-saldo.pdf",
  // semântica
  "internal-transfer.pdf": "pdf/transfers/internal-transfer.pdf",
  "essential-vs-discretionary.pdf": "pdf/discretionary/essential-vs-discretionary.pdf",
  "multi-column.pdf": "pdf/difficult-layout/multi-column.pdf",
  // malformados
  "fake.pdf": "pdf/malformed/fake.pdf",
  "corrupt.pdf": "pdf/malformed/corrupt.pdf",
  "empty.pdf": "pdf/malformed/empty.pdf",
  "nopages.pdf": "pdf/malformed/nopages.pdf",
  "protected.pdf": "pdf/malformed/protected.pdf",
  "binary.bin": "pdf/malformed/binary.bin",
  // tabulares e estruturados
  "extrato.csv": "tabular/extrato.csv",
  "extrato.tsv": "tabular/extrato.tsv",
  "extrato.txt": "tabular/extrato.txt",
  "extrato.ofx": "ofx/extrato.ofx",
  "extrato.xlsx": "xlsx/extrato.xlsx",
};

export function fixturePath(name: string): string {
  const rel = FINANCE_FIXTURES[name] ?? name;
  return `${FIXTURE_ROOT}/${rel}`;
}

export function fixtureBytes(name: string): Uint8Array {
  return new Uint8Array(readFileSync(fixturePath(name)));
}

export function fixtureBase64(name: string): string {
  return Buffer.from(readFileSync(fixturePath(name))).toString("base64");
}
