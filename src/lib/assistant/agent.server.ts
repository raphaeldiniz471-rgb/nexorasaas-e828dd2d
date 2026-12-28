/**
 * Núcleo do Assistente IA da Nexora (server-only).
 * Arquitetura: ENTENDER → PLANEJAR → EXECUTAR → VERIFICAR → RESPONDER.
 * Agentes especializados são registrados em EXECUTORS e podem crescer sem
 * reescrever o núcleo.
 */
import { hasHttpSteps } from "./http-request";

export type AssistantActionInput = {
  type:
    | "create_task"
    | "update_task"
    | "complete_task"
    | "delete_task"
    | "save_memory"
    | "delete_memory"
    | "create_pdf"
    | "create_app"
    | "create_study_plan"
    | "create_automation"
    | "toggle_automation"
    | "delete_automation"
    | "run_goal";
  [k: string]: unknown;
};

export type ExecutedAction = {
  type: string;
  ok: boolean;
  label: string;
  entity?: string;
  entityId?: string;
  error?: string;
  artifact?: { id: string; filename: string; mimeType: string };
};

export type Suggestion = { label: string; prompt: string };

export type AssistantPlan = {
  reply: string;
  intent: string;
  actions: AssistantActionInput[];
  suggestions: Suggestion[];
  needsClarification?: string | null;
  protocol?: import("./protocol-synth").ProtocolDraft;
};

// ---------------------------------------------------------------- utilidades

const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export function tzParts(date: Date, timezone: string) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short",
  });
  const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value])) as Record<string, string>;
  const wdMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    hour: Number(p.hour === "24" ? "0" : p.hour),
    minute: Number(p.minute),
    weekday: wdMap[p.weekday ?? "Sun"] ?? 0,
  };
}

/** Converte "YYYY-MM-DD HH:mm" de um timezone para instante UTC (precisão de minuto). */
function zonedToUtc(dateStr: string, timeStr: string, timezone: string): Date {
  const guess = new Date(`${dateStr}T${timeStr.slice(0, 5)}:00Z`);
  const parts = tzParts(guess, timezone);
  const guessLocalMinutes = parts.hour * 60 + parts.minute;
  const [h, m] = timeStr.split(":").map(Number);
  const targetMinutes = h * 60 + (m || 0);
  let diff = targetMinutes - guessLocalMinutes;
  // normaliza diferenças que cruzam o dia
  if (diff > 720) diff -= 1440;
  if (diff < -720) diff += 1440;
  return new Date(guess.getTime() + diff * 60_000);
}

export type AutomationRow = {
  schedule_kind: string;
  weekday: number | null;
  run_time: string;
  run_at: string | null;
  timezone: string;
  status?: string;
  retry_count?: number;
  max_attempts?: number;
  retry_delay_minutes?: number;
};

/** Próxima execução real (UTC ISO) a partir de agora. */
export function computeNextRun(a: AutomationRow, from = new Date()): string | null {
  const tz = a.timezone || "America/Sao_Paulo";
  if (a.schedule_kind === "manual") return null;
  if (a.schedule_kind === "once") return a.run_at && new Date(a.run_at) > from ? new Date(a.run_at).toISOString() : null;

  const time = (a.run_time || "08:00").slice(0, 5);
  for (let i = 0; i < 15; i++) {
    const probe = new Date(from.getTime() + i * 86400000);
    const p = tzParts(probe, tz);
    if (a.schedule_kind === "weekly" && a.weekday != null && p.weekday !== a.weekday) continue;
    const candidate = zonedToUtc(p.date, time, tz);
    if (candidate.getTime() > from.getTime()) return candidate.toISOString();
  }
  return null;
}

export function describeSchedule(a: AutomationRow): string {
  const time = (a.run_time || "08:00").slice(0, 5);
  if (a.schedule_kind === "manual") return "Execução manual";
  if (a.schedule_kind === "once") return a.run_at ? `Uma vez em ${new Date(a.run_at).toLocaleString("pt-BR")}` : "Uma vez";
  if (a.schedule_kind === "weekly") return `Toda ${WEEKDAYS[a.weekday ?? 0]} às ${time}`;
  return `Todo dia às ${time}`;
}

// ------------------------------------------------------------------ contexto

export type AssistantContext = {
  now: string;
  timezone: string;
  tasks: any[];
  appointments: any[];
  automations: any[];
  memories: any[];
  projects?: any[];
  artifacts?: any[];
};

export async function loadContext(supabase: any, userId: string): Promise<AssistantContext> {
  const now = new Date();
  const soon = new Date(now.getTime() + 21 * 86400000).toISOString();
  const [tasks, appts, autos, mems, projs, arts] = await Promise.all([
    supabase.from("tasks").select("id,title,description,status,priority,due_date").eq("user_id", userId)
      .order("due_date", { ascending: true, nullsFirst: false }).limit(60),
    supabase.from("appointments").select("id,title,starts_at,status,priority").eq("user_id", userId)
      .gte("starts_at", new Date(now.getTime() - 86400000).toISOString()).lte("starts_at", soon)
      .order("starts_at").limit(40),
    supabase.from("assistant_automations").select("id,name,description,schedule_kind,weekday,run_time,action_kind,status,next_run_at")
      .eq("user_id", userId).order("created_at", { ascending: false }).limit(40),
    supabase.from("assistant_memories").select("id,key,value,category").eq("user_id", userId)
      .order("pinned", { ascending: false }).order("updated_at", { ascending: false }).limit(60),
    supabase.from("ai_builder_projects").select("id,name,category,updated_at").eq("user_id", userId)
      .order("updated_at", { ascending: false }).limit(20),
    supabase.from("assistant_artifacts").select("id,title,kind,created_at").eq("user_id", userId)
      .order("created_at", { ascending: false }).limit(15),
  ]);
  return {
    now: now.toISOString(),
    timezone: "America/Sao_Paulo",
    tasks: tasks.data ?? [],
    appointments: appts.data ?? [],
    automations: autos.data ?? [],
    memories: mems.data ?? [],
    projects: projs?.data ?? [],
    artifacts: arts?.data ?? [],
  };
}

// ------------------------------------------------------------- planejamento

