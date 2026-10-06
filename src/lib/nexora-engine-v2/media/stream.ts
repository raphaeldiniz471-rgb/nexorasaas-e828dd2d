/** Sub 2 — Media Stream Connector: upload em pedaços, adaptadores (Mux/Cloudflare/Bunny), HLS e retomada. */
export interface Chunk { index: number; start: number; end: number }
export function planChunks(size: number, chunkSize = 8 * 1024 * 1024): Chunk[] {
  if (!(size > 0) || !(chunkSize >= 256 * 1024)) throw new Error("INVALID_SIZE");
  const out: Chunk[] = [];
  for (let s = 0, i = 0; s < size; s += chunkSize, i++) out.push({ index: i, start: s, end: Math.min(size, s + chunkSize) - 1 });
  return out;
}
export const contentRange = (c: Chunk, total: number) => `bytes ${c.start}-${c.end}/${total}`;

/** Upload retomável: só reenviam pedaços que faltam. */
export function remainingChunks(all: Chunk[], done: Set<number>) { return all.filter((c) => !done.has(c.index)); }

export type MediaProvider = "mux" | "cloudflare" | "bunny";
export interface HttpReq { method: string; url: string; headers: Record<string, string>; body?: string }
const b64 = (s: string) => (typeof btoa === "function" ? btoa(s) : Buffer.from(s).toString("base64"));

/** Monta a requisição de criação de upload direto no provedor do usuário (executada no servidor). */
export function createUploadRequest(p: MediaProvider, k: Record<string, string>, title: string): HttpReq {
  if (p === "mux") return { method: "POST", url: "https://api.mux.com/video/v1/uploads", headers: { Authorization: `Basic ${b64(`${k.tokenId}:${k.tokenSecret}`)}`, "Content-Type": "application/json" }, body: JSON.stringify({ new_asset_settings: { playback_policy: ["public"], passthrough: title }, cors_origin: "*" }) };
  if (p === "cloudflare") return { method: "POST", url: `https://api.cloudflare.com/client/v4/accounts/${k.accountId}/stream/direct_upload`, headers: { Authorization: `Bearer ${k.apiToken}`, "Content-Type": "application/json" }, body: JSON.stringify({ maxDurationSeconds: 21600, meta: { name: title } }) };
  return { method: "POST", url: `https://video.bunnycdn.com/library/${k.libraryId}/videos`, headers: { AccessKey: k.apiKey!, "Content-Type": "application/json" }, body: JSON.stringify({ title }) };
}

export function playbackUrl(p: MediaProvider, id: string, k: Record<string, string> = {}): string {
  if (!/^[\w-]{4,}$/.test(id)) throw new Error("INVALID_ID");
  if (p === "mux") return `https://stream.mux.com/${id}.m3u8`;
  if (p === "cloudflare") return `https://customer-${k.customerCode ?? "x"}.cloudflarestream.com/${id}/manifest/video.m3u8`;
  return `https://${k.cdnHost ?? "vz.b-cdn.net"}/${id}/playlist.m3u8`;
}

/** Normaliza o status de webhook dos 3 provedores. */
export function normalizeMediaStatus(p: MediaProvider, ev: any): { id: string; status: "processing" | "ready" | "error" } | null {
  if (p === "mux") { const t = ev?.type; const id = ev?.data?.playback_ids?.[0]?.id ?? ev?.data?.id; if (!id) return null; return { id, status: t === "video.asset.ready" ? "ready" : t === "video.asset.errored" ? "error" : "processing" }; }
  if (p === "cloudflare") { const id = ev?.uid; if (!id) return null; const s = ev?.status?.state; return { id, status: s === "ready" ? "ready" : s === "error" ? "error" : "processing" }; }
  const id = ev?.VideoGuid; if (!id) return null; const s = ev?.Status; return { id, status: s === 3 || s === 4 ? "ready" : s === 5 ? "error" : "processing" };
}

/** Retomada: salva posição a cada ≥5s; recomeça do zero se faltar <15s ou passou de 95%. */
export function shouldSaveProgress(lastSavedAt: number, now: number) { return now - lastSavedAt >= 5000; }
export function resumePosition(saved: number, duration: number) {
  if (!(duration > 0) || !(saved > 0)) return 0;
  if (saved >= duration * 0.95 || duration - saved < 15) return 0;
  return Math.max(0, Math.floor(saved - 2));
}

/** Escolhe a qualidade pelo buffer e largura de banda (ABR simples sobre as variantes HLS). */
export function pickVariant(variantsKbps: number[], bandwidthKbps: number, bufferSec: number) {
  const v = [...variantsKbps].sort((a, b) => a - b); if (!v.length) throw new Error("NO_VARIANTS");
  const budget = bandwidthKbps * (bufferSec < 5 ? 0.5 : bufferSec > 20 ? 0.9 : 0.75);
  return v.filter((x) => x <= budget).pop() ?? v[0]!;
}

/** Player HLS unificado (hls.js quando o navegador não toca m3u8 nativamente). */
export function playerHtml(src: string, kind: "video" | "audio", resumeKey: string) {
  const s = JSON.stringify(src), k = JSON.stringify("nx-resume:" + resumeKey);
  return `<${kind} id="nxp" controls playsinline preload="metadata"></${kind}><script src="https://cdn.jsdelivr.net/npm/hls.js@1"></script><script>(function(){var m=document.getElementById('nxp'),src=${s},k=${k};if(m.canPlayType('application/vnd.apple.mpegurl'))m.src=src;else if(window.Hls&&Hls.isSupported()){var h=new Hls();h.loadSource(src);h.attachMedia(m);}var last=0;m.addEventListener('loadedmetadata',function(){var p=+localStorage.getItem(k)||0;if(p>0&&p<m.duration*0.95&&m.duration-p>15)m.currentTime=Math.max(0,p-2);});m.addEventListener('timeupdate',function(){var n=Date.now();if(n-last>=5000){last=n;localStorage.setItem(k,String(m.currentTime));}});if('mediaSession' in navigator)navigator.mediaSession.metadata=new MediaMetadata({title:document.title});})();</script>`;
}
