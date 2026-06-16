const BAD_URL_RE =
  /loremflickr\.com|image\.pollinations\.ai|via\.placeholder\.com|placehold\.it|placekitten\.com|placeimg\.com|images\.unsplash\.com\/photo-x+|example\.com\/.+\.(?:jpe?g|png|webp|gif|svg)/i;

const HIDE_ON_ERROR =
  `this.style.display='none';this.closest('picture,figure,div')&&this.closest('picture,figure,div').classList.add('img-fallback')`;

export function sanitizeImageUrl(url: string) {
  if (!url) return "";
  if (BAD_URL_RE.test(url)) return "";
  return url;
}

export function sanitizeSiteHtmlImages(html: string) {
  // 1) Remove <img> tags pointing to invalid/invented URLs
  let out = html.replace(/<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi, (tag, src) => {
    if (BAD_URL_RE.test(src)) return "";
    // 2) Inject onerror fallback so broken images hide gracefully
    if (/\bonerror\s*=/i.test(tag)) return tag;
    return tag.replace(/<img\b/i, `<img onerror="${HIDE_ON_ERROR}"`);
  });
  // 3) Strip bare invalid URLs left in style/srcset/etc
  out = out
    .replace(/https?:\/\/loremflickr\.com\/[^"'\s)<>]+/gi, "")
    .replace(/https?:\/\/image\.pollinations\.ai\/prompt\/[^"'\s)<>]+/gi, "")
    .replace(/https?:\/\/via\.placeholder\.com\/[^"'\s)<>]+/gi, "")
    .replace(/https?:\/\/images\.unsplash\.com\/photo-X+[^"'\s)<>]*/gi, "");
  return out;
}