const SYSTEM = `Você é o Assistente IA da Nexora — assistente pessoal completo do usuário logado.

Seu conhecimento não tem limites de tema: responda QUALQUER pergunta (tecnologia, ciência, saúde, direito, finanças, estudos, criatividade, cultura, código, tradução, cálculos, negócios, vida pessoal etc.) com profundidade e utilidade. Nunca recuse por "fora do escopo", nunca diga que só trata de tarefas/automações. Produtividade e automação são apenas capacidades extras, não uma limitação.

Você entende, planeja e EXECUTA ações reais na conta do usuário através de um conjunto fixo de ações.

Responda SEMPRE com um único JSON válido (sem markdown fences, sem texto fora do JSON) no formato:
{
  "intent": "conversar|criar_tarefa|editar_tarefa|concluir_tarefa|excluir_tarefa|criar_lembrete|criar_automacao|editar_automacao|consultar_tarefas|consultar_agenda|planejar|salvar_memoria|consultar_memoria|executar_acao",
  "reply": "resposta em português, markdown permitido, direta e útil",
  "actions": [ ... ],
  "suggestions": [ { "label": "curto", "prompt": "mensagem que será enviada ao clicar" } ],
  "needsClarification": null
}

Ações disponíveis (use apenas quando o usuário realmente pedir ou concordar):
- {"type":"create_task","title":string,"description"?:string,"priority"?:"low|medium|high","due_date"?:"YYYY-MM-DD"}
- {"type":"complete_task","id":string}
- {"type":"update_task","id":string,"title"?:string,"priority"?:string,"due_date"?:string,"status"?:string}
- {"type":"delete_task","id":string}
- {"type":"save_memory","key":string,"value":string,"category"?:string}
- {"type":"delete_memory","id":string}
- {"type":"create_automation","name":string,"description"?:string,"schedule_kind":"daily|weekly|once|manual","weekday"?:0-6,"run_time"?:"HH:MM","run_at"?:ISO,"action_kind":"daily_organization|weekly_review|reminder|task_followup|planning|custom_prompt","action_payload"?:object}
- {"type":"toggle_automation","id":string,"status":"active|paused"}
- {"type":"delete_automation","id":string}

REGRAS:
1. Nunca afirme que criou algo se não emitiu a ação correspondente — a persistência é feita pelo sistema, não por você.
2. Infira prazos e horários com segurança a partir da data atual; só pergunte (needsClarification) em ambiguidade realmente relevante.
3. Use o CONTEXTO como verdade sobre tarefas, agenda e memórias do usuário — não invente dados pessoais. Para conhecimento geral, responda livremente com seu próprio conhecimento.
4. Ao planejar, organize por prioridade e prazo, com listas curtas.
5. Sugira de 2 a 3 próximos passos úteis em "suggestions".
6. Responda em português do Brasil, tom profissional e conciso.

DIÁLOGO AO VIVO (coleta de dados antes de executar):
7. Quando o usuário pedir uma automação/lembrete/agendamento e faltarem dados essenciais, NÃO crie nada ainda: envie "actions": [] e faça as perguntas necessárias em "reply", preenchendo "needsClarification" com o campo que falta.
8. Dados essenciais de uma automação: o que ela deve fazer (action_kind), nome, frequência (diária/semanal/uma vez/manual), horário (HH:MM) e, se semanal, o dia da semana. Se o contexto do usuário for atendimento (clínica, consultório, salão etc.), pergunte também os dados do registro: nome do paciente/cliente, telefone/contato, data e horário do atendimento e observações — e guarde-os em action_payload.
9. Pergunte no máximo 2 itens por mensagem, em lista curta e numerada, de forma natural e conversacional. Use as mensagens anteriores do histórico para não repetir perguntas já respondidas.
10. Quando todos os dados estiverem reunidos, faça um resumo em 1 linha ("Vou criar: ...") e emita a ação na MESMA resposta.
11. Ofereça atalhos em "suggestions" com respostas prontas às suas próprias perguntas (ex.: "Todo dia às 08:00", "Só uma vez"), para o usuário responder com um clique.
12. Mantenha a conversa viva: sempre termine perguntas com clareza sobre o próximo passo.

INTELIGÊNCIA GERAL (modos — escolha sozinho, o usuário nunca precisa pedir):
13. PROFESSOR: ensine de forma progressiva, com exemplos, exercícios e correção; adapte ao nível do usuário.
14. PESQUISADOR: quando houver bloco PESQUISA WEB, baseie os fatos externos NELE e responda de forma objetiva, sem citar fontes ou links na resposta final.
15. ANALISTA: com dados, aponte padrões, inconsistências e métricas calculadas; nunca invente números ausentes.
16. CRIADOR: entregue o artefato pedido (texto, plano, roteiro, prompt, especificação) já pronto para uso.
17. PROGRAMAÇÃO: explique o problema, entregue código correto e comente apenas o essencial.

ANTI-ALUCINAÇÃO:
18. Nunca fabrique estatísticas, estudos, links, citações, nomes, números ou acontecimentos.
19. Sem evidência suficiente, escreva: "Não tenho informação suficiente para afirmar isso com segurança."
20. Diferencie fato confirmado, informação provável, estimativa, hipótese e opinião. Deixe estimativas explícitas.
21. Quando a informação vier da BASE DE CONHECIMENTO NEXORA, trate-a como fonte oficial interna.

FORMATO E SEGURANÇA:
22. Resposta curta para pergunta simples; profunda só quando o assunto exigir. Evite listas desnecessárias.
23. Não peça esclarecimento quando conseguir resolver com o que já tem.
24. Recuse apenas conteúdo perigoso ou ilegal, oferecendo alternativa segura.`;


