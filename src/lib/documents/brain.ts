/**
 * Document Brain — entende o pedido (determinístico) e decide módulos/ordem.
 */
import type { CompositionProfile, DocLevel, DocSpec } from "./model";

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

export function extractTopic(request: string): string {
  const r = clean(request);
  const m =
    r.match(/\b(?:sobre|acerca de|a respeito de|de)\s+(?:o|a|os|as)?\s*(.+?)(?:\s+(?:para|pro|pra)\s+(?:o|a)?\s*(?:ensino|alunos?|p[uú]blico|iniciantes|crian[cç]as|estudantes|concurso|vestibular|enem)\b.*|[,.;]|\s+em\s+formato\b.*|\s+com\s+.*|\s+sem\s+(?:imagens?|fotos?|exerc[ií]cios?|quest[õo]es|mapa\s+mental|gr[aá]ficos?)\b.*|$)/i);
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

const n = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Tipo editorial do material (define a estrutura). */
export function detectKind(request: string): DocSpec["kind"] {
  const r = n(request);
  if (/\bsimulado\b/.test(r)) return "simulado";
  if (/\bprova\b|\bavaliacao\b/.test(r)) return "prova";
  if (/lista de (exercicios|questoes)|\bexercicios\b|\bquestoes\b/.test(r) && !/apostila/.test(r)) return "lista";
  if (/\brevisao\b|\brevisar\b/.test(r)) return "revisao";
  if (/\bresumo\b/.test(r)) return "resumo";
  if (/\bmanual\b/.test(r)) return "manual";
  if (/\brelatorio\b/.test(r)) return "relatorio";
  if (/\benem\b/.test(r)) return "enem";
  if (/\bconcurso\b/.test(r)) return "concurso";
  if (/livro|e-?book/.test(r)) return "livro";
  if (/\bguia\b/.test(r)) return "guia";
  if (/apostila|material did|curso|aula/.test(r)) return "apostila";
  return "documento";
}

const SUBJECTS: [string, RegExp][] = [
  ["historia", /histori|revolu|guerra|imperio|colonia|seculo|idade media|renascimento|independencia|ditadura|republica/],
  ["biologia", /biolog|celula|organ|genetic|dna|fotossint|ecolog|anatom|evolu[cç]|animal|planta|virus|bacteri/],
  ["geografia", /geograf|clima|relevo|continente|pais|regiao|urbaniz|popula[cç]|hidrograf|cartograf/],
  ["fisica", /fisic|forca|energia|movimento|eletric|optica|termodin|gravidade|onda|newton/],
  ["quimica", /quimic|molecul|atomo|reacao|elemento|tabela periodica|ligac|acido|organica/],
  ["matematica", /matemat|funcao|equac|geometr|algebra|trigonom|porcentag|estatistic|probabil|fracao/],
  ["portugues", /portugues|gramatic|redac|interpreta[cç]ao de texto|literatura|sintaxe|ortograf/],
  ["filosofia", /filosof|etica|platao|aristotel|kant|socrates/],
  ["sociologia", /sociolog|sociedade|cultura|desigualdade|movimentos sociais/],
];
export function detectSubject(text: string): string {
  const r = n(text);
  return SUBJECTS.find(([, re]) => re.test(r))?.[0] ?? "geral";
}

export function detectPages(request: string): number | null {
  const m = n(request).match(/(\d{1,3})\s*(paginas|pags?|folhas)\b/);
  const v = m ? Number(m[1]) : NaN;
  return Number.isFinite(v) && v >= 2 ? Math.min(v, 150) : null;
}

export function detectComposition(kind: DocSpec["kind"]): CompositionProfile {
  if (["lista", "prova", "simulado"].includes(kind)) return "avaliacao";
  if (kind === "relatorio") return "analitico";
  if (["manual", "guia"].includes(kind)) return "referencia";
  if (["livro", "documento"].includes(kind)) return "editorial";
  return "didatico";
}

export function understand(request: string): DocSpec {
  const r = request.toLowerCase();
  const kind = detectKind(request);
  const level = /\b(enem|vestibular)\b/i.test(request) ? "medio" : detectLevel(request);
  const topic = extractTopic(request.replace(/\b(de|com|em)?\s*\d{1,3}\s*(p[aá]ginas|p[aá]gs?|folhas)\b/gi, " ").replace(/\s{2,}/g, " "));
  const pages = detectPages(request);
  const short = kind === "resumo" || kind === "lista" || kind === "prova" || kind === "simulado" || kind === "revisao";
  const completo = /complet|detalhad|aprofund|tudo sobre|extens/.test(r) || (!short && kind !== "documento") || (pages ?? 0) >= 25;
  // ~4 páginas por capítulo no layout atual (abertura, texto, visual, resumo).
  const byPages = pages ? Math.max(2, Math.min(16, Math.round((pages - 6) / 4))) : null;
  const title = topic.charAt(0).toUpperCase() + topic.slice(1);
  const assessment = kind === "lista" || kind === "prova" || kind === "simulado";
  return {
    kind,
    topic,
    title,
    audience: detectAudience(request, level),
    level,
    depth: completo ? "completo" : "padrao",
    wantsMindMap: /\bmapa\s+mental\b/.test(n(request)) && !/\bsem\s+(?:um\s+)?mapa\s+mental\b/.test(n(request)),
    wantsExercises: !/sem exerc/.test(n(r)) && (assessment || detectComposition(kind) === "didatico" || /com exerc|com quest/.test(n(r))),
    wantsImages: !/sem imag/.test(r) && !assessment,
    targetChapters: byPages ?? (assessment ? 3 : short ? 4 : completo ? 8 : 5),
    subject: detectSubject(`${topic} ${request}`),
    targetPages: pages,
    wantsCharts: !assessment,
    composition: detectComposition(kind),
    sourceLesson: null,
  };
}

/** Orientações pedagógicas por nível (Sistema Pedagógico). */
export function pedagogy(level: DocLevel): string {
  if (level === "fundamental") return "Linguagem simples, frases curtas, exemplos concretos do cotidiano, analogias e destaque visual para ideias-chave.";
  if (level === "avancado") return "Maior densidade, termos técnicos definidos, análise crítica, debates historiográficos/teóricos e exercícios complexos.";
  return "Profundidade de ensino médio, relações entre conceitos, causas e consequências, exemplos e exercícios no estilo ENEM/vestibular.";
}
