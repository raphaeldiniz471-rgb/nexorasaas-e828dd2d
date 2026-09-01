/**
 * Núcleo do Assistente IA da Nexora (server-only).
 * Arquitetura: ENTENDER → PLANEJAR → EXECUTAR → VERIFICAR → RESPONDER.
 * Agentes especializados são registrados em EXECUTORS e podem crescer sem
 * reescrever o núcleo.
 */
import { aiGateway } from "@/lib/ai/gateway.server";

export type AssistantActionInput = {
  type:
    | "create_task"
    | "update_task"
    | "complete_task"
    | "delete_task"
    | "save_memory"
    | "delete_memory"
    | "create_automation"
    | "toggle_automation"
    | "delete_automation";
  [k: string]: unknown;
};

export type ExecutedAction = {
  type: string;
  ok: boolean;
  label: string;
  entity?: string;
  entityId?: string;
  error?: string;
};

export type Suggestion = { label: string; prompt: string };

export type AssistantPlan = {
  reply: string;
  intent: string;
  actions: AssistantActionInput[];
  suggestions: Suggestion[];
  needsClarification?: string | null;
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
};

export async function loadContext(supabase: any, userId: string): Promise<AssistantContext> {
  const now = new Date();
  const soon = new Date(now.getTime() + 21 * 86400000).toISOString();
  const [tasks, appts, autos, mems] = await Promise.all([
    supabase.from("tasks").select("id,title,description,status,priority,due_date").eq("user_id", userId)
      .order("due_date", { ascending: true, nullsFirst: false }).limit(60),
    supabase.from("appointments").select("id,title,starts_at,status,priority").eq("user_id", userId)
      .gte("starts_at", new Date(now.getTime() - 86400000).toISOString()).lte("starts_at", soon)
      .order("starts_at").limit(40),
    supabase.from("assistant_automations").select("id,name,description,schedule_kind,weekday,run_time,action_kind,status,next_run_at")
      .eq("user_id", userId).order("created_at", { ascending: false }).limit(40),
    supabase.from("assistant_memories").select("id,key,value,category").eq("user_id", userId)
      .order("pinned", { ascending: false }).order("updated_at", { ascending: false }).limit(60),
  ]);
  return {
    now: now.toISOString(),
    timezone: "America/Sao_Paulo",
    tasks: tasks.data ?? [],
    appointments: appts.data ?? [],
    automations: autos.data ?? [],
    memories: mems.data ?? [],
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
14. PESQUISADOR: quando houver bloco PESQUISA WEB, baseie os fatos externos NELE, cite as fontes usadas com link e separe "o que é confirmado", "o que as fontes indicam" e "o que permanece incerto".
15. ANALISTA: com dados, aponte padrões, inconsistências e métricas calculadas; nunca invente números ausentes.
16. CRIADOR: entregue o artefato pedido (texto, plano, roteiro, prompt, especificação) já pronto para uso.
17. PROGRAMAÇÃO: explique o problema, entregue código correto e comente apenas o essencial.

ANTI-ALUCINAÇÃO:
18. Nunca fabrique estatísticas, estudos, links, citações, nomes, números ou acontecimentos.
19. Sem evidência suficiente, escreva: "Não tenho informação suficiente para afirmar isso com segurança." Se as fontes divergirem, diga "As fontes divergem sobre esse ponto." e explique a divergência.
20. Diferencie fato confirmado, informação provável, estimativa, hipótese e opinião. Deixe estimativas explícitas.
21. Quando a informação vier da BASE DE CONHECIMENTO NEXORA, trate-a como fonte oficial interna. Quando vier de um arquivo/texto enviado, diga "o documento afirma" em vez de apresentar como análise sua.

FORMATO E SEGURANÇA:
22. Resposta curta para pergunta simples; profunda só quando o assunto exigir. Evite listas desnecessárias.
23. Não peça esclarecimento quando conseguir resolver com o que já tem.
24. Recuse apenas conteúdo perigoso ou ilegal, oferecendo alternativa segura.`;


function safeJson(text: string): any | null {
  const cleaned = text.replace(/```json|```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { return null; }
}

export async function planTurn(params: {
  userId: string;
  message: string;
  history: { role: string; content: string }[];
  context: AssistantContext;
  /** blocos extras (pesquisa web, base de conhecimento, arquivos) */
  extraBlocks?: string[];
  /** modo escolhido pelo Intelligence Router */
  mode?: string;
}): Promise<AssistantPlan> {
  const ctxBlock = `DATA/HORA ATUAL: ${new Date(params.context.now).toLocaleString("pt-BR", { timeZone: params.context.timezone })} (${params.context.timezone})
MODO SUGERIDO PELO ROTEADOR: ${params.mode ?? "conversa"}
CONTEXTO (JSON): ${JSON.stringify({
    tasks: params.context.tasks,
    appointments: params.context.appointments,
    automations: params.context.automations,
    memories: params.context.memories,
  })}${(params.extraBlocks ?? []).filter(Boolean).map((b) => `\n\n${b}`).join("")}`;


  try {
    const res = await aiGateway.generate({
      userId: params.userId,
      taskType: "medium",
      flow: "assistant",
      brainName: "Assistente Nexora",
      request: {
        system: `${SYSTEM}\n\n${ctxBlock}`,
        messages: [
          ...params.history.slice(-14).map((m) => ({
            role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
            content: m.content,
          })),
          { role: "user" as const, content: params.message },
        ],
        temperature: 0.4,
      },
    });
    const parsed = safeJson(res.text);
    if (parsed?.nativeFallback) return fallbackPlan(params.message, params.context);
    if (parsed?.reply) {
      return {
        reply: String(parsed.reply),
        intent: String(parsed.intent ?? "conversar"),
        actions: Array.isArray(parsed.actions) ? parsed.actions.slice(0, 8) : [],
        suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions.slice(0, 3) : [],
        needsClarification: parsed.needsClarification ?? null,
      };
    }
    if (res.text.trim()) {
      return { reply: res.text.trim(), intent: "conversar", actions: [], suggestions: [] };
    }
  } catch (err) {
    console.error("[assistant] plan failed", err);
  }
  return fallbackPlan(params.message, params.context);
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

type ExecCtx = { supabase: any; userId: string; conversationId: string | null };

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
  async create_automation(a, c) {
    const name = String(a.name ?? "").trim();
    const kinds = ["daily_organization", "weekly_review", "reminder", "task_followup", "planning", "custom_prompt"];
    const action_kind = kinds.includes(a.action_kind) ? a.action_kind : "custom_prompt";
    const schedule_kind = ["daily", "weekly", "once", "manual"].includes(a.schedule_kind) ? a.schedule_kind : "daily";
    if (!name) return { type: "create_automation", ok: false, label: "Criar automação", error: "Nome ausente" };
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
    const { data, error } = await c.supabase.from("assistant_automations")
      .update({ status }).eq("id", a.id).eq("user_id", c.userId).select("id,schedule_kind,weekday,run_time,run_at,timezone").single();
    if (error) return { type: "toggle_automation", ok: false, label: "Alterar automação", error: error.message };
    if (status === "active") {
      await c.supabase.from("assistant_automations")
        .update({ next_run_at: computeNextRun(data as AutomationRow) }).eq("id", a.id).eq("user_id", c.userId);
    }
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
  source: "schedule" | "manual",
): Promise<{ status: "success" | "error"; output?: string; error?: string }> {
  try {
    const ctx = await loadContext(supabase, userId);
    const pending = ctx.tasks.filter((t) => t.status !== "completed");
    const today = tzParts(new Date(), ctx.timezone).date;
    let output = "";

    switch (automation.action_kind) {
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
      default: {
        const prompt = String(automation.action_payload?.prompt ?? automation.description ?? automation.name);
        const plan = await planTurn({ userId, message: prompt, history: [], context: ctx });
        output = plan.reply;
      }
    }

    const nowIso = new Date().toISOString();
    const next = automation.schedule_kind === "once" ? null : computeNextRun(automation as AutomationRow);
    await supabase.from("assistant_automations").update({
      last_run_at: nowIso, last_run_status: "success", last_error: null,
      next_run_at: next,
      status: automation.schedule_kind === "once" ? "paused" : automation.status,
    }).eq("id", automation.id).eq("user_id", userId);

    await supabase.from("assistant_automation_runs").insert({
      automation_id: automation.id, user_id: userId, status: "success", output, trigger_source: source,
    });
    await supabase.from("assistant_activity").insert({
      user_id: userId, action: "run_automation", entity: "automation", entity_id: automation.id,
      summary: `Executou a automação "${automation.name}"`, result: "ok",
    });
    return { status: "success", output };
  } catch (err: any) {
    const msg = err?.message ?? "Falha ao executar automação";
    await supabase.from("assistant_automations").update({
      last_run_at: new Date().toISOString(), last_run_status: "error", last_error: msg,
      next_run_at: computeNextRun(automation as AutomationRow),
    }).eq("id", automation.id).eq("user_id", userId);
    await supabase.from("assistant_automation_runs").insert({
      automation_id: automation.id, user_id: userId, status: "error", error: msg, trigger_source: source,
    });
    await supabase.from("assistant_activity").insert({
      user_id: userId, action: "run_automation", entity: "automation", entity_id: automation.id,
      summary: `Falhou ao executar "${automation.name}"`, result: "error", details: { error: msg },
    });
    return { status: "error", error: msg };
  }
}
