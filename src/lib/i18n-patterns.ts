/**
 * Frases dinâmicas da Nexora (com números/nomes) que não podem ser traduzidas
 * por dicionário exato. Cada padrão é aplicado sobre o texto original em pt-BR.
 * Camada de apresentação apenas.
 */
type Lang = "pt-BR" | "en-US" | "es-ES";

interface Pattern {
  re: RegExp;
  "en-US": string;
  "es-ES": string;
}

const PATTERNS: Pattern[] = [
  {
    re: /^Você tem (\d+) compromisso\(s\), (\d+) projeto\(s\) e (\d+) venda\(s\) recentes na sua conta\.?$/i,
    "en-US": "You have $1 appointment(s), $2 project(s) and $3 sale(s) recently in your account.",
    "es-ES": "Tienes $1 compromiso(s), $2 proyecto(s) y $3 venta(s) recientes en tu cuenta.",
  },
  {
    re: /^Olá, ([^!]+)!?\s*$/,
    "en-US": "Hello, $1!",
    "es-ES": "¡Hola, $1!",
  },
  {
    re: /^Bem-vindo de volta, ([^!]+)!?\s*$/i,
    "en-US": "Welcome back, $1!",
    "es-ES": "¡Bienvenido de nuevo, $1!",
  },
  {
    re: /^Projeto atualizado para a versão (\d+)\.?$/i,
    "en-US": "Project updated to version $1.",
    "es-ES": "Proyecto actualizado a la versión $1.",
  },
  {
    re: /^(\d+) projeto\(s\) ativo\(s\)\.?$/i,
    "en-US": "$1 active project(s).",
    "es-ES": "$1 proyecto(s) activo(s).",
  },
  {
    re: /^Atualizado (\d{2}\/\d{2}\/\d{4})$/,
    "en-US": "Updated $1",
    "es-ES": "Actualizado $1",
  },
];

/** Traduz frases dinâmicas; retorna undefined quando nenhum padrão casa. */
export function patternTranslate(language: string, raw: string): string | undefined {
  const lang: Lang = language === "en" ? "en-US" : language === "es" ? "es-ES" : "pt-BR";
  if (lang === "pt-BR") return undefined;
  const text = raw.trim();
  for (const p of PATTERNS) {
    if (p.re.test(text)) return text.replace(p.re, p[lang]);
  }
  return undefined;
}
