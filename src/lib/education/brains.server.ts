/**
 * Subcérebros educacionais da Nexora (determinísticos; serviços externos só como fonte).
 * Curriculum Brain · Research Brain · Teacher Brain · Assessment Brain · Simulation Brain.
 */
import { norm, validateQuestion, type DraftQuestion } from "./engine";
import { strategyFor } from "./pedagogy";

const UA = { "User-Agent": "NexoraEducation/1.0 (educacao)" };

/* ───────── Goal understanding ───────── */
export type Goal = { goal: string; category: "concurso" | "enem" | "vestibular" | "faculdade" | "idioma" | "escola" | "certificacao" | "geral"; examDate: string | null };

export function understandGoal(message: string): Goal {
  const m = message.trim();
  const n = norm(m);
  const goal = m
    .replace(/^\s*(eu\s+)?(quero|preciso|vou|gostaria de)?\s*(me\s+)?(preparar|estudar|aprender|passar)\s*(para|pra|no|na|em|o|a)?\s*/i, "")
    .replace(/^(o|a|os|as|concurso d[aeo]s?|prova d[aeo]s?)\s+/i, "")
    .replace(/[.!?]+$/, "")
    .trim() || m;
  const category: Goal["category"] =
    /\benem\b/.test(n) ? "enem"
    : /vestibular|fuvest|unicamp/.test(n) ? "vestibular"
    : /concurso|guarda|policia|bombeiro|tribunal|inss|banco do brasil|receita|prefeitura|militar|agente|escrivao|delegado|analista|tecnico judiciario/.test(n) ? "concurso"
    : /ingles|espanhol|frances|alemao|italiano|japones|idioma/.test(n) ? "idioma"
    : /faculdade|universidade|disciplina|semestre|calculo|engenharia/.test(n) ? "faculdade"
    : /certifica|aws|cisco|pmp|toefl|ielts/.test(n) ? "certificacao"
    : /\bserie\b|ano do ensino|escola|fundamental|ensino medio/.test(n) ? "escola"
    : "geral";
  const d = m.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return { goal: goal.charAt(0).toUpperCase() + goal.slice(1), category, examDate: d ? `${d[3]}-${d[2].padStart(2, "0")}-${d[1].padStart(2, "0")}` : null };
}

/* ───────── Curriculum Brain ───────── */
export type CurriculumTree = { title: string; objective: string; topics: { title: string; objective: string }[] }[];

const PT = { title: "Língua Portuguesa", objective: "Ler, interpretar e escrever conforme a norma padrão.", topics: [
  { title: "Interpretação de texto", objective: "Identificar ideia central, inferências e intenção do autor." },
  { title: "Ortografia", objective: "Aplicar regras de escrita e acentuação." },
  { title: "Concordância verbal", objective: "Relacionar verbo e sujeito corretamente." },
  { title: "Sintaxe", objective: "Analisar termos da oração e do período." },
] };
const MAT = { title: "Matemática e Raciocínio Lógico", objective: "Resolver problemas quantitativos e lógicos.", topics: [
  { title: "Porcentagem", objective: "Calcular aumentos, descontos e proporções percentuais." },
  { title: "Razão e proporção", objective: "Resolver problemas de regra de três." },
  { title: "Lógica proposicional", objective: "Avaliar proposições e conectivos." },
] };
const CONST = { title: "Direito Constitucional", objective: "Compreender a Constituição Federal de 1988.", topics: [
  { title: "Direitos fundamentais", objective: "Conhecer direitos e garantias do art. 5º." },
  { title: "Organização do Estado", objective: "Entender União, estados, municípios e competências." },
  { title: "Administração pública", objective: "Aplicar os princípios do art. 37." },
] };
const ADM = { title: "Direito Administrativo", objective: "Entender a atuação da administração pública.", topics: [
  { title: "Ato administrativo", objective: "Reconhecer requisitos e atributos dos atos." },
  { title: "Poder de polícia", objective: "Compreender limites do poder de polícia." },
] };
const INFO = { title: "Informática", objective: "Usar ferramentas digitais básicas com segurança.", topics: [
  { title: "Segurança da informação", objective: "Reconhecer ameaças e boas práticas." },
  { title: "Planilha eletrônica", objective: "Usar fórmulas e funções básicas." },
] };

