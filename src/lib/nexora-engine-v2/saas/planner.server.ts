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
- Só use by_status/funnel se a entidade tiver campo status com options não vazio; sum_money exige campo money. Não repita entity+kind. Sem análise compatível, dashboard=[]. Média de horímetro pertence a composition.metrics, nunca a sum_money.
- Nunca crie campos id, user_id, created_at ou entidades de usuários/login (já existem). Nunca invente dados de exemplo, preços, métricas ou pessoas.
- screens: todas as telas necessárias, públicas e autenticadas, com id único snake_case e path único /slug. kind: presentation, dashboard, list, form, detail, settings ou auth. Liste propósito, entidade (label exato ou null), campos (labels exatos), blocos e ações.
- Toda entidade tem pelo menos uma tela. Telas list/form/detail e dashboard são authenticated; dados de cadastros nunca são públicos.
- blocks são heading/paragraph/list_item com texto puro. Conteúdo público só literal do PEDIDO ORIGINAL: source=user_prompt e evidence=trecho exato que contém o text. Sem conteúdo real, deixe blocks vazio; nunca use enriquecimento como prova factual. Texto operacional inferido só em tela autenticada com source=inferred, evidence=null.
- actions: navigate aponta target para id de outra tela; create/update/delete/submit/export só em telas com entidade, target=null. export é CSV dos registros; update abre edição, nunca significa concluir/pagar automaticamente. Não renomeie uma edição como ação de negócio que o núcleo não executa.
- Em auth o núcleo já fornece os formulários de entrada/cadastro: fields=[], entity=null, composition=null; actions=[] ou somente navigate. Nunca coloque submit/create/update/delete/export em auth, settings ou dashboard sem entidade.
- composition: null quando não houver necessidade; nas telas operacionais descreva a intenção de composição com version="nexora.composition.v1", topology como nome contextual livre, density e zones. Zonas formam árvore com uma única raiz parent=null; pais são container; layout flow/grid/split, columns e span 1–12, span não excede columns do pai. content é container/records/metrics/facets/inspector. Não escolha uma tela pronta por nicho.
- composition.metrics: agregações de campos reais da entidade (count com field=null; sum/average/min/max só number/money/calc). denominator opcional via null permite razão entre agregações; não invente fórmula textual, meta, unidade nem multiplicador. facets usa apenas opções existentes de status; inspector lista campos reais da entidade da tela. Zonas metrics/facets/inspector exigem os respectivos dados na composição. Não prometa execução desses recursos: nesta etapa são especificação para o sintetizador.
- Toda composição inclui metrics:[], facets:[] e inspector:null quando não usados. Referências entity/fields/facets/inspector usam os labels EXATOS declarados. Cada zona tem todas as chaves do schema; parent aponta ao id de um container ou null só na raiz. Não inclua campos auxiliares fora do schema.
- Confira cada composição antes de responder: a raiz deve ter content="container"; somente container pode ser pai. Se metrics=[], NÃO crie zona metrics; se facets=[], NÃO crie zona facets; se inspector=null, NÃO crie zona inspector. records/facets/inspector só em tela com entity não nulo. Não reutilize a composição da lista em telas auth/presentation/dashboard sem entidade; nelas prefira composition=null. Formulários podem ter composition=null. Concentre a composição operacional na lista de cada entidade, sem multiplicar telas redundantes.
- Use nomes de entidades/campos com até 40 caracteres e títulos do dashboard até 60. Campos status exigem options não vazio; demais campos usam options=null. Não use nomes reservados select/from/where/table/user/order/group. Fotos, vínculos e alertas automáticos não são tipos de campo suportados: registre em questions as capacidades pendentes, sem apresentar texto como upload, relação validada ou automação implementada.
- Não gere HTML, CSS, JavaScript, SQL, classes, estilos, credenciais, URLs externas ou registros. Só descreva composição estrutural; fonte e paleta continuam nativas.
- Respeite negações do dono; informações ausentes viram questions, não dados inventados. Não descreva uma regra de negócio como implementada.`;

export async function planSaasContractWithAi(prompt: string, originalPrompt = prompt): Promise<SemanticPlan | null> {
  try {
    // Inference requires explicit composition:null; saved pre-composition contracts remain optional.
    const inferenceSchema = semanticPlanSchema.extend({
      screens: semanticPlanSchema.shape.screens.element.required({ composition: true }).array().min(1).max(24),
    });
    const schema = await zodSchema(inferenceSchema).jsonSchema;
    const result = await streamChatCompletion({
      model: "openai/gpt-5.4-mini",
      messages: [{ role: "system", content: SYSTEM }, { role: "user", content: JSON.stringify({ original_prompt: originalPrompt.slice(0, 8000), planning_context: prompt.slice(0, 8000) }) }],
      response_format: { type: "json_schema", json_schema: { name: "nexora_saas_plan", schema: { ...schema }, strict: true } },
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
    if (!validated.ok) {
      // Only fixed validator categories/structural paths; never log prompt, labels or provider output.
      console.warn("[saas-planner] Contrato rejeitado", validated.issues.map((issue) => {
        const category = issue.split(":")[0] ?? "Validação";
        if (/^(?:screens|entities|dashboard|questions|version|intent)(?:\.[a-z_0-9]+)*$/.test(category)) return category;
        return /^(?:Apresentação proibida|Planos proibidos|Tela\/rota repetida|Entidade inexistente|Tela sem entidade|Dados de cadastro exigem acesso autenticado|Painel exige acesso autenticado|Campos repetidos|Campo inexistente|Árvore de composição inválida|Zona órfã\/cíclica|Zona excede colunas|Zona sem entidade|Zona sem indicadores|Zona sem filtros|Zona sem ficha|Indicadores repetidos|Filtros repetidos|Composição de dados exige autenticação|Indicador sem entidade|Operando inválido|Filtro sem opções reais|Ficha com campos repetidos|Ficha com campo inexistente|Conteúdo sem evidência literal|Conteúdo público não comprovado|Destino inexistente|Ação sem cadastro válido|Cadastro sem tela|Nenhum cadastro válido\.|O planejador SaaS não pode mudar a intenção do projeto\.|Campo explícito ausente\/alterado|Etapas explícitas alteradas|Composição explícita alterada|Indicador solicitado ausente|Entidades, campos ou métricas inválidos\.)$/.test(category)
          ? category : "Regra de cadastro inválida";
      }));
      return null;
    }
    return validated.plan;
  } catch (e) {
    console.warn("[saas-planner] IA indisponível", e instanceof SyntaxError ? "JSON inválido" : "Falha de comunicação ou execução");
    return null;
  }
}

/** Compatibility for existing non-job callers; no duplicate inference. */
export async function planSaasWithAi(prompt: string): Promise<Requirements | null> {
  return (await planSaasContractWithAi(prompt))?.requirements ?? null;
}
