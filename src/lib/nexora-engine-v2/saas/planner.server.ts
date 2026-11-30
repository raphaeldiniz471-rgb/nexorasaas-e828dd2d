/** One existing planner call now returns semantic intent, never visual code. */
import { streamChatCompletion } from "@lovable.dev/ai-gateway";
import { zodSchema } from "ai";
import { semanticPlanSchema, normalizeSemanticPlan, type SemanticPlan } from "./semantic-contract";
import type { Requirements } from "../structure";

const SYSTEM = `Você é o arquiteto semântico de um SaaS. Leia o pedido INTEIRO e devolva JSON conforme o schema, com version="nexora.semantic.v1", intent="saas".
- Use primeiro as entidades e campos escritos pelo usuário, com os nomes dele.
- Complete com as entidades essenciais que o fluxo pedido exige (ex.: CRM com pipeline → Leads, Negócios, Atividades), no máximo 8.
- 3 a 10 campos por entidade; o primeiro é o título. Dinheiro = money, quantidades = number, etapas/situação = status com opções (ex.: Lead, Em negociação, Fechado).
- view de cada entidade: respeite a escolha explícita; "timeline" para data + narrativa, "master_detail" para fichas descritivas extensas, "kanban" para etapas, "cards" para catálogos e "table" para análise numérica. Não determine posições nem HTML.
- dashboard: 2 a 4 análises que o dono precisa ver (entity = label da entidade): by_status (barras por etapa), funnel (funil de conversão) ou sum_money (total em R$).
- Nunca crie campos id, user_id, created_at ou entidades de usuários/login (já existem). Nunca invente dados de exemplo, preços, métricas ou pessoas.
- screens: todas as telas necessárias, públicas e autenticadas, com id único snake_case e path único /slug. kind: presentation, dashboard, list, form, detail, settings ou auth. Liste propósito, entidade (label exato ou null), campos (labels exatos), blocos e ações.
- Toda entidade tem pelo menos uma tela. Telas list/form/detail e dashboard são authenticated; dados de cadastros nunca são públicos.
- blocks são heading/paragraph/list_item com texto puro. Conteúdo público só literal do PEDIDO ORIGINAL: source=user_prompt e evidence=trecho exato que contém o text. Sem conteúdo real, deixe blocks vazio; nunca use enriquecimento como prova factual. Texto operacional inferido só em tela autenticada com source=inferred, evidence=null.
- actions: navigate aponta target para id de outra tela; create/update/delete/submit/export só em telas com entidade, target=null. export é CSV dos registros; update abre edição, nunca significa concluir/pagar automaticamente. Não renomeie uma edição como ação de negócio que o núcleo não executa.
- composition: null quando não houver necessidade; nas telas operacionais descreva a intenção de composição com version="nexora.composition.v1", topology como nome contextual livre, density e zones. Zonas formam árvore com uma única raiz parent=null; pais são container; layout flow/grid/split, columns e span 1–12, span não excede columns do pai. content é container/records/metrics/facets/inspector. Não escolha uma tela pronta por nicho.
- composition.metrics: agregações de campos reais da entidade (count com field=null; sum/average/min/max só number/money/calc). denominator opcional via null permite razão entre agregações; não invente fórmula textual, meta, unidade nem multiplicador. facets usa apenas opções existentes de status; inspector lista campos reais da entidade da tela. Zonas metrics/facets/inspector exigem os respectivos dados na composição. Não prometa execução desses recursos: nesta etapa são especificação para o sintetizador.
- Não gere HTML, CSS, JavaScript, SQL, classes, estilos, credenciais, URLs externas ou registros. Só descreva composição estrutural; fonte e paleta continuam nativas.
- Respeite negações do dono; informações ausentes viram questions, não dados inventados. Não descreva uma regra de negócio como implementada.`;

export async function planSaasContractWithAi(prompt: string, originalPrompt = prompt): Promise<SemanticPlan | null> {
  try {
    const schema = await zodSchema(semanticPlanSchema).jsonSchema;
    const result = await streamChatCompletion({
      model: "google/gemini-3.8-flash",
      messages: [{ role: "system", content: `${SYSTEM}\nContrato JSON obrigatório: ${JSON.stringify(schema)}` }, { role: "user", content: JSON.stringify({ original_prompt: originalPrompt.slice(0, 8000), planning_context: prompt.slice(0, 8000) }) }],
      response_format: { type: "json_object" }, // saída JSON; a validação estrita nativa continua sendo obrigatória
    }, { maxRetries: 0, signal: AbortSignal.timeout(25_000) });
    let output = "";
    for await (const event of result) {
      for (const choice of event.choices ?? []) {
        if (choice.delta.refusal) return null;
        output += choice.delta.content ?? "";
      }
      if (output.length > 100_000) return null;
    }
    const validated = normalizeSemanticPlan(JSON.parse(output), originalPrompt);
    return validated.ok ? validated.plan : null;
  } catch (e) {
    console.warn("[saas-planner] IA indisponível", (e as Error).message);
    return null;
  }
}

/** Compatibility for existing non-job callers; no duplicate inference. */
export async function planSaasWithAi(prompt: string): Promise<Requirements | null> {
  return (await planSaasContractWithAi(prompt))?.requirements ?? null;
}
