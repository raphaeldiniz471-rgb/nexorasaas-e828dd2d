const BAD_URL_RE =
  /loremflickr\.com|image\.pollinations\.ai|via\.placeholder\.com|placehold\.it|placekitten\.com|placeimg\.com|images\.unsplash\.com\/photo-x+|example\.com\/.+\.(?:jpe?g|png|webp|gif|svg)/i;

// Termos que indicam imagem fora do nicho (moda/bolsas/roupas) — usados como
// filtro de segurança antes do preview/publicação para nichos não-moda.
const OFF_NICHE_RE =
  /\b(fashion|moda|clothing|clothes|apparel|boutique|handbag|purse|bag|bags|dress|runway|model|shoe|shoes|sneaker|jeans|jacket|coat|blouse|skirt|outfit|wardrobe|loja de roupa|roupa|bolsa)\b/i;

const NON_FASHION_HINT_RE =
  /\b(curso|venda|vendas|vender|sales|money|dinheiro|renda|lucro|receita|revenue|cozinha|chef|culinaria|culinária|barber|barbearia|salao|salão|restaurante|restaurant|pet|vet|academia|gym|fitness|clinic|clínica|dentist|advog|law|imobili|real estate|saas|dashboard|agencia|agência|marketing)\b/i;

const HIDE_ON_ERROR =
  `this.style.display='none';this.closest('picture,figure,div')&&this.closest('picture,figure,div').classList.add('img-fallback')`;

const FALLBACK_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 800'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' x2='1' y1='0' y2='1'%3E%3Cstop stop-color='%23f8fafc'/%3E%3Cstop offset='1' stop-color='%23e2e8f0'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1200' height='800' fill='url(%23g)'/%3E%3Cpath d='M250 560 470 350l150 130 120-95 210 175H250Z' fill='%23cbd5e1'/%3E%3Ccircle cx='790' cy='260' r='70' fill='%2394a3b8' opacity='.75'/%3E%3C/svg%3E";

export function sanitizeImageUrl(url: string) {
  if (!url) return FALLBACK_IMAGE;
  if (BAD_URL_RE.test(url)) return FALLBACK_IMAGE;
  return url;
}

function ensureImgSafety(tag: string) {
  let out = tag;
  if (!/\bonerror\s*=/i.test(out)) out = out.replace(/<img\b/i, `<img onerror="${HIDE_ON_ERROR}"`);
  if (!/\bdecoding\s*=/i.test(out)) out = out.replace(/<img\b/i, `<img decoding="async"`);
  if (!/\bloading\s*=/i.test(out)) out = out.replace(/<img\b/i, `<img loading="lazy"`);
  return out;
}

export function repairSiteHtmlImages(html: string, allowedImages: string[] = []) {
  const pool = allowedImages.filter(Boolean);
  let i = 0;
  const nextPoolImage = () => pool[i++ % pool.length] || FALLBACK_IMAGE;
  return html.replace(/url\((['"]?)(https?:\/\/[^)'"\s]+|\/api\/public\/site-image\?[^)'"\s]+)\1\)/gi, (full, quote, src) => {
    if (!pool.length || pool.includes(src) || src.startsWith("data:image/")) return full;
    return `url(${quote}${nextPoolImage()}${quote})`;
  }).replace(/<source\b[^>]*\bsrcset\s*=\s*["'][^"']*["'][^>]*>/gi, (tag) => {
    if (!pool.length) return tag;
    return tag.replace(/\bsrcset\s*=\s*["'][^"']*["']/i, `srcset="${nextPoolImage()}"`);
  }).replace(/<img\b[^>]*>/gi, (tag) => {
    let next = tag.match(/\bsrc\s*=\s*["']([^"']*)["']/i)?.[1]?.trim() ?? "";
    if (!next || BAD_URL_RE.test(next) || (pool.length && !pool.includes(next) && !next.startsWith("data:image/"))) {
      next = nextPoolImage();
      tag = /\bsrc\s*=\s*["'][^"']*["']/i.test(tag)
        ? tag.replace(/\bsrc\s*=\s*["'][^"']*["']/i, `src="${next}"`)
        : tag.replace(/<img\b/i, `<img src="${next}"`);
    }
    if (pool.length && /\bsrcset\s*=/i.test(tag)) {
      tag = tag.replace(/\bsrcset\s*=\s*["'][^"']*["']/i, `srcset="${next}"`);
    }
    return ensureImgSafety(tag);
  });
}

export function sanitizeSiteHtmlImages(html: string) {
  // 1) Remove <img> tags pointing to invalid/invented URLs
  let out = html.replace(/<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi, (tag, src) => {
    if (BAD_URL_RE.test(src)) return tag.replace(src, FALLBACK_IMAGE);
    // 2) Inject onerror fallback so broken images hide gracefully
    return ensureImgSafety(tag);
  });
  // 3) Strip bare invalid URLs left in style/srcset/etc
  out = out
    .replace(/https?:\/\/loremflickr\.com\/[^"'\s)<>]+/gi, "")
    .replace(/https?:\/\/image\.pollinations\.ai\/prompt\/[^"'\s)<>]+/gi, "")
    .replace(/https?:\/\/via\.placeholder\.com\/[^"'\s)<>]+/gi, "")
    .replace(/https?:\/\/images\.unsplash\.com\/photo-X+[^"'\s)<>]*/gi, "");
  return out;
}
