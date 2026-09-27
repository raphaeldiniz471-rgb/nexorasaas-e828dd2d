/**
 * Correção inteligente determinística (sem IA externa).
 * Sentido > literalidade: normalização, radicais, sinônimos, números/unidades,
 * cobertura de ideias por critério, justificativa e crédito parcial por área.
 */
export type Area = "matematica" | "ciencias" | "humanas" | "linguagens" | "redacao" | "geral";
export type Verdict = "correta" | "parcial" | "incorreta" | "em_branco";
export type CriterionScore = { criterion: string; met: boolean; coverage: number };
export type ErrorType = "conceitual" | "interpretacao" | "calculo" | "atencao" | "formula" | "unidade" | "procedimento" | "pre_requisito" | "incompleta" | "justificativa_insuficiente" | "em_branco";
export type SmartGrade = {
  verdict: Verdict; score4: number; points: number; correct: boolean;
  confidence: number; needsReview: boolean; criteria: CriterionScore[];
  feedback: string; missing: string[]; got: string[]; errorType: ErrorType | null; errorEvidence: Record<string, unknown>;
};

const STOP = new Set("a o os as um uma uns umas de da do das dos e em no na nos nas para por com que se ao aos como mais mas ou ser sao foi era tem ter isso esse essa este esta pelo pela pelos pelas sua seu suas seus muito ja entre sobre tambem quando onde qual quais ha nao sim lhe eles elas ele ela".split(" "));

/** Grupos de sinônimos/paráfrases comuns (ampliável). */
const SYN: string[][] = [
  ["aumentar", "crescer", "elevar", "subir", "ampliar", "acrescer"],
  ["diminuir", "reduzir", "cair", "baixar", "decrescer", "encolher"],
  ["causa", "motivo", "razao", "origem", "fator"],
  ["consequencia", "efeito", "resultado", "impacto"],
  ["importante", "relevante", "essencial", "fundamental", "crucial"],
  ["rapido", "veloz", "acelerado"],
  ["dividir", "repartir", "fracionar", "divisao"],
  ["multiplicar", "vezes", "produto", "multiplicacao"],
  ["somar", "adicionar", "soma", "adicao", "mais"],
  ["subtrair", "tirar", "diferenca", "subtracao", "menos"],
  ["igual", "equivalente", "mesmo"],
  ["energia", "forca", "potencia"],
  ["governo", "estado", "poder publico"],
  ["povo", "populacao", "sociedade", "pessoas"],
  ["guerra", "conflito", "batalha"],
  ["economia", "economico", "financeiro", "comercio"],
  ["mudanca", "transformacao", "alteracao"],
  ["independencia", "autonomia", "emancipacao"],
  ["fotossintese", "producao de glicose"],
  ["calor", "temperatura", "termico"],
  ["texto", "enunciado"],
  ["significado", "sentido", "acepcao"],
  ["objetivo", "finalidade", "proposito", "meta"],
  ["problema", "dificuldade", "questao"],
  ["porcentagem", "percentual", "por cento"],
];

export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9%,.\-\s/=+*^]/g, " ").replace(/\s+/g, " ").trim();

/** Radical simples para português. */
export function stem(w: string): string {
  let s = w;
  for (const suf of ["mente", "coes", "cao", "sões", "ções", "idades", "idade", "istas", "ista", "ismos", "ismo", "ancias", "ancia", "encias", "encia", "adores", "ador", "ivos", "ivo", "ivas", "iva", "aram", "eram", "iram", "ando", "endo", "indo", "ados", "idas", "idos", "adas", "ada", "ado", "ida", "ido", "ar", "er", "ir", "es", "as", "os", "s", "a", "o", "e"]) {
    if (s.length - suf.length >= 4 && s.endsWith(suf)) { s = s.slice(0, -suf.length); break; }
  }
  return s;
}
const SYN_INDEX = new Map<string, number>();
SYN.forEach((g, i) => g.forEach((w) => SYN_INDEX.set(stem(norm(w)), i)));
const canon = (w: string) => { const s = stem(w); const g = SYN_INDEX.get(s); return g !== undefined ? `§${g}` : s; };
export function concepts(text: string): Set<string> {
  return new Set(norm(text).split(/[\s,.;:!?/()]+/).filter((w) => w.length > 2 && !STOP.has(w)).map(canon));
}
function coverage(expected: string, answer: Set<string>): number {
  const e = [...concepts(expected)];
  if (!e.length) return 0;
  return e.filter((c) => answer.has(c)).length / e.length;
}
export function numbersIn(s: string): number[] {
  return (norm(s).match(/-?\d+(?:[.,]\d+)?/g) ?? []).map((n) => Number(n.replace(/\.(?=\d{3}\b)/g, "").replace(",", ".")));
}
const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-6, Math.abs(b) * 0.01);
const UNIT = /\b(m|cm|km|kg|g|s|h|min|l|ml|%|reais|r\$|graus|m\/s|km\/h)\b/;

