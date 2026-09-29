/**
 * Nexora Concursos — regras puras (sem IA externa, sem I/O).
 * Métricas, domínio granular, revisão espaçada, plano dinâmico, edital e gamificação
 * derivados apenas do histórico real de respostas.
 */

export type Origin = "real" | "adaptada" | "nexora";
export type AnswerRow = { question_id: string; is_correct: boolean; time_ms: number; created_at: string; subject_slug: string; topic: string; difficulty: number; course_slug?: string | null };
export type MasteryLevel = "forte" | "medio" | "dificuldade" | "insuficiente";

export const ORIGIN_LABEL: Record<Origin, string> = {
  real: "Questão real",
  adaptada: "Questão adaptada",
  nexora: "Questão gerada pela Nexora",
};

/** Origem exibida: "real" só com banca, concurso, ano, cargo e fonte. Qualquer lacuna rebaixa. */
export function effectiveOrigin(q: { origin: string; banca?: string | null; concurso?: string | null; ano?: number | null; cargo?: string | null; source_url?: string | null; source_note?: string | null }): Origin {
  if (q.origin === "real" && q.banca && q.concurso && q.ano && q.cargo && q.source_url) return "real";
  if ((q.origin === "adaptada" || q.origin === "real") && (q.source_url || q.source_note)) return "adaptada";
  return "nexora";
}

export function classify(correct: number, total: number): MasteryLevel {
  if (total < 3) return "insuficiente";
  const acc = correct / total;
  if (acc >= 0.8) return "forte";
  if (acc >= 0.6) return "medio";
  return "dificuldade";
}

export const pct = (c: number, t: number) => (t ? Math.round((c / t) * 100) : null);

type Bucket = { correct: number; total: number; timeMs: number; last: string | null };
const bump = (m: Map<string, Bucket>, k: string, a: AnswerRow) => {
  const b = m.get(k) ?? { correct: 0, total: 0, timeMs: 0, last: null };
  b.total++; if (a.is_correct) b.correct++; b.timeMs += a.time_ms;
  if (!b.last || a.created_at > b.last) b.last = a.created_at;
  m.set(k, b);
};

/** Intervalo de revisão (dias) cresce com o acerto; dificuldade → revisão mais próxima. */
export function reviewIntervalDays(acc: number) {
  if (acc >= 0.9) return 7;
  if (acc >= 0.75) return 4;
  if (acc >= 0.6) return 2;
  return 1;
}

export function aggregate(answers: AnswerRow[], now = new Date()) {
  const bySubject = new Map<string, Bucket>(), byTopic = new Map<string, Bucket>(), byDiff = new Map<string, Bucket>(), byCourse = new Map<string, Bucket>();
  let correct = 0, time = 0;
  for (const a of answers) {
    if (a.is_correct) correct++; time += a.time_ms;
    bump(bySubject, a.subject_slug, a); bump(byTopic, `${a.subject_slug}::${a.topic}`, a);
    bump(byDiff, String(a.difficulty), a); if (a.course_slug) bump(byCourse, a.course_slug, a);
  }
  const list = (m: Map<string, Bucket>) => [...m.entries()].map(([key, b]) => ({ key, correct: b.correct, total: b.total, accuracy: pct(b.correct, b.total), avgSeconds: Math.round(b.timeMs / b.total / 1000), level: classify(b.correct, b.total), last: b.last }));
  const topics = list(byTopic).map((t) => {
    const [subject, topic] = t.key.split("::");
    const interval = reviewIntervalDays((t.accuracy ?? 0) / 100);
    const due = t.last ? new Date(new Date(t.last).getTime() + interval * 86400000) : now;
    return { ...t, subject, topic, intervalDays: interval, reviewDue: due <= now, dueAt: due.toISOString() };
  });
  return {
    total: answers.length, correct, wrong: answers.length - correct, accuracy: pct(correct, answers.length),
    avgSeconds: answers.length ? Math.round(time / answers.length / 1000) : null,
    studiedMinutes: Math.round(time / 60000),
    subjects: list(bySubject), topics, difficulties: list(byDiff), courses: list(byCourse),
  };
}

