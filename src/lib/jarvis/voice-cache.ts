// Pré-carrega vozes do aparelho no boot do app: a Sora abre com a voz já pronta.
let cached: SpeechSynthesisVoice | undefined;
const pick = () => {
  const vs = window.speechSynthesis.getVoices().filter((v) => /^pt/i.test(v.lang));
  const br = vs.filter((v) => /br/i.test(v.lang));
  const pool = br.length ? br : vs;
  cached = pool.find((v) => /luciana|francisca|female|feminin|maria|vitoria|thalita|camila/i.test(v.name))
    ?? pool.find((v) => /google/i.test(v.name)) ?? pool[0] ?? cached;
};
export function warmVoices() {
  try {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    pick();
    window.speechSynthesis.addEventListener?.("voiceschanged", pick);
  } catch {}
}
export function getSoraVoice() {
  try { if (!cached) pick(); } catch {}
  return cached;
}
