import { documentGeminiJson } from "./gemini.server";
import { compileWorkbook, type CompiledWorkbook } from "./spreadsheet";

const INSTRUCTION = `Planeje uma planilha editável para o pedido exato. Responda:
definition: o que é ESTA planilha, finalidade e público;
qualityCriteria: estrutura e critérios de qualidade específicos;
organization: melhor organização das entradas e cálculos.
Formato: {title,definition,qualityCriteria:[...],organization,columns:[{title,type:"text|number|currency|percent|date",total:"sum|none",calculation:null ou {operation:"sum|difference|product|ratio",inputs:[índices zero-based de colunas anteriores numéricas]}}],rows:[[literal exato dos dados enviados ou null]]}.
Somente tipos/nomes de colunas são criativos. Cada célula preenchida deve ser um trecho literal dos dados do usuário. Não invente números, datas, categorias, pessoas ou resultados. Células calculadas sempre null: a Nexora compila e calcula a fórmula. Não gere fórmulas livres, links externos ou macros.
Se o usuário não forneceu dados, rows:[]; a Nexora cria linhas vazias. Cada linha deve ter exatamente tantas células quanto colunas. Separe entradas e resultados, referências somente a colunas anteriores. Moeda com unidade no cabeçalho, datas completas. Escolha cálculos apenas pertinentes ao pedido.`;

/** Three bounded turns, always the same own-key provider; no external numeric authority. */
export async function generateSpreadsheet(request: string, userHistory: string[] = []): Promise<CompiledWorkbook> {
  const input = [userHistory.slice(-6).join("\n"), request].filter(Boolean).join("\n");
  const plan = await documentGeminiJson(INSTRUCTION, { request, userData: input }, 6000);
  const draft = compileWorkbook(plan, input);
  const review = await documentGeminiJson(`Audite esta planilha contra o pedido e os dados fornecidos. Verifique o tipo do documento, campos necessários, organização, dados literais e operações permitidas. Responda {issues:[correções objetivas],strengths:[critérios atendidos]}; não invente dados nem aprove por confiança.`, { request, userData: input, plan: draft.spec }, 2000);
  const final = await documentGeminiJson(`${INSTRUCTION}\nProduza a versão final, aplicando a revisão sem inventar informações.`, { request, userData: input, plan: draft.spec, review }, 6000);
  return compileWorkbook(final, input);
}