export function detectArea(subject?: string | null): Area {
  const s = norm(subject ?? "");
  if (/redacao|producao textual|dissert/.test(s)) return "redacao";
  if (/matem|algebra|geometr|aritm|calculo|estatist|raciocinio logico|porcent|fra[cç]|equa|fun[cç]/.test(s)) return "matematica";
  if (/fisic|quimic|biolog|ciencia/.test(s)) return "ciencias";
  if (/histor|geograf|filosof|sociolog|atualidade|direito|legisla/.test(s)) return "humanas";
  if (/portugu|ingl|espanh|literat|lingua|gramat|interpreta/.test(s)) return "linguagens";
  return "geral";
}

const JUSTIFY = /\b(porque|pois|portanto|logo|assim|ja que|visto que|devido|consequentemente|por isso|entao)\b/;

function finalize(score4: number, criteria: CriterionScore[], expected: string, extra: string[] = [], errorType: ErrorType | null = null): SmartGrade {
  const s = Math.max(0, Math.min(4, Math.round(score4 * 2) / 2));
  const verdict: Verdict = s >= 3.5 ? "correta" : s >= 1.5 ? "parcial" : "incorreta";
  const ratio = s / 4;
  // confiança: distância das fronteiras (0.375 / 0.875)
  const dist = Math.min(Math.abs(ratio - 0.375), Math.abs(ratio - 0.875));
  const confidence = Math.round(Math.min(1, 0.55 + dist * 2) * 100) / 100;
  const needsReview = confidence < 0.65 && verdict !== "incorreta";
  const missing = criteria.filter((c) => !c.met).map((c) => c.criterion);
  const got = criteria.filter((c) => c.met).map((c) => c.criterion);
  const parts = [
    verdict === "correta" ? "Correta." : verdict === "parcial" ? "Parcialmente correta." : "Incorreta.",
    got.length ? `Acertou: ${got.join("; ")}.` : "",
    missing.length ? `Faltou: ${missing.join("; ")}.` : "",
    ...extra,
    verdict !== "correta" && expected ? `Uma resposta esperada seria: ${expected}. Outras formas equivalentes também valem.` : "",
    needsReview ? "Correção com incerteza — marcada para revisão." : "",
  ].filter(Boolean);
  return { verdict, score4: s, points: s / 4, correct: verdict === "correta", confidence, needsReview, criteria, feedback: parts.join(" "), missing, got, errorType: verdict === "correta" ? null : errorType, errorEvidence: { missing, got, criteria, expected: expected || null } };
}

