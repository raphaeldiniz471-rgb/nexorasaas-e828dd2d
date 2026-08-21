/**
 * NEXORA — GERADOR DE FIXTURES FINANCEIRAS VERSIONADAS
 *
 * Gera documentos sintéticos (nenhum dado pessoal real) em
 * tests/fixtures/finance. As fixtures são commitadas no repositório para que
 * finance-pipeline-tests e finance-production-audit rodem sem /tmp.
 *
 *   bun scripts/finance-fixture-generator.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const ROOT = "tests/fixtures/finance";

/* --------------------------- PDF WRITER --------------------------- */

function escapePdf(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

/** PDF válido, sem compressão, uma linha de texto por linha lógica. */
export function buildPdf(pages: string[][]): Uint8Array {
  const objects: string[] = [];
  const pageCount = pages.length;
  // 1: Catalog, 2: Pages, 3: Font, 4..: [Page, Contents] por página
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  const kids = pages.map((_, i) => `${4 + i * 2} 0 R`).join(" ");
  objects[2] = `<< /Type /Pages /Count ${pageCount} /Kids [${kids}] >>`;
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";

  pages.forEach((lines, i) => {
    const pageObj = 4 + i * 2;
    const contentObj = pageObj + 1;
    objects[pageObj] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObj} 0 R >>`;
    const body = lines
      .map((l, idx) => (idx === 0 ? `(${escapePdf(l)}) Tj` : `T* (${escapePdf(l)}) Tj`))
      .join("\n");
    const stream = `BT /F1 10 Tf 40 800 Td 14 TL\n${body}\nET`;
    objects[contentObj] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let i = 1; i < objects.length; i++) {
    offsets[i] = pdf.length;
    pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return new Uint8Array([...pdf].map((c) => c.charCodeAt(0) & 0xff));
}

/** PDF válido cuja página não possui camada de texto (simula digitalização). */
export function buildImageOnlyPdf(pageCount = 1): Uint8Array {
  const pages = Array.from({ length: pageCount }, () => [] as string[]);
  const bytes = buildPdf(pages);
  return bytes;
}

function write(path: string, data: Uint8Array | string) {
  const full = `${ROOT}/${path}`;
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, typeof data === "string" ? Buffer.from(data, "utf8") : Buffer.from(data));
  console.log(`wrote ${full}`);
}

/* --------------------------- CONTEÚDOS --------------------------- */

const SIMPLE = [
  "BANCO SINTETICO NEXORA - EXTRATO DE CONTA",
  "Periodo: 01/08/2026 a 31/08/2026",
  "Saldo anterior R$ 1.000,00",
  "Data | Historico | Valor | Saldo",
  "05/08/2026 | Salario empresa fictícia | 5.000,00 C | 6.000,00",
  "10/08/2026 | Mercado Central compras | 450,00 D | 5.550,00",
  "15/08/2026 | Aluguel imovel | 1.200,00 D | 4.350,00",
  "Saldo final R$ 4.350,00",
  "Pagina 1 de 1 - documento gerado eletronicamente",
];

const COMPLEX = [
  "BANCO SINTETICO NEXORA",
  "Data | Descricao | Credito | Debito | Saldo",
  "02/08/2026 | Transferencia recebida cliente | 2.500,00 | | 3.500,00",
  "08/08/2026 | Farmacia Bem Estar | | 189,90 | 3.310,10",
  "20/08/2026 | Restaurante Sabor | | 240,00 | 3.070,10",
];

const MULTIPAGE_PAGE = (page: number, startDay: number) => [
  "BANCO SINTETICO NEXORA - EXTRATO",
  "Data | Historico | Valor | Saldo",
  ...Array.from({ length: 5 }, (_, i) => {
    const day = String(startDay + i).padStart(2, "0");
    const value = (100 + i * 10).toFixed(2).replace(".", ",");
    return `${day}/08/2026 | Compra mercado item ${page}${i} | ${value} D | 1.000,00`;
  }),
  `Pagina ${page} de 3 - documento gerado eletronicamente`,
];

const MULTILINE = [
  "BANCO SINTETICO NEXORA",
  "Data | Historico | Valor",
  "03/08/2026 | Pagamento boleto energia",
  "  referencia julho concessionaria | 320,45 D",
  "11/08/2026 | Compra supermercado",
  "  parcela unica cartao | 210,00 D",
  "19/08/2026 | Assinatura streaming mensal | 39,90 D",
];

const DUPLICATE = [
  "BANCO SINTETICO NEXORA",
  "Data | Historico | Valor",
  "07/08/2026 | Restaurante Sabor almoco | 120,00 D",
  "07/08/2026 | Restaurante Sabor almoco | 120,00 D",
  "09/08/2026 | Posto combustivel | 250,00 D",
];

const PRECISION = [
  "BANCO SINTETICO NEXORA",
  "Data | Historico | Valor",
  "01/08/2026 | Credito rendimento mensal | 0,01 C",
  "02/08/2026 | Deposito identificado cliente | 1,00 C",
  "03/08/2026 | Compra padaria bairro | -45,90",
  "04/08/2026 | Transferencia recebida projeto | 1.234,56 C",
  "05/08/2026 | Venda equipamento industrial | 10.000.000,99 C",
];

const SEMANTICS = [
  "BANCO SINTETICO NEXORA",
  "Data | Historico | Valor",
  "01/08/2026 | Salario empresa fictícia | 9.500,00 C",
  "02/08/2026 | Aluguel imovel residencial | 1.800,00 D",
  "03/08/2026 | Tarifa manutencao de conta | 29,90 D",
  "04/08/2026 | Estorno compra cancelada | 150,00 C",
  "05/08/2026 | Pagamento cartao de credito | 900,00 D",
  "06/08/2026 | Deposito em dinheiro | 300,00 C",
  "07/08/2026 | Saque terminal autoatendimento | 200,00 D",
  "08/08/2026 | Pix recebido cliente abc | 500,00 C",
  "09/08/2026 | Pix enviado fornecedor xyz | 700,00 D",
  "10/08/2026 | Transferencia entre contas proprias | 1.000,00 D",
  "11/08/2026 | Transferencia entre contas proprias | 1.000,00 C",
  "12/08/2026 | Mercado Central compras mes | 620,00 D",
];

const MISMATCH = [
  "BANCO SINTETICO NEXORA",
  "Saldo anterior R$ 2.000,00",
  "Data | Historico | Valor",
  "05/08/2026 | Compra loja materiais | 300,00 D",
  "12/08/2026 | Salario empresa fictícia | 1.000,00 C",
  "Saldo final R$ 5.000,00",
];

const DATES = [
  "BANCO SINTETICO NEXORA",
  "Data | Historico | Valor",
  "01/08/2026 | Compra livraria centro | 50,00 D",
  "2026-08-01 | Compra papelaria centro | 60,00 D",
  "01-08-2026 | Compra farmacia centro | 70,00 D",
  "01.08.2026 | Compra padaria centro | 80,00 D",
];

const HEADER_FOOTER = [
  "BANCO SINTETICO NEXORA - CNPJ 00.000.000/0000-00",
  "Ouvidoria 0800 000 0000 - www.bancosintetico.example",
  "Data | Historico | Valor",
  "04/08/2026 | Internet fibra residencial | 129,90 D",
  "Pagina 1 de 1",
  "Central de atendimento - documento gerado eletronicamente",
];

const TERMINOLOGY_SALARIO = [
  "RESUMO FINANCEIRO PESSOAL SINTETICO",
  "Salário: R$ 9.500,00",
  "Gastos: R$ 5.970,00",
  "Saldo restante: R$ 3.530,00",
  "Data | Historico | Valor",
  "05/08/2026 | Aluguel imovel residencial | 3.000,00 D",
  "06/08/2026 | Mercado Central compras | 1.200,00 D",
  "07/08/2026 | Restaurante Sabor jantar | 470,00 D",
  "08/08/2026 | Fast Food lanche rapido | 300,00 D",
  "09/08/2026 | Roupas loja shopping | 1.000,00 D",
];

const TERMINOLOGY_CREDITOS = [
  "EXTRATO SINTETICO CONSOLIDADO",
  "Créditos: R$ 7.000,00",
  "Débitos: R$ 2.500,00",
  "Saldo: R$ 4.500,00",
  "Data | Historico | Valor",
  "03/08/2026 | Transferencia recebida cliente | 7.000,00 C",
  "04/08/2026 | Pagamento fornecedor insumos | 2.500,00 D",
];

const TERMINOLOGY_ENTRADAS = [
  "MOVIMENTO SINTETICO MENSAL",
  "Entradas: R$ 4.000,00",
  "Saídas: R$ 1.500,00",
  "Saldo: R$ 2.500,00",
  "Data | Historico | Valor",
  "02/08/2026 | Deposito cliente projeto | 4.000,00 C",
  "06/08/2026 | Energia concessionaria mensal | 1.500,00 D",
];

const TRANSFERS = [
  "BANCO SINTETICO NEXORA",
  "Data | Historico | Valor",
  "05/08/2026 | Transferencia entre contas proprias | 1.000,00 D",
  "05/08/2026 | Transferencia entre contas proprias | 1.000,00 C",
  "10/08/2026 | Mercado Central compras | 400,00 D",
];

const DISCRETIONARY = [
  "BANCO SINTETICO NEXORA",
  "Data | Historico | Valor",
  "01/08/2026 | Aluguel imovel residencial | 1.800,00 D",
  "02/08/2026 | Agua saneamento mensal | 90,00 D",
  "03/08/2026 | Energia concessionaria mensal | 240,00 D",
  "04/08/2026 | Mercado Central compras mes | 800,00 D",
  "05/08/2026 | Internet fibra residencial | 129,90 D",
  "06/08/2026 | Farmacia Bem Estar medicamento | 150,00 D",
  "07/08/2026 | Fast Food lanche rapido | 80,00 D",
  "08/08/2026 | Roupas loja shopping | 320,00 D",
  "09/08/2026 | Restaurante Sabor jantar | 210,00 D",
  "10/08/2026 | Lazer cinema ingresso | 90,00 D",
  "11/08/2026 | Streaming assinatura mensal | 39,90 D",
  "12/08/2026 | Streaming assinatura mensal | 44,90 D",
];

const DIFFICULT_LAYOUT = [
  "BANCO   SINTETICO   NEXORA        EXTRATO",
  "DATA        HISTORICO                       VALOR        SALDO",
  "Saldo anterior                                            2.000,00",
  "02/08/2026  COMPRA CARTAO MERCADO           150,00 D      1.850,00",
  "07/08/2026  TRANSFERENCIA RECEBIDA          900,00 C      2.750,00",
  "18/08/2026  PAGAMENTO ALUGUEL IMOVEL      1.100,00 D      1.650,00",
];

const LARGE_PAGE = (page: number) => [
  "BANCO SINTETICO NEXORA - EXTRATO",
  "Data | Historico | Valor",
  ...Array.from({ length: 20 }, (_, i) => {
    const day = String((i % 28) + 1).padStart(2, "0");
    return `${day}/08/2026 | Compra estabelecimento ${page}-${i} | ${(50 + i).toFixed(2).replace(".", ",")} D`;
  }),
  `Pagina ${page} de 12`,
];

const CSV = [
  "data;descricao;valor",
  "05/08/2026;Salario empresa ficticia;5000,00",
  "10/08/2026;Mercado Central compras;-450,00",
  "15/08/2026;Aluguel imovel;-1200,00",
].join("\n");

const TSV = CSV.replace(/;/g, "\t");

const TXT = [
  "EXTRATO SINTETICO",
  "05/08/2026 Salario empresa ficticia 5.000,00 C",
  "10/08/2026 Mercado Central compras 450,00 D",
  "15/08/2026 Aluguel imovel 1.200,00 D",
].join("\n");

const OFX = `OFXHEADER:100
DATA:OFXSGML
VERSION:102

<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>BRL
<BANKTRANLIST>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20260805<TRNAMT>5000.00<FITID>F1<NAME>Salario empresa ficticia<MEMO>credito em conta</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260810<TRNAMT>-450.00<FITID>F2<NAME>Mercado Central compras<MEMO>compra debito</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260815<TRNAMT>-1200.00<FITID>F3<NAME>Aluguel imovel<MEMO>pagamento aluguel</STMTTRN>
<STMTTRN><TRNTYPE>XFER<DTPOSTED>20260820<TRNAMT>-1000.00<FITID>F4<NAME>Transferencia entre contas proprias<MEMO>conta propria</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>
`;

/* --------------------------- XLSX WRITER --------------------------- */

import { zipSync, strToU8 } from "fflate";

function sheetXml(rows: (string | number)[][]): string {
  const col = (i: number) => String.fromCharCode(65 + i);
  const body = rows
    .map((row, r) => {
      const cells = row
        .map((v, c) =>
          typeof v === "number"
            ? `<c r="${col(c)}${r + 1}"><v>${v}</v></c>`
            : `<c r="${col(c)}${r + 1}" t="inlineStr"><is><t>${String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;")}</t></is></c>`,
        )
        .join("");
      return `<row r="${r + 1}">${cells}</row>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
}

export function buildXlsx(rows: (string | number)[][]): Uint8Array {
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    ),
    "_rels/.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ),
    "xl/workbook.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Extrato" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    ),
    "xl/worksheets/sheet1.xml": strToU8(sheetXml(rows)),
  };
  return zipSync(files);
}

/* --------------------------- GERAÇÃO --------------------------- */

function main() {
  write("pdf/standard/simple.pdf", buildPdf([SIMPLE]));
  write("pdf/standard/complex.pdf", buildPdf([COMPLEX]));
  write("pdf/standard/precision.pdf", buildPdf([PRECISION]));
  write("pdf/standard/semantics.pdf", buildPdf([SEMANTICS]));
  write("pdf/standard/mismatch.pdf", buildPdf([MISMATCH]));
  write("pdf/standard/dates.pdf", buildPdf([DATES]));
  write("pdf/standard/duplicate.pdf", buildPdf([DUPLICATE]));
  write("pdf/standard/multiline.pdf", buildPdf([MULTILINE]));
  write("pdf/standard/headers-footers.pdf", buildPdf([HEADER_FOOTER]));

  write("pdf/multi-page/multipage.pdf", buildPdf([MULTIPAGE_PAGE(1, 1), MULTIPAGE_PAGE(2, 6), MULTIPAGE_PAGE(3, 11)]));
  write("pdf/multi-page/large.pdf", buildPdf(Array.from({ length: 12 }, (_, i) => LARGE_PAGE(i + 1))));

  write("pdf/terminology/salario-gastos-saldo-restante.pdf", buildPdf([TERMINOLOGY_SALARIO]));
  write("pdf/terminology/creditos-debitos-saldo.pdf", buildPdf([TERMINOLOGY_CREDITOS]));
  write("pdf/terminology/entradas-saidas-saldo.pdf", buildPdf([TERMINOLOGY_ENTRADAS]));

  write("pdf/transfers/internal-transfer.pdf", buildPdf([TRANSFERS]));
  write("pdf/discretionary/essential-vs-discretionary.pdf", buildPdf([DISCRETIONARY]));
  write("pdf/difficult-layout/multi-column.pdf", buildPdf([DIFFICULT_LAYOUT]));

  // sem camada de texto
  write("pdf/incomplete/scanned.pdf", buildImageOnlyPdf(1));
  // 3 páginas: 2 legíveis + 1 sem camada de texto
  write("pdf/incomplete/partial-pages.pdf", buildPdf([SIMPLE, COMPLEX, []]));
  write("pdf/standard/nodata.pdf", buildPdf([["RELATORIO SINTETICO SEM MOVIMENTACAO FINANCEIRA", "Nenhum lancamento no periodo informado."]]));

  // malformados
  write("pdf/malformed/fake.pdf", "Este arquivo tem extensao pdf mas e texto puro sem qualquer estrutura.\n");
  write("pdf/malformed/corrupt.pdf", "%PDF-1.4\n corrompido sem xref nem objetos validos\n");
  write("pdf/malformed/empty.pdf", "%PDF-1.4\n");
  write("pdf/malformed/nopages.pdf", buildPdf([]));
  write("pdf/malformed/protected.pdf", "%PDF-1.4\n1 0 obj << /Encrypt 9 0 R >> endobj\n");
  write("pdf/malformed/binary.bin", new Uint8Array([0, 1, 2, 3, 0, 255, 254, 0, 7, 0, 0, 9]));

  write("tabular/extrato.csv", CSV);
  write("tabular/extrato.tsv", TSV);
  write("tabular/extrato.txt", TXT);
  write("ofx/extrato.ofx", OFX);
  write(
    "xlsx/extrato.xlsx",
    buildXlsx([
      ["Data", "Descricao", "Valor", "Tipo", "Saldo", "Forma de pagamento"],
      ["05/08/2026", "Salario empresa ficticia", 5000, "Credito", 6000, "Transferencia"],
      ["10/08/2026", "Mercado Central compras", -450, "Debito", 5550, "Cartao de debito"],
      ["15/08/2026", "Aluguel imovel", -1200, "Debito", 4350, "Boleto"],
      ["20/08/2026", "Transferencia entre contas proprias", -1000, "Debito", 3350, "Pix"],
    ]),
  );
}

if (import.meta.main) main();
