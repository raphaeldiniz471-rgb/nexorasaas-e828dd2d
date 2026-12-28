/**
 * USER CONTENT AUTHORITY.
 *
 * O texto original do pedido é a fonte de verdade absoluta. Este módulo permite
 * que qualquer etapa pergunte: "essa frase veio do usuário?". Quando veio, o
 * filtro de qualidade deixa de ser destrutivo — pode complementar, nunca apagar.
 */

export const normalizeForMatch = (s: string): string =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .trim();

/** Índice consultável do pedido original (prompt + contexto da conversa). */
export class UserTextIndex {
  readonly normalized: string;
  private readonly words: Set<string>;

  constructor(...sources: Array<string | null | undefined>) {
    this.normalized = normalizeForMatch(sources.filter(Boolean).join("\n"));
    this.words = new Set(this.normalized.split(" ").filter((w) => w.length > 3));
  }

  /** A frase (ou quase toda ela) está no pedido original? */
  contains(text: string, minRatio = 0.8): boolean {
    const t = normalizeForMatch(text);
    if (!t) return false;
    if (this.normalized.includes(t)) return true;
    const tokens = t.split(" ").filter((w) => w.length > 3);
    if (!tokens.length) return false;
    const hits = tokens.filter((w) => this.words.has(w)).length;
    return hits / tokens.length >= minRatio;
  }
}

let activeIndex: UserTextIndex | null = null;

/** Registra o pedido original para toda a geração corrente. */
export function setUserSourceOfTruth(...sources: Array<string | null | undefined>): UserTextIndex {
  activeIndex = new UserTextIndex(...sources);
  return activeIndex;
}

export function userSourceOfTruth(): UserTextIndex | null {
  return activeIndex;
}

/** Veio do usuário? Sem índice registrado, responde `false` (comportamento antigo). */
export function isUserProvided(text: string): boolean {
  return activeIndex ? activeIndex.contains(text) : false;
}
