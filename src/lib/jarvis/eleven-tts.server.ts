/** Voz do Nexora Talk via ElevenLabs (voz própria do dono). Devolve null sem chave/erro → cai na voz Microsoft. */
export const ELEVEN_VOICE = "vP94qZ1ip0HBJKVrN0TB";
const key = () => process.env["ELEVENLABS_API_KEY"] || process.env["Elevenlabs"] || "";

export async function elevenStream(text: string): Promise<ReadableStream<Uint8Array> | null> {
  const k = key();
  if (!k) return null;
  try {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${ELEVEN_VOICE}/stream?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": k, "Content-Type": "application/json" },
      body: JSON.stringify({ text, model_id: "eleven_flash_v2_5" }),
    });
    if (!r.ok || !r.body) { console.error("[eleven]", r.status, await r.text().catch(() => "")); return null; }
    return r.body;
  } catch (e) { console.error("[eleven]", (e as Error)?.message); return null; }
}

export async function elevenMp3(text: string): Promise<Uint8Array | null> {
  const s = await elevenStream(text);
  if (!s) return null;
  const buf = new Uint8Array(await new Response(s).arrayBuffer());
  return buf.length ? buf : null;
}
