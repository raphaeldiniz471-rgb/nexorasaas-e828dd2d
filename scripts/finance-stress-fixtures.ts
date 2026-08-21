/**
 * NEXORA — FIXTURES DE ESTRESSE FINANCEIRO
 * Documentos sintéticos (sem dados pessoais reais) em tests/fixtures/finance/stress.
 *   bun scripts/finance-stress-fixtures.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { buildPdf, buildXlsx } from "./finance-fixture-generator";

const ROOT = "tests/fixtures/finance/stress";

function write(path: string, data: Uint8Array | string) {
  const full = `${ROOT}/${path}`;
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, typeof data === "string" ? Buffer.from(data, "utf8") : Buffer.from(data));
  console.log(`wrote ${full}`);
}

const HEAD = (t: string) => [`BANCO SINTETICO NEXORA - ${t}`, "Periodo: 01/08/2026 a 31/08/2026"];

/* 01 — Salário / Gastos / Saldo restante */
const D01 = [
  ...HEAD("DEMONSTRATIVO MENSAL"),
  "Data | Historico | Valor",
  "01/08/2026 | Salario empresa ficticia | 6.000,00 C",
  "04/08/2026 | Mercado Central compras | 520,00 D",
  "12/08/2026 | Farmacia Popular medicamentos | 130,00 D",
  "31/08/2026 | Restaurante Sabor Urbano | 90,00 D",
  "Salario 6.000,00",
  "Gastos 740,00",
  "Saldo restante 5.260,00",
];

/* 02 — Créditos / Débitos / Saldo */
const D02 = [
  ...HEAD("EXTRATO DE CONTA"),
  "Data | Historico | Valor",
  "01/08/2026 | Deposito cliente Alfa | 3.200,00 C",
  "07/08/2026 | Energia Eletrica conta mensal | 310,00 D",
  "18/08/2026 | Internet fibra plano mensal | 120,00 D",
  "Creditos 3.200,00",
  "Debitos 430,00",
  "Saldo 2.770,00",
];

/* 03 — Entradas / Saídas / Saldo */
const D03 = [
  ...HEAD("RESUMO FINANCEIRO"),
  "Data | Historico | Valor",
  "02/08/2026 | Recebimento servico prestado | 2.500,00 C",
  "09/08/2026 | Agua Saneamento conta mensal | 95,00 D",
  "22/08/2026 | Cinema Multiplex ingresso | 60,00 D",
  "Entradas 2.500,00",
  "Saidas 155,00",
  "Saldo 2.345,00",
];

/* 04 — multipágina */
const P04 = (page: number, start: number) => [
  ...HEAD(`EXTRATO PAGINA ${page}`),
  "Data | Historico | Valor",
  ...Array.from({ length: 5 }, (_, i) => {
    const n = start + i;
    const day = String(((n - 1) % 28) + 1).padStart(2, "0");
    return `${day}/08/2026 | Compra estabelecimento ${n} | ${(50 + n).toFixed(2).replace(".", ",")} D`;
  }),
  `Pagina ${page} de 3`,
];

/* 05 — transferências internas */
const D05 = [
  ...HEAD("EXTRATO COM TRANSFERENCIAS"),
  "Data | Historico | Valor",
  "01/08/2026 | Salario empresa ficticia | 4.000,00 C",
  "05/08/2026 | Transferencia para conta reserva | 1.000,00 D",
  "06/08/2026 | Transferencia entre contas proprias | 500,00 C",
  "10/08/2026 | Mercado Central compras | 300,00 D",
];

/* 06 — essencial vs discricionário */
const D06 = [
  ...HEAD("EXTRATO DE DESPESAS"),
  "Data | Historico | Valor",
  "01/08/2026 | Aluguel imovel residencial | 1.500,00 D",
  "02/08/2026 | Agua Saneamento conta mensal | 90,00 D",
  "03/08/2026 | Energia Eletrica conta mensal | 280,00 D",
  "04/08/2026 | Mercado Central compras | 620,00 D",
  "05/08/2026 | Internet fibra plano mensal | 120,00 D",
  "06/08/2026 | Farmacia Popular medicamentos | 140,00 D",
  "07/08/2026 | Fast Food lanche rapido | 85,00 D",
  "08/08/2026 | Roupas Urban Store | 260,00 D",
  "09/08/2026 | Restaurante Sabor Urbano | 180,00 D",
  "10/08/2026 | Cinema Multiplex ingresso | 70,00 D",
  "11/08/2026 | Streaming Assinatura Video | 59,90 D",
  "12/08/2026 | Lazer parque aquatico | 150,00 D",
];

/* 08 — layout difícil */
const D08 = [
  ...HEAD("EXTRATO CONSOLIDADO"),
  "Data       Historico                                              Valor      Saldo",
  "01/08/2026 Pagamento cartao de credito fatura agosto competencia  1.230,45 D 4.769,55",
  "  referencia 4455 parcela unica",
  "05/08/2026 Recebimento transferencia cliente Beta servico mensal  2.000,00 C 6.769,55",
  "09/08/2026 Mercado Central compras semanais itens diversos        315,20 D   6.454,35",
];

/* 09 — cabeçalhos e rodapés repetidos */
const P09 = (page: number, txs: string[]) => [
  "BANCO SINTETICO NEXORA - EXTRATO OFICIAL",
  "Documento gerado eletronicamente - pagina de extrato",
  "Data | Historico | Valor",
  ...txs,
  "BANCO SINTETICO NEXORA - www.exemplo-ficticio.com",
  `Pagina ${page} de 2 - rodape padrao`,
];

