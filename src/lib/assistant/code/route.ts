/**
 * Roteador e contrato do cálculo por código (puro, sem IA): decide quando a pergunta
 * precisa de execução exata, resume os dados só pela estrutura e valida script/saída.
 */
import { z } from "zod";
import { SANDBOX_LIMITS, type SandboxError } from "../sandbox/contract";

export const CODE_MAX_ATTEMPTS = 3;
export const NO_CODE = "SEM_CODIGO";
export type RepairReason = Extract<SandboxError, "timeout" | "execution_error" | "invalid_output"> | "invalid_script";
export const REPAIR_REASONS = ["timeout", "execution_error", "invalid_output", "invalid_script"] as const;

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const word = (t: string, list: string[]) => list.some(w => new RegExp(`(^|[^a-z0-9])${w}([^a-z0-9]|$)`).test(t));
const CALC = ["calcule", "calcular", "calcula", "some", "somar", "soma", "total", "media", "margem", "percentual", "porcentagem",
  "juros", "parcela", "parcelas", "desconto", "imposto", "impostos", "lucro", "prejuizo", "quanto da", "quanto fica", "quanto e",
  "quanto sobra", "quanto rende", "projecao", "projete", "simule", "simulacao", "variacao", "crescimento", "saldo", "liquido", "bruto"];
const ANALYZE = ["analise", "analisar", "concilie", "conciliacao", "ranking", "ordene", "agrupe", "compare", "resuma", "maior", "menor", "duplicad", ...CALC];
/** Precisa de informação do mundo, não de conta: fica com a resposta em texto/pesquisa. */
const LIVE = ["hoje", "agora", "atual", "cotacao", "noticia", "noticias", "ultima", "ultimo"];

export type CodeRoute = { useCode: boolean; reason: "data" | "arithmetic" | "numbers" | "none" };
export function decideCodeRoute(message: string, hasData = false): CodeRoute {
  const t = norm(message);
  if (hasData && ANALYZE.some(w => t.includes(w))) return { useCode: true, reason: "data" };
  if (/\d\s*[-+*/x×÷^]\s*\d/.test(t) && /\d[\d.,]*\s*[-+*/x×÷^]\s*\d/.test(t) && !/\d{1,2}\/\d{1,2}(\/\d{2,4})?/.test(t)) return { useCode: true, reason: "arithmetic" };
  const numbers = t.match(/\d+(?:[.,]\d+)*/g)?.length ?? 0;
  if (numbers >= 2 && word(t, CALC) && !(word(t, LIVE) && numbers < 3)) return { useCode: true, reason: "numbers" };
  return { useCode: false, reason: "none" };
}

const typeOf = (v: unknown) => v === null ? "null" : Array.isArray(v) ? "array" : typeof v;
const clip = (v: unknown): unknown => typeof v === "string" && v.length > 60 ? `${v.slice(0, 60)}…` : v;
/** Só estrutura: chaves, tipos, total de linhas e 3 exemplos por tabela — os dados completos nunca vão para a IA. */
export function describeInput(input: unknown): string {
  const table = (rows: unknown[]) => {
    const first = rows.find(r => r && typeof r === "object" && !Array.isArray(r)) as Record<string, unknown> | undefined;
    return {
      rows: rows.length,
      columns: first ? Object.fromEntries(Object.entries(first).slice(0, 40).map(([k, v]) => [k, typeOf(v)])) : typeOf(rows[0]),
      sample: rows.slice(0, 3).map(r => r && typeof r === "object" && !Array.isArray(r)
        ? Object.fromEntries(Object.entries(r as Record<string, unknown>).slice(0, 40).map(([k, v]) => [k, clip(v)])) : clip(r)),
    };
  };
  let shape: unknown;
  if (Array.isArray(input)) shape = { input: table(input) };
  else if (input && typeof input === "object") shape = Object.fromEntries(Object.entries(input as Record<string, unknown>).slice(0, 20)
    .map(([k, v]) => [k, Array.isArray(v) ? table(v) : v && typeof v === "object" ? { keys: Object.keys(v).slice(0, 40) } : clip(v)]));
  else shape = { input: clip(input) ?? null };
  return JSON.stringify(shape).slice(0, 6000);
}

