/**
 * Video Finder — encontra vídeos REAIS relacionados ao que o usuário estuda.
 * Nunca inventa títulos, canais ou links: usa a busca pública do DuckDuckGo
 * restrita ao YouTube e valida cada URL. Se nada for encontrado, devolve [].
 */

export type VideoHit = { title: string; url: string; channel?: string };

const decode = (s: string) =>
  s
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

function youtubeUrl(href: string): string | null {
  try {
    const raw = href.startsWith("//") ? `https:${href}` : href;
    const u = new URL(raw, "https://duckduckgo.com");
    const target = u.searchParams.get("uddg");
    const final = target ? new URL(target) : u;
    if (!/^https?:$/.test(final.protocol)) return null;
    if (!/(^|\.)youtube\.com$/.test(final.hostname) && final.hostname !== "youtu.be") return null;
    if (final.hostname !== "youtu.be" && !final.searchParams.get("v")) return null;
    final.searchParams.delete("pp");
    return final.toString();
  } catch {
    return null;
  }
}

export async function findVideos(topic: string, limit = 3): Promise<VideoHit[]> {
  const query = `${topic} aula explicação site:youtube.com`;
  try {
    const res = await fetch("https://html.duckduckgo.com/html/", {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "user-agent": "Mozilla/5.0 (compatible; NexoraAssistant/1.0)",
      },
      body: new URLSearchParams({ q: query, kl: "br-pt" }).toString(),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const html = await res.text();
    const out: VideoHit[] = [];
    const seen = new Set<string>();
    const re = /<a[^>]+class="[^"]*result__a[^"]*"[^>]+href="([^"]+)"[^>]*>(.*?)<\/a>/gs;
    let m: RegExpExecArray | null;
    while ((m = re.exec(html)) && out.length < limit) {
      const url = youtubeUrl(m[1]);
      const title = decode(m[2]);
      if (!url || !title || seen.has(url)) continue;
      seen.add(url);
      out.push({ title });
      out[out.length - 1].url = url;
    }
    return out.filter((v) => v.url);
  } catch {
    return [];
  }
}

export function formatVideos(videos: VideoHit[]): string {
  if (!videos.length) return "";
  return `\n\n**Vídeos relacionados**\n${videos.map((v) => `- [${v.title}](${v.url})`).join("\n")}`;
}
