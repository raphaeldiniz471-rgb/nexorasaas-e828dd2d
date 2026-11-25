import { ZodError } from "zod";
import { documentGeminiJson } from "./gemini.server";
import { compileWorkbook, type CompiledWorkbook } from "./spreadsheet";

const INSTRUCTION = `Planeje uma planilha editável para o pedido exato. Responda:
definition: o que é ESTA planilha, finalidade e público;
qualityCriteria: estrutura e critérios de qualidade específicos;
organization: melhor organização das entradas e cálculos.
Formato: {title,definition,qualityCriteria:[...],organization,columns:[{title,type:"text|number|currency|percent|date",total:"sum|none",calculation:null ou {operation:"sum|difference|product|ratio",inputs:[2 a 6 índices zero-based de colunas anteriores numéricas]}}],rows:[[literal exato dos dados enviados ou null]]}.
Somente tipos/nomes de colunas são criativos. Cada célula preenchida deve ser uma STRING com trecho literal dos dados do usuário. Não invente números, datas, categorias, pessoas ou resultados. Células calculadas sempre null: a Nexora compila e calcula a fórmula. Não gere fórmulas livres, links externos ou macros.
Se o usuário não forneceu dados, rows:[]; a Nexora cria linhas vazias. Cada linha deve ter exatamente tantas células quanto colunas. Total geral de uma coluna usa total:"sum" (não uma coluna calculada). Separe entradas e resultados, referências somente a colunas anteriores. Moeda com unidade no cabeçalho, datas completas. Escolha cálculos apenas pertinentes ao pedido.`;

function problems(error: unknown): string[] {
  if (error instanceof ZodError) return error.issues.slice(0, 12).map((issue) => `${issue.path.join(".")}: ${issue.message}`);
  return [error instanceof Error ? error.message : "Estrutura inválida."];
}

/** One correction per draft: invalid output is repaired from native validation, never accepted silently. */
async function compileWithRepair(instruction: string, payload: Record<string, unknown>, input: string): Promise<CompiledWorkbook> {
  const first = await documentGeminiJson(instruction, payload, 16000);
  try { return compileWorkbook(first, input); } catch (error) {
    const repaired = await documentGeminiJson(`${instruction}\nA resposta anterior foi recusada pela validação nativa. Corrija todos os problemas listados mantendo o formato.`, { ...payload, rejected: first, validationErrors: problems(error) }, 16000);
    return compileWorkbook(repaired, input);
  }
}

/** Plan → self-review → final, at most five calls to the same own-key provider; no external numeric authority. */
export async function generateSpreadsheet(request: string, userHistory: string[] = []): Promise<CompiledWorkbook> {
  const input = [userHistory.slice(-6).join("\n"), request].filter(Boolean).join("\n");
  const draft = await compileWithRepair(INSTRUCTION, { request, userData: input }, input);
  const review = await documentGeminiJson(`Audite esta planilha contra o pedido e os dados fornecidos. Verifique o tipo do documento, campos necessários, organização, dados literais e operações permitidas. Responda {issues:[correções objetivas],strengths:[critérios atendidos]}; não invente dados nem aprove por confiança.`, { request, userData: input, plan: draft.spec }, 8000);
  return compileWithRepair(`${INSTRUCTION}\nProduza a versão final, aplicando a revisão sem inventar informações.`, { request, userData: input, plan: draft.spec, review }, input);
}
