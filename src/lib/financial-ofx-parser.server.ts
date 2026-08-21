/**
 * NEXORA — OFX STRUCTURED PARSER
 *
 * OFX NÃO é texto livre: cada <STMTTRN> é um registro estruturado.
 * Este parser lê a estrutura real (TRNTYPE, DTPOSTED, TRNAMT, FITID, NAME,
 * MEMO) e converte para o Canonical Financial Model. Nunca compartilha
 * heurísticas de linha com o parser de PDF.
 */
import { normDate } from "./finance-parser.server";
import { emptyExtraction, type CanonicalExtraction, type CanonicalTransaction } from "./financial-canonical-model";

const TX_BLOCK = /<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi;
/** OFX SGML: tags sem fechamento explícito são válidas. */
function tag(block: string, name: string): string | null {
  const m = block.match(new RegExp(`<${name}>\\s*([^<\\r\\n]*)`, "i"));
  const v = m?.[1]?.trim();
  return v ? v : null;
}

export function parseOfx(text: string, opts: { documentId?: string | null } = {}): CanonicalExtraction {
  const out = emptyExtraction("OFX");
  const blocks = [...text.matchAll(TX_BLOCK)];
  if (!blocks.length) {
    // OFX declarado mas sem transações estruturadas: não inventar nada.
    if (/<OFX>|OFXHEADER/i.test(text)) out.unparsed_rows.push({ page: 1, text: text.slice(0, 200), reason: "OFX_WITHOUT_STMTTRN" });
    return out;
  }

  let line = 0;
  for (const b of blocks) {
    line++;
    const block = b[1] ?? "";
    const rawAmount = tag(block, "TRNAMT");
    const rawDate = tag(block, "DTPOSTED");
    const name = tag(block, "NAME") ?? tag(block, "MEMO") ?? "";
    const memo = tag(block, "MEMO") ?? "";
    const type = tag(block, "TRNTYPE");
    const fitid = tag(block, "FITID");

    const amount = rawAmount === null ? null : Number(rawAmount.replace(/,/g, "."));
    const date = rawDate ? normDate(rawDate.slice(0, 8)) : null;

    if (amount === null || !isFinite(amount) || amount === 0 || !date || !name) {
      out.unparsed_rows.push({ page: 1, text: block.replace(/\s+/g, " ").trim().slice(0, 200), reason: "OFX_FIELDS_INCOMPLETE" });
      continue;
    }

    const direction = amount < 0 || /^(DEBIT|PAYMENT|CHECK|FEE|SRVCHG|ATM|CASH)$/i.test(type ?? "")
      ? "debit"
      : amount > 0 && /^(CREDIT|DEP|DIRECTDEP|INT|XFER|OTHER)?$/i.test(type ?? "")
        ? "credit"
        : amount > 0 ? "credit" : "debit";

    const tx: CanonicalTransaction = {
      date,
      description: `${name} ${memo}`.trim().slice(0, 120),
      amount_cents: Math.abs(Math.round(amount * 100)),
      direction,
      transaction_type: type,
      category: null,
      merchant: null,
      payment_method: null,
      recurrence: null,
      classification: null,
      provenance: {
        document_id: opts.documentId ?? null,
        page_number: 1,
        source_text: `${rawDate} ${name} ${memo} ${rawAmount}`.replace(/\s+/g, " ").trim().slice(0, 240),
        source_line: line,
        source_position: fitid ? `FITID:${fitid}` : null,
        extracted_value: rawAmount,
        normalized_value: amount,
      },
      confidence: 0.99,
    };
    out.transactions.push(tx);
  }

  out.layout_confidence = out.unparsed_rows.length ? 0.8 : 1;
  return out;
}
