/**
 * Leitura universal do pedido (pura): aplica o veredito da IA ao prompt.
 * Só remove linhas que a IA marcou como INSTRUÇÃO e que existem literalmente no prompt;
 * linhas com preço (R$) nunca são removidas — dado real do dono jamais some.
 */
export type PromptRead = { kind: string | null; instructionLines: string[] };
export const READ_KINDS = ["booking", "delivery", "store", "media", "routine", "saas", "other"] as const;

const norm = (s: string) => s.replace(/^[\s\-*•\d.)]+/, "").trim().toLowerCase();

export function applyPromptRead(prompt: string, read: unknown): { prompt: string; kind: string | null; removed: number } {
  const r = read as Partial<PromptRead> | null;
  const kind = r && typeof r.kind === "string" && (READ_KINDS as readonly string[]).includes(r.kind) ? r.kind : null;
  const drop = new Set((Array.isArray(r?.instructionLines) ? r!.instructionLines : []).filter((x) => typeof x === "string").map(norm).filter((x) => x.length > 1));
  if (!drop.size) return { prompt, kind, removed: 0 };
  let removed = 0;
  const out = prompt.split("\n").filter((line) => {
    if (/R\$\s*\d|#[0-9a-f]{6}\b|\b(cores?|paleta)\b/i.test(line) || /^\s*(?:#{1,6}\s*)?(?:\d{1,2}\s*[.)\-–]\s*)?(?:\*\*)?\s*(?:aba|tela|se[cç][aã]o)\b/i.test(line)) return true; // abas declaradas nunca somem
    if (drop.has(norm(line))) { removed++; return false; }
    return true;
  });
  return { prompt: out.join("\n"), kind, removed };
}
