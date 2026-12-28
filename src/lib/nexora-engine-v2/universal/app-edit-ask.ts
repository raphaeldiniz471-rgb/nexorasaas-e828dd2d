/** Grammar of design requests for composed apps (pure and light: the builder screen routes with it). */
export const flat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
export const FIELDS: Record<string, { label: string; words: string[] }> = {
  price: { label: "preço", words: ["preco", "valor"] }, detail: { label: "descrição", words: ["descricao", "detalhe", "detalhes"] },
  category: { label: "categoria", words: ["categoria"] }, minutes: { label: "duração", words: ["duracao", "tempo", "minutos"] },
  duration: { label: "duração", words: ["duracao", "tempo"] }, by: { label: "artista", words: ["artista", "autor"] },
  role: { label: "função", words: ["funcao", "cargo", "especialidade"] }, tagline: { label: "frase", words: ["slogan", "frase"] }, hours: { label: "horário", words: ["horario", "horarios"] },
};
export const CARD = /\b(cartao|cartoes|cards?)\b/;
export const HIDE = /\b(ocult\w*|escond\w*|remov\w*|tir[ae]\w*|apag\w*)\b/;
export const SHOW = /\b(mostr\w*|exib\w*|adicion\w*|inclu\w*|volt\w*)\b/;
const REDRAW = /\b(redesenh\w*|refa[cz]\w*|mud\w*|troqu\w*|troc\w*|alter\w*|melhor\w*|renov\w*|moderniz\w*)\b.*\b(design|visual|aparencia|layout|desenho|estilo)\b|\bredesenh\w*\b/;
// Colour and theme requests belong to the existing state editor.
const PALETTE = /\b(cor|cores|tema|escuro|claro|dark|light)\b|#[0-9a-f]{3,6}\b/;
export const asked = (t: string) => Object.keys(FIELDS).filter(k => FIELDS[k]!.words.some(w => new RegExp(`\\b${w}\\b`).test(t)));

/** Only these sentences leave the usual editors; everything else keeps its current path. */
export function appDesignMode(prompt: string): "local" | "redraw" | null {
  const t = flat(prompt);
  if (CARD.test(t) && (HIDE.test(t) || SHOW.test(t)) && asked(t).length > 0) return "local";
  return REDRAW.test(t) && !PALETTE.test(t) ? "redraw" : null;
}
export const isAppDesignAsk = (prompt: string): boolean => appDesignMode(prompt) !== null;
