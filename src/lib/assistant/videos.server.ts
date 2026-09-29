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

/** Busca direta na página pública de resultados do YouTube (vídeos reais, com título e canal). */
async function youtubeSearch(topic: string, limit: number): Promise<VideoHit[]> {
  try {
    const res = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(`${topic} aula`)}&hl=pt-BR&gl=BR`, {
      headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36", "accept-language": "pt-BR,pt;q=0.9" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const html = await res.text();
    const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/s);
    if (!m) return [];
    const out: VideoHit[] = [];
    const seen = new Set<string>();
    const walk = (n: any) => {
      if (!n || typeof n !== "object" || out.length >= limit) return;
      const v = n.videoRenderer;
      if (v?.videoId && !seen.has(v.videoId) && !v.badges?.some((b: any) => /LIVE/.test(JSON.stringify(b)))) {
        const title = v.title?.runs?.map((r: any) => r.text).join("") ?? "";
        if (title) { seen.add(v.videoId); out.push({ title, url: `https://www.youtube.com/watch?v=${v.videoId}`, channel: v.ownerText?.runs?.[0]?.text }); }
        return;
      }
      for (const k in n) walk(n[k]);
    };
    walk(JSON.parse(m[1]));
    return out;
  } catch {
    return [];
  }
}

export async function findVideos(topic: string, limit = 3): Promise<VideoHit[]> {
  const direct = await youtubeSearch(topic, limit);
  if (direct.length) return direct;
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
      out.push({ title, url });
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