/** Assuntos para "Treinar meus erros": mais erros recentes primeiro. */
export function errorTopics(answers: AnswerRow[], limit = 3) {
  const recent = [...answers].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 200);
  const m = new Map<string, { subject: string; topic: string; wrong: number; total: number }>();
  for (const a of recent) {
    const k = `${a.subject_slug}::${a.topic}`;
    const v = m.get(k) ?? { subject: a.subject_slug, topic: a.topic, wrong: 0, total: 0 };
    v.total++; if (!a.is_correct) v.wrong++; m.set(k, v);
  }
  return [...m.values()].filter((v) => v.wrong > 0).sort((a, b) => b.wrong / b.total - a.wrong / a.total || b.wrong - a.wrong).slice(0, limit)
    .map((v) => ({ ...v, needsReviewFirst: v.total >= 3 && v.wrong / v.total > 0.6 }));
}

/** Sequência de estudos: dias consecutivos com pelo menos uma resposta. */
export function nextStreak(prev: { streak: number; last_day: string | null }, today: string) {
  if (prev.last_day === today) return prev.streak;
  const y = new Date(today + "T12:00:00Z"); y.setUTCDate(y.getUTCDate() - 1);
  return prev.last_day === y.toISOString().slice(0, 10) ? prev.streak + 1 : 1;
}
export const levelFromXp = (xp: number) => Math.floor(Math.sqrt(xp / 50)) + 1;
export const xpForLevel = (lvl: number) => (lvl - 1) ** 2 * 50;

export function achievementsFor(s: { total: number; accuracy: number | null; streak: number }) {
  const a: string[] = [];
  if (s.total >= 1) a.push("Primeira questão");
  if (s.total >= 50) a.push("50 questões");
  if (s.total >= 500) a.push("500 questões");
  if (s.streak >= 7) a.push("7 dias seguidos");
  if (s.total >= 20 && (s.accuracy ?? 0) >= 80) a.push("Precisão 80%+");
  return a;
}

/** Plano dinâmico: peso maior para dificuldade, menor para domínio forte. */
export function buildStudyPlan(input: { subjects: { slug: string; name: string }[]; hoursPerDay: number; days: number[]; examDate?: string | null; mastery: { key: string; accuracy: number | null; total: number }[] }, today = new Date()) {
  const weight = (slug: string) => {
    const m = input.mastery.find((x) => x.key === slug);
    if (!m || m.total < 3 || m.accuracy == null) return 1.5;
    return Math.max(0.5, 1 + (1 - m.accuracy / 100) * 2);
  };
  const weighted = input.subjects.map((s) => ({ ...s, w: weight(s.slug) })).sort((a, b) => b.w - a.w);
  const sum = weighted.reduce((t, s) => t + s.w, 0) || 1;
  const weeklyMin = Math.round(input.hoursPerDay * 60 * input.days.length);
  const allocation = weighted.map((s) => ({ slug: s.slug, name: s.name, minutesPerWeek: Math.max(30, Math.round((weeklyMin * s.w) / sum / 10) * 10), priority: s.w >= 1.8 ? "alta" : s.w >= 1.2 ? "média" : "baixa" }));
  const names = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const perDay = Math.max(1, Math.min(3, Math.round(input.hoursPerDay)));
  let i = 0;
  const week = input.days.slice().sort().map((d) => ({ day: names[d], blocks: Array.from({ length: perDay }, () => allocation[i++ % allocation.length].name) }));
  const daysLeft = input.examDate ? Math.max(0, Math.ceil((new Date(input.examDate + "T12:00:00Z").getTime() - today.getTime()) / 86400000)) : null;
  return { allocation, week, weeklyMinutes: weeklyMin, daysLeft, generatedAt: today.toISOString() };
}