/** Saída que o script deve devolver; é o que a mensagem do Assistente poderá exibir. */
export const codeOutputSchema = z.object({
  metrics: z.array(z.object({
    label: z.string().min(1).max(80),
    value: z.number().finite(),
    format: z.enum(["money_cents", "number", "percent"]),
  }).strict()).min(1).max(12),
  table: z.object({
    columns: z.array(z.string().max(60)).min(1).max(12),
    rows: z.array(z.array(z.union([z.string().max(200), z.number().finite(), z.null()])).max(12)).max(200),
  }).strict().nullable(),
  notes: z.array(z.string().max(240)).max(6),
}).strict();
export type CodeOutput = z.infer<typeof codeOutputSchema>;

/** Tira cercas de código; "" quando a IA responde que não precisa de código. */
export function extractScript(raw: string): string {
  const text = raw.trim();
  if (text.replace(/[`.\s]/g, "").toUpperCase() === NO_CODE) return "";
  const fenced = text.match(/```(?:js|javascript|ts)?\s*\n([\s\S]*?)```/i);
  return (fenced?.[1] ?? text).trim();
}

/** Recusa antes de executar o que o ambiente isolado não aceita (assíncrono, módulos, tamanho). */
export function checkScript(code: string): boolean {
  if (!code.trim() || new TextEncoder().encode(code).length > SANDBOX_LIMITS.codeBytes) return false;
  if (!/\breturn\b/.test(code)) return false;
  return !/\b(await|async)\b|\b(import|require|fetch|eval)\s*\(|^\s*(import|export)\s/m.test(code);
}

export const CODE_SYSTEM = `Você escreve o CORPO de uma função JavaScript síncrona que responde à pergunta do usuário com contas exatas.
Assinatura: function (input, console) { /* seu código */ }. Responda SOMENTE com o código, sem explicação.
Regras:
- JavaScript puro e síncrono. Sem async/await, Promise, import, require, fetch, eval, Date.now, Math.random, DOM ou rede.
- Dinheiro sempre em centavos inteiros (Math.round(valor * 100)); nunca some reais com casas decimais. Percentuais com 2 casas.
- Use apenas números escritos pelo usuário ou presentes em input. Nunca invente valores, taxas ou datas.
- "ESTRUTURA DOS DADOS" mostra só colunas, tipos e 3 exemplos; os dados completos estão em input. Não copie os exemplos para o código.
- Termine com return de um objeto exatamente assim:
  { metrics: [{ label: string, value: number, format: "money_cents" | "number" | "percent" }], table: { columns: string[], rows: (string|number|null)[][] } | null, notes: string[] }
  metrics: 1 a 12 itens, value finito (money_cents = centavos inteiros). table: até 12 colunas e 200 linhas, ou null. notes: até 6 frases curtas com premissas usadas.
- Em table, dinheiro vai como número em reais (centavos / 100) e a coluna diz "(R$)"; nunca centavos na tabela.
- CSV preserva valores como texto: interprete separadores brasileiros (1.234,56) sem perder centavos; não transforme identificadores em valores. XLSX já preserva números. Não ignore linhas nem valores inválidos: declare limitações nas premissas. Se exibir só parte das linhas, indique que a tabela está limitada a 200; as métricas usam todas as linhas válidas.
- Sem NaN, Infinity, undefined ou funções na saída. Use console.log só para registrar passos curtos.
- Se a pergunta não exigir conta nem análise de dados, responda apenas ${NO_CODE}.`;

const HINT: Record<RepairReason, string> = {
  timeout: "O código passou de 3 segundos. Remova laços desnecessários e simplifique.",
  execution_error: "O código lançou erro ao executar. Confira campos ausentes, tipos e use só JavaScript síncrono nativo.",
  invalid_output: "A saída não seguiu o formato exigido. Devolva exatamente { metrics, table, notes } com números finitos.",
  invalid_script: "O texto não era um corpo de função válido (assíncrono, módulo ou sem return). Reescreva só o corpo síncrono.",
};
export type CodeRequest = { message: string; schema: string; previousCode?: string; previousError?: RepairReason };
export function buildCodePrompt(req: CodeRequest): string {
  return [
    `PERGUNTA:\n${req.message.slice(0, 4000)}`,
    `ESTRUTURA DOS DADOS (input):\n${req.schema.slice(0, 6000)}`,
    req.previousCode && req.previousError
      ? `TENTATIVA ANTERIOR FALHOU: ${HINT[req.previousError]}\nCÓDIGO ANTERIOR:\n${req.previousCode.slice(0, 12000)}\nCorrija e devolva o código completo.` : "",
  ].filter(Boolean).join("\n\n");
}
