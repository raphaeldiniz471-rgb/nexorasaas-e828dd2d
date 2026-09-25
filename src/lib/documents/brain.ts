/**
 * Document Brain — entende o pedido (determinístico) e decide módulos/ordem.
 */
import type { DocLevel, DocSpec } from "./model";

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

export function extractTopic(request: string): string {
  const r = clean(request);
  const m =
    r.match(/\b(?:sobre|acerca de|a respeito de|de)\s+(?:o|a|os|as)?\s*(.+?)(?:\s+(?:para|pro|pra)\s+(?:o|a)?\s*(?:ensino|alunos?|p[uú]blico|iniciantes|crian[cç]as|estudantes|concurso|vestibular|enem)\b.*|[,.;]|\s+em\s+formato\b.*|\s+com\s+.*|$)/i);
  const topic = clean((m?.[1] ?? r).replace(/^(?:uma|um)\s+(?:apostila|guia|livro|documento|material)\s*/i, ""));
  return topic.slice(0, 120) || "Tema solicitado";
}

export function detectLevel(request: string): DocLevel {
  const r = request.toLowerCase();
  if (/fundamental|crian[cç]a|infantil|b[aá]sico|iniciante|simples/.test(r)) return "fundamental";
  if (/avan[cç]ad|ensino superior|faculdade|universit|\bp[oó]s-?gradua|\bt[eé]cnico|concurso|especialista/.test(r)) return "avancado";
  return "medio";
}

export function detectAudience(request: string, level: DocLevel): string {
  const m = request.match(/\bpara\s+(?:o|a|os|as)?\s*([^,.;]{3,60})/i);
  if (m && !/formato|pdf/i.test(m[1])) return clean(m[1]);
  return level === "fundamental" ? "Ensino fundamental" : level === "avancado" ? "Nível avançado" : "Ensino médio";
}

export function understand(request: string): DocSpec {
  const r = request.toLowerCase();
  const kind: DocSpec["kind"] = /livro|e-?book/.test(r) ? "livro" : /guia/.test(r) ? "guia" : /apostila|material did|curso/.test(r) ? "apostila" : "documento";
  const level = detectLevel(request);
  const topic = extractTopic(request);
  const completo = /complet|detalhad|aprofund|tudo sobre|extens/.test(r) || kind !== "documento";
  const title = topic.charAt(0).toUpperCase() + topic.slice(1);
  return {
    kind,
    topic,
    title,
    audience: detectAudience(request, level),
    level,
    depth: completo ? "completo" : "padrao",
    wantsMindMap: !/sem mapa/.test(r),
    wantsExercises: !/sem exerc/.test(r),
    wantsImages: !/sem imag/.test(r),
    targetChapters: completo ? 8 : 5,
  };
}

/** Orientações pedagógicas por nível (Sistema Pedagógico). */
export function pedagogy(level: DocLevel): string {
  if (level === "fundamental") return "Linguagem simples, frases curtas, exemplos concretos do cotidiano, analogias e destaque visual para ideias-chave.";
  if (level === "avancado") return "Maior densidade, termos técnicos definidos, análise crítica, debates historiográficos/teóricos e exercícios complexos.";
  return "Profundidade de ensino médio, relações entre conceitos, causas e consequências, exemplos e exercícios no estilo ENEM/vestibular.";
}