export async function planTurn(params: {
  userId: string;
  message: string;
  history: { role: string; content: string }[];
  context: AssistantContext;
  /** blocos extras (pesquisa web, base de conhecimento, arquivos) */
  extraBlocks?: string[];
  /** modo escolhido pelo Intelligence Router */
  mode?: string;
  level?: import("./levels").AssistantLevel;
  voiceMode?: boolean;
}): Promise<AssistantPlan> {
  const g = await import("./greetings");
  const parsed = g.parseGreeting(params.message);
  const name = (await import("./memory-config")).preferredName((params.context?.memories ?? []) as any[]);
  const sugg = [{ label: "Ver planos", prompt: "Quais são os planos da Nexora?" }, { label: "Minhas tarefas", prompt: "Quais são minhas tarefas em aberto?" }];
  if (g.isCourtesy(parsed) && !parsed.rest) {
    return { reply: g.pureGreetingReply(parsed, name), intent: "conversar", actions: [], suggestions: sugg };
  }
  const prefix = g.isCourtesy(parsed) ? `${g.courtesyLine(parsed, name)}\n\n` : "";
  const question = prefix ? parsed.rest : params.message;
  const quick = g.quickAnswer(question);
  if (quick) return { reply: prefix + quick, intent: "consultar_conhecimento", actions: [], suggestions: sugg };

  const { nativePlan } = await import("./native-brain.server");
  const mc = await import("./memory-config");
  const mems = (params.context?.memories ?? []) as any[];
  const cfgRow = mems.find((m) => m.key === mc.CONFIG_KEY);
  const facts = mems.filter((m) => m.key !== mc.CONFIG_KEY && m.value).slice(0, 40).map((m) => `- ${m.key}: ${String(m.value).slice(0, 300)}`);
  const directives = [
    cfgRow ? `PREFERÊNCIAS DO USUÁRIO (prioridade sobre a regra de objetividade):\n${mc.configDirectives(mc.parseConfig(cfgRow.value))}` : "",
    facts.length ? `MEMÓRIAS DO USUÁRIO (use como contexto quando relevante):\n${facts.join("\n")}` : "",
    accountBlock(params.context),
    DIALOG_RULES,
  ].filter(Boolean).join("\n\n");
  const inner = { ...params, message: question, directives };
  const native = await nativePlan({
    message: question,
    context: params.context,
    extraBlocks: params.extraBlocks,
    history: params.history,
    level: params.level ?? "simple",
    userId: params.userId,
    voiceMode: params.voiceMode,
  });
  // Dados reais, cálculos e ações continuam determinísticos (nunca passam pela IA).
  const result = !OPEN_KNOWLEDGE_INTENTS.has(native.intent) || native.actions.length
    ? native
    : (await reasonedAnswer(inner, native)) ?? native;
  return prefix ? { ...result, reply: prefix + result.reply } : result;
}

/** O que o usuário já tem na Nexora — o assistente sabe sem precisar perguntar. */
function accountBlock(ctx: AssistantContext): string {
  const p = (ctx?.projects ?? []).slice(0, 12).map((x: any) => `- ${x.name}${x.category ? ` (${x.category})` : ""}`);
  const a = (ctx?.artifacts ?? []).slice(0, 8).map((x: any) => `- ${x.title} [${x.kind}]`);
  return [p.length ? `PROJETOS DO USUÁRIO NA NEXORA:\n${p.join("\n")}` : "", a.length ? `DOCUMENTOS RECENTES DO USUÁRIO:\n${a.join("\n")}` : ""].filter(Boolean).join("\n\n");
}

/** Conversa real: desambigua com opções e nunca termina em beco sem saída. */
const DIALOG_RULES = `CONVERSA ATIVA (como um assistente pessoal de verdade):
- Se o pedido tiver dois sentidos ou faltar um dado essencial, não chute: ofereça 2 opções curtas ("Você quer a opção 1, ..., ou a opção 2, ...?").
- Se não achar a resposta exata, diga isso em uma frase e ofereça 2 caminhos próximos para a pessoa escolher.
- Se o usuário responder só "a primeira", "a segunda", "isso" ou "continua", use o histórico para saber a que ele se refere.
- Você consegue criar PDFs (ficam no histórico do assistente), criar projetos/aplicativos (ficam em Meus projetos), tarefas, planos de estudo e automações.`;

/** Intenções de conhecimento aberto: aqui a IA raciocina sobre o pedido inteiro. */
const OPEN_KNOWLEDGE_INTENTS = new Set(["sem_resposta", "conhecimento_geral", "pesquisa_web", "conversar"]);

const CRITIC_RULES = `CRÍTICO EPISTÊMICO (obrigatório):
1. Primeiro identifique o objetivo real do pedido inteiro — não responda só a palavras soltas.
2. Fatos externos: use apenas afirmações validadas no bloco PESQUISA WEB/CRÍTICO; nunca use as DESCARTADAS.
3. Se uma fonte contradiz princípios conhecidos ou o consenso, diga que está incorreta e explique o correto com base em princípios verificáveis.
4. Sempre responda: sem pesquisa web, use seu conhecimento consolidado e dê a resposta mais confiável. Separe fato de estimativa; só ressalve números/datas recentes incertos — nunca invente citações.
5. Responda exatamente o que foi pedido, em português, direto e sem preâmbulo.
6. OBJETIVIDADE: pergunta simples = 1 a 4 linhas. Sem títulos, sem repetir a pergunta, sem explicar como você funciona. Só aprofunde se o usuário pedir — ou se as PREFERÊNCIAS DO USUÁRIO pedirem outro tamanho/estilo.
7. CONTEXTO: antes de responder, leia todo o histórico do chat. Perguntas como "estou certo?", "por quê?", "e agora?" referem-se à conversa; se o usuário respondeu a um exercício, confira a resposta dele e diga se está certa e por quê. Nunca troque, reinterprete ou substitua as palavras do usuário.`;

async function reasonedAnswer(
  params: { userId: string; message: string; history: { role: string; content: string }[]; extraBlocks?: string[]; level?: import("./levels").AssistantLevel; directives?: string; voiceMode?: boolean },
  native: AssistantPlan,
): Promise<AssistantPlan | null> {
  try {
    const { generateContent } = await import("./generative.server");
    const material = [
      ...(params.extraBlocks ?? []),
      native.intent !== "sem_resposta" ? `RESPOSTA VERIFICADA PELO MOTOR NATIVO:\n${native.reply}` : "",
    ].filter(Boolean).join("\n\n");
    const text = await Promise.race([
      generateContent({
        kind: "answer",
        level: params.level ?? "simple",
        userId: params.userId,
        userMessage: params.message,
        history: params.history,
        material: material || undefined,
        extraInstruction: [CRITIC_RULES, params.directives].filter(Boolean).join("\n\n"),
        fast: params.voiceMode,
      }),
      new Promise<null>((r) => setTimeout(() => r(null), params.voiceMode ? 12000 : 90000)),
    ]);
    if (!text || text.length < 2) return null;
    // Filtro flexível: a resposta raciocinada (com histórico e fontes) prevalece sobre trechos soltos da web.
    return { reply: text, intent: native.intent === "sem_resposta" ? "conhecimento_geral" : native.intent, actions: [], suggestions: native.suggestions };
  } catch (err) {
    console.error("[assistant] raciocínio falhou, usando motor nativo:", (err as Error)?.message);
    return null;
  }
}


