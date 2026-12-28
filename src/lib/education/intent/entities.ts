/** Extração de entidades educacionais: alvos conhecidos E arbitrários, matérias, curso, prazo, disponibilidade, nível. */
import { normalize, stripAccents } from "./normalize";

export type Target = { key: string; label: string; category: "enem" | "vestibular" | "concurso" | "idioma" | "faculdade" | "certificacao" | "escola" | "geral"; arbitrary: boolean };
export type Availability = { weekday?: number; saturday?: number; sunday?: number; varies?: boolean };
export type Entities = {
  target?: Target;
  subjects: string[];
  topic?: string;
  subtopic?: string;
  objective?: string;
  course?: string;
  goal?: string;
  experience?: string;
  level?: string;
  availability?: Availability;
  minutesPerDay?: number;
  deadline?: string | null;
  noDeadline?: boolean;
  difficulty?: { subject?: string; part?: string };
};

const KNOWN: { re: RegExp; key: string; label: string; category: Target["category"] }[] = [
  { re: /\b(enem|exame nacional( do ensino medio)?)\b/, key: "enem", label: "ENEM", category: "enem" },
  { re: /\bfuvest\b/, key: "fuvest", label: "FUVEST", category: "vestibular" },
  { re: /\bunicamp\b/, key: "unicamp", label: "Unicamp", category: "vestibular" },
  { re: /\boab\b/, key: "oab", label: "Exame da OAB", category: "certificacao" },
  { re: /\binss\b/, key: "inss", label: "Concurso do INSS", category: "concurso" },
  { re: /\bguarda municipal\b/, key: "guarda-municipal", label: "Guarda Municipal", category: "concurso" },
  { re: /\bbombeiros?\b/, key: "bombeiros", label: "Concurso dos Bombeiros", category: "concurso" },
  { re: /\b(policia militar|pm)\b/, key: "policia-militar", label: "Polícia Militar", category: "concurso" },
  { re: /\b(policia federal|pf)\b/, key: "policia-federal", label: "Polícia Federal", category: "concurso" },
  { re: /\b(policia rodoviaria federal|prf)\b/, key: "prf", label: "Polícia Rodoviária Federal", category: "concurso" },
  { re: /\bpolicia civil\b/, key: "policia-civil", label: "Polícia Civil", category: "concurso" },
  { re: /\bbanco do brasil\b/, key: "banco-do-brasil", label: "Banco do Brasil", category: "concurso" },
  { re: /\bvestibular\b/, key: "vestibular", label: "Vestibular", category: "vestibular" },
  { re: /\bingles\b/, key: "ingles", label: "Inglês", category: "idioma" },
  { re: /\bespanhol\b/, key: "espanhol", label: "Espanhol", category: "idioma" },
  { re: /\bfrances\b/, key: "frances", label: "Francês", category: "idioma" },
  { re: /\balemao\b/, key: "alemao", label: "Alemão", category: "idioma" },
];

export const SUBJECTS: { re: RegExp; label: string }[] = [
  { re: /\bmatematica\b/, label: "Matemática" }, { re: /\b(portugues|lingua portuguesa|gramatica)\b/, label: "Português" },
  { re: /\bredacao\b/, label: "Redação" }, { re: /\bhistoria\b/, label: "História" }, { re: /\bgeografia\b/, label: "Geografia" },
  { re: /\bbiologia\b/, label: "Biologia" }, { re: /\bquimica\b/, label: "Química" }, { re: /\bfisica\b/, label: "Física" },
  { re: /\bfilosofia\b/, label: "Filosofia" }, { re: /\bsociologia\b/, label: "Sociologia" },
  { re: /\b(direito constitucional)\b/, label: "Direito Constitucional" }, { re: /\b(direito administrativo)\b/, label: "Direito Administrativo" },
  { re: /\binformatica\b/, label: "Informática" }, { re: /\b(raciocinio logico)\b/, label: "Raciocínio Lógico" },
  { re: /\b(interpretacao de texto)\b/, label: "Interpretação de texto" }, { re: /\b(ciencias da natureza)\b/, label: "Ciências da Natureza" },
  { re: /\b(ciencias humanas)\b/, label: "Ciências Humanas" }, { re: /\bingles\b/, label: "Inglês" }, { re: /\bespanhol\b/, label: "Espanhol" },
];

