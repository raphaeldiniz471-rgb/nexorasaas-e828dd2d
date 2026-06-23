import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type SearchImage = {
  title?: string;
  imageUrl?: string;
  url?: string;
  imageWidth?: number;
  imageHeight?: number;
};

const BLOCKED_HOSTS = [
  "alamy.com",
  "dreamstime.com",
  "gettyimages.com",
  "shutterstock.com",
  "instagram.com",
  "facebook.com",
  "pinterest.com",
  "depositphotos.com",
  "stock.adobe.com",
];

const PREFERRED_HOSTS = [
  "images.unsplash.com",
  "images.pexels.com",
  "cdn.pixabay.com",
  "googleusercontent.com",
  "unsplash.com",
  "pexels.com",
  "pixabay.com",
];

// High-quality always-available Unsplash photos used as last-resort fallback
// so the site never renders with broken images.
const FALLBACK_IMAGES = [
  "https://images.unsplash.com/photo-1497366216548-37526070297c?w=1600&q=80&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=1600&q=80&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=1600&q=80&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=1600&q=80&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=1600&q=80&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=1600&q=80&auto=format&fit=crop",
];

/**
 * Verifica via HEAD/GET leve se a URL responde com imagem válida.
 * Aceita URLs internas (/api/public/site-image) e externas.
 */
export async function isImageReachable(url: string): Promise<boolean> {
  if (!url || typeof url !== "string") return false;
  if (url.startsWith("/api/public/site-image")) return true; // já validada no upload
  try {
    const u = url.startsWith("http") ? url : `https:${url}`;
    const res = await fetch(u, {
      method: "GET",
      headers: { Range: "bytes=0-1024", "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok && res.status !== 206) return false;
    const ct = res.headers.get("content-type") ?? "";
    return ct.startsWith("image/");
  } catch {
    return false;
  }
}

/**
 * Garante hero + galeria 100% válidos. Substitui qualquer URL quebrada pelos
 * fallbacks curados. Nunca devolve string vazia.
 */
export async function ensureValidImages(
  hero: string,
  gallery: string[],
  wanted = 3,
): Promise<{ hero: string; gallery: string[] }> {
  const checks = await Promise.all(
    [hero, ...gallery].map(async (u) => ((await isImageReachable(u)) ? u : "")),
  );
  let [okHero, ...okGallery] = checks;
  let fbIdx = 0;
  if (!okHero) okHero = FALLBACK_IMAGES[fbIdx++ % FALLBACK_IMAGES.length];
  okGallery = okGallery.filter(Boolean);
  while (okGallery.length < wanted) {
    okGallery.push(FALLBACK_IMAGES[fbIdx++ % FALLBACK_IMAGES.length]);
  }
  return { hero: okHero, gallery: okGallery.slice(0, wanted) };
}

function extensionFor(contentType: string) {
  if (contentType.includes("png")) return "png";
  if (contentType.includes("webp")) return "webp";
  if (contentType.includes("gif")) return "gif";
  return "jpg";
}

function isUsableResult(image: SearchImage) {
  if (!image.imageUrl?.startsWith("http")) return false;
  const searchableText = `${image.title ?? ""} ${image.imageUrl}`.toLowerCase();
  if (/watermark|watermarked|sample-image/.test(searchableText)) return false;
  try {
    const host = new URL(image.imageUrl).hostname.toLowerCase();
    if (BLOCKED_HOSTS.some((blocked) => host.includes(blocked))) return false;
  } catch {
    return false;
  }
  // Relaxed thresholds — many great photos are tagged smaller than 1200x800.
  const w = image.imageWidth ?? 0;
  const h = image.imageHeight ?? 0;
  if (w && h && (w < 700 || h < 450)) return false;
  return true;
}

function sourcePriority(image: SearchImage) {
  const value = `${image.imageUrl ?? ""} ${image.url ?? ""}`.toLowerCase();
  const preferredIndex = PREFERRED_HOSTS.findIndex((host) => value.includes(host));
  return preferredIndex < 0 ? 0 : PREFERRED_HOSTS.length - preferredIndex;
}

async function storeRemoteImage(
  imageUrl: string,
  ownerId: string,
  index: number,
  supabaseAdmin: SupabaseClient<Database>,
) {
  try {
    const response = await fetch(imageUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; NexoraSiteBuilder/1.0)" },
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) return null;
    const contentType = response.headers.get("content-type")?.split(";")[0] ?? "";
    if (!contentType.startsWith("image/")) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength < 8_000 || bytes.byteLength > 15_000_000) return null;

    const path = `${ownerId}/search-${Date.now()}-${index}.${extensionFor(contentType)}`;
    const { error } = await supabaseAdmin.storage
      .from("ai-site-images")
      .upload(path, bytes, { contentType, upsert: false });
    if (error) return null;
    return `/api/public/site-image?path=${encodeURIComponent(path)}`;
  } catch {
    return null;
  }
}

export async function searchAndStoreSiteImages(
  queries: string[],
  mood: string | undefined,
  ownerId: string,
  supabaseAdmin: SupabaseClient<Database>,
  wanted = 4,
) {
  const firecrawlKey = process.env.FIRECRAWL_API_KEY;
  const stored: string[] = [];

  const uniqueQueries = [...new Set(queries.map((q) => q.trim()).filter(Boolean))].slice(0, 3);

  if (firecrawlKey && uniqueQueries.length > 0) {
    const searches = await Promise.all(
      uniqueQueries.map(async (query) => {
        try {
          const response = await fetch("https://api.firecrawl.dev/v2/search", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${firecrawlKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              query: `${query} ${mood ?? ""} editorial photography cinematic lighting no text no watermark`,
              limit: 8,
              sources: ["images"],
            }),
            signal: AbortSignal.timeout(10_000),
          });
          if (!response.ok) return [] as SearchImage[];
          const result = (await response.json()) as { data?: { images?: SearchImage[] } };
          return result.data?.images ?? [];
        } catch {
          return [] as SearchImage[];
        }
      }),
    );

    const candidates = searches
      .flat()
      .filter(isUsableResult)
      .filter(
        (image, index, all) =>
          all.findIndex((c) => c.imageUrl === image.imageUrl) === index,
      )
      .sort(
        (a, b) =>
          sourcePriority(b) - sourcePriority(a) ||
          (b.imageWidth ?? 0) * (b.imageHeight ?? 0) -
            (a.imageWidth ?? 0) * (a.imageHeight ?? 0),
      )
      .slice(0, wanted * 2);

    const downloads = await Promise.all(
      candidates.map((c, i) => storeRemoteImage(c.imageUrl!, ownerId, i, supabaseAdmin)),
    );
    for (const url of downloads) {
      if (url && stored.length < wanted) stored.push(url);
    }
  }

  // Fallback: download curated Unsplash photos in parallel when search came up short.
  if (stored.length < wanted) {
    const need = wanted - stored.length;
    const fallbacks = await Promise.all(
      FALLBACK_IMAGES.slice(0, need).map((src, i) =>
        storeRemoteImage(src, ownerId, stored.length + 100 + i, supabaseAdmin),
      ),
    );
    for (const url of fallbacks) {
      if (url && stored.length < wanted) stored.push(url);
    }
  }

  // Absolute last resort: return the public Unsplash URLs directly so <img> still renders.
  while (stored.length < wanted) {
    stored.push(FALLBACK_IMAGES[stored.length % FALLBACK_IMAGES.length]);
  }

  return stored;
}
