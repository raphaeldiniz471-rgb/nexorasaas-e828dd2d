export function sanitizeImageUrl(url: string) {
  if (!url) return "";
  if (/loremflickr\.com|image\.pollinations\.ai|images\.unsplash\.com\/photo-xxxxx/i.test(url))
    return "";
  return url;
}

export function sanitizeSiteHtmlImages(html: string) {
  return html
    .replace(/https?:\/\/loremflickr\.com\/[^"'\s)<>]+/gi, "")
    .replace(/https?:\/\/image\.pollinations\.ai\/prompt\/[^"'\s)<>]+/gi, "")
    .replace(/https?:\/\/images\.unsplash\.com\/photo-XXXXX[^"'\s)<>]*/gi, "");
}