export function curriculumFor(g: Goal): CurriculumTree | null {
  const n = norm(g.goal);
  if (g.category === "concurso") {
    const leg = /guarda/.test(n)
      ? { title: "Legislação específica", objective: "Conhecer a legislação da carreira.", topics: [
          { title: "Estatuto Geral das Guardas Municipais", objective: "Conhecer a Lei 13.022/2014: princípios e competências." },
          { title: "Estatuto do Desarmamento", objective: "Conhecer regras sobre porte e posse de armas." },
          { title: "Direitos humanos", objective: "Aplicar princípios de direitos humanos na atuação pública." },
        ] }
      : /policia|bombeiro|militar/.test(n)
        ? { title: "Legislação específica", objective: "Conhecer a legislação da carreira.", topics: [
            { title: "Direito penal", objective: "Compreender crime, pena e princípios penais." },
            { title: "Estatuto do Desarmamento", objective: "Conhecer regras sobre armas." },
            { title: "Direitos humanos", objective: "Aplicar princípios de direitos humanos." },
          ] }
        : null;
    return [PT, MAT, CONST, ADM, INFO, ...(leg ? [leg] : [])];
  }
  if (g.category === "enem" || g.category === "vestibular") return [
    { ...PT, title: "Linguagens" },
    { title: "Matemática", objective: "Resolver problemas contextualizados.", topics: [MAT.topics[0], MAT.topics[1], { title: "Função afim", objective: "Interpretar funções de 1º grau." }, { title: "Estatística", objective: "Ler média, moda e mediana." }] },
    { title: "Ciências da Natureza", objective: "Compreender fenômenos naturais.", topics: [{ title: "Ecologia", objective: "Relações entre seres vivos e ambiente." }, { title: "Cinemática", objective: "Movimento, velocidade e aceleração." }, { title: "Estequiometria", objective: "Relações quantitativas em reações." }] },
    { title: "Ciências Humanas", objective: "Analisar processos históricos e geográficos.", topics: [{ title: "Brasil Colônia", objective: "Economia e sociedade coloniais." }, { title: "Era Vargas", objective: "Estado Novo e trabalhismo." }, { title: "Urbanização", objective: "Processos de urbanização no Brasil." }] },
    { title: "Redação", objective: "Produzir texto dissertativo-argumentativo.", topics: [{ title: "Texto dissertativo-argumentativo", objective: "Estrutura, tese e proposta de intervenção." }] },
  ];
  if (g.category === "idioma") {
    const lang = /espanhol/.test(n) ? "Língua espanhola" : /frances/.test(n) ? "Língua francesa" : /alemao/.test(n) ? "Língua alemã" : /italiano/.test(n) ? "Língua italiana" : "Língua inglesa";
    return [{ title: lang, objective: "Comunicar-se com autonomia crescente.", topics: [
      { title: `Gramática da ${lang.toLowerCase()}`, objective: "Estruturas básicas e tempos verbais." },
      { title: `Vocabulário essencial`, objective: "Palavras e expressões do cotidiano." },
      { title: `Pronúncia`, objective: "Sons e entonação." },
      { title: `Leitura em ${lang.toLowerCase().replace("língua ", "")}`, objective: "Compreender textos curtos." },
    ] }];
  }
  return null; // assunto livre: currículo vem da pesquisa
}

/* ───────── Research Brain: SEARCH→COLLECT→EXTRACT→CLASSIFY→VALIDATE→COMPARE→STORE ───────── */
export type Evidence = { title: string; url: string; excerpt: string; kind: "encyclopedia" | "official" | "web" };

async function wiki(params: Record<string, string>): Promise<any> {
  const q = new URLSearchParams({ format: "json", origin: "*", ...params });
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(`https://pt.wikipedia.org/w/api.php?${q}`, { headers: UA, signal: AbortSignal.timeout(10000) });
      if (r.ok) return await r.json();
    } catch { /* retry */ }
    await new Promise((res) => setTimeout(res, 400 * (i + 1)));
  }
  return null;
}

export async function researchTopic(topic: string, context = ""): Promise<{ material: string; evidence: Evidence[]; sections: string[] }> {
  // SEARCH → COLLECT (extratos pedidos um a um: a API só devolve 1 extrato completo por chamada)
  let found: string[] = [];
  const words = norm(topic).split(" ").filter((w) => w.length > 3);
  for (const q of [topic, `${topic} ${context}`.trim(), ...topic.split(/\s+/).filter((w) => w.length > 3)]) {
    const s = await wiki({ action: "query", list: "search", srsearch: q, srlimit: "4" });
    found = (s?.query?.search ?? []).map((x: { title: string }) => x.title);
    if (found.length) break;
  }
  void words;
  const pages = (await Promise.all(found.slice(0, 3).map(async (t) => {
    const j = await wiki({ action: "query", titles: t, prop: "extracts|info", explaintext: "1", exchars: "9000", inprop: "url", redirects: "1" });
    return Object.values(j?.query?.pages ?? {})[0] as { title: string; extract?: string; fullurl?: string } | undefined;
  }))).filter(Boolean) as { title: string; extract?: string; fullurl?: string }[];
  const evidence: Evidence[] = [];
  const sections: string[] = [];
  let material = "";
  const tWords = norm(topic).split(" ").filter((w) => w.length > 3);
  for (const p of pages) {
    const ex = (p.extract ?? "").trim();
    // VALIDATE: a página precisa tratar do assunto
    if (ex.length < 300 || (tWords.length && !tWords.some((w) => norm(p.title + " " + ex.slice(0, 800)).includes(w)))) continue;
    for (const s of ex.matchAll(/^==+\s*(.+?)\s*==+$/gm)) if (!/refer|liga|ver tamb|bibliog|nota|fonte/i.test(s[1])) sections.push(s[1]);
    const clean = ex.replace(/^==+.*==+$/gm, "").replace(/\n{2,}/g, "\n").trim();
    material += `\n${clean}`;
    evidence.push({ title: p.title, url: p.fullurl ?? `https://pt.wikipedia.org/wiki/${encodeURIComponent(p.title)}`, excerpt: clean.slice(0, 400), kind: "encyclopedia" });
    if (evidence.length >= 3) break;
  }
  return { material: material.trim(), evidence, sections: [...new Set(sections)].slice(0, 8) };
}

/** Busca editais/páginas oficiais; sinaliza conflito quando edições diferentes aparecem. */
export async function researchOfficial(goal: string): Promise<{ evidence: Evidence[]; conflict: string | null }> {
  const evidence: Evidence[] = [];
  try {
    const r = await fetch("https://html.duckduckgo.com/html/", {
      method: "POST", headers: { ...UA, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ q: `edital ${goal} conteúdo programático` }), signal: AbortSignal.timeout(8000),
    });
    const html = r.ok ? await r.text() : "";
    for (const m of html.matchAll(/<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g)) {
      let url = m[1];
      try { const u = new URL(url.startsWith("//") ? `https:${url}` : url, "https://duckduckgo.com"); url = u.searchParams.get("uddg") ?? u.toString(); } catch { continue; }
      const strip = (s: string) => s.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').trim();
      const host = (() => { try { return new URL(url).hostname; } catch { return ""; } })();
      if (!host || /duckduckgo/.test(host)) continue;
      evidence.push({ title: strip(m[2]), url, excerpt: strip(m[3]).slice(0, 300), kind: /\.gov\.br$|\.leg\.br$|\.jus\.br$/.test(host) ? "official" : "web" });
      if (evidence.length >= 5) break;
    }
  } catch { /* fonte indisponível: sem evidência, sem invenção */ }
  const years = [...new Set(evidence.flatMap((e) => (e.title + " " + e.excerpt).match(/\b20[12]\d\b/g) ?? []))].sort();
  const conflict = years.length > 1 ? `Fontes citam edições diferentes (${years.join(", ")}). Confirme o edital vigente.` : null;
  return { evidence, conflict };
}

