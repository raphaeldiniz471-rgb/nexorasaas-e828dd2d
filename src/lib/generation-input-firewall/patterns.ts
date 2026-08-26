/**
 * NEXORA V40.2 — padrões de contaminação (instrução, template, label).
 * O bloqueio é CONTEXTUAL: a palavra "Serviços" pode existir num site real;
 * o que não pode é o rótulo interno virar conteúdo por contaminação.
 */
import { normalize } from "../semantic-sanitizer/patterns";

/** Frases que jamais podem virar copy quando vieram de instrução do usuário. */
export const INSTRUCTION_COPY_PATTERNS: RegExp[] = [
  /\bquero\s+criar\s+um\s+site\b/i,
  /\bquero\s+quero\s+criar\s+um\b/i,
  /\b(crie|criar|faca|faça|fazer|monte|montar)\s+(um|uma)\s+(site|p[áa]gina|landing)\b/i,
  /\bquero\s+(um|uma)\s+(site|p[áa]gina)\b/i,
  /\bquero\s+algo\s+que\b/i,
  /\ba\s+ideia\s+[ée]\s+(passar|transmitir)\b/i,
  /\bgostaria\s+de\s+(um|uma|ter)\b/i,
  /\bpreciso\s+de\s+(um|uma)\s+(site|p[áa]gina)\b/i,
];

/** Copy de template genérico — só pode existir quando fizer sentido contextual. */
export const TEMPLATE_COPY_PATTERNS: RegExp[] = [
  /\bconhe[çc]a\s+o\s+trabalho\s+nesta\s+p[áa]gina\b/i,
  /\bpr[óo]ximo\s+passo\b/i,
  /\bcom\s+m[ée]todo\b/i,
  /\btexto\s+de\s+exemplo\b/i,
  /\bsua\s+empresa\s+aqui\b/i,
  /\bnome\s+do\s+neg[óo]cio\b/i,
];

/** Copy genérica que só é aceita 1x e com sentido — nunca em sequência. */
export const GENERIC_COPY_PATTERNS: RegExp[] = [
  /\bsaiba\s+mais\b/i,
  /\bsaber\s+mais\b/i,
  /\bconhe[çc]a\s+nosso\s+trabalho\b/i,
  /\bo\s+que\s+oferecemos\b/i,
  /\bpor\s+que\s+escolher\b/i,
  /\bapresenta[çc][ãa]o\b/i,
];

/** Rótulos internos do contexto semântico usados como se fossem conteúdo. */
export const CONTAMINATED_LABELS = [
  "apresentacao",
  "diferenciais",
  "intencao",
  "objetivo",
  "preferencia",
  "preferencias",
  "restricao",
  "restricoes",
  "contexto",
  "marca",
  "negocio",
  "publico",
  "fatos",
  "inferencias",
  "proximo passo",
];

/**
 * Detecta LABEL contaminado: o texto É exatamente o rótulo (sozinho), sem
 * qualquer conteúdo em volta. "Diferenciais que importam" é legítimo;
 * "Diferenciais" isolado como heading de conteúdo é vazamento.
 */
export function isContaminatedLabel(text: string): boolean {
  const n = normalize(text);
  if (!n) return false;
  return CONTAMINATED_LABELS.includes(n);
}

export function matchesAny(text: string, patterns: RegExp[]): string | null {
  for (const re of patterns) {
    const m = re.exec(text);
    if (m) return m[0];
  }
  return null;
}
