// Fase 1 do Jarvis (puro): divide pedidos encadeados em tarefas na ordem falada
// e fecha cada entrega oferecendo mais ajuda pelo nome preferido.
const VERB = "(?:cria|crie|criar|gera|gere|gerar|toca|toque|tocar|coloca|coloque|bota|p[oõ]e|manda|mande|envia|envie|faz|fa[cç]a|abre|abra|lembra|lembre|pesquisa|pesquise|procura|procure|marca|marque|agenda|agende|salva|salve|anota|anote|me fala|me diz|explica|explique|para|pausa|vai p(?:a)?r[ao]|me leva|volta p(?:a)?r[ao])";
const SEP = new RegExp(`\\s*(?:[;]|,?\\s+(?:e\\s+)?(?:depois|em seguida|logo ap[oó]s|por fim|tamb[eé]m)\\s*,?|,?\\s+e\\s+(?=${VERB}\\b)|,\\s*(?=${VERB}\\b))\\s*`, "i");

/** "toca X, cria um PDF e depois manda..." → ["toca X", "cria um PDF", "manda..."]. Máx. 6. */
export function splitCommands(text: string): string[] {
  const parts = text.split(SEP).map((p) => p.trim().replace(/^(?:e|tamb[eé]m)\s+/i, "").replace(/[.,]+$/, "").trim()).filter((p) => p.length >= 3);
  return (parts.length ? parts : [text.trim()]).slice(0, 6);
}

/** Frase de fechamento: só quando a resposta ainda não termina perguntando algo. */
export function closingLine(name: string | null | undefined, reply: string): string {
  if (/\?\s*$/.test(reply.trim())) return "";
  const n = (name ?? "").trim();
  return n ? `Posso te ajudar com mais alguma coisa, ${n}?` : "Posso te ajudar com mais alguma coisa?";
}

/** "pode descansar", "tchau", "encerra" → para a escuta contínua. */
export const isRestCommand = (t: string) => /\b(pode descansar|descansa|encerra(r)? (a )?conversa|tchau|at[eé] mais|desliga (o )?microfone|para de (me )?ouvir)\b/i.test(t);
