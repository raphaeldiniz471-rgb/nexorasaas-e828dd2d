/**
 * NEXORA — RENDER CANÔNICO DO SITE (fonte única de verdade visual).
 *
 * A pré-visualização dentro do construtor e o site publicado DEVEM mostrar
 * exatamente o mesmo resultado. Antes, a publicação aplicava reparo de
 * imagens, organização editorial e menu hambúrguer que a prévia não aplicava —
 * o site "mudava" ao publicar. Agora ambos passam por esta função.
 *
 * Idempotente: o marcador `NX_CANONICAL_MARK` evita reprocessar um HTML que já
 * foi renderizado canonicamente (o que poderia reorganizar imagens de novo).
 */
import { repairSiteHtmlImages, sanitizeSiteHtmlImages } from "./site-image-utils";
import { normalizeWhatsAppLinks } from "./whatsapp-normalize";

export const NX_CANONICAL_MARK = "<!--nx-canonical-->";

export function isCanonicalSiteHtml(html: string) {
  return !!html && html.includes(NX_CANONICAL_MARK);
}

/** Aplica o pipeline visual definitivo (prévia == publicado). */
export function renderCanonicalSiteHtml(html: string, context = ""): string {
  if (!html) return html;
  if (isCanonicalSiteHtml(html)) return html;
  const safe = repairSiteHtmlImages(sanitizeSiteHtmlImages(html, [], context), [], context);
  const normalized = normalizeWhatsAppLinks(safe).html;
  return normalized.includes("</head>")
    ? normalized.replace("</head>", `${NX_CANONICAL_MARK}</head>`)
    : `${NX_CANONICAL_MARK}${normalized}`;
}
