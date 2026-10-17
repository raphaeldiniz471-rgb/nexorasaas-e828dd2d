// Fim de fala por gramática: frase fechada dispara rápido; frase aberta espera mais.
const OPEN = /\b(e|ou|mas|porque|pois|que|se|quando|como|de|do|da|dos|das|em|no|na|para|pra|com|o|a|os|as|um|uma|então|tipo|aí|qual|quais|onde|quem|sobre|até|por|ao|à|eu|meu|minha|é)$/i;
export function endpointDelay(text: string, hasInterim: boolean): number {
  const t = text.trim().toLowerCase().replace(/[,;:]+$/, "");
  if (!t) return 400;
  if (/[.!?]$/.test(t)) return 120;
  if (OPEN.test(t) || /\.\.\.$/.test(text.trim())) return 450;
  if (t.split(/\s+/).length < 2) return 400;
  return hasInterim ? 300 : 150;
}
