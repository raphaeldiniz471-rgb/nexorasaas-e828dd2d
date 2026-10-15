// Pré-carrega vozes do aparelho no boot e escolhe a mais clara/humana em pt-BR: masculina neural primeiro,
// senão a melhor feminina neural. 100% grátis/local, sem download.
let cached: SpeechSynthesisVoice | undefined;
const MALE = /antonio|donato|fabio|humberto|julio|nicolau|valerio|felipe|daniel|male|masculin|pt-br-x-(ptd|pte)|#male/i;
const FEMALE = /francisca|thalita|brenda|elza|giovanna|leila|leticia|manuela|yara|luciana|luiza|camila|vitoria|fernanda|female|feminin|pt-br-x-(afs|pta|ptc)/i;
export const score = (v: SpeechSynthesisVoice) => {
  const n = `${v.name} ${v.voiceURI}`;
  let s = /br/i.test(v.lang) ? 100 : 0;
  if (/natural|neural|online/i.test(n)) s += 60; // Microsoft Antonio/Francisca Natural (Windows/Edge, inclusive Android)
  if (/premium|enhanced|aprimorad|siri/i.test(n)) s += 55; // iPhone/Mac: vozes Aprimoradas/Premium
  if (/google|network|x-pt/i.test(n)) s += 40; // Android: voz neural do Google
  if (/compact|espeak|eloquence|robot/i.test(n)) s -= 80; // robóticas
  if (MALE.test(n) && !FEMALE.test(n)) s += 30; // masculina tem prioridade entre vozes de mesma qualidade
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
  // Android: não força voz — usa a escolhida pelo usuário nas configurações (ex.: Google Voz 4).
  try { if (/android/i.test(navigator.userAgent)) return undefined; if (!cached) pick(); } catch {}
  return cached;
}
