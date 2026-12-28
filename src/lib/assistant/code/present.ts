/** Apresentação do cálculo por código (puro): formata só o que a execução devolveu; nenhum número novo nasce aqui. */
import { z } from "zod";
import { SANDBOX_LIMITS } from "../sandbox/contract";
import { CODE_MAX_ATTEMPTS, codeOutputSchema, type CodeOutput } from "./route";

/** O que a tela envia ao servidor e o que fica salvo junto da resposta. */
export const codeResultSchema = z.object({
  output: codeOutputSchema,
  code: z.string().min(1).max(SANDBOX_LIMITS.codeBytes),
  attempts: z.number().int().min(1).max(CODE_MAX_ATTEMPTS),
  executionTimeMs: z.number().finite().min(0).max(SANDBOX_LIMITS.timeoutMs + 1000),
  logs: z.array(z.string().max(SANDBOX_LIMITS.logLength)).max(SANDBOX_LIMITS.logCount),
}).strict();
export type CodeResult = z.infer<typeof codeResultSchema>;

const num = (v: number, digits = 2) => v.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: digits });
export function formatMetric(m: CodeOutput["metrics"][number]): string {
  if (m.format === "money_cents") return (Math.round(m.value) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  if (m.format === "percent") return `${m.value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
  return num(m.value);
}
export const formatCell = (v: string | number | null): string => v === null ? "—" : typeof v === "number" ? num(v) : v;

/** Texto salvo na conversa: dá contexto às próximas perguntas e serve de leitura quando o cartão não é exibido. */
export function codeSummary(output: CodeOutput): string {
  return [
    "**Resultado calculado**",
    ...output.metrics.map(m => `- ${m.label}: ${formatMetric(m)}`),
    ...(output.table ? [`\nTabela com ${output.table.rows.length} linha(s): ${output.table.columns.join(", ")}.`] : []),
    ...(output.notes.length ? ["\nPremissas:", ...output.notes.map(n => `- ${n}`)] : []),
  ].join("\n");
}
