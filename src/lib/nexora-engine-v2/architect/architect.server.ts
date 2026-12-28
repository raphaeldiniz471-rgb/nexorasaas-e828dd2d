/** Agente Arquiteto Nexora: 1 chamada de IA lê o prompt inteiro e devolve a Ficha Técnica. Falha → null. */
import { createOpenAI } from "@ai-sdk/openai";
import { streamText, Output } from "ai";
import { z } from "zod";
import { BLOCK_TYPES, BLOCKS, type BlockType } from "../blocks/catalog";
import { normalizeArchitectSpec, type ArchitectSpec } from "./spec";

const schema = z.object({
  appName: z.string(),
  nature: z.enum(["digital", "business"]),
  kind: z.enum(["notes", "tasks", "reading", "finance", "study", "routine", "booking", "delivery", "store", "media", "other"]),
  theme: z.object({ mode: z.enum(["dark", "light"]), colors: z.array(z.string()) }),
  heroScene: z.string(),
  tabs: z.array(z.object({ name: z.string(), purpose: z.string(), functions: z.array(z.string()), behavior: z.string(), design: z.string() })),
  fields: z.array(z.object({ label: z.string(), type: z.enum(["text", "long", "number", "money", "date", "select", "check"]), options: z.array(z.string()) })),
  categories: z.array(z.string()),
  vocab: z.object({ badge: z.string(), addLabel: z.string(), centerLabel: z.string(), centerIcon: z.string(), ritualTitle: z.string(), saveLabel: z.string(), cardAction: z.string(), tabIcons: z.array(z.string()) }),
  tools: z.array(z.object({ id: z.string(), label: z.string(), min: z.number(), inputs: z.array(z.string()).nullable(), op: z.enum(["sum", "mul", "div", "diff", "pct", "avg"]).nullable(), unit: z.string().nullable() })),
  intent: z.string(),
  answers: z.object({ pain: z.string(), best: z.string(), useful: z.string() }),
  screens: z.array(z.object({ tab: z.string(), goal: z.string(), blocks: z.array(z.object({ type: z.enum(BLOCK_TYPES as [BlockType, ...BlockType[]]), variant: z.string(), source: z.string(), meter: z.object({ label: z.string(), min: z.number(), max: z.number(), unit: z.string(), step: z.number() }).nullable(), goals: z.array(z.object({ label: z.string(), target: z.number(), unit: z.string() })).nullable() })) })),
  allow: z.object({ routine: z.boolean(), whatsapp: z.boolean(), route: z.boolean(), call: z.boolean(), prices: z.boolean() }),
});

