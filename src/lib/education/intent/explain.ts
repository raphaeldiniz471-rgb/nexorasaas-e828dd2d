/** "Não entendi": reexplica de forma adaptada, sem repetir a explicação anterior. Sem IA externa. */
const sentences = (t: string) => t.replace(/\s+/g, " ").split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 25 && s.length < 260 && !/^[\W\d]/.test(s) && !/(consulte|veja tamb[eé]m|cobertura mais ampla|artigo principal|\ba\.c\.\)|\bd\.c\.\))/i.test(s));

export function conceptFromHistory(history: { role: string; content: string }[]): string | null {
  for (let i = history.length - 1; i >= 0; i--) {
    const h = history[i];
    if (h.role !== "user") continue;
    const m = h.content.toLowerCase().match(/(?:o que (?:e|é|são|sao)|explica(?:r|e)?|me ensina|sobre|como funciona|aula de|entender)\s+(?:o |a |os |as )?([^?.!,]{3,60})/i);
    if (m && !/nao entendi|não entendi/i.test(h.content)) return m[1].trim();
  }
  return null;
}

export function simplify(concept: string, material: string, previous: string, depth: number) {
  const prevText = previous.replace(/\*\*[^*]+:\*\*/g, " ").replace(/[*_]/g, "").toLowerCase();
  const pool = sentences(material).filter((s) => !prevText.includes(s.toLowerCase().slice(0, 50)));
  const short = [...pool].sort((a, b) => a.length - b.length);
  const key = concept.split(" ").find((w) => w.length > 3) ?? concept;
  const rel = short.filter((s) => s.toLowerCase().includes(key.toLowerCase().slice(0, 6)));
  const core = rel.find((s) => /\b(é|são|consiste|significa|chama-se|define)\b/i.test(s)) ?? rel[0] ?? short[0];
  const example = rel.find((s) => /\b(por exemplo|exemplo|como|quando)\b/i.test(s) && s !== core);
  const lines: string[] = [];
  lines.push(`Vou explicar **${concept}** de outro jeito, mais simples.`);
  if (core) lines.push(`\n**Em uma frase:** ${core}`);
  if (example) lines.push(`\n**Um exemplo:** ${example}`);
  lines.push(`\n**Pense assim:** ${concept} é uma peça de um quebra-cabeça maior — primeiro entenda *para que serve*, depois *como* funciona. Se souber para que serve, o resto fica mais fácil de encaixar.`);
  if (depth >= 2) lines.push(`\nComo ainda ficou difícil, pode faltar uma base anterior. Vamos checar: você lembra o que são os conceitos básicos que aparecem nessa definição? Me diga qual palavra acima você não conhece e eu começo por ela.`);
  else lines.push(`\n**Pergunta rápida para ver se ficou claro:** com suas palavras, para que serve ${concept}?`);
  return { reply: lines.join("\n"), grounded: Boolean(core) };
}
