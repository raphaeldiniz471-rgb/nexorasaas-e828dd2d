/**
 * NEXORA — EXTRAÇÃO POR FRAGMENTO SEMÂNTICO.
 *
 * Corrige a limitação do V40.2: remover a SENTENÇA inteira apagava fatos
 * legítimos junto com a instrução.
 *
 *   "Crie um site para a Torque Garage, uma oficina especializada em manutenção."
 *     INSTRUCTION → "Crie um site"
 *     FACT        → "Torque Garage"
 *     BUSINESS    → "oficina especializada em manutenção"
 */
import { looksLikeInstruction, normalize, SPECIFIC_BUSINESS_TERMS } from "../semantic-sanitizer/patterns";

export type FragmentKind = "instruction" | "factual";
export type Fragment = { text: string; kind: FragmentKind };

const BUSINESS_RE = new RegExp(`\\b(${SPECIFIC_BUSINESS_TERMS.join("|")})\\b`, "i");

/** Cabeça operacional típica: "crie um site para", "quero uma página de" … */
const INSTRUCTION_HEAD_RE =
  /^\s*(?:por favor,?\s*)?(?:eu\s+)?(?:quero|queria|gostaria de(?:\s+ter)?|preciso de|desejo|me\s+)?\s*(?:crie|criar|cria|fa[çc]a|fazer|monte|montar|construa|construir|desenvolver|desenvolva|gere|gerar|ter|um|uma)?\s*(?:um|uma)?\s*(?:site|website|p[áa]gina|landing\s*page|apresenta[çc][ãa]o|projeto)\b[^,;.]*?(?:\bpara\b|\bde\b|\bda\b|\bdo\b|\bsobre\b)\s+/i;

/** Sinal de que o trecho carrega informação real (não apenas comando). */
export function hasFactualSignal(text: string): boolean {
  const t = String(text ?? "").trim();
  if (!t) return false;
  if (/\d/.test(t)) return true;
  if (BUSINESS_RE.test(t)) return true;
  if (/[\w.+-]+@[\w-]+\.[\w.]{2,}/.test(t)) return true;
  // nome próprio: palavra capitalizada que não inicia a frase
  const words = t.split(/\s+/);
  for (let i = 1; i < words.length; i++) {
    const w = words[i] ?? "";
    if (/^[A-ZÀ-Ý][a-zà-ÿ]{2,}/.test(w)) return true;
  }
  return false;
}

const clean = (s: string): string => s.replace(/\s+/g, " ").replace(/^[\s,;:—–-]+|[\s,;:—–-]+$/g, "").trim();

/**
 * Divide o texto em fragmentos classificados, SEM descartar fatos que estejam
 * na mesma frase de uma instrução.
 */
export function extractFragments(text: string): Fragment[] {
  const out: Fragment[] = [];
  const sentences = String(text ?? "")
    .split(/(?<=[.!?\n])\s+|\n+/)
    .map(clean)
    .filter((s) => s.length > 1);

  for (const sentence of sentences) {
    const head = INSTRUCTION_HEAD_RE.exec(sentence);
    let rest = sentence;
    if (head) {
      out.push({ text: clean(head[0]), kind: "instruction" });
      rest = clean(sentence.slice(head[0].length));
      if (!rest) continue;
    }
    // cada cláusula é avaliada isoladamente
    for (const rawClause of rest.split(/\s*[,;]\s*|\s+\be\s+(?=quero|crie|criar|preciso|gostaria)\b/i)) {
      const clause = clean(rawClause);
      if (!clause) continue;
      const instr = looksLikeInstruction(clause);
      if (instr && !hasFactualSignal(clause)) out.push({ text: clause, kind: "instruction" });
      else out.push({ text: clause, kind: "factual" });
    }
  }
  return out;
}

/** Fatos preservados (fragmentos factuais), sem as instruções. */
export function factualFragments(text: string): string[] {
  return extractFragments(text)
    .filter((f) => f.kind === "factual")
    .map((f) => f.text)
    .filter((f) => f.length >= 3);
}

/** Instruções isoladas — nunca podem virar copy. */
export function instructionFragments(text: string): string[] {
  const seen = new Set<string>();
  return extractFragments(text)
    .filter((f) => f.kind === "instruction")
    .map((f) => f.text)
    .filter((f) => {
      const k = normalize(f);
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}
