function hashSeed(value: string) {
  return Math.abs(
    (value || "site").split("").reduce((acc, char) => acc + char.charCodeAt(0), 0),
  ) % 100000;
}

function normalizeKeyword(value: string) {
  return (value || "premium modern website")
    .toLowerCase()
    .replace(/%20/g, " ")
    .replace(/[^a-z0-9\s,-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function fallbackImageUrl(keyword: string, w = 1600, h = 900) {
  const clean = normalizeKeyword(keyword);
  const tags = clean.split(/[\s,]+/).filter(Boolean).slice(0, 4).join(",") || "business,website";
  return `https://loremflickr.com/${w}/${h}/${tags}?lock=${hashSeed(clean)}`;
}

export function sanitizeImageUrl(url: string, fallbackKeyword = "premium modern website") {
  if (!url) return fallbackImageUrl(fallbackKeyword);

  if (/^https?:\/\/image\.pollinations\.ai\/prompt\//i.test(url)) {
    const match = url.match(/prompt\/([^?]+)/i);
    const prompt = normalizeKeyword(decodeURIComponent(match?.[1] ?? fallbackKeyword));
    const width = Number(url.match(/[?&]width=(\d+)/i)?.[1] ?? 1600);
    const height = Number(url.match(/[?&]height=(\d+)/i)?.[1] ?? 900);
    return fallbackImageUrl(prompt || fallbackKeyword, width, height);
  }

  if (/^https?:\/\/images\.unsplash\.com\/photo-xxxxx/i.test(url)) {
    return fallbackImageUrl(fallbackKeyword);
  }

  return url;
}

export function sanitizeSiteHtmlImages(html: string) {
  return html
    .replace(/https?:\/\/image\.pollinations\.ai\/prompt\/[^"'\s)<>]+/gi, (url) => sanitizeImageUrl(url))
    .replace(/https?:\/\/images\.unsplash\.com\/photo-XXXXX[^"'\s)<>]*/gi, () => fallbackImageUrl("premium website"));
}