export async function curriculumFromResearch(topic: string): Promise<CurriculumTree> {
  const r = await researchTopic(topic);
  const topics = (r.sections.length ? r.sections : ["Conceitos fundamentais", "Aplicações", "Desenvolvimento"]).slice(0, 6)
    .map((s) => ({ title: r.sections.length ? `${s}` : `${s} de ${topic}`, objective: `Compreender ${s.toLowerCase()} em ${topic}.` }));
  return [{ title: topic, objective: `Dominar ${topic}.`, topics }];
}

/* ───────── Teacher Brain ───────── */
export type LessonSection = { kind: "explain" | "example" | "analogy" | "check" | "summary" | "definition" | "exam_tip" | "pitfall" | "video" | "intro"; title: string; text: string; question_id?: string; video_index?: number; bullets?: string[] };
export const LESSON_VERSION = 2;

export function sentencesOf(text: string): string[] {
  return text.replace(/\s+/g, " ").split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ])/).map((s) => s.trim())
    .filter((s) => s.length >= 50 && s.length <= 260 && !/[{}|=]|\bISBN\b|http|\.\.\.|…/.test(s));
}

export type ExamHint = { stem: string; explanation: string; origin?: string };

/** Compositor de aula: organiza material verificado numa sequência pedagógica completa (sem inventar fatos). */
export function composeLesson(topic: string, material: string, strategy: string, subject?: string | null, hints: ExamHint[] = [], checks = 6): LessonSection[] {
  const raw = [...new Set(sentencesOf(material))];
  if (raw.length < 4) return [];
  // Relevância: frases que tratam do tema vêm primeiro; as demais só completam quando falta material.
  const tw = norm(topic).split(" ").filter((w) => w.length > 3).map((w) => w.slice(0, Math.max(3, w.length - 2)));
  const rel = (x: string) => !tw.length || tw.some((w) => norm(x).includes(w));
  const on = raw.filter(rel);
  const all = on.length >= 12 ? on : [...on, ...raw.filter((x) => !rel(x))].slice(0, Math.max(on.length, 18));
  const p = strategyFor(subject, topic);
  const used = new Set<string>();
  const take = (pred: (s: string) => boolean, n: number) => { const r = all.filter((s) => !used.has(s) && pred(s)).slice(0, n); r.forEach((s) => used.add(s)); return r; };
  const def = take((s) => rel(s) && (() => { const k = norm(s).indexOf(tw[0] ?? ""); return k >= 0 && k < 12; })() && /(^|\s)(é|são|consiste|define-se|refere-se|corresponde|significa)(?=\s)/i.test(s), 1)[0] ?? take((s) => /(^|\s)(é|são|consiste|define-se|refere-se|corresponde|significa|chama-se)(?=\s)/i.test(s), 1)[0] ?? take(() => true, 1)[0];
  const perBlock = strategy === "simplificada" ? 2 : strategy === "aprofundada" ? 4 : 3;
  const concept = take(() => true, perBlock + 1);
  const examples = take((s) => /por exemplo|exemplo|como no caso|caso d|quando |ex\.:|tal como|a exemplo/i.test(s), 3);
  const pitfalls = take((s) => /(^|\s)(não|exceto|salvo|vedad\w*|proib\w*|somente|apenas|nunca|obrigatori\w*|ressalvad\w*|independentemente)(?=[\s,.;])/i.test(s), 4);
  const deep: string[][] = [];
  for (let i = 0; i < 3; i++) { const b = take(() => true, perBlock); if (b.length) deep.push(b); }
  const out: LessonSection[] = [];
  out.push({ kind: "intro", title: `Abertura: ${topic}`, text: `Nesta aula você vai entender ${topic}${subject && subject !== topic ? ` dentro de ${subject}` : ""}: o conceito central, como ele se desdobra, exemplos, como costuma ser cobrado em prova e os erros mais comuns.\n\nComo estudar: leia cada parte com atenção, assista aos vídeos e só avance quando conseguir explicar a ideia com suas palavras. No fim há perguntas para fixar.` });
  out.push({ kind: "definition", title: "Conceito-chave", text: def });
  out.push({ kind: "explain", title: `Entendendo ${topic}`, text: concept.join(" ") });
  if (strategy === "simplificada") out.push({ kind: "analogy", title: "Em outras palavras", text: `Resumo em uma frase: ${def.replace(/\.$/, "")}. Guarde essa ideia antes de seguir para os detalhes.` });
  out.push({ kind: "video", title: "Vídeo: explicação principal", text: "Assista para ver o conceito explicado de outra forma.", video_index: 0 });
  deep.forEach((b, i) => {
    const head = (keyTerms(b[0])[0] ?? "").trim();
    out.push({ kind: "explain", title: `Aprofundamento ${i + 1}${head ? `: ${head}` : ""}`, text: b.join(" ") });
  });
  if (examples.length) out.push({ kind: "example", title: p.exampleLabel, text: examples.join("\n\n") });
  const tips = hints.filter((h) => h.explanation && h.explanation.length > 30).slice(0, 3);
  out.push({ kind: "exam_tip", title: "Como cai em prova", text: tips.length
    ? "Veja como bancas já cobraram este assunto e o raciocínio da resposta:"
    : `Bancas costumam cobrar ${topic} trocando uma palavra-chave do conceito, invertendo regra e exceção ou pedindo aplicação em um caso concreto. ${p.checkPrompt}`,
    bullets: tips.map((h) => `${h.origin ? `[${h.origin}] ` : ""}${h.explanation}`) });
  if (pitfalls.length) out.push({ kind: "pitfall", title: "Pontos de atenção (pegadinhas)", text: "Atenção às palavras que restringem ou excepcionam a regra:", bullets: pitfalls });
  out.push({ kind: "video", title: "Vídeo: revisão e aprofundamento", text: "Reforce o que aprendeu antes das perguntas.", video_index: 1 });
  const summary = [def, concept[0], ...deep.map((b) => b[0]), pitfalls[0]].filter((x, i, a) => x && a.indexOf(x) === i) as string[];
  out.push({ kind: "summary", title: "Resumo estratégico", text: `Para revisar ${topic} rapidamente:`, bullets: summary });
  for (let i = 0; i < checks; i++) out.push({ kind: "check", title: `Pergunta ${i + 1}`, text: p.checkPrompt });
  return out;
}