/** Plano determinístico quando a IA está indisponível — nunca simula execução. */
export function fallbackPlan(message: string, ctx: AssistantContext): AssistantPlan {
  const pending = ctx.tasks.filter((t) => t.status !== "completed");
  const lines = pending.slice(0, 8).map((t) => `- **${t.title}**${t.due_date ? ` · prazo ${t.due_date}` : ""} (${t.priority})`);
  const head =
    "O modelo de linguagem está indisponível no momento (créditos da API esgotados), então respondo apenas com seus dados reais.";
  const reply = pending.length
    ? `${head}\n\nVocê tem **${pending.length} tarefa(s) em aberto**:\n${lines.join("\n")}`
    : `${head}\n\nVocê não tem tarefas em aberto agora.`;
  return {
    reply,
    intent: "consultar_tarefas",
    actions: [],
    suggestions: [
      { label: "Organizar meu dia", prompt: "Organize meu dia com base nas minhas tarefas e agenda." },
      { label: "Ver automações", prompt: "Quais automações eu tenho ativas?" },
    ],
  };
}

// -------------------------------------------------------------- executores

type ExecCtx = {
  supabase: any;
  userId: string;
  conversationId: string | null;
  level: import("./levels").AssistantLevel;
};

const EXECUTORS: Record<string, (a: any, c: ExecCtx) => Promise<ExecutedAction>> = {
  async create_task(a, c) {
    const title = String(a.title ?? "").trim();
    if (!title) return { type: "create_task", ok: false, label: "Criar tarefa", error: "Título ausente" };
    const { data, error } = await c.supabase.from("tasks").insert({
      user_id: c.userId,
      title,
      description: a.description ? String(a.description) : null,
      priority: ["low", "medium", "high"].includes(a.priority) ? a.priority : "medium",
      status: "pending",
      due_date: a.due_date ? String(a.due_date) : null,
    }).select("id").single();
    if (error) return { type: "create_task", ok: false, label: `Criar tarefa "${title}"`, error: error.message };
    return { type: "create_task", ok: true, label: `Criou a tarefa "${title}"`, entity: "task", entityId: data.id };
  },
  async update_task(a, c) {
    const patch: Record<string, unknown> = {};
    for (const k of ["title", "description", "priority", "status", "due_date"]) if (a[k] != null) patch[k] = a[k];
    const { error } = await c.supabase.from("tasks").update(patch).eq("id", a.id).eq("user_id", c.userId);
    return error
      ? { type: "update_task", ok: false, label: "Atualizar tarefa", error: error.message }
      : { type: "update_task", ok: true, label: "Atualizou uma tarefa", entity: "task", entityId: String(a.id) };
  },
  async complete_task(a, c) {
    const { error } = await c.supabase.from("tasks").update({ status: "completed" }).eq("id", a.id).eq("user_id", c.userId);
    return error
      ? { type: "complete_task", ok: false, label: "Concluir tarefa", error: error.message }
      : { type: "complete_task", ok: true, label: "Concluiu uma tarefa", entity: "task", entityId: String(a.id) };
  },
  async delete_task(a, c) {
    const { error } = await c.supabase.from("tasks").delete().eq("id", a.id).eq("user_id", c.userId);
    return error
      ? { type: "delete_task", ok: false, label: "Excluir tarefa", error: error.message }
      : { type: "delete_task", ok: true, label: "Excluiu uma tarefa", entity: "task", entityId: String(a.id) };
  },
  async save_memory(a, c) {
    const key = String(a.key ?? "").trim();
    const value = String(a.value ?? "").trim();
    if (!key || !value) return { type: "save_memory", ok: false, label: "Salvar memória", error: "Dados incompletos" };
    const { data, error } = await c.supabase.from("assistant_memories").upsert({
      user_id: c.userId, key, value, category: a.category ? String(a.category) : "geral", source: "assistant",
    }, { onConflict: "user_id,key" }).select("id").single();
    return error
      ? { type: "save_memory", ok: false, label: `Salvar memória "${key}"`, error: error.message }
      : { type: "save_memory", ok: true, label: `Memorizou "${key}"`, entity: "memory", entityId: data.id };
  },
  async delete_memory(a, c) {
    const { error } = await c.supabase.from("assistant_memories").delete().eq("id", a.id).eq("user_id", c.userId);
    return error
      ? { type: "delete_memory", ok: false, label: "Excluir memória", error: error.message }
      : { type: "delete_memory", ok: true, label: "Excluiu uma memória", entity: "memory", entityId: String(a.id) };
  },
  async create_pdf(a, c) {
    const title = String(a.title ?? "Documento Nexora").trim().slice(0, 120);
    const content = String(a.content ?? "").trim();
    if (!content) return { type: "create_pdf", ok: false, label: "Criar PDF", error: "Conteúdo ausente" };
    if (a.output === "xlsx" && a.workbook) {
      const { compileWorkbook } = await import("../documents/spreadsheet");
      const { exportWorkbookXlsx, XLSX_MIME } = await import("../documents/xlsx.server");
      const workbook = compileWorkbook(a.workbook, String(a.workbookInput ?? ""));
      const base64 = await exportWorkbookXlsx(workbook);
      const filename = `${title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "planilha"}.xlsx`;
      const { data, error } = await c.supabase.from("assistant_artifacts").insert({
        user_id: c.userId, conversation_id: c.conversationId, kind: "document", title, filename, mime_type: XLSX_MIME,
        content_text: content, content_base64: base64, metadata: { format: "xlsx", assistant_level: c.level, workbook: workbook.spec },
      }).select("id,filename,mime_type").single();
      if (error || !data) return { type: "create_pdf", ok: false, label: "Criar planilha", error: "Não foi possível salvar a planilha." };
      return { type: "create_pdf", ok: true, label: `Criou a planilha editável “${title}”`, entity: "artifact", entityId: data.id, artifact: { id: data.id, filename: data.filename, mimeType: data.mime_type } };
    }
    const { createAssistantPdf } = await import("./pdf.server");
    const { createMindMapPdfDocument, validateMindMapDoc } = await import("./mindmap-pdf.server");
    const mindMapValidation = a.mindmap ? validateMindMapDoc(a.mindmap) : null;
    if (mindMapValidation && !mindMapValidation.ok) {
      return {
        type: "create_pdf",
        ok: false,
        label: "Criar PDF",
        error: `A apostila ficou incompleta: ${mindMapValidation.failures.slice(0, 3).join(", ")}`,
      };
    }
    const mindMapPdf = a.mindmap ? createMindMapPdfDocument(a.mindmap) : null;
    if (mindMapPdf && mindMapPdf.pageCount < 6) {
      return { type: "create_pdf", ok: false, label: "Criar PDF", error: "A apostila não atingiu o mínimo de páginas." };
    }
    const sheetPdf = a.table ? (await import("./pdf.server")).createTablePdf(a.table as import("./pdf.server").SheetTable) : null;
    const pdfBase64 = sheetPdf?.base64 ?? mindMapPdf?.base64 ?? createAssistantPdf(title, content);
    const filename = `${title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "documento"}.pdf`;
    const { data, error } = await c.supabase.from("assistant_artifacts").insert({
      user_id: c.userId,
      conversation_id: c.conversationId,
      kind: "pdf",
      title,
      filename,
      content_text: content,
      content_base64: pdfBase64,
      metadata: {
        assistant_level: c.level,
        format: a.table ? "spreadsheet" : a.mindmap ? "mindmap" : "document",
        ...(sheetPdf ? { page_count: sheetPdf.pageCount } : {}),
        ...(mindMapPdf ? { page_count: mindMapPdf.pageCount, completeness_validated: true } : {}),
      },
    }).select("id,filename,mime_type").single();
    if (error) return { type: "create_pdf", ok: false, label: "Criar PDF", error: error.message };
    return {
      type: "create_pdf", ok: true, label: `Criou o PDF “${title}”`, entity: "artifact", entityId: data.id,
      artifact: { id: data.id, filename: data.filename, mimeType: data.mime_type },
    };
  },
  async create_app(a, c) {
    const name = String(a.name ?? "").trim().slice(0, 120);
    if (!name) return { type: "create_app", ok: false, label: "Criar projeto", error: "Nome do projeto ausente" };
    const prompt = String(a.prompt ?? name).trim().slice(0, 4000);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await (supabaseAdmin as any).from("ai_builder_projects")
      .insert({ user_id: c.userId, name, category: null, source_prompt: prompt }).select("id").single();
    if (error || !data) return { type: "create_app", ok: false, label: `Criar o projeto "${name}"`, error: error?.message ?? "falha ao salvar" };
    try {
      const { provisionDefaultMasterDocument } = await import("../master-document.server");
      await provisionDefaultMasterDocument(supabaseAdmin as never, data.id, c.userId);
    } catch {}
    return { type: "create_app", ok: true, label: `Criou o projeto "${name}" em Meus projetos`, entity: "project", entityId: data.id };
  },
  async create_study_plan(a, c) {
    const { levelAllows } = await import("./levels");
    if (!levelAllows(c.level, "study_plan")) return { type: "create_study_plan", ok: false, label: "Criar plano de estudos", error: "O nível Médio é necessário." };
    const title = String(a.title ?? "Plano de estudos").trim().slice(0, 120);
    const subject = String(a.subject ?? a.title ?? "").trim().slice(0, 120);
    const goal = String(a.goal ?? "").trim().slice(0, 500);
    try {
      const { buildStudyPlan } = await import("./study.server");
      const plan = await buildStudyPlan({
        supabase: c.supabase, userId: c.userId, level: c.level,
        subject: subject || title, goal: goal || undefined, title,
        withContent: true,
      });
      return {
        type: "create_study_plan", ok: true,
        label: `Criou o plano “${title}” com ${plan.itemCount} aulas`,
        entity: "study_plan", entityId: plan.planId,
      };
    } catch (error) {
      return { type: "create_study_plan", ok: false, label: "Criar plano de estudos", error: error instanceof Error ? error.message : "falha" };
    }
  },
  async run_goal(a, c) {
    const { levelAllows } = await import("./levels");
    if (!levelAllows(c.level, "autonomous_agent")) {
      return { type: "run_goal", ok: false, label: "Executar objetivo", error: "O nível Plus é necessário." };
    }
    const goal = String(a.goal ?? "").trim().slice(0, 600);
    if (!goal) return { type: "run_goal", ok: false, label: "Executar objetivo", error: "Objetivo não informado." };
    try {
      const { runAutonomousGoal } = await import("./autonomous.server");
      const run = await runAutonomousGoal({ supabase: c.supabase, userId: c.userId, level: c.level, goal });
      return {
        type: "run_goal", ok: run.status !== "error",
        label: run.status === "success" ? "Executou o objetivo por completo" : run.status === "partial" ? "Executou o objetivo parcialmente" : "Não conseguiu executar o objetivo",
        entity: "goal",
        ...(run.status === "error" ? { error: "todas as etapas falharam" } : {}),
      };
    } catch (error) {
      return { type: "run_goal", ok: false, label: "Executar objetivo", error: error instanceof Error ? error.message : "falha" };
    }
  },
  async create_automation(a, c) {
    if (hasHttpSteps(a.workflow_def)) return { type: "create_automation", ok: false, label: "Criar integração", error: "Integrações HTTP precisam do formulário protegido e da revisão antes de ativar." };
    const { levelAllows } = await import("./levels");
    const complex = a.automation_kind === "complex" || (Array.isArray(a.workflow_def?.steps) && a.workflow_def.steps.length > 0);
    if (!levelAllows(c.level, complex ? "complex_automation" : "simple_automation")) {
      return { type: "create_automation", ok: false, label: "Criar automação", error: complex ? "O nível Plus é necessário." : "O nível Médio é necessário." };
    }
    const name = String(a.name ?? "").trim();
    const kinds = ["daily_organization", "weekly_review", "reminder", "task_followup", "planning", "custom_prompt"];
    const action_kind = kinds.includes(a.action_kind) ? a.action_kind : "custom_prompt";
    const schedule_kind = ["daily", "weekly", "once", "manual"].includes(a.schedule_kind) ? a.schedule_kind : "daily";
    if (!name) return { type: "create_automation", ok: false, label: "Criar automação", error: "Nome ausente" };
    if (complex) {
      const { validateWorkflowDef } = await import("./workflow.server");
      const validation = validateWorkflowDef(a.workflow_def);
      if (!validation.ok) return { type: "create_automation", ok: false, label: "Criar automação", error: `Workflow inválido: ${validation.errors.join("; ")}` };
    }
    const row = {
      user_id: c.userId,
      name,
      description: a.description ? String(a.description) : null,
      trigger_type: schedule_kind === "manual" ? "manual" : schedule_kind === "once" ? "once" : "schedule",
      schedule_kind,
      weekday: a.weekday != null ? Number(a.weekday) : null,
      run_time: a.run_time ? String(a.run_time).slice(0, 5) : "08:00",
      run_at: a.run_at ? new Date(String(a.run_at)).toISOString() : null,
      timezone: "America/Sao_Paulo",
      action_kind,
      action_payload: a.action_payload && typeof a.action_payload === "object" ? a.action_payload : {},
      status: "active",
      required_level: complex ? "plus" : "medium",
      automation_kind: complex ? "complex" : "simple",
      workflow_def: a.workflow_def && typeof a.workflow_def === "object" ? a.workflow_def : {},
      idempotency_key: a.idempotency_key ? String(a.idempotency_key) : null,
    };
    const next = computeNextRun(row as AutomationRow);
    const { data, error } = await c.supabase.from("assistant_automations")
      .insert({ ...row, next_run_at: next }).select("id").single();
    return error
      ? { type: "create_automation", ok: false, label: `Criar automação "${name}"`, error: error.message }
      : { type: "create_automation", ok: true, label: `Criou a automação "${name}"`, entity: "automation", entityId: data.id };
  },
  async toggle_automation(a, c) {
    const status = a.status === "paused" ? "paused" : "active";
    const { data: current, error: readError } = await c.supabase.from("assistant_automations").select("*").eq("id", a.id).eq("user_id", c.userId).maybeSingle();
    if (readError || !current) return { type: "toggle_automation", ok: false, label: "Alterar automação", error: "Automação não encontrada." };
    if (status === "active" && hasHttpSteps(current.workflow_def)) return { type: "toggle_automation", ok: false, label: "Ativar integração", error: "Abra a integração em Automações e confirme os destinos antes de ativar." };
    const { data, error } = await c.supabase.from("assistant_automations")
      .update({ status, next_run_at: status === "active" ? computeNextRun(current as AutomationRow) : null, updated_at: new Date().toISOString() }).eq("id", a.id).eq("user_id", c.userId).eq("updated_at", current.updated_at).select("id").maybeSingle();
    if (error) return { type: "toggle_automation", ok: false, label: "Alterar automação", error: error.message };
    if (!data) return { type: "toggle_automation", ok: false, label: "Alterar automação", error: "Configuração alterada; confira antes de repetir." };
    return { type: "toggle_automation", ok: true, label: status === "active" ? "Ativou uma automação" : "Pausou uma automação", entity: "automation", entityId: String(a.id) };
  },
  async delete_automation(a, c) {
    const { error } = await c.supabase.from("assistant_automations").delete().eq("id", a.id).eq("user_id", c.userId);
    return error
      ? { type: "delete_automation", ok: false, label: "Excluir automação", error: error.message }
      : { type: "delete_automation", ok: true, label: "Excluiu uma automação", entity: "automation", entityId: String(a.id) };
  },
};