const COURSES = /\b(medicina|direito|engenharia( \w+)?|odontologia|enfermagem|psicologia|arquitetura|veterinaria|farmacia|nutricao|fisioterapia|administracao|economia|computacao|ciencia da computacao|jornalismo|pedagogia|biomedicina|contabilidade)\b/;

const cap = (s: string) => s.replace(/\s+/g, " ").trim().replace(/(^|\s)(\p{L})/gu, (_m, a, b) => a + b.toUpperCase()).replace(/ (De|Da|Do|Das|Dos|E|Para)(?= )/g, (w) => w.toLowerCase());
const slug = (s: string) => normalize(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

function arbitraryTarget(n: string, raw: string): Target | undefined {
  // "concurso de Técnico Administrativo da prefeitura de X", "concurso para ...", "prova da ..."
  const m = n.match(/\b(concurso|prova|exame|certificacao|vestibular)\s+(?:publico\s+)?(?:de|da|do|para|pra|dos|das)\s+(.+?)(?=\s+e depois\b|\s+e (?:fazer|criar|um|uma)\b|[,.;!?]|\s+(?:tenho|com|em \d|ate|daqui|que)\b|$)/);
  if (m && m[2].split(" ").length <= 12) {
    const words = m[2].trim();
    // recupera o trecho original (acentos preservados) — stripAccents mantém o comprimento por caractere
    const flat = stripAccents(raw.toLowerCase());
    const idx = flat.indexOf(words);
    const original = idx >= 0 ? raw.slice(idx, idx + words.length) : words;
    const label = `${cap(m[1])} ${cap(original.trim() || words)}`.replace(/[.,;!?]+$/, "");
    const cat: Target["category"] = m[1] === "concurso" ? "concurso" : m[1] === "vestibular" ? "vestibular" : m[1] === "certificacao" ? "certificacao" : "geral";
    return { key: slug(`${m[1]}-${words}`), label, category: cat, arbitrary: true };
  }
  const p = n.match(/\b(?:prefeitura|camara|tribunal|tj|trt|tre|detran|receita federal)\s*(?:de|do|da)?\s*[a-z ]{0,40}/);
  if (p) return { key: slug(p[0]), label: `Concurso ${cap(p[0])}`, category: "concurso", arbitrary: true };
  return undefined;
}

export function parseMinutes(n: string): number | undefined {
  const h = n.match(/(\d+(?:[.,]\d+)?)\s*(?:h\b|hora|horas)(?:\s*e\s*(\d+)\s*(?:min|minutos?))?/);
  if (h) return Math.round(parseFloat(h[1].replace(",", ".")) * 60 + (h[2] ? Number(h[2]) : 0));
  const m = n.match(/(\d+)\s*(?:min\b|minutos?)/);
  return m ? Number(m[1]) : undefined;
}

export function parseAvailability(n: string): Availability | undefined {
  if (/\b(varia|depende do dia|cada dia e diferente)\b/.test(n) && !/\d/.test(n)) return { varies: true };
  const out: Availability = {};
  const sat = n.match(/sabado[^0-9]{0,30}(\d+(?:[.,]\d+)?\s*(?:h\b|hora|horas|min\w*))|(\d+(?:[.,]\d+)?\s*(?:h\b|hora|horas|min\w*))[^0-9]{0,20}(?:no |aos )?sabados?/);
  const sun = n.match(/domingo[^0-9]{0,30}(\d+(?:[.,]\d+)?\s*(?:h\b|hora|horas|min\w*))/);
  if (sat) out.saturday = parseMinutes(sat[1] ?? sat[2]);
  else { const b = n.match(/sabados?[^0-9]{0,40}?(\d{1,2})(?!\s*(?:min|\/))\b/); if (b && Number(b[1]) <= 12) out.saturday = Number(b[1]) * 60; }
  if (sun) out.sunday = parseMinutes(sun[1]);
  const rest = n.replace(/sabado[^,.;]*|domingo[^,.;]*/g, " ");
  const wd = parseMinutes(rest);
  if (wd != null) out.weekday = wd;
  else if (out.saturday == null && out.sunday == null) return undefined;
  if (/\b(varia|depende)\b/.test(n)) out.varies = true;
  return out;
}

const MONTHS = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function parseDeadline(n: string, now = new Date()): { deadline?: string; none?: boolean } {
  if (/\b(nao tenho (data|prazo)|sem (data|prazo)|ainda nao (sei|tem) (a )?data|nao sei a data|nenhuma data|nao ha data)\b/.test(n) || /^(nao|nenhuma|sem)[.! ]*$/.test(n)) return { none: true };
  const d = n.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (d) {
    const y = d[3] ? (d[3].length === 2 ? 2000 + Number(d[3]) : Number(d[3])) : now.getFullYear();
    return { deadline: `${y}-${d[2].padStart(2, "0")}-${d[1].padStart(2, "0")}` };
  }
  const rel = n.match(/\b(?:daqui a|em|dentro de)\s*(\d+)\s*(dias?|semanas?|mes|meses)\b/);
  if (rel) {
    const t = new Date(now);
    const k = Number(rel[1]);
    if (rel[2].startsWith("dia")) t.setDate(t.getDate() + k);
    else if (rel[2].startsWith("semana")) t.setDate(t.getDate() + 7 * k);
    else t.setMonth(t.getMonth() + k);
    return { deadline: t.toISOString().slice(0, 10) };
  }
  const mo = MONTHS.findIndex((m) => new RegExp(`\\b(em|ate|no mes de|dia \\d{1,2} de)?\\s*${m}\\b`).test(n));
  if (mo >= 0 && /\b(prova|data|em|ate|dia|mes)\b/.test(n)) {
    const day = n.match(new RegExp(`(\\d{1,2}) de ${MONTHS[mo]}`));
    let y = now.getFullYear();
    if (mo < now.getMonth()) y++;
    return { deadline: `${y}-${String(mo + 1).padStart(2, "0")}-${(day?.[1] ?? "01").padStart(2, "0")}` };
  }
  return {};
}

export function parseGoal(n: string): { goal?: string; course?: string } {
  const c = n.match(COURSES);
  const course = c ? cap(c[0]) : undefined;
  if (course || /\b(entrar (na|numa|em uma)? ?(faculdade|universidade)|passar (em|no curso de)|cursar|vaga (em|na))\b/.test(n)) return { goal: "Ingresso na faculdade", course };
  if (/\b(aumentar|melhorar) (a |minha )?nota\b/.test(n)) return { goal: "Aumentar a nota" };
  if (/\bnota (de |acima de |minima de )?\d{3,4}\b/.test(n)) return { goal: `Conseguir nota ${n.match(/\d{3,4}/)![0]}` };
  if (/\b(melhorar (minhas )?materias|melhorar em)\b/.test(n)) return { goal: "Melhorar matérias" };
  if (/\b(treinar|praticar) (para )?(a )?prova\b|^treinar\b/.test(n)) return { goal: "Treinar para a prova" };
  if (/\b(conseguir (a |minha )?vaga|ser aprovad\w|passar)\b/.test(n)) return { goal: "Aprovação" };
  if (/^(ainda )?nao sei\b/.test(n)) return { goal: "Ainda não definido" };
  return {};
}

export function parseExperience(n: string): string | undefined {
  if (/\bja fiz (a )?prova\b|\bja prestei\b/.test(n)) return "Já fez a prova";
  if (/\bestou estudando\b|\bestudando atualmente\b/.test(n)) return "Estudando atualmente";
  if (/\b(bastante|muito|varios anos)\b/.test(n) && /\bestud/.test(n)) return "Já estudou bastante";
  if (/^(nunca|jamais)\b|\bnunca estudei\b/.test(n)) return "Nunca";
  if (/^(pouco|um pouco)\b|\bestudei pouco\b|\bum pouco\b/.test(n)) return "Pouco";
  if (/^(sim|ja)[.! ]*$/.test(n)) return "Já estudou";
  if (/^nao[.! ]*$/.test(n)) return "Nunca";
  return undefined;
}

export function parseLevel(n: string): string | undefined {
  if (/\b(nao sei|nao faco ideia|sei la)\b/.test(n)) return "Não sei";
  if (/\biniciante|do zero|nada\b/.test(n)) return "Iniciante";
  if (/\bbasico\b/.test(n)) return "Básico";
  if (/\bintermediario|medio|razoavel\b/.test(n)) return "Intermediário";
  if (/\bavancado|bom nivel|muito bom\b/.test(n)) return "Avançado";
  return undefined;
}

const PARTS: Record<string, string[]> = {
  "Matemática": ["matematica basica", "algebra", "geometria", "funcoes", "interpretacao de problemas", "estatistica", "porcentagem", "probabilidade"],
  "Português": ["interpretacao de texto", "gramatica", "concordancia", "crase", "pontuacao", "ortografia", "regencia"],
  "Física": ["cinematica", "dinamica", "eletricidade", "optica", "ondulatoria", "termologia"],
  "Química": ["estequiometria", "organica", "atomistica", "solucoes", "termoquimica"],
  "História": ["cronologia", "causas", "consequencias", "fontes historicas", "brasil colonia", "era vargas"],
  "Geografia": ["cartografia", "urbanizacao", "climatologia", "geopolitica", "populacao"],
  "Biologia": ["ecologia", "genetica", "citologia", "fisiologia", "evolucao"],
  "Redação": ["tese", "argumentacao", "coesao", "repertorio", "proposta de intervencao"],
  "Inglês": ["vocabulario", "gramatica", "leitura", "escrita", "pronuncia"],
  "Espanhol": ["vocabulario", "gramatica", "leitura", "escrita", "pronuncia"],
};
export const SUBJECT_PARTS = PARTS;

export function extractEntities(raw: string, now = new Date()): Entities {
  const n = normalize(raw);
  const e: Entities = { subjects: [] };
  for (const k of KNOWN) if (k.re.test(n)) { e.target = { key: k.key, label: k.label, category: k.category, arbitrary: false }; break; }
  const arb = arbitraryTarget(n, raw);
  if (arb && (!e.target || (e.target.category === "concurso" && arb.label.length > e.target.label.length + 6))) e.target = arb;
  for (const s of SUBJECTS) if (s.re.test(n) && !e.subjects.includes(s.label)) e.subjects.push(s.label);
  if (e.target?.category === "idioma") e.subjects = e.subjects.filter((s) => s !== e.target!.label);
  const g = parseGoal(n);
  if (g.goal && !/^(ainda )?nao sei/.test(n)) Object.assign(e, g.goal ? { goal: g.goal } : {}, g.course ? { course: g.course } : {});
  const av = parseAvailability(n);
  if (av && /\b(h\b|hora|min|dia|semana|sabado|domingo|varia)/.test(n)) { e.availability = av; e.minutesPerDay = av.weekday ?? av.saturday; }
  const dl = parseDeadline(n, now);
  if (dl.deadline) e.deadline = dl.deadline;
  const topic = n.match(/\b(?:sobre|de|explica\w*|revisar|video (?:sobre|de))\s+([a-z0-9 ]{3,60}?)(?=[?.!,]|\s+para\b|\s+pro\b|$)/);
  if (topic) e.topic = topic[1].trim();
  const objective = n.match(/\b(?:para|com objetivo de|quero)\s+(entender|aprender|revisar|praticar|resolver|escrever|melhorar)\s+([^?.!,]{3,60})/);
  if (objective) e.objective = `${objective[1]} ${objective[2]}`.trim();
  const dif = n.match(/\b(?:dificuldade|problema|pessimo|fraco|errando|duvida)\s+(?:em|com|de|no|na)\s+([a-z ]{3,40}?)(?=[?.!,]|\s+e\b|$)/);
  if (dif) {
    const subj = SUBJECTS.find((s) => s.re.test(dif[1]))?.label;
    const part = Object.values(PARTS).flat().find((p) => dif[1].includes(p));
    e.difficulty = { subject: subj ?? e.subjects[0], part };
  } else if (/\b(tenho (muita )?dificuldade|nao consigo|estou errando|erro muito)\b/.test(n) && e.subjects[0]) e.difficulty = { subject: e.subjects[0] };
  const allParts = Object.values(PARTS).flat();
  e.subtopic = allParts.find((p) => n.includes(p));
  return e;
}