const SUBJECT_KEYWORDS: Record<string, RegExp> = {
  portugues: /portugu[eê]s|l[ií]ngua portuguesa|interpreta[cç][aã]o de texto/i,
  "direito-constitucional": /constitucional|constitui[cç][aã]o/i,
  "direito-administrativo": /administrativo/i,
  legislacao: /legisla[cç][aã]o|estatuto|lei n/i,
  "direitos-humanos": /direitos humanos/i,
  informatica: /inform[aá]tica|no[cç][oõ]es de computa/i,
  "raciocinio-logico": /racioc[ií]nio|l[oó]gic|matem[aá]tica/i,
  "conhecimentos-gerais": /conhecimentos gerais|atualidades|hist[oó]ria|geografia/i,
};

/** Edital → disciplinas → assuntos. Mantém o trecho original de cada disciplina para rastreabilidade. */
export function parseEdital(text: string) {
  const clean = text.replace(/\r/g, "").trim();
  const blocks = clean.split(/\n(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ \-/]{3,}:?)/);
  const out: { heading: string; subject: string | null; topics: string[]; excerpt: string }[] = [];
  for (const b of blocks) {
    const m = b.match(/^([^:\n]{3,80})[:\n]([\s\S]*)$/);
    if (!m) continue;
    const heading = m[1].trim();
    const subject = Object.entries(SUBJECT_KEYWORDS).find(([, r]) => r.test(heading))?.[0] ?? null;
    const topics = m[2].split(/[;\n]|\.\s|\d+\.\d*\s/).map((t) => t.replace(/^[\s\-–•\d.)]+/, "").trim()).filter((t) => t.length >= 4 && t.length <= 160).slice(0, 40);
    if (topics.length) out.push({ heading, subject, topics, excerpt: b.trim().slice(0, 600) });
  }
  return out;
}

// ---------------------------------------------------------------- forja de questões adaptadas
/** Item real Certo/Errado com gabarito conhecido (apenas servidor). */
export type SourceItem = { id: string; subject_slug: string; topic: string; group_key: string | null; stem: string; item_number: number | null; banca: string | null; concurso: string | null; ano: number | null; correct: string; explanation: string };
export type ForgedQuestion = { derived_key: string; derived_from: string[]; subject_slug: string; topic: string; difficulty: number; stem: string; options: { key: string; text: string }[]; correct: string; explanation: string; concept: string; source_note: string };

const KEYS = ["A", "B", "C", "D", "E"];
function seeded(seed: string) { let h = 2166136261; for (const ch of seed) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; }
function seededShuffle<T>(a: T[], seed: string) { const r = seeded(seed); const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; }
/** Separa o contexto comum (antes da linha em branco) da assertiva. */
export function splitItem(stem: string) { const i = stem.indexOf("\n\n"); return i < 0 ? { context: "", claim: stem } : { context: stem.slice(0, i), claim: stem.slice(i + 2) }; }

/**
 * Molda questões de múltipla escolha a partir de itens reais do mesmo bloco (mesmo contexto).
 * Nada é inventado: cada alternativa é uma assertiva oficial e o gabarito deriva do gabarito oficial.
 */