export const ARCHITECT_SYSTEM = `Você é o Agente Arquiteto da Nexora. Leia o pedido INTEIRO e entregue só a ficha técnica.
FLUXO:
1. Objetivo: descubra o que o app É pela introdução (nome + finalidade). Palavras dentro de listas, notas, exemplos ou categorias (ex.: "comprar café", "rotina", "médico") NUNCA mudam o tipo.
2. nature: "business" só se houver negócio físico atendendo clientes (endereço, serviços com preço, profissionais). Ferramentas pessoais (notas, tarefas, leitura, finanças, estudos) = "digital".
3. kind: o tipo real do app.
4. theme: claro/escuro e cores em hex citadas ou coerentes com o pedido.
5. heroScene: descreva em inglês a foto de capa coerente com o app (app digital = cena conceitual/objeto do uso, nunca restaurante, loja ou fachada). Sem mãos, celulares ou texto.
6. tabs: use exatamente as abas que o usuário escreveu (na ordem). Para cada uma: purpose, functions (componentes: busca, lista de notas, filtro por categoria, check de tarefa, progresso de leitura, botão criar...), behavior (o que acontece ao tocar/salvar) e design (anatomia visual do card/seção).
7. allow: liberar rotina só se o usuário pedir rotina/hábitos/frequência como FUNÇÃO do app; whatsapp/call só com telefone escrito; route só com endereço físico; prices só com preços escritos.
8. fields: campos do formulário de cadastro que ESTE app precisa (ex.: finanças → Descrição/text, Valor/money, Data/date; treino → Exercício, Carga kg/number, Repetições/number; CRM → Nome, Telefone, Estágio/select com opções). O primeiro campo é o título. 2 a 7 campos.
9. categories: 2 a 6 categorias/grupos para organizar os registros (ex.: Entrada, Moradia, Comida...). Sem inventar dados pessoais.
10. vocab: o vocabulário PRÓPRIO deste produto (nunca "Adicionar/Salvar/Novo registro" genéricos). badge: selo curto da identidade (ex.: "Adega Privada"); addLabel: botão do topo com emoji (ex.: "🍾 + Rótulo", "🧹 + Tarefa"); centerLabel/centerIcon: ação principal do botão central elevado (ex.: "Desrolhar"/"🍾", "Lançar"/"💸"); ritualTitle: título da tela de cadastro; saveLabel: verbo de confirmar (ex.: "Guardar na adega"); cardAction: verbo do botão do card (ex.: "Degustar", "Feito!"); tabIcons: 1 emoji por aba, na ordem.
11. tools (Consciência de Produto): responda internamente 3 perguntas — qual a dor real de quem usa? o que os melhores apps deste nicho têm? que ferramenta torna o app útil no dia a dia? — e escolha 2 a 4 ferramentas: timer (contagem regressiva, min = minutos), pomodoro, checklist, counter (contador), scaler (multiplicador de porções), streak (sequência de dias), budget (limite em R$), quicknote. Se o prompt pedir função fora dessa lista (conversor, simulador, dosagem, placar…), use id "custom" com inputs (até 3 nomes de campos), op (sum|mul|div|diff|pct|avg) e unit — nunca descarte função pedida. label no vocabulário do produto (ex.: "Timer de forno"). Só adiciona, nunca substitui o pedido.
12. Planta (intent, answers, screens): intent = a intenção real do app em 1 frase; answers = suas respostas às 3 perguntas (pain, best, useful). screens = 1 por aba (tab = nome exato da aba), goal = objetivo curto da tela e blocks = 1 a 6 peças em ordem, escolhidas SÓ desta lista (tipo: formas): ${Object.entries(BLOCKS).map(([k, v]) => `${k}: ${v.join("/")}`).join("; ")}. hero só na primeira posição da primeira aba. composite = card mestre com meta principal no centro + até 3 sub-barras (macros: kcal + proteína/carbo/gordura; budget: limite do mês + categorias; stats: números do dia sem meta) — preencha goals SÓ com metas escritas no prompt (senão null). timeline rich = registros do dia com foto, horário e check (refeições, tarefas, doses). split = as 2 peças seguintes ficam lado a lado (ex.: split + timer/hydro/meter + streak). Escolha pela intenção: itens com foto → cards big ou carousel photo; dinheiro → chart ring/bars + ledger; séries/reps → workout + streak; tarefas → checklist + days strip; água/hidratação → hydro bottle; metas diárias numéricas (calorias, macros, km) → rings triple; perfil → profile; escala contínua real citada no prompt (dor 0–10, humor, pressão, velocidade, dose, foco, sono em horas) → meter com forma pela natureza da medida (velocidade/potência → arc; clínico bpm/pressão/glicose → pill; energia/recuperação → battery; calma/humor/sono/estresse → zen; contagens passos/kcal/vendas → bento; dor 0–10 → ruler; dose → dial; tendência → spark) e meter={label,min,max,unit,step} só com limites do prompt ou do senso comum da medida, nunca valor atual. source = de onde vem o conteúdo (ex.: "categorias", "recentes").
Nunca invente dados, preços, telefones ou pessoas. Não escreva HTML nem código.`;

export async function requestArchitectSpec(prompt: string): Promise<ArchitectSpec | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return null;
  try {
    const openai = createOpenAI({ baseURL: "https://ai.gateway.lovable.dev/v1", apiKey: key, headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" } });
    const result = streamText({
      model: openai.chat("google/gemini-3-flash-preview"), // ficha completa em ~5–7s (o modelo anterior levava ~40s e sempre estourava o teto)
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(12_000), // leitura nunca come o tempo das fotos
      system: ARCHITECT_SYSTEM,
      prompt: prompt.slice(0, 12000),
      output: Output.object({ schema }),

    });
    return normalizeArchitectSpec(await result.output, prompt);
  } catch (e) {
    console.warn("[architect] IA indisponível", (e as Error).message);
    return null;
  }
}