/* 10 — valores positivos e negativos, C e D */
const D10 = [
  ...HEAD("EXTRATO MISTO"),
  "Data | Historico | Valor",
  "01/08/2026 | Salario empresa ficticia | +4.500,00",
  "03/08/2026 | Mercado Central compras | -430,00",
  "05/08/2026 | Estorno compra cancelada | 120,00 C",
  "07/08/2026 | Energia Eletrica conta mensal | 250,00 D",
];

/* 11 — múltiplas formas de pagamento */
const D11 = [
  ...HEAD("EXTRATO POR FORMA DE PAGAMENTO"),
  "Data | Historico | Valor",
  "01/08/2026 | PIX Mercado Central compras | 220,00 D",
  "02/08/2026 | Cartao de debito Farmacia Popular | 80,00 D",
  "03/08/2026 | Cartao de credito Urban Store | 310,00 D",
  "04/08/2026 | Debito automatico Energia Eletrica | 240,00 D",
  "05/08/2026 | Transferencia recebimento cliente Alfa | 1.500,00 C",
];

/* 12 — recorrência falsa */
const D12 = [
  ...HEAD("EXTRATO AGOSTO"),
  "Data | Historico | Valor",
  "05/08/2026 | Fast Food lanche rapido | 85,00 D",
  "19/08/2026 | Fast Food lanche rapido | 72,00 D",
];

/* 13 — recorrência verdadeira */
const D13 = [
  "BANCO SINTETICO NEXORA - EXTRATO TRIMESTRAL",
  "Periodo: 01/06/2026 a 31/08/2026",
  "Data | Historico | Valor",
  "10/06/2026 | Streaming Assinatura Video | 59,90 D",
  "10/07/2026 | Streaming Assinatura Video | 59,90 D",
  "10/08/2026 | Streaming Assinatura Video | 59,90 D",
];

const OFX = `OFXHEADER:100
DATA:OFXSGML
VERSION:102

<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS>
<CURDEF>BRL
<BANKACCTFROM><BANKID>0001<ACCTID>12345-6<ACCTTYPE>CHECKING</BANKACCTFROM>
<BANKTRANLIST>
<DTSTART>20260801<DTEND>20260831
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20260801<TRNAMT>4500.00<FITID>OFX001<NAME>Salario empresa ficticia<MEMO>Credito em conta</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260804<TRNAMT>-520.35<FITID>OFX002<NAME>Mercado Central compras<MEMO>Cartao de debito</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260810<TRNAMT>-1500.00<FITID>OFX003<NAME>Aluguel imovel residencial<MEMO>Debito automatico</STMTTRN>
<STMTTRN><TRNTYPE>XFER<DTPOSTED>20260815<TRNAMT>-1000.00<FITID>OFX004<NAME>Transferencia para conta reserva<MEMO>Transferencia entre contas proprias</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260831<TRNAMT>-59.90<FITID>OFX005<NAME>Streaming Assinatura Video<MEMO>Assinatura mensal</STMTTRN>
</BANKTRANLIST>
<LEDGERBAL><BALAMT>1419.75<DTASOF>20260831</LEDGERBAL>
</STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>
`;

function main() {
  write("01_salary_expenses_balance.pdf", buildPdf([D01]));
  write("02_credits_debits_balance.pdf", buildPdf([D02]));
  write("03_income_outflow_balance.pdf", buildPdf([D03]));
  write("04_multipage_bank_statement.pdf", buildPdf([P04(1, 1), P04(2, 6), P04(3, 11)]));
  write("05_transfer_statement.pdf", buildPdf([D05]));
  write("06_essential_discretionary.pdf", buildPdf([D06]));
  write("07_scanned_document.pdf", buildPdf([[]]));
  write("08_difficult_layout.pdf", buildPdf([D08]));
  write(
    "09_headers_footers.pdf",
    buildPdf([
      P09(1, ["01/08/2026 | Mercado Central compras | 210,00 D", "02/08/2026 | Energia Eletrica conta mensal | 190,00 D"]),
      P09(2, ["03/08/2026 | Internet fibra plano mensal | 120,00 D", "04/08/2026 | Salario empresa ficticia | 3.000,00 C"]),
    ]),
  );
  write("10_negative_positive_values.pdf", buildPdf([D10]));
  write("11_multiple_payment_methods.pdf", buildPdf([D11]));
  write("12_false_recurrence.pdf", buildPdf([D12]));
  write("13_true_recurrence.pdf", buildPdf([D13]));
  // multipágina com 1 página ilegível (documento incompleto)
  write("16_incomplete_multipage.pdf", buildPdf([D02, D03, []]));
  write("14_ofx_realistic.ofx", OFX);
  write(
    "15_financial_data.xlsx",
    buildXlsx([
      ["Data", "Descricao", "Valor", "Tipo", "Saldo", "Forma de pagamento"],
      ["01/08/2026", "Salario empresa ficticia", 4500, "Credito", 4500, "Transferencia"],
      ["04/08/2026", "Mercado Central compras", -520.35, "Debito", 3979.65, "Cartao de debito"],
      ["10/08/2026", "Aluguel imovel residencial", -1500, "Debito", 2479.65, "Debito automatico"],
      ["15/08/2026", "Transferencia para conta reserva", -1000, "Debito", 1479.65, "Pix"],
      ["31/08/2026", "Streaming Assinatura Video", -59.9, "Debito", 1419.75, "Cartao de credito"],
    ]),
  );
}

if (import.meta.main) main();
