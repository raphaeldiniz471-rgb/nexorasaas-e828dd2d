/**
 * NEXORA — UNKNOWN / UNAUTHORIZED FACT AUDITOR.
 *
 * «A IA pode criar linguagem. A IA não pode criar fatos.»
 * Toda afirmação factual encontrada no HTML precisa de evidência no ledger.
 */
import {
  ADDRESS_RE,
  CEP_RE,
  FACT_PATTERNS,
  PHONE_RE,
  PRICE_RE,
  PROMO_RE,
  stripHtml,
} from "../generation-fidelity/rules";
import type { FidelityViolation } from "../generation-fidelity/types";
import { ALLOW_GENERATED_CONTENT } from "../generation-fidelity/content-policy";
import { INTERNAL_FIELDS, normalize } from "../semantic-sanitizer/patterns";
import { hasEvidence } from "./provenance";
import type { ProvenanceLedger } from "./types";

const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]{2,}/g;
const HOURS_RE = /\b(?:seg|ter|qua|qui|sex|s[áa]b|dom)[a-zà-ÿ]*\s*(?:a|à|-)\s*[a-zà-ÿ]+\s*[,:]?\s*\d{1,2}\s*h/gi;

const first = (html: string, re: RegExp): string | null => {
  const r = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
  const m = r.exec(html);
  return m ? m[0] : null;
};

const violation = (
  code: string,
  severity: FidelityViolation["severity"],
  message: string,
  evidence: string,
  repair: string,
): FidelityViolation => ({
  code,
  dimension: "facts",
  severity,
  message,
  evidence: evidence.slice(0, 160),
  repair,
  provenance: "UNKNOWN",
});

export function auditUnknownFacts(html: string, ledger?: ProvenanceLedger): FidelityViolation[] {
  const out: FidelityViolation[] = [];
  // Política de conteúdo: conteúdo ilustrativo gerado é permitido.
  if (ALLOW_GENERATED_CONTENT) return out;
  if (!ledger) return out;
  const text = stripHtml(html);

  // 1. Fatos comerciais numéricos/qualitativos sem origem.
  for (const pat of FACT_PATTERNS) {
    const hit = first(text, pat.re);
    if (hit && !hasEvidence(ledger, hit)) {
      out.push(
        violation(
          "UNKNOWN_FACT",
          "CRITICAL",
          `Afirmação factual sem origem rastreável (${pat.label}).`,
          hit,
          `Remova "${hit.trim()}". O usuário não forneceu esse dado — fato sem origem não pode ser publicado.`,
        ),
      );
    }
  }

  // 2. Dados de contato, preço, endereço, horário, promoção.
  const gated: Array<{ code: string; re: RegExp; label: string; allowed: boolean }> = [
    { code: "UNKNOWN_FACT_PRICE", re: PRICE_RE, label: "preço", allowed: ledger.pricing },
    { code: "UNKNOWN_FACT_PHONE", re: PHONE_RE, label: "telefone", allowed: ledger.contact.phone },
    { code: "UNKNOWN_FACT_EMAIL", re: EMAIL_RE, label: "e-mail", allowed: ledger.contact.email },
    { code: "UNKNOWN_FACT_ADDRESS", re: ADDRESS_RE, label: "endereço", allowed: ledger.contact.address },
    { code: "UNKNOWN_FACT_CEP", re: CEP_RE, label: "CEP", allowed: ledger.contact.address },
    { code: "UNKNOWN_FACT_HOURS", re: HOURS_RE, label: "horário de funcionamento", allowed: ledger.contact.hours },
    { code: "UNKNOWN_FACT_PROMO", re: PROMO_RE, label: "promoção/desconto", allowed: false },
  ];
  for (const g of gated) {
    const hit = first(text, g.re);
    if (!hit) continue;
    if (g.allowed && hasEvidence(ledger, hit)) continue;
    if (hasEvidence(ledger, hit)) continue;
    out.push(
      violation(
        g.code,
        "CRITICAL",
        `${g.label} publicado sem que o usuário tenha fornecido essa informação.`,
        hit,
        `Remova "${hit.trim()}" ou substitua por um convite de contato sem dado inventado.`,
      ),
    );
  }

  // 3. Depoimentos: componente pode existir, conteúdo não pode ser fabricado.
  if (!ledger.testimonialsAvailable) {
    const quote = /["“”][^"“”]{25,240}["“”]\s*[—–-]\s*[A-ZÀ-Ý][a-zà-ÿ]+/.exec(text)?.[0];
    if (quote) {
      out.push(
        violation(
          "UNAUTHORIZED_FACT",
          "CRITICAL",
          "Depoimento atribuído a uma pessoa sem que o usuário tenha fornecido depoimentos reais.",
          quote,
          "Remova o depoimento. A seção pode existir como convite para avaliação, nunca com cliente fictício.",
        ),
      );
    }
  }

  return out;
}

/** INTERNAL METADATA ZERO — nomes de campos/módulos internos nunca são conteúdo. */
export function auditInternalMetadata(html: string): FidelityViolation[] {
  const out: FidelityViolation[] = [];
  const text = ` ${normalize(stripHtml(html))} `;
  const MODULE_TOKENS = [
    "firewall",
    "sanitizer",
    "fidelity",
    "semantic context",
    "generation input",
    "provenance",
    "derivable",
    "publishable",
    "semantictype",
    "v39",
    "v40",
    "v41",
  ];
  for (const token of [...MODULE_TOKENS, ...INTERNAL_FIELDS.filter((f) => f.length >= 7)]) {
    if (text.includes(` ${token} `)) {
      out.push({
        code: "INTERNAL_METADATA_LEAK",
        dimension: "content",
        severity: "CRITICAL",
        message: `Metadado interno do sistema ("${token}") apareceu no site.`,
        evidence: token,
        repair: `Remova qualquer menção a "${token}". Nomes de campos e módulos nunca são conteúdo.`,
        provenance: "SYSTEM_GENERATED",
      });
      break;
    }
  }
  return out;
}
