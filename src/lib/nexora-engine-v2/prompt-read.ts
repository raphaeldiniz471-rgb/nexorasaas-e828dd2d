/**
 * Leitura universal do pedido (pura): aplica o veredito da IA ao prompt.
 * Só remove linhas que a IA marcou como INSTRUÇÃO e que existem literalmente no prompt;
 * linhas com preço (R$) nunca são removidas — dado real do dono jamais some.
 */
export type PromptRead = { kind: string | null; instructionLines: string[] };
export const READ_KINDS = ["booking", "delivery", "store", "media", "routine", "saas", "other"] as const;

const unq = (s: string) => s.replace(/^\s*(?:>\s*)+/, "").replace(/\*\*/g, "").replace(/^["“”']+|["“”']+$/g, "");
const norm = (s: string) => unq(s).replace(/^[\s\-*•\d.)]+/, "").trim().toLowerCase();
const COLOR = /\b(cor(?:es)?|paleta|visual|estilo|tema|tons?|identidade|azul|vermelh[oa]|verde|amarel[oa]|laranja|roxo|violeta|lil[aá]s|rosa|preto|branco|cinza|grafite|dourad[oa]|prata|bege|marrom|vinho|rubi|esmeralda|cobalto|turquesa|ciano|magenta|coral|creme|off-white|dark|claro|escuro)\b/i;
const TAB = /^\s*(?:#{1,6}\s*)?(?:[-*•]\s*)?(?:\d{1,2}\s*[.)\-–]\s*)?\s*(?:abas?|telas?|se[cç](?:[aã]o|[oõ]es))\b/i;

/** Linha que nunca pode ser descartada: preço, cor/visual ou aba declarada (mesmo com > ou **). */
export function isProtectedLine(line: string): boolean {
  const l = unq(line);
  return /R\$\s*\d|#[0-9a-f]{3,8}\b/i.test(l) || COLOR.test(l) || TAB.test(l);
}

export function applyPromptRead(prompt: string, read: unknown): { prompt: string; kind: string | null; removed: number } {
  const r = read as Partial<PromptRead> | null;
  const kind = r && typeof r.kind === "string" && (READ_KINDS as readonly string[]).includes(r.kind) ? r.kind : null;
  const drop = new Set((Array.isArray(r?.instructionLines) ? r!.instructionLines : []).filter((x) => typeof x === "string").map(norm).filter((x) => x.length > 1));
  if (!drop.size) return { prompt, kind, removed: 0 };
  // Cabeçalhos nus ("Modalidades:") que repetem nomes da linha "Abas: ..." também abrem aba.
  const inl = prompt.match(/\babas?\s*:\s*([^.\n]{3,200})/i);
  const names = new Set((inl ? inl[1].split(/\s*(?:,|;|\be\b|\/)\s*/) : []).map(norm).filter((x) => x.length > 1));
  const isHead = (line: string) => { const h = unq(line).replace(/\*\*/g, "").match(/^\s*(?:#{1,6}\s*)?([^:]{2,40}):/); return !!h && names.has(norm(h[1])); };
  let removed = 0, inTab = false;
  const out = prompt.split("\n").filter((line) => {
    if (TAB.test(unq(line)) || isHead(line)) inTab = true;
    else if (/^\s*(?:#{1,6}\s*)?(?:\*\*)?\s*(?:regras?|observa[cç]|importante)\b/i.test(unq(line))
      || /^\s*(?:design|estilo|layout|identidade|crie|criar|quero|preciso|fa[cç]a|gere)\b/i.test(unq(line))) inTab = false; // tópico solto de instrução fecha a aba
    if (inTab || isProtectedLine(line)) return true; // conteúdo de aba, cores e preços nunca somem
    if (drop.has(norm(line))) { removed++; return false; }
    return true;
  });
  const cleaned = out.join("\n");
  if (cleaned.trim().length < prompt.trim().length * 0.3) return { prompt, kind, removed: 0 }; // limpeza nunca esvazia o pedido
  return { prompt: cleaned, kind, removed };
}
