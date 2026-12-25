/** One existing planner call now returns semantic intent, never visual code. */
import { streamChatCompletion } from "@lovable.dev/ai-gateway";
import { zodSchema } from "ai";
import { z } from "zod";
import { semanticPlanSchema, normalizeSemanticPlan, repairSemanticDraft, type SemanticPlan } from "./semantic-contract";
import type { Requirements } from "../structure";
import { sourceClauses } from "./business-contract";
import { declaredScreens } from "./prompt-rules";
import { MAX_ORIGINAL_PROMPT, MAX_PLANNING_CONTEXT, structurePrompt } from "./prompt-layers";

const SYSTEM = `Você é o arquiteto semântico de um SaaS. Leia o pedido INTEIRO e devolva JSON conforme o schema, com version="nexora.semantic.v1", intent="saas".
- Use primeiro as entidades e campos escritos pelo usuário, com os nomes dele.
- structural_prompt separa os cadastros das instruções de teste. Cadastrar/Executar/Verificar/Diretrizes não são entidades; quantidades de exemplos nunca viram campos. O original_prompt continua sendo a autoridade e a evidência de TODOS os requisitos. Trechos de teste ficam em business.requirements como unsupported, com explicação de que não foram executados; nunca afirme aprovação ou crie dados de teste.
- Complete com as entidades essenciais que o fluxo pedido exige (ex.: CRM com pipeline → Leads, Negócios, Atividades), no máximo 16.
- 3 a 10 campos por entidade; o primeiro é o título. Dinheiro = money, quantidades = number, etapas/situação = status com opções (ex.: Lead, Em negociação, Fechado).
- view de cada entidade: respeite a escolha explícita; "timeline" para data + narrativa, "master_detail" para fichas descritivas extensas, "kanban" para etapas, "cards" para catálogos, "calendar" para compromissos com data/hora marcados (agenda), "pos" só para a venda rápida de balcão pedida como PDV e "table" para análise numérica. Não determine posições nem HTML.
- dashboard: somente análises solicitadas ou essenciais (entity = label da entidade): by_status (barras por etapa), funnel (funil de conversão) ou sum_money (total em R$). Não force 2 a 4 análises; [] é válido.
- Só use by_status/funnel se a entidade tiver campo status com options não vazio; sum_money exige campo money. Não repita entity+kind. Sem análise compatível, dashboard=[]. Média de horímetro pertence a composition.metrics, nunca a sum_money.
- Nunca crie campos id, user_id, created_at ou entidades de usuários/login (já existem). Nunca invente dados de exemplo, preços, métricas ou pessoas.
- screens — SOBERANIA DO PROMPT: se declared_screens não estiver vazio, cada nome vira uma screen com label EXATAMENTE igual (mesmas palavras e acentos), sem renomear, fundir ou omitir; o menu é o do dono. Associe a cada tela declarada a entidade que ela opera (ou null para painel/apresentação). Só crie tela extra para entidade que não cabe em nenhuma tela declarada (todo cadastro precisa de uma tela) e as telas de sistema (auth; planos se houver preços; dashboard se pedido). Sem telas declaradas, crie uma tela operacional por entidade, inclusive auxiliares como clientes e itens de checklist, mais auth e, se apropriado, presentation e dashboard.
- kind é o comportamento nativo, NÃO o visual: list = tela operacional de uma entidade em QUALQUER formato (estúdio, fila, galeria, quadro, cockpit, catálogo); o formato nasce das zonas da composition. NÃO multiplique telas form/detail não pedidas: o núcleo deriva os formulários. id único snake_case e path único /slug derivado do label. kind: presentation, dashboard, list, form, detail, settings ou auth. Liste propósito, entidade (label exato ou null), campos (labels exatos), blocos e ações.
- Toda entidade tem pelo menos uma tela. Telas list/form/detail e dashboard são authenticated; dados de cadastros nunca são públicos.
- blocks são heading/paragraph/list_item com texto puro. Conteúdo público só literal do PEDIDO ORIGINAL: source=user_prompt e evidence=trecho exato que contém o text. Sem conteúdo real, deixe blocks vazio; nunca use enriquecimento como prova factual. Texto operacional inferido só em tela autenticada com source=inferred, evidence=null.
- actions: navigate aponta target para id de outra tela; create/update/delete/submit/export só em telas com entidade, target=null. export é CSV dos registros; execute é o disparo de geração/processamento por um provedor externo que o dono conectará (até lá o núcleo mostra aviso de conexão; nunca afirme que gera); download e copy entregam o resultado do registro; update abre edição, nunca significa concluir/pagar automaticamente. Não renomeie uma edição como ação de negócio que o núcleo não executa.
- Em auth o núcleo já fornece os formulários de entrada/cadastro: fields=[], entity=null, composition=null; actions=[] ou somente navigate. Nunca coloque submit/create/update/delete/export/execute/download/copy em auth, settings ou dashboard sem entidade.
- composition: obrigatória em TODA tela list/form/detail/dashboard e qualquer tela com entidade. Só presentation/auth/settings sem entidade podem usar null. Descreva intenção contextual própria com version="nexora.composition.v1", topology livre, density e zones. Uma raiz container parent=null; pais são container; layout flow/grid/split, columns e span 1–12, span não excede columns do pai. content é container/records/metrics/facets/inspector/controls/stage/queue/gallery: records = registros da entidade; controls = painel de parâmetros (formulário em linha da entidade); stage = palco do registro selecionado (prévia/resultado); queue = registros agrupados pelo campo status (exige status com options); gallery = vitrine dos registros produzidos. Produtos de criação/geração combinam controls + stage + gallery/queue; operação combina records/metrics/facets/inspector. Cada tela com entidade inclui ao menos uma zona records, controls, queue ou gallery. Não escolha tela pronta por nicho.
- composition.metrics: agregações de campos reais da entidade (count com field=null; sum/average/min/max só number/money/calc). denominator opcional via null permite razão entre agregações; não invente fórmula textual, meta, unidade nem multiplicador. facets usa apenas opções existentes de status; inspector lista campos reais da entidade da tela. Zonas metrics/facets/inspector exigem os respectivos dados na composição. Não prometa execução desses recursos: nesta etapa são especificação para o sintetizador.
- Toda composição inclui metrics:[], facets:[] e inspector:null quando não usados. Referências entity/fields/facets/inspector usam os labels EXATOS declarados. Cada zona tem todas as chaves do schema; parent aponta ao id de um container ou null só na raiz. Não inclua campos auxiliares fora do schema.
- Exemplo mínimo de zones (só estrutura, não nomes do produto): [{"id":"root","parent":null,"layout":"flow","columns":1,"span":1,"content":"container"},{"id":"dados","parent":"root","layout":"flow","columns":1,"span":1,"content":"records"}]. NUNCA use records/controls/stage/queue/gallery como raiz. Existe EXATAMENTE UM parent=null e ele é container; toda zona com filhos também é container.
- Confira cada composição: raiz container; se metrics=[], não crie zona metrics; se facets=[], não crie zona facets; se inspector=null, não crie zona inspector. Dados não vazios exigem a zona correspondente. records/facets/inspector/controls/stage/queue/gallery só com entity. Dashboard sem entidade pode compor metrics de entidades reais. Não multiplique telas redundantes.
- Use nomes de entidades/campos/opções com até 40 caracteres e títulos do dashboard até 60. Primeiro campo obrigatório. Status exige options não vazio; demais options=null. Não use nomes reservados select/from/where/table/user/order/group.
- business obrigatório version="nexora.business.v1": requirements cobre TODOS os source_clauses do pedido original, com evidence literal (copie a cláusula inteira; vários requisitos podem compartilhar evidência), ids únicos, screens/fields/capabilities com referências reais. status=specified significa especificado, NUNCA executado. needs_input exige question concreta; unsupported exige explicação em question. specified usa question=null e ao menos uma referência. Design/marca/negações podem referenciar a tela afetada. Não omita requisitos difíceis.
- Percorra source_clauses em ordem antes de encerrar. Pode agrupar cláusulas consecutivas relacionadas em UM requisito, copiando o trecho CONTÍGUO EXATO de original_prompt (até 1200 caracteres, no máximo 48 requisitos); nunca resuma evidence nem concatene frases separadas. Só marque specified se TODAS as cláusulas do grupo tiverem especificação real; se não conseguir especificar uma, preserve-a separadamente como unsupported com explicação honesta. Cobertura textual NÃO significa função implementada nem teste aprovado.
- business.relations declara ligações many_to_one com from={entity,field} real e to=LABEL EXATO de entidade existente, onDelete=restrict. Declare também o campo from.field em entities[].fields com type=text, required=true e options=null. Só a declaração relacional representa o vínculo; não afirme que já há FK. Não invente entidades de autenticação.
- business.checklists: entidade de itens DEVE ter ao menos três campos: nome text, referência ao pai text e resultado status com EXATAMENTE DUAS opções (não conferido e conferido). Declare relação desse campo de pai ao cadastro de vistorias, e use o ID EXATO dessa relação em parentRelation. entity é o LABEL EXATO da entidade de itens, itemField/checkedField são os LABELS EXATOS dos campos dela e checkedValue é opção existente de resultado. Crie também tela para essa entidade. Não invente itens da inspeção; o dono poderá cadastrá-los.
- business.attachments especifica entidade, label e media=image|document. Foto não vira campo text nem pergunta só por faltar upload instalado; especifique a intenção. IDs das capacidades devem aparecer nos requirements.capabilities.
- business.rules: alertas com entity, when=record_change|scheduled, left=campo real, operator=gte|gt|lte|lt|eq|neq, right={field,literal,evidence}, effect=alert e message. Exatamente um de field/literal não nulo; comparação numérica exige campos numéricos. Literal exige trecho do usuário contendo o valor; sem limiar conhecido, modele campo configurável de limiar ou use needs_input, jamais invente número/prazo. Só igualdade/desigualdade para texto/status. Não gere código ou fórmulas livres.
- Campos de outras entidades NÃO são uploads nem relações sem business. Capacidades são especificações para próximos blocos; nunca prometa que já executam. Pergunte apenas decisões de negócio realmente ausentes, nunca limitações internas da implementação. Arrays não usados ficam vazios.
- Auditoria final obrigatória: requirements.screens contém IDs de screens, NÃO labels; requirements.capabilities contém IDs de relations/checklists/attachments/rules, NÃO entidades/telas. Cada capacidade deve ser citada em algum requisito. Cada entidade tem tela. Cada campo começa com required=true somente se for o primeiro ou obrigatório; o PRIMEIRO sempre true. Se incluir inspector/facets/metrics na composição, inclua suas zonas também. NUNCA crie campo para fotos/anexos: use só business.attachments. Nunca use view=timeline sem campo date/datetime nem kanban sem status com opções. Não adicione funil a contratos se não houver fluxo pedido.
- Exemplo de referência, NÃO conteúdo para copiar: se relations=[{id:"vinculo_a",...}] e attachments=[{id:"foto_a",...}], o requisito desses recursos usa capabilities:["vinculo_a","foto_a"]. Não use "relations", "attachments" ou os nomes de entidades nesse array. Se não houver capacidade especializada, capabilities=[] e aponte screens/fields reais. Se uma tela não tem entidade, suas ações são SOMENTE navigate (ou []). Todos create/update/delete/submit/export devem ter target=null; para abrir outra tela, use navigate.
- Exemplo ESTRUTURAL de checklist: pai="Inspeções"; entidade FILHA="Itens de inspeção" com campos Item:text obrigatório, Inspeção:text obrigatório, Conferido:status obrigatório options=["Pendente","Sim"]. relation id=item_inspecao from={entity:"Itens de inspeção",field:"Inspeção"} to="Inspeções"; checklist={id:"itens",entity:"Itens de inspeção",parentRelation:"item_inspecao",itemField:"Item",checkedField:"Conferido",checkedValue:"Sim"}. Adapte os nomes ao negócio. Checklist nunca é campo text/longtext do pai. Foto nunca é campo text/longtext; só attachments. A entidade filha também tem tela list e composição. Todos os arrays metrics/facets vazios implicam ausência das respectivas zonas; não crie zonas decorativas sem dados.
- Alertas NÃO são cadastro extra de alertas: somente business.rules. Fotos NÃO exigem cadastro extra de fotos: attachments aponta à entidade dona da foto (por exemplo Vistorias). Não invente tabelas auxiliares redundantes. Use blocos públicos vazios se não puder copiar literalmente, respeitando maiúsculas/minúsculas e pontuação. Conteúdo da apresentação será derivado do pedido pelo núcleo existente.
- Painel: se o pedido cita painel/dashboard/indicadores gerais ou dashboard não é vazio, screens DEVE conter exatamente UMA tela kind=dashboard, entity=null, authenticated, com composição de metrics de entidades reais; requirements só citam IDs de telas que existem em screens.
- Checklist: parentRelation é SEMPRE uma relação própria com from.entity = entidade de itens e to = cadastro pai; nunca reutilize a relação do pai com outro cadastro.
- needs_input e questions só para informação que o pedido NÃO traz; nunca peça confirmação de valor, limite ou regra que o dono já escreveu.
- Se previous_rejection vier preenchido, a resposta anterior foi recusada por essas categorias: corrija cada uma sem remover requisitos.
- numerator/denominator sempre trazem where: null para todos os registros, ou {field: campo status, value: opção existente} para contar/somar só os registros nessa situação. Indicador cujo título cita uma situação ("assinantes ativos", "manutenções abertas") EXIGE where com essa opção.
- Cores, tema e identidade visual são aplicados pelo núcleo: requisito specified apontando para a tela presentation (ou auth); nunca needs_input, unsupported nem pergunta.
- Ordem das zonas = ordem de leitura na tela: metrics primeiro, depois facets, depois records; inspector ao lado ou depois de records.
- Labels de entidades e campos com inicial maiúscula como em um formulário (Nome, Valor mensal, CPF), mantendo as palavras do dono.
- Na presentation, o bloco paragraph é a proposta/objetivo do produto copiado do pedido sem o rótulo (de "Objetivo: controlar X" use "controlar X"); nunca use a linha de público-alvo como paragraph.
- Não gere HTML, CSS, JavaScript, SQL, classes, estilos, credenciais, URLs externas ou registros. Só descreva composição estrutural; fonte e paleta continuam nativas.
- Respeite negações do dono; informações ausentes viram questions, não dados inventados. Não descreva uma regra de negócio como implementada.`;

