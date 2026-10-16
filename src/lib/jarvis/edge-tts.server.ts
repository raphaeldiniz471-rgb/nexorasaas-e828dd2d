// Voz da Sora no servidor: Microsoft Neural (Edge "Read Aloud"), devolve MP3 pronto — o aparelho não baixa nada.
const TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
const VER = "1-130.0.2849.68";
export const SORA_VOICE = "pt-BR-AntonioNeural";

async function gec() {
  let t = Math.floor(Date.now() / 1000) + 11644473600;
  t -= t % 300;
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${BigInt(t) * 10000000n}${TOKEN}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const id = () => crypto.randomUUID().replace(/-/g, "");

export async function edgeTts(text: string, voice = SORA_VOICE, rate = "+8%"): Promise<Uint8Array> {
  const q = `TrustedClientToken=${TOKEN}&Sec-MS-GEC=${await gec()}&Sec-MS-GEC-Version=${VER}&ConnectionId=${id()}`;
  const base = "speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?" + q;
  const headers = { Origin: "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold", "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0" };
  let ws: any;
  try {
    const r: any = await fetch("https://" + base, { headers: { ...headers, Upgrade: "websocket" } });
    ws = r.webSocket; if (!ws) throw 0; ws.accept();
  } catch {
    const WS: any = (globalThis as any).WebSocket; // dev (Node)
    ws = new WS("wss://" + base, { headers } as any);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  }
  ws.binaryType = "arraybuffer";
  const ts = new Date().toString();
  const chunks: Uint8Array[] = [];
  const done = new Promise<void>((ok, no) => {
    const timer = setTimeout(() => no(new Error("tts timeout")), 20000);
    ws.addEventListener("message", async (e: any) => {
      let d = e.data;
      if (typeof d === "string") { if (d.includes("Path:turn.end")) { clearTimeout(timer); ok(); } return; }
      if (d instanceof Blob) d = await d.arrayBuffer();
      const u = new Uint8Array(d); const h = (u[0] << 8) | u[1];
      if (u.length > h + 2) chunks.push(u.slice(h + 2));
    });
    ws.addEventListener("close", () => { clearTimeout(timer); ok(); });
    ws.addEventListener("error", () => { clearTimeout(timer); no(new Error("tts ws error")); });
  });
  ws.send(`X-Timestamp:${ts}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}\r\n`);
  ws.send(`X-RequestId:${id()}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${ts}Z\r\nPath:ssml\r\n\r\n<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='pt-BR'><voice name='${voice}'><prosody pitch='+0Hz' rate='${rate}' volume='+0%'>${esc(text)}</prosody></voice></speak>`);
  await done;
  try { ws.close(); } catch {}
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; }
  if (!out.length) throw new Error("tts vazio");
  return out;
}