export function gradeSmart(
  q: { type: string; correct: string; criteria?: string[] | null; explanation?: string | null; subject?: string | null },
  answer: string | null | undefined,
): SmartGrade {
  const raw = (answer ?? "").trim();
  if (!raw) return { verdict: "em_branco", score4: 0, points: 0, correct: false, confidence: 1, needsReview: false, criteria: [], feedback: "Não respondida.", missing: [], got: [], errorType: "em_branco", errorEvidence: { answer: "empty" } };
  const a = norm(raw), exp = q.correct ?? "";
  if (q.type === "multiple_choice" || q.type === "true_false" || q.type === "association") {
    const ok = a === norm(exp) || (q.type === "true_false" && /^(v|verdadeir)/.test(a) === /^(v|verdadeir)/.test(norm(exp)) && a.length <= 12);
    return { ...finalize(ok ? 4 : 0, [{ criterion: "alternativa correta", met: ok, coverage: ok ? 1 : 0 }], exp, [], ok ? null : "interpretacao"), confidence: 1, needsReview: false };
  }
  const area = detectArea(q.subject);
  const aSet = concepts(raw);
  const expNums = numbersIn(exp), ansNums = numbersIn(raw);

  // Numérica / matemática: resultado final + método (números intermediários/operações)
  if (q.type === "numeric" || (area === "matematica" && expNums.length)) {
    const final = expNums.length ? expNums[expNums.length - 1] : NaN;
    const finalOk = Number.isFinite(final) && ansNums.some((n) => near(n, final));
    const inter = expNums.slice(0, -1);
    const method = inter.length ? inter.filter((n) => ansNums.some((m) => near(m, n))).length / inter.length : coverage(exp, aSet);
    const unitExp = norm(exp).match(UNIT)?.[0], unitAns = a.match(UNIT)?.[0];
    const unitOk = !unitExp || unitExp === unitAns;
    const crit: CriterionScore[] = [
      { criterion: "resultado final", met: finalOk, coverage: finalOk ? 1 : 0 },
      { criterion: "método/raciocínio", met: method >= 0.5, coverage: method },
      ...(unitExp ? [{ criterion: `unidade (${unitExp})`, met: unitOk, coverage: unitOk ? 1 : 0 }] : []),
    ];
    let s = finalOk ? (unitOk ? 4 : 3) : method >= 0.5 ? 2 + (method >= 0.8 ? 0.5 : 0) : ansNums.length ? 0.5 : 0;
    const extra = !finalOk && method >= 0.5 ? ["O método está no caminho certo; revise os cálculos."] : [];
    const errorType: ErrorType | null = finalOk && !unitOk ? "unidade" : !finalOk && method >= 0.5 ? "calculo" : !finalOk && ansNums.length ? "procedimento" : null;
    return finalize(s, crit, exp, extra, errorType);
  }

  // Resposta curta: equivalência semântica
  if (q.type === "short_answer") {
    const cov = coverage(exp, aSet);
    const lit = a === norm(exp) || (norm(exp).length > 3 && a.includes(norm(exp)));
    const s = lit || cov >= 0.8 ? 4 : cov >= 0.5 ? 2.5 : cov >= 0.3 ? 1.5 : 0;
    return finalize(s, [{ criterion: "ideia principal", met: s >= 3.5, coverage: lit ? 1 : cov }], exp, [], s > 0 ? "incompleta" : "conceitual");
  }

  // Aberta / discursiva / redação
  const criteria = (q.criteria?.length ? q.criteria : [exp]).filter(Boolean);
  const cs: CriterionScore[] = criteria.map((c) => { const cov = coverage(c, aSet); return { criterion: c, met: cov >= 0.5, coverage: Math.round(cov * 100) / 100 }; });
  const content = cs.length ? cs.reduce((s, c) => s + Math.min(1, c.coverage * 1.4), 0) / cs.length : 0;
  const words = a.split(" ").length;
  const justify = JUSTIFY.test(a) ? 1 : 0;
  const w = area === "redacao" ? { c: 0.55, j: 0.2, l: 0.25, min: 120 }
    : area === "humanas" || area === "ciencias" ? { c: 0.7, j: 0.2, l: 0.1, min: 20 }
    : area === "linguagens" ? { c: 0.75, j: 0.1, l: 0.15, min: 15 }
    : { c: 0.75, j: 0.15, l: 0.1, min: 15 };
  const len = Math.min(1, words / w.min);
  const extraCrit: CriterionScore[] = [
    { criterion: area === "redacao" ? "argumentação/conectivos" : "justificativa", met: !!justify, coverage: justify },
    { criterion: area === "redacao" ? "desenvolvimento (extensão)" : "desenvolvimento", met: len >= 0.8, coverage: Math.round(len * 100) / 100 },
  ];
  const s = (content * w.c + justify * w.j + len * w.l) * 4;
  const errorType: ErrorType | null = content < 0.3 ? "conceitual" : !justify && (area === "humanas" || area === "ciencias" || area === "redacao") ? "justificativa_insuficiente" : len < 0.8 ? "incompleta" : null;
  return finalize(s, [...cs, ...extraCrit], criteria.length === 1 ? exp : "", [], errorType);
}