export function forgeVariants(items: SourceItem[]): ForgedQuestion[] {
  const groups = new Map<string, SourceItem[]>();
  for (const it of items) if (it.group_key && (it.correct === "C" || it.correct === "E")) { const g = groups.get(it.group_key) ?? []; g.push(it); groups.set(it.group_key, g); }
  const out: ForgedQuestion[] = [];
  for (const [gk, g] of groups) {
    const certos = g.filter((i) => i.correct === "C"), errados = g.filter((i) => i.correct === "E");
    const make = (target: SourceItem, others: SourceItem[], mode: "correta" | "incorreta") => {
      if (others.length < 2) return;
      const distract = seededShuffle(others, target.id).slice(0, Math.min(4, others.length));
      const all = seededShuffle([target, ...distract], `${gk}:${target.id}:${mode}`);
      const ids = all.map((a) => a.id);
      const raw = splitItem(target.stem).context.replace(/[,\s]*julgue o item( a seguir)?\.?\s*$/i, "").replace(/[,;\s]+$/, "").trim();
      const ctx = raw ? (/[.!?]$/.test(raw) ? raw : raw + ".") : "";
      const opts = all.map((a, i) => ({ key: KEYS[i], text: splitItem(a.stem).claim }));
      const correct = KEYS[all.indexOf(target)];
      const refs = all.map((a, i) => `${KEYS[i]}) item ${a.item_number ?? "?"} — gabarito oficial ${a.correct === "C" ? "Certo" : "Errado"}: ${a.explanation.replace(/^Gabarito oficial definitivo: (Certo|Errado)\.\s*/, "")}`).join("\n");
      const topics = [...new Set(all.map((a) => a.topic))];
      out.push({
        derived_key: `mc-${mode}:${[...ids].sort().join(",")}:${target.id}`,
        derived_from: ids, subject_slug: target.subject_slug, topic: topics.length === 1 ? topics[0] : target.topic,
        difficulty: all.length >= 5 ? 3 : 2,
        stem: `${ctx ? ctx + "\n\n" : ""}Assinale a opção ${mode}.`,
        options: opts, correct,
        explanation: `A alternativa ${correct} é a única ${mode}, conforme o gabarito oficial dos itens de origem.\n${refs}`,
        concept: target.topic,
        source_note: `Adaptada pela Nexora a partir dos itens ${all.map((a) => a.item_number).join(", ")} da prova ${target.banca ?? ""} — ${target.concurso ?? ""} (${target.ano ?? ""}).`,
      });
    };
    for (const c of certos) make(c, errados, "correta");
    for (const e of errados) make(e, certos, "incorreta");
  }
  return out;
}

// ---------------------------------------------------------------- recuperação para perguntas abertas
const STOP = new Set("a o os as de da do das dos e é em um uma que para por com no na nos nas se ao à qual quais como o que me sobre isso esse essa ou mais menos ser foi são tem ter pode explique explica fale quero saber".split(" "));
export function tokens(s: string) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9º§]+/).filter((w) => w.length > 2 && !STOP.has(w)); }
export type KnowledgeDoc = { id: string; kind: "questao" | "aula" | "lei"; title: string; text: string; source?: string | null };
/** Ranqueia documentos do curso por sobreposição de termos (BM25 simplificado, determinístico). */
export function rankDocs(query: string, docs: KnowledgeDoc[], k = 4) {
  const q = [...new Set(tokens(query))];
  if (!q.length) return [];
  const toks = docs.map((d) => tokens(`${d.title} ${d.title} ${d.text}`));
  const df = new Map<string, number>();
  for (const t of toks) for (const w of new Set(t)) df.set(w, (df.get(w) ?? 0) + 1);
  const avg = toks.reduce((s, t) => s + t.length, 0) / Math.max(1, toks.length);
  const scored = docs.map((d, i) => {
    const tf = new Map<string, number>(); for (const w of toks[i]) tf.set(w, (tf.get(w) ?? 0) + 1);
    let s = 0, hits = 0;
    for (const w of q) { const f = tf.get(w) ?? 0; if (!f) continue; hits++; const idf = Math.log(1 + (docs.length - (df.get(w) ?? 0) + 0.5) / ((df.get(w) ?? 0) + 0.5)); s += idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * toks[i].length / avg)); }
    return { d, s, cover: hits / q.length };
  }).filter((x) => x.s > 0 && x.cover >= Math.min(0.5, 1 / q.length + 0.01));
  return scored.sort((a, b) => b.s - a.s).slice(0, k);
}