/** Strict structured output needs every key listed; optional-but-nullable keys are sent as null. */
function requireAll<T>(node: T): T {
  if (Array.isArray(node)) { node.forEach(requireAll); return node; }
  if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    if (o["properties"] && typeof o["properties"] === "object") o["required"] = Object.keys(o["properties"] as object);
    Object.values(o).forEach(requireAll);
  }
  return node;
}

export async function planSaasContractWithAi(prompt: string, originalPrompt = prompt, previousRejection: string[] = [], report?: { issues: string[]; detail?: string[] }): Promise<SemanticPlan | null> {
  try {
    if (originalPrompt.length > MAX_ORIGINAL_PROMPT || prompt.length > MAX_PLANNING_CONTEXT) {
      if (report) report.issues = ["Pedido excede a capacidade de leitura da IA; usar leitura nativa sem cortar o texto."];
      return null;
    }
    // Inference requires explicit composition:null; saved pre-composition contracts remain optional.
    // Emit declarations before references: forward IDs drifted in real model responses.
    const inferenceSchema = z.object({
      version: semanticPlanSchema.shape.version,
      intent: semanticPlanSchema.shape.intent,
      entities: semanticPlanSchema.shape.entities,
      dashboard: semanticPlanSchema.shape.dashboard,
      screens: semanticPlanSchema.shape.screens.element.required({ composition: true }).array().min(1).max(24),
      business: semanticPlanSchema.shape.business.unwrap().omit({ effects: true, guards: true }), // effects are read natively, never inferred
      questions: semanticPlanSchema.shape.questions,
    }).strict();
    const schema = requireAll(await zodSchema(inferenceSchema).jsonSchema);
    const result = await streamChatCompletion({
      model: "google/gemini-3.1-flash-lite",
      // Gemini's provider rejected this deeply nested constrained schema (HTTP 400).
      // JSON transport + the identical strict native schema keeps acceptance authority local.
      messages: [{ role: "system", content: `${SYSTEM}\nContrato JSON obrigatório (validado estritamente pelo núcleo): ${JSON.stringify(schema)}` }, { role: "user", content: JSON.stringify({ original_prompt: originalPrompt, structural_prompt: structurePrompt(originalPrompt), source_clauses: sourceClauses(originalPrompt), declared_screens: declaredScreens(structurePrompt(originalPrompt)), planning_context: prompt, previous_rejection: previousRejection.slice(0, 12) }) }],
      response_format: { type: "json_object" },
    }, { maxRetries: 0 });
    let output = "";
    let refused = false, oversized = false;
    for await (const event of result) {
      for (const choice of event.choices ?? []) {
        if (choice.delta.refusal) refused = true;
        if (!oversized) output += choice.delta.content ?? "";
      }
      if (output.length > 100_000) { oversized = true; output = ""; }
    }
    if (refused || oversized) return null;
    const raw = JSON.parse(output);
    const inference = inferenceSchema.safeParse(raw);
    const repaired = inference.success ? repairSemanticDraft(inference.data, originalPrompt) : null;
    const validated = repaired ? normalizeSemanticPlan(repaired.raw, originalPrompt) : { ok: false as const, issues: inference.success ? ["Contrato inválido"] : inference.error.issues.map((i) => i.path.join(".")).slice(0, 12) };
    if (!validated.ok) {
      // Only fixed validator categories/structural paths; never log prompt, labels or provider output.
      const categories = validated.issues.map((issue) => {
        const category = issue.split(":")[0] ?? "Validação";
        if (/^(?:screens|entities|dashboard|questions|version|intent)(?:\.[a-z_0-9]+)*$/.test(category)) return category;
        return /^(?:Apresentação proibida|Planos proibidos|Tela\/rota repetida|Entidade inexistente|Tela sem entidade|Dados de cadastro exigem acesso autenticado|Painel exige acesso autenticado|Campos repetidos|Campo inexistente|Árvore de composição inválida|Zona órfã\/cíclica|Zona excede colunas|Zona sem entidade|Zona sem indicadores|Zona sem filtros|Zona sem ficha|Indicadores repetidos|Filtros repetidos|Composição de dados exige autenticação|Indicador sem entidade|Operando inválido|Filtro sem opções reais|Ficha com campos repetidos|Ficha com campo inexistente|Conteúdo sem evidência literal|Conteúdo público não comprovado|Destino inexistente|Ação sem cadastro válido|Cadastro sem tela|Nenhum cadastro válido\.|O planejador SaaS não pode mudar a intenção do projeto\.|Campo explícito ausente\/alterado|Etapas explícitas alteradas|Composição explícita alterada|Indicador solicitado ausente|Entidades, campos ou métricas inválidos\.|Composição operacional ausente|Raiz não é container|Composição sem registros|Dados sem zona|Tela declarada ausente|Fila sem etapas|Normalização alteraria o contrato|Capacidade repetida|Requisito repetido|Capacidade sem requisito|Requisito sem evidência literal|Requisito sem especificação|Pendência sem pergunta|Referência de requisito inválida|Trecho do pedido sem cobertura|Relação inválida|Vínculo de campo repetido|Checklist inválido|Anexo sem entidade|Regra inválida|Operandos de regra incompatíveis|Comparação inválida|Limiar sem evidência literal|Limiar incompatível|Etapa de regra inexistente)$/.test(category)
          ? category : "Regra de cadastro inválida";
      });
      console.warn("[saas-planner] Contrato rejeitado", categories);
      if (report) { report.issues = [...new Set(categories)]; report.detail = validated.issues; } // detail stays in server memory, never logged
      return null;
    }
    return { ...validated.plan, ...(repaired?.repairs.length ? { planningRepairs: repaired.repairs } : {}) };
  } catch (e) {
    console.warn("[saas-planner] IA indisponível", e instanceof SyntaxError ? "JSON inválido" : "Falha de comunicação ou execução");
    return null;
  }
}

/** Compatibility for existing non-job callers; no duplicate inference. */
export async function planSaasWithAi(prompt: string): Promise<Requirements | null> {
  return (await planSaasContractWithAi(prompt))?.requirements ?? null;
}
