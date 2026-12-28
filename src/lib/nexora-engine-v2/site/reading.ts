/** Pure editorial contract. Copy changes, never prices, contacts, pictures or executable behaviour. */
import { z } from "zod";
import { readFreeSite, type FreeSpec } from "./free";
import { ownText } from "./showcase";
import { publicClaimIssues } from "../universal/saas-bridge";

const text = z.string().min(1).max(700);
export const siteReadingSchema = z.object({
  brand: z.string().min(2).max(60), brandEvidence: text,
  title: z.string().min(3).max(140), lead: z.string().min(3).max(280),
  sections: z.array(z.object({ source: z.string().nullable(), evidence: text, title: z.string().min(2).max(70), paras: z.array(text).max(4) }).strict()).min(1).max(14),
}).strict();
export type SiteReading = z.infer<typeof siteReadingSchema>;
export const isBriefingText = (s: string) => /^(?:crie|criar|quero|preciso|use|usar|inclua|incluir|adicione|gere|gerar|faça|aplique|mostre|exiba|escreva|redija|evite|não invente|layout|tipografia|botão|hero\s*[:(])\b/i.test(s.trim()) || /\b(?:bento grid|glassmorphism|mobile.first|hover|parallax)\b|\([^)]*\b(?:texto|título|subtítulo|cartões|cards|grid|layout|tipografia|botão)[^)]*\)/i.test(s);
const norm = (s: string) => s.replace(/\*\*/g, "").replace(/\s+/g, " ").trim().toLowerCase();
const locked = (s: FreeSpec["sections"][number]) => ["rich", "items", "stats", "quotes", "gallery", "contact"].includes(s.kind) || s.photo !== null || s.cards.some(c => c.price !== null || c.photo !== null);
const safe = (s: FreeSpec["sections"][number]) => !isBriefingText(s.title) && [...s.paras, ...s.cards.flatMap(c => [c.title, c.text ?? ""])].every(t => !isBriefingText(t));

/** Every editorial section cites the original request; sensitive native sections are returned byte-for-byte. */
export function acceptSiteReading(raw: unknown, prompt: string): { ok: true; spec: FreeSpec } | { ok: false; reason: string } {
  const got = siteReadingSchema.safeParse(raw), native = readFreeSite(prompt, true);
  if (!got.success || !native) return { ok: false, reason: "shape" };
  const r = got.data, original = ownText(prompt), said = norm(original);
  if (!said.includes(norm(r.brandEvidence)) || !norm(r.brandEvidence).includes(norm(r.brand)) || (native.brand && norm(native.brand) !== norm(r.brand))) return { ok: false, reason: "brand" };
  const copies = [r.title, r.lead, ...r.sections.flatMap(s => [s.title, ...s.paras])];
  if (copies.some(isBriefingText) || copies.some(t => /[<>]|https?:\/\/|\b(?:javascript|onerror)\s*:/i.test(t))) return { ok: false, reason: "request_copy" };
  // Numeric assertions must be literal tokens from the original request, not substrings of a phone number.
  const numbers = new Set((original.match(/\d[\d.,]*(?:\s*%|\s*anos?)?/g) ?? []).map(norm));
  if (publicClaimIssues(copies, original).length || copies.some(t => (t.match(/\d[\d.,]*(?:\s*%|\s*anos?)?/g) ?? []).some(n => !numbers.has(norm(n))))) return { ok: false, reason: "claims" };
  if (copies.some(t => /\b(?:garantid[oa]|garantia|certificad[oa]|premiad[oa]|melhor do|líder do)\b/i.test(t) && !said.includes(norm(t)))) return { ok: false, reason: "claims" };
  // Explicit visitor copy remains literal; a design instruction misread as a title does not.
  for (const [key, value] of [["title", native.title], ["lead", native.lead]] as const) {
    const label = key === "title" ? /^(?:título(?: principal)?|headline|chamada)\s*:/im : /^(?:subtítulo|slogan|frase|texto de apoio)\s*:/im;
    if (value && label.test(original) && !isBriefingText(value) && norm(r[key]) !== norm(value)) return { ok: false, reason: "literal_copy" };
  }
  const spec = structuredClone(native), used = new Set<string>();
  spec.brand = r.brand; spec.title = r.title; spec.lead = r.lead;
  spec.sections = [];
  for (const [i, s] of r.sections.entries()) {
    if (!said.includes(norm(s.evidence))) return { ok: false, reason: "evidence" };
    const src = s.source ? native.sections.find(n => n.id === s.source) : null;
    if (s.source && (!src || used.has(s.source))) return { ok: false, reason: "source" };
    if (src) {
      used.add(src.id);
      if (locked(src)) {
        if (src.cards.some(c => isBriefingText(c.title) || isBriefingText(c.text ?? ""))) return { ok: false, reason: "native_copy" };
        spec.sections.push({ ...structuredClone(src), title: isBriefingText(src.title) ? s.title : src.title, paras: src.paras.filter(t => !isBriefingText(t)) }); continue;
      }
      // Existing services/items keep their exact names and any literal descriptions.
      spec.sections.push({ ...structuredClone(src), title: safe(src) ? src.title : s.title, paras: s.paras, cards: src.cards.filter(c => !isBriefingText(c.title) && !isBriefingText(c.text ?? "")) });
    } else {
      // No new testimonials, metrics or galleries from an editorial suggestion.
      if (/depoimento|avaliaç|números|métricas|estatístic|galeria/i.test(s.title)) return { ok: false, reason: "unsupported_section" };
      spec.sections.push({ id: `editorial-${i + 1}`, title: s.title, kind: "text", photo: null, paras: s.paras, cards: [], show: null });
    }
  }
  for (const src of native.sections) if (!used.has(src.id) && (locked(src) || safe(src))) return { ok: false, reason: "omitted_section" };
  return { ok: true, spec };
}
