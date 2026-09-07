/**
 * FACT INTEGRITY GUARD — nenhum fato confirmado pode sumir ou mudar entre etapas.
 * Se sumir, o motor restaura o fato e registra a falha.
 */
import type { Briefing, WebsiteContentContract } from "./types";

export type IntegrityIssue = { fact: string; expected: string; stage: string; severity: "critical" | "warning" };

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[^a-z0-9$,.\s]/gi, " ")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .trim();

/** Fatos que OBRIGATORIAMENTE precisam existir no HTML final. */
export function requiredFacts(b: Briefing): Array<{ key: string; value: string }> {
  const out: Array<{ key: string; value: string }> = [];
  if (b.businessName) out.push({ key: "businessName", value: b.businessName });
  b.serviceFacts.forEach((s) => {
    out.push({ key: `service:${s.name}`, value: s.name });
    if (s.price) out.push({ key: `price:${s.name}`, value: s.price });
  });
  if (!b.serviceFacts.length) b.services.forEach((s) => out.push({ key: `service:${s}`, value: s }));
  b.addressLines.forEach((a, i) => out.push({ key: `address:${i}`, value: a }));
  b.hoursLines.forEach((h, i) => out.push({ key: `hours:${i}`, value: h }));
  if (b.contacts.whatsapp) out.push({ key: "whatsapp", value: b.contacts.whatsapp });
  if (b.contacts.email) out.push({ key: "email", value: b.contacts.email });
  return out;
}

/** O fato aparece no texto? Comparação tolerante a acento, tag e espaçamento. */
export function factPresent(haystack: string, value: string): boolean {
  const h = norm(haystack);
  const v = norm(value);
  if (!v) return true;
  if (h.includes(v)) return true;
  // atributos (href/src) também contam como presença do fato
  const rawCompact = haystack.replace(/\s+/g, "").toLowerCase();
  const compact = v.replace(/\s+/g, "");
  if (rawCompact.includes(compact)) return true;
  if (h.replace(/\s+/g, "").includes(compact)) return true;
  // fato longo (endereço/horário): exige as palavras-chave principais
  const tokens = v.split(" ").filter((t) => t.length > 2);
  if (tokens.length >= 3) return tokens.filter((t) => h.includes(t)).length / tokens.length >= 0.8;
  return false;
}


export function auditFactIntegrity(html: string, b: Briefing, stage = "html"): IntegrityIssue[] {
  return requiredFacts(b)
    .filter((f) => !factPresent(html, f.value))
    .map((f) => ({ fact: f.key, expected: f.value, stage, severity: "critical" as const }));
}

/** Checagem entre etapas: o contrato preservou tudo que o briefing trouxe? */
export function auditContractIntegrity(contract: WebsiteContentContract, b: Briefing): IntegrityIssue[] {
  const issues: IntegrityIssue[] = [];
  const f = contract.businessFacts;
  if (b.businessName && f.businessName !== b.businessName)
    issues.push({ fact: "businessName", expected: b.businessName, stage: "contract", severity: "critical" });
  b.serviceFacts.forEach((s) => {
    const hit = f.services.find((x) => x.name === s.name);
    if (!hit) issues.push({ fact: `service:${s.name}`, expected: s.name, stage: "contract", severity: "critical" });
    else if (s.price && hit.price !== s.price)
      issues.push({ fact: `price:${s.name}`, expected: s.price, stage: "contract", severity: "critical" });
  });
  b.hoursLines.forEach((h) => {
    if (!f.openingHours.includes(h)) issues.push({ fact: "hours", expected: h, stage: "contract", severity: "critical" });
  });
  b.addressLines.forEach((a) => {
    if (!f.address.includes(a)) issues.push({ fact: "address", expected: a, stage: "contract", severity: "critical" });
  });
  if (b.contacts.whatsapp && f.whatsapp !== b.contacts.whatsapp)
    issues.push({ fact: "whatsapp", expected: b.contacts.whatsapp, stage: "contract", severity: "critical" });
  return issues;
}
