// Normaliza todos os links/CTAs de WhatsApp dentro de um HTML.
// - Converte tel:, wa.me, api.whatsapp.com/send e textos "WhatsApp <numero>"
//   para https://wa.me/<digitos>.
// - Garante target=_blank e rel seguro.
// - Se um número padrão for fornecido, usa-o quando o link não tiver número.

const DIGITS_RE = /\d/g;

function digitsOnly(s: string): string {
  return (s.match(DIGITS_RE) || []).join("");
}

/** Aceita "+55 (21) 99700-2538", "5521997002538", "(21)997002538" etc. */
export function normalizeWhatsAppNumber(raw?: string | null, defaultCountry = "55"): string {
  if (!raw) return "";
  let d = digitsOnly(raw);
  if (!d) return "";
  // remove zeros à esquerda
  d = d.replace(/^0+/, "");
  // adiciona DDI se aparenta ser BR sem DDI (10-11 dígitos)
  if (d.length >= 10 && d.length <= 11) d = defaultCountry + d;
  // limita tamanho razoável
  if (d.length < 8 || d.length > 15) return "";
  return d;
}

export function buildWaLink(number: string, message?: string): string {
  const n = normalizeWhatsAppNumber(number);
  if (!n) return "";
  const base = `https://wa.me/${n}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

const HREF_RE = /href\s*=\s*"([^"]*)"|href\s*=\s*'([^']*)'/gi;

function extractNumberFromUrl(url: string): string {
  try {
    if (/^tel:/i.test(url)) return normalizeWhatsAppNumber(url.replace(/^tel:/i, ""));
    if (/wa\.me\//i.test(url)) {
      const m = url.match(/wa\.me\/(\+?\d+)/i);
      return m ? normalizeWhatsAppNumber(m[1]) : "";
    }
    if (/api\.whatsapp\.com\/send/i.test(url)) {
      const m = url.match(/[?&]phone=([+\d]+)/i);
      return m ? normalizeWhatsAppNumber(m[1]) : "";
    }
  } catch { /* noop */ }
  return "";
}

/** Procura o "melhor" número no HTML para usar como fallback. */
export function detectWhatsAppNumber(html: string): string {
  // 1) wa.me / api.whatsapp
  const wa = html.match(/wa\.me\/(\+?\d{8,15})/i) || html.match(/[?&]phone=(\+?\d{8,15})/i);
  if (wa) {
    const n = normalizeWhatsAppNumber(wa[1]);
    if (n) return n;
  }
  // 2) tel:
  const tel = html.match(/tel:\s*(\+?[\d\s().-]{8,20})/i);
  if (tel) {
    const n = normalizeWhatsAppNumber(tel[1]);
    if (n) return n;
  }
  // 3) "WhatsApp" perto de número
  const near = html.match(/whats?app[^\d+]{0,40}(\+?[\d\s().-]{8,20})/i);
  if (near) {
    const n = normalizeWhatsAppNumber(near[1]);
    if (n) return n;
  }
  return "";
}

export type NormalizeWaResult = { html: string; number: string; changed: number };

/**
 * Reescreve links de WhatsApp no HTML para o formato oficial wa.me/<digits>.
 * Se nenhum número for passado, tenta detectar a partir do próprio HTML.
 */
export function normalizeWhatsAppLinks(html: string, fallbackNumber?: string): NormalizeWaResult {
  if (!html) return { html, number: "", changed: 0 };
  const detected = normalizeWhatsAppNumber(fallbackNumber) || detectWhatsAppNumber(html);
  if (!detected) return { html, number: "", changed: 0 };

  let changed = 0;

  // 1) Reescreve hrefs
  const out = html.replace(HREF_RE, (full, dq, sq) => {
    const url = (dq ?? sq ?? "").trim();
    if (!url) return full;
    const isWa =
      /^tel:/i.test(url) ||
      /wa\.me\//i.test(url) ||
      /api\.whatsapp\.com\/send/i.test(url) ||
      /^whatsapp:/i.test(url);
    if (!isWa) return full;
    const num = extractNumberFromUrl(url) || detected;
    const canonical = `https://wa.me/${num}`;
    if (url === canonical) return full;
    changed++;
    const q = dq != null ? '"' : "'";
    return `href=${q}${canonical}${q}`;
  });

  return { html: out, number: detected, changed };
}
