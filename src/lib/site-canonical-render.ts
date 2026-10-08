/**
 * NEXORA — RENDER CANÔNICO DO SITE (fonte única de verdade visual).
 *
 * A pré-visualização dentro do construtor e o site publicado DEVEM mostrar
 * exatamente o mesmo resultado. Antes, a publicação aplicava reparo de
 * imagens, organização editorial e menu hambúrguer que a prévia não aplicava —
 * o site "mudava" ao publicar. Agora ambos passam por esta função.
 *
 * Idempotente por versão: um HTML da versão atual não é reprocessado, mas sites
 * com marcadores antigos recebem automaticamente a organização mais recente.
 */
import { repairSiteHtmlImages, sanitizeSiteHtmlImages, SITE_ORGANIZATION_VERSION } from "./site-image-utils";
import { normalizeWhatsAppLinks } from "./whatsapp-normalize";

// Uma única versão governa o CSS persistido e o gate canônico. Isso impede que
// uma organização nova seja bloqueada por um marcador antigo considerado atual.
export const NX_CANONICAL_VERSION = SITE_ORGANIZATION_VERSION;
export const NX_CANONICAL_MARK = `<!--nx-canonical-v${NX_CANONICAL_VERSION}-->`;
const ANY_CANONICAL_MARK_RE = /<!--nx-canonical(?:-v\d+)?-->/gi;

export function isCanonicalSiteHtml(html: string) {
  return !!html && html.includes(NX_CANONICAL_MARK);
}

/** Aplica o pipeline visual definitivo (prévia == publicado). */
export function renderCanonicalSiteHtml(html: string, context = ""): string {
  if (!html) return html;
  if (isCanonicalSiteHtml(html)) return html;
  // Apps/SaaS do Motor V2 já trazem visual próprio (imagens IA); não injetar fundos de nicho.
  if (/data-app="/.test(html)) return html;
  const source = html.replace(ANY_CANONICAL_MARK_RE, "");
  const safe = repairSiteHtmlImages(sanitizeSiteHtmlImages(source, [], context), [], context);
  const normalized = normalizeWhatsAppLinks(safe).html;
  return normalized.includes("</head>")
    ? normalized.replace("</head>", `${NX_CANONICAL_MARK}</head>`)
    : `${NX_CANONICAL_MARK}${normalized}`;
}
