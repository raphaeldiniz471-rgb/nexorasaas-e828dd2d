// Pré-carrega vozes do aparelho no boot e escolhe a mais humana (neural) em pt-BR. 100% grátis/local.
let cached: SpeechSynthesisVoice | undefined;
const score = (v: SpeechSynthesisVoice) => {
  const n = v.name;
  let s = /br/i.test(v.lang) ? 50 : 0;
  if (/natural|neural|online/i.test(n)) s += 40; // Microsoft Natural (Francisca/Thalita) — as mais humanas
  if (/premium|enhanced|aprimorad|siri/i.test(n)) s += 35; // iPhone/Mac vozes aprimoradas
  if (/google/i.test(n)) s += 25; // Android/Chrome neural
  if (/francisca|thalita|luciana|luiza|camila|vitoria|fernanda|female|feminin/i.test(n)) s += 10;
  if (/compact|espeak|daniel|antonio/i.test(n)) s -= 30; // vozes robóticas/masculinas
  if (!v.localService) s += 5;
  return s;
};
const pick = () => {
  const vs = window.speechSynthesis.getVoices().filter((v) => /^pt/i.test(v.lang));
  cached = vs.sort((a, b) => score(b) - score(a))[0] ?? cached;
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