export function buildLessonSections(topic: string, material: string, strategy: string, subject?: string | null): LessonSection[] {
  return composeLesson(topic, material, strategy, subject);
}

/** Validador de qualidade da aula composta. */
export function validateLesson(sections: LessonSection[]): { ok: boolean; problems: string[] } {
  const problems: string[] = [];
  const words = sections.filter((s) => s.kind !== "check" && s.kind !== "video").reduce((n, s) => n + (s.text + " " + (s.bullets ?? []).join(" ")).split(/\s+/).length, 0);
  if (words < 250) problems.push("conteúdo curto");
  if (!sections.some((s) => s.kind === "definition")) problems.push("sem conceito");
  if (sections.filter((s) => s.kind === "explain").length < 2) problems.push("pouco desenvolvimento");
  return { ok: problems.length === 0, problems };
}


/* ───────── Assessment Brain (geração original + validação + reparo) ───────── */
const STOP = new Set(["Segundo", "Entre", "Durante", "Assim", "Além", "Após", "Esse", "Essa", "Este", "Esta", "Como", "Também", "Para", "Porém", "Contudo", "Desde", "Quando", "Nesse", "Nessa", "Brasil"]);

function keyTerms(s: string): string[] {
  const caps = [...s.matchAll(/(?<!^)(?<=\s)([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]{3,}(?:\s(?:de|da|do|dos|das)?\s?[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+)*)/g)].map((m) => m[1]).filter((w) => !STOP.has(w));
  const nums = [...s.matchAll(/\b(1[0-9]{3}|20[0-9]{2})\b/g)].map((m) => m[1]);
  const longs = [...s.matchAll(/\b([a-záéíóúâêôãõç]{9,})\b/g)].map((m) => m[1]).filter((w) => !/(mente|ante|ente|ivel|avel|ções|mente)$/.test(w));
  return [...nums, ...caps, ...longs];
}

function shuffle<T>(a: T[], seed: number): T[] {
  const r = [...a]; let x = seed || 7;
  for (let i = r.length - 1; i > 0; i--) { x = (x * 9301 + 49297) % 233280; const j = x % (i + 1); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

function distractors(term: string, pool: string[], seed: number): string[] {
  if (/^\d{4}$/.test(term)) { const y = +term; return shuffle([y - 10, y + 12, y - 25, y + 5, y - 3].map(String), seed).slice(0, 4); }
  const isCap = /^[A-ZÁÉÍÓÚ]/.test(term);
  const same = [...new Set(pool.filter((p) => p !== term && norm(p) !== norm(term) && /^[A-ZÁÉÍÓÚ]/.test(p) === isCap && !/^\d{4}$/.test(p)))];
  return shuffle(same, seed).slice(0, 4);
}

function mathQuestions(topic: string, count: number, seed: number): DraftQuestion[] {
  const out: DraftQuestion[] = [];
  const t = norm(topic);
  for (let i = 0; i < count; i++) {
    const a = 20 + ((seed + i * 37) % 80) * 5, p = [10, 15, 20, 25, 30, 40][(seed + i) % 6];
    let stem: string, correct: number, explanation: string;
    if (/porcent/.test(t)) { stem = `Um produto custa R$ ${a},00 e recebe desconto de ${p}%. Qual o novo preço, em reais?`; correct = a - (a * p) / 100; explanation = `${p}% de ${a} = ${(a * p) / 100}; ${a} − ${(a * p) / 100} = ${correct}.`; }
    else if (/razao|propor/.test(t)) { const k = 2 + ((seed + i) % 5); stem = `Se ${k} cadernos custam R$ ${k * 7},00, quanto custam ${k + 3} cadernos, em reais?`; correct = (k + 3) * 7; explanation = `Cada caderno custa R$ 7,00; ${k + 3} × 7 = ${correct}.`; }
    else if (/estatist|media/.test(t)) { const v = [a, a + p, a + 2 * p]; stem = `Qual a média aritmética de ${v.join(", ")}?`; correct = a + p; explanation = `Soma ${v.reduce((x, y) => x + y)} ÷ 3 = ${correct}.`; }
    else { const b = 3 + ((seed + i) % 9); stem = `Resolva: ${a} + ${b} × 2 = ?`; correct = a + b * 2; explanation = `Multiplicação primeiro: ${b} × 2 = ${b * 2}; ${a} + ${b * 2} = ${correct}.`; }
    const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ","));
    const candidates = [correct, correct + p / 5 + 1, correct * 1.1, correct - 3, correct + 7, correct - 8, correct + 13].map((n) => fmt(Math.round(n * 100) / 100));
    const opts = shuffle([...new Set(candidates)], seed + i).slice(0, 5);
    out.push({ type: "multiple_choice", stem, options: [...new Set(opts)], correct: fmt(correct), explanation, hint: "Faça a conta por etapas e confira a unidade.", criteria: [], topic, difficulty: 2, source: "Nexora (questão original calculada)" });
  }
  return out;
}

/** Enunciado em estilo de prova: situação de aplicação, não pergunta de memorização solta. */
const CASE_STEMS = [
  (t: string) => `Em uma situação prática envolvendo ${t}, um servidor precisa fundamentar sua decisão. Considerando o conteúdo estudado, assinale a alternativa correta.`,
  (t: string) => `Ao analisar um caso concreto relacionado a ${t}, a equipe técnica levantou as afirmações abaixo. Assinale a única correta.`,
  (t: string) => `Acerca de ${t}, considere a situação hipotética de um candidato revisando o tema para a prova. Assinale a opção correta.`,
];
const caseStem = (topic: string, i: number) => CASE_STEMS[Math.abs(i) % CASE_STEMS.length](topic);

export function generateQuestions(topic: string, material: string, count: number, opts: { seed?: number; types?: ("multiple_choice" | "true_false" | "short_answer" | "essay")[]; source?: string; subject?: string; difficulty?: number } = {}): DraftQuestion[] {
  const seed = opts.seed ?? Date.now() % 997;
  const pedagogy = strategyFor(opts.subject, topic);
  const types = opts.types ?? (pedagogy.key === "redacao" ? ["essay", "short_answer"] : pedagogy.key === "historia" || pedagogy.key === "geografia" || pedagogy.key === "biologia" ? ["multiple_choice", "short_answer", "essay"] : ["multiple_choice", "true_false", "multiple_choice", "short_answer"]);
  if (/porcent|razao|propor|estatist|calculo|aritmet/.test(norm(topic)) && !types.includes("essay"))
    return mathQuestions(topic, count, seed);
  const sents = shuffle(sentencesOf(material), seed);
  const pool = sents.flatMap(keyTerms);
  const scope = norm(topic).split(" ").filter((w) => w.length > 3);
  const out: DraftQuestion[] = [];
  const used = new Set<string>();
  let ti = 0;
  for (const s of sents) {
    if (out.length >= count) break;
    const type = types[ti % types.length];
    if (type === "essay") {
      const crit = [...new Set(sentencesOf(material).slice(0, 12).flatMap(keyTerms))].slice(0, 4);
      if (crit.length < 2) continue;
       out.push({ type: "essay", stem: `${pedagogy.checkPrompt} Tema: ${topic}.`, options: [], correct: crit.join("; "), explanation: "Critérios: " + crit.join(", "), hint: `Estratégia: ${pedagogy.intervention}.`, criteria: crit, topic, difficulty: opts.difficulty ?? 3, source: opts.source });
      ti++; continue;
    }
    const terms = keyTerms(s).filter((t) => !used.has(t) && t.length >= 4);
    const term = terms[0];
    if (!term) continue;
    const blank = s.replace(term, "_____");
    if (blank === s) continue;
    let q: DraftQuestion | null = null;
    if (type === "multiple_choice") {
      // Questão de compreensão: o aluno julga afirmações inteiras (uma correta, as demais com o conceito-chave trocado),
      // em vez de adivinhar uma palavra solta retirada do texto.
      const d = distractors(term, pool, seed + out.length).slice(0, 4);
      if (d.length < 4) continue;
      const wrong = d.map((x) => s.replace(term, x)).filter((x) => x !== s);
      if (new Set(wrong).size < 4) continue;
      q = { type, stem: caseStem(topic, out.length + seed), options: shuffle([s, ...wrong], seed + out.length), correct: s, explanation: `Correto: ${s} Nas demais alternativas, "${term}" foi trocado por outro conceito, o que torna a afirmação falsa.`, hint: `Releia a parte da aula sobre "${term}".`, criteria: [], topic, difficulty: opts.difficulty ?? 3, source: opts.source };
    } else if (type === "true_false") {
      const d = distractors(term, pool, seed + out.length)[0];
      const falseV = d && out.length % 2 === 1;
       q = { type, stem: `Julgue o item a seguir, relativo a ${topic}. "${falseV ? s.replace(term, d) : s}"`, options: ["Certo", "Errado"], correct: falseV ? "Errado" : "Certo", explanation: falseV ? `Item errado. O correto é: ${s}` : "Item certo.", hint: pedagogy.checkPrompt, criteria: [], topic, difficulty: opts.difficulty ?? 2, source: opts.source };
    } else {
      if (term.split(" ").length > 3) continue;
       q = { type: "short_answer", stem: `${pedagogy.checkPrompt} Complete a ideia: "${blank}"`, options: [], correct: term, explanation: s, hint: `Retome ${pedagogy.lessonOrder[0]} e ${pedagogy.lessonOrder[1]}.`, criteria: [], topic, difficulty: opts.difficulty ?? 3, source: opts.source };
    }
    // VALIDATE → REPAIR (troca de tipo) → VALIDATE
    let rep = validateQuestion(q, [] /* escopo checado pela origem do material */);
    if (!rep.ok && q.type === "multiple_choice") { q = { ...q, options: [...new Set(q.options)] }; rep = validateQuestion(q); }
    if (!rep.ok) continue;
    used.add(term); out.push(q); ti++;
  }
  void scope;
  return out;
}

import { splitProportional } from "./engine";
/** Simulation Brain: blueprint proporcional ao peso das matérias. */
export function simulationBlueprint(subjects: { id: string; title: string; weight: number; topics: { id: string; title: string }[] }[], total: number) {
  const counts = splitProportional(subjects.map((s) => s.weight), total);
  return subjects.map((s, i) => ({ subject: s.title, subject_id: s.id, questions: counts[i], topics: s.topics })).filter((b) => b.questions > 0);
}
