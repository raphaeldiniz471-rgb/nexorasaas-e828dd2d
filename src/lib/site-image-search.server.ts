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
  "googleusercontent.com",
  "unsplash.com",
  "pexels.com",
  "pixabay.com",
  "freepik.com",
];

function extensionFor(contentType: string) {
  if (contentType.includes("png")) return "png";
  if (contentType.includes("webp")) return "webp";
  if (contentType.includes("gif")) return "gif";
  return "jpg";
}

function isUsableResult(image: SearchImage) {
  if (!image.imageUrl?.startsWith("http")) return false;
  const searchableText = `${image.title ?? ""} ${image.imageUrl}`.toLowerCase();
  if (/watermark|watermarked|preview|sample-image/.test(searchableText)) return false;
  try {
    const host = new URL(image.imageUrl).hostname.toLowerCase();
    if (BLOCKED_HOSTS.some((blocked) => host.includes(blocked))) return false;
  } catch {
    return false;
  }
  return (image.imageWidth ?? 0) >= 1200 && (image.imageHeight ?? 0) >= 800;
}

function sourcePriority(image: SearchImage) {
  const value = `${image.imageUrl ?? ""} ${image.url ?? ""}`.toLowerCase();
  const preferredIndex = PREFERRED_HOSTS.findIndex((host) => value.includes(host));
  return preferredIndex < 0 ? 0 : PREFERRED_HOSTS.length - preferredIndex;
}

async function storeRemoteImage(
  image: SearchImage,
  ownerId: string,
  index: number,
  supabaseAdmin: SupabaseClient<Database>,
) {
  if (!image.imageUrl) return null;
  const response = await fetch(image.imageUrl, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; NexoraSiteBuilder/1.0)" },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) return null;
  const contentType = response.headers.get("content-type")?.split(";")[0] ?? "";
  if (!contentType.startsWith("image/")) return null;
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength < 20_000 || bytes.byteLength > 15_000_000) return null;

  const path = `${ownerId}/search-${Date.now()}-${index}.${extensionFor(contentType)}`;
  const { error } = await supabaseAdmin.storage
    .from("ai-site-images")
    .upload(path, bytes, { contentType, upsert: false });
  if (error) return null;
  return `/api/public/site-image?path=${encodeURIComponent(path)}`;
}

export async function searchAndStoreSiteImages(
  queries: string[],
  mood: string | undefined,
  ownerId: string,
  supabaseAdmin: SupabaseClient<Database>,
  wanted = 4,
) {
  const firecrawlKey = process.env.FIRECRAWL_API_KEY;
  if (!firecrawlKey) throw new Error("A busca de imagens não está configurada.");

  const uniqueQueries = [...new Set(queries.map((query) => query.trim()).filter(Boolean))].slice(
    0,
    8,
  );
  const searches = await Promise.all(
    uniqueQueries.map(async (query) => {
      const response = await fetch("https://api.firecrawl.dev/v2/search", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${firecrawlKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query: `${query} premium advertising campaign consistent cinematic color grading professional lighting ultra high resolution no text no logo no watermark`,
          limit: 16,
          sources: ["images"],
        }),
      });
      if (!response.ok) return [] as SearchImage[];
      const result = (await response.json()) as { data?: { images?: SearchImage[] } };
      return result.data?.images ?? [];
    }),
  );

  const candidates = searches
    .flat()
    .filter(isUsableResult)
    .filter(
      (image, index, all) =>
        all.findIndex((candidate) => candidate.imageUrl === image.imageUrl) === index,
    )
    .sort(
      (a, b) =>
        sourcePriority(b) - sourcePriority(a) ||
        (b.imageWidth ?? 0) * (b.imageHeight ?? 0) - (a.imageWidth ?? 0) * (a.imageHeight ?? 0),
    );

  const stored: string[] = [];
  for (let index = 0; index < candidates.length && stored.length < wanted; index += 1) {
    try {
      const url = await storeRemoteImage(candidates[index], ownerId, index, supabaseAdmin);
      if (url) stored.push(url);
    } catch {
      // Continue with another search result when a source blocks downloads.
    }
  }
  return stored;
}