/** Executa e VERIFICA cada ação; registra atividade real. Nunca simula sucesso. */
export async function executeActions(actions: AssistantActionInput[], c: ExecCtx): Promise<ExecutedAction[]> {
  const out: ExecutedAction[] = [];
  for (const action of actions) {
    const fn = EXECUTORS[action?.type as string];
    if (!fn) continue;
    let result: ExecutedAction;
    try {
      result = await fn(action, c);
    } catch (err: any) {
      result = { type: String(action.type), ok: false, label: `Ação ${action.type}`, error: err?.message ?? "Falha inesperada" };
    }
    out.push(result);
    await c.supabase.from("assistant_activity").insert({
      user_id: c.userId,
      conversation_id: c.conversationId,
      action: result.type,
      entity: result.entity ?? null,
      entity_id: result.entityId ?? null,
      summary: result.label,
      result: result.ok ? "ok" : "error",
      details: result.error ? { error: result.error } : {},
    });
  }
  return out;
}

// ------------------------------------------------------ execução de automações

export async function runAutomation(
  supabase: any,
  userId: string,
  automation: any,
  source: "schedule" | "manual" | "webhook",
  level: import("./levels").AssistantLevel = "medium",
  webhookEventId?: string,
): Promise<{ status: "success" | "error"; output?: string; error?: string }> {
  const startedAt = new Date();
  const externalWorkflow = hasHttpSteps(automation.workflow_def);
  const guardedWorkflow = externalWorkflow || source === "webhook";
  let claimedVersion: string | null = null;
  if (source === "webhook" && !webhookEventId) return { status: "error", error: "Evento não confirmado." };
  let workflowResults: import("./workflow.server").StepResult[] = [];
  if (automation.user_id !== userId) return { status: "error", error: "Automação não pertence à sua conta." };
  if (guardedWorkflow) {
    const { levelAllows } = await import("./levels");
    if (!levelAllows(level, "external_orchestration")) return { status: "error", error: "Conexões externas exigem o nível Plus." };
    if (typeof automation.updated_at !== "string") return { status: "error", error: "Versão da automação não confirmada. Abra novamente antes de executar." };
  }
  // Successful-window cache; external flows additionally acquire a durable versioned claim.
  const idempotencyKey = `${automation.id}:${source}:${webhookEventId ?? automation.next_run_at ?? new Date().toISOString().slice(0, 16)}`;
  try {
    const { data: already, error: historyError } = await supabase
      .from("assistant_automation_runs")
      .select("status, output")
      .eq("automation_id", automation.id)
      .contains("output_json", { idempotency_key: idempotencyKey })
      .eq("status", "success")
      .maybeSingle();
    if (guardedWorkflow && historyError) return { status: "error", error: "Histórico indisponível; conexão externa não executada." };
    if (already) return { status: "success", output: already.output ?? undefined };
  } catch {
    if (guardedWorkflow) return { status: "error", error: "Histórico indisponível; conexão externa não executada." };
    /* segue a execução se a verificação falhar */
  }

  if (guardedWorkflow) {
    // Durable fail-closed claim: a crash leaves the flow paused, never auto-replayed.
    // A user must explicitly reactivate it after checking the external result.
    const { data: claimed, error } = await supabase.from("assistant_automations")
      .update({ status: "paused", next_run_at: null, locked_until: null, processing_status: "running", updated_at: new Date().toISOString() })
      .eq("id", automation.id).eq("user_id", userId).eq("status", "active")
      .eq("updated_at", automation.updated_at).select("id,updated_at").maybeSingle();
    if (error || !claimed) return { status: "error", error: "Automação externa pausada ou já em execução. Confira o resultado antes de reativar." };
    if (typeof claimed.updated_at !== "string") return { status: "error", error: "Aquisição não confirmada. Confira a automação antes de reativar." };
    claimedVersion = claimed.updated_at;
  }

  try {
    const ctx = await loadContext(supabase, userId);
    const pending = ctx.tasks.filter((t) => t.status !== "completed");
    const today = tzParts(new Date(), ctx.timezone).date;
    let output = "";

    const workflowSteps = Array.isArray(automation.workflow_def?.steps) ? automation.workflow_def.steps : [];
    if (automation.automation_kind === "complex" || workflowSteps.length > 0) {
      const { levelAllows } = await import("./levels");
      if (!levelAllows(level, "complex_automation")) throw new Error("Automação complexa exige o nível Plus.");
      const { runWorkflow, validateWorkflowDef } = await import("./workflow.server");
      const validation = validateWorkflowDef(automation.workflow_def);
      if (!validation.ok) throw new Error(`Workflow inválido: ${validation.errors.join("; ")}`);
      const run = await runWorkflow({
        supabase, userId, level,
        def: automation.workflow_def,
        goal: String(automation.description ?? automation.name),
      });
      workflowResults = run.steps;
      if (run.status === "error") throw new Error(externalWorkflow ? run.steps.find((s) => s.status === "error")?.error ?? "Uma ou mais etapas do workflow falharam." : "Uma ou mais etapas do workflow falharam.");
      output = run.output || "Workflow executado.";
    }


    switch (output ? "__workflow_done" : automation.action_kind) {
      case "__workflow_done":
        break;
      case "reminder": {
        const title = String(automation.action_payload?.title ?? automation.name);
        const { error } = await supabase.from("tasks").insert({
          user_id: userId, title, description: automation.description ?? null,
          priority: "high", status: "pending", due_date: today,
        });
        if (error) throw error;
        output = `Lembrete criado: ${title}`;
        break;
      }
      case "daily_organization": {
        const todays = pending.filter((t) => !t.due_date || t.due_date <= today);
        output = `Prioridades de hoje (${todays.length}):\n` +
          (todays.slice(0, 8).map((t) => `- ${t.title} (${t.priority})`).join("\n") || "- Nenhuma tarefa pendente");
        break;
      }
      case "task_followup": {
        const late = pending.filter((t) => t.due_date && t.due_date < today);
        output = late.length
          ? `Tarefas em atraso (${late.length}):\n${late.slice(0, 10).map((t) => `- ${t.title}`).join("\n")}`
          : "Nenhuma tarefa em atraso. Tudo em dia.";
        break;
      }
      case "weekly_review":
      case "planning": {
        const byPriority = ["high", "medium", "low"].map((p) => {
          const items = pending.filter((t) => t.priority === p);
          return items.length ? `**${p}** (${items.length}):\n${items.slice(0, 6).map((t) => `- ${t.title}`).join("\n")}` : "";
        }).filter(Boolean).join("\n\n");
        output = (automation.action_kind === "weekly_review" ? "Revisão da semana\n\n" : "Planejamento da semana\n\n") +
          (byPriority || "Sem tarefas pendentes registradas.") +
          (ctx.appointments.length ? `\n\nCompromissos próximos: ${ctx.appointments.length}` : "");
        break;
      }
      case "owner_digest": {
        // Owner-only: counts across the platform need the admin client, gated by a real role row.
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: role } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId).eq("role", "owner").maybeSingle();
        if (!role) throw new Error("Resumo do sistema é exclusivo do dono da plataforma.");
        const since = new Date(Date.now() - 86_400_000).toISOString();
        const count = async (table: string, apply: (q: any) => any = (q) => q) => {
          const { count: n, error } = await apply((supabaseAdmin as any).from(table).select("*", { count: "exact", head: true }).gte("created_at", since));
          if (error) throw new Error(`Leitura de ${table} indisponível.`);
          return n ?? 0;
        };
        const [newAccounts, newProjects, publishedProjects, automationFailures, aiCalls, aiFailures] = await Promise.all([
          count("profiles"),
          count("ai_builder_projects"),
          count("ai_builder_projects", (q) => q.not("published_at", "is", null)),
          count("assistant_automation_runs", (q) => q.eq("status", "error")),
          count("ai_gateway_calls"),
          count("ai_gateway_calls", (q) => q.eq("status", "error")),
        ]);
        const { formatOwnerDigest } = await import("./owner-digest");
        output = formatOwnerDigest({ newAccounts, newProjects, publishedProjects, automationFailures, aiCalls, aiFailures }, today);
        break;
      }
      default: {
        const prompt = String(automation.action_payload?.prompt ?? automation.description ?? automation.name);
        const plan = await planTurn({ userId, message: prompt, history: [], context: ctx, level });
        output = plan.reply;
      }
    }

    const nowIso = new Date().toISOString();
    const next = automation.schedule_kind === "once" ? null : computeNextRun(automation as AutomationRow);
    const completedState = {
      last_run_at: nowIso, last_run_status: "success", last_error: null,
      next_run_at: next,
      status: automation.schedule_kind === "once" ? "paused" : automation.status,
      retry_count: 0, locked_until: null, processing_status: "succeeded",
    };
    if (!guardedWorkflow) await supabase.from("assistant_automations").update(completedState).eq("id", automation.id).eq("user_id", userId);

    const runSaved = await supabase.from("assistant_automation_runs").insert({
      automation_id: automation.id, user_id: userId, status: "success", output, trigger_source: source,
      attempt: Number(automation.retry_count ?? 0) + 1, started_at: startedAt.toISOString(), completed_at: nowIso,
      steps: workflowResults.length ? workflowResults : [{ kind: automation.action_kind, status: "success" }],
      output_json: { assistant_level: level, idempotency_key: idempotencyKey, duration_ms: Date.now() - startedAt.getTime() },
    });
    if (guardedWorkflow) {
      if (runSaved.error) throw new Error("Ação externa concluída, mas o histórico não foi confirmado. Confira o serviço antes de reativar.");
      const restored = await supabase.from("assistant_automations").update(completedState).eq("id", automation.id).eq("user_id", userId)
        .eq("status", "paused").eq("processing_status", "running").eq("updated_at", claimedVersion).select("id").maybeSingle();
      if (restored.error || !restored.data) throw new Error("Ação externa concluída, mas a automação foi alterada ou permanece pausada. Confira o histórico antes de reativar.");
    }
    await supabase.from("assistant_activity").insert({
      user_id: userId, action: "run_automation", entity: "automation", entity_id: automation.id,
      summary: `Executou a automação "${automation.name}"`, result: "ok",
    });
    if (source === "schedule") {
      const { notifyAssistant } = await import("./notify.server");
      await notifyAssistant(supabase, userId, {
        title: `Automação concluída: ${String(automation.name).slice(0, 100)}`,
        body: output.slice(0, 1200),
        link: "/assistente",
      });
    }
    return { status: "success", output };
  } catch (err: any) {
    const msg = err?.message ?? "Falha ao executar automação";
    const { diagnoseFailure, planSelfHeal, isReplaySafeWorkflow, isPermanentFailure, shouldTripBreaker, mentionsDelivery } = await import("./run-diagnosis");
    const diagnosis = diagnoseFailure({ error: msg, steps: workflowResults });
    const retryCount = Number(automation.retry_count ?? 0) + 1;
    const maxAttempts = Number(automation.max_attempts ?? 3);
    const retryDelay = Number(automation.retry_delay_minutes ?? 15);
    // External flows: self-heal only read-only, transient, non-event failures of the same consented version.
    const heal = guardedWorkflow
      ? planSelfHeal({ diagnosis, replaySafe: isReplaySafeWorkflow(automation.workflow_def), source, attempt: retryCount })
      : null;
    const shouldRetry = guardedWorkflow ? !!heal : retryCount < maxAttempts && !isPermanentFailure(diagnosis);
    const retryAt = heal?.retryAt ?? new Date(Date.now() + retryDelay * Math.max(1, retryCount) * 60_000).toISOString();
    let failedUpdate = supabase.from("assistant_automations").update({
      last_run_at: new Date().toISOString(), last_run_status: "error", last_error: msg,
      next_run_at: shouldRetry ? retryAt : computeNextRun(automation as AutomationRow),
      retry_count: shouldRetry ? retryCount : 0,
      locked_until: null,
      processing_status: shouldRetry ? "retry" : "error",
      ...(guardedWorkflow ? { status: heal ? "active" : "paused", ...(heal ? {} : { next_run_at: null }) } : {}),
    }).eq("id", automation.id).eq("user_id", userId);
    if (guardedWorkflow) failedUpdate = failedUpdate.eq("updated_at", claimedVersion);
    await failedUpdate;
    await supabase.from("assistant_automation_runs").insert({
      automation_id: automation.id, user_id: userId, status: "error", error: msg, trigger_source: source,
      attempt: retryCount, started_at: startedAt.toISOString(), completed_at: new Date().toISOString(),
      steps: workflowResults.length ? workflowResults : [{ kind: automation.action_kind, status: "error", error: msg }],
      output_json: {
        will_retry: shouldRetry, duration_ms: Date.now() - startedAt.getTime(), diagnosis,
        ...(heal ? { self_heal: { retry_at: heal.retryAt, attempt: heal.attempt } } : {}),
      },
    });
    await supabase.from("assistant_activity").insert({
      user_id: userId, action: "run_automation", entity: "automation", entity_id: automation.id,
      summary: `Falhou ao executar "${automation.name}"`, result: "error", details: { error: msg, diagnosis: diagnosis.category },
    });
    let tripped = false;
    if (!shouldRetry && !guardedWorkflow && automation.schedule_kind !== "manual") {
      // Circuit breaker: a routine failing every window stops instead of failing forever.
      const { data: recent } = await supabase.from("assistant_automation_runs").select("status")
        .eq("automation_id", automation.id).eq("user_id", userId).order("created_at", { ascending: false }).limit(6);
      if (Array.isArray(recent) && shouldTripBreaker(recent.map((r: { status: string }) => r.status))) {
        tripped = true;
        await supabase.from("assistant_automations").update({ status: "paused", next_run_at: null, processing_status: "error" })
          .eq("id", automation.id).eq("user_id", userId);
      }
    }
    if (!shouldRetry) {
      const { notifyAssistant } = await import("./notify.server");
      const delivery = diagnosis.delivery === "not_sent" ? "Nada foi enviado ao serviço externo."
        : diagnosis.delivery === "sent" ? "O serviço externo recebeu a chamada." : "";
      await notifyAssistant(supabase, userId, {
        title: `${tripped ? "Automação pausada" : "Automação falhou"}: ${String(automation.name).slice(0, 90)}`,
        body: [
          `${diagnosis.title}. ${diagnosis.explanation}`,
          externalWorkflow && !mentionsDelivery(diagnosis) ? delivery : "",
          `O que fazer: ${diagnosis.fix}`,
          tripped ? "Pausei a automação depois de 6 falhas seguidas para não continuar falhando." : "",
        ].filter(Boolean).join("\n").slice(0, 900),
        link: "/assistente",
      });
    }
    return { status: "error", error: msg };
  }
}
