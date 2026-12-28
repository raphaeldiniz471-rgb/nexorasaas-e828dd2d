import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveAssistantLevelState } from "@/lib/assistant-level.functions";
import { codeResultSchema, codeSummary } from "@/lib/assistant/code/present";

// ------------------------------------------------------------- conversas

export const listConversations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("assistant_conversations")
      .select("id,title,last_message_at,archived")
      .eq("user_id", context.userId)
      .eq("archived", false)
      .order("last_message_at", { ascending: false })
      .limit(40);
    if (error) throw error;
    return data ?? [];
  });

export const createConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ title: z.string().max(120).optional() }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("assistant_conversations")
      .insert({ user_id: context.userId, title: data.title || "Nova conversa" })
      .select("id,title,last_message_at")
      .single();
    if (error) throw error;
    return row;
  });

export const deleteConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("assistant_conversations").delete().eq("id", data.id).eq("user_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

export const renameConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), title: z.string().min(1).max(120) }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("assistant_conversations").update({ title: data.title }).eq("id", data.id).eq("user_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

/** Histórico paginado (mais recentes primeiro, devolvidos em ordem cronológica). */
export const listMessages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    conversationId: z.string().uuid(),
    before: z.string().optional(),
    limit: z.number().int().min(5).max(60).default(25),
  }).parse(d))
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("assistant_messages")
      .select("id,role,content,actions,metadata,created_at")

      .eq("user_id", context.userId)
      .eq("conversation_id", data.conversationId)
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (data.before) q = q.lt("created_at", data.before);
    const { data: rows, error } = await q;
    if (error) throw error;
    const list = (rows ?? []).slice().reverse();
    return { messages: list, hasMore: (rows ?? []).length === data.limit };
  });

// ------------------------------------------------------------------ turno

export const sendAssistantMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    conversationId: z.string().uuid().nullable().optional(),
    message: z.string().max(6000).default(""),
    voiceMode: z.boolean().optional(),
    attachments: z.array(z.object({
      name: z.string().max(200),
      type: z.string().max(100),
      dataUrl: z.string().max(4_000_000).optional(),
      text: z.string().max(20_000).optional(),
    })).max(4).optional(),
    codeResult: codeResultSchema.optional(),
  }).refine((v) => v.message.trim().length > 0 || (v.attachments?.length ?? 0) > 0, "mensagem vazia").parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const agent = await import("@/lib/assistant/agent.server");
    const { superviseRead, assertConversationOwner } = await import("@/lib/talk-core/integration");

    const attachments = data.attachments ?? [];
    const images = attachments.filter((a) => a.dataUrl);
    const texts = attachments.filter((a) => a.text);
    const { isProtocolRequest, sanitizeProtocolText } = await import("@/lib/assistant/protocol-synth");
    const rawVisible = data.message.trim() || (images.length ? "Analise a imagem enviada." : "Analise o arquivo enviado.");
    // Credentials pasted into chat never reach history, research or model context.
    const sensitive = (s: string) => isProtocolRequest(s) || /\bcurl\b|authorization\s*:|bearer\s|api[-_ ]?key|x-api|\btoken\b/i.test(s);
    const visibleText = sensitive(rawVisible) ? sanitizeProtocolText(rawVisible) : rawVisible;
    const brainMessage = [
      visibleText,
      ...texts.map((t) => `\n\n[Arquivo: ${t.name}]\n${t.text && sensitive(t.text) ? sanitizeProtocolText(t.text) : t.text}`),
      images.length ? `\n\n[${images.length} imagem(ns) anexada(s)]` : "",
    ].join("");

    // 1. conversa (cria quando necessário)
    let conversationId = data.conversationId ?? null;
    if (conversationId) await assertConversationOwner(supabase, conversationId, userId);
    if (!conversationId) {
      const { data: conv, error } = await supabase
        .from("assistant_conversations")
        .insert({ user_id: userId, title: visibleText.slice(0, 60) })
        .select("id").single();
      if (error) throw error;
      conversationId = conv.id;
    }

    // 2. persiste a mensagem do usuário
    const { data: userMsg, error: umErr } = await supabase.from("assistant_messages").insert({
      conversation_id: conversationId, user_id: userId, role: "user", content: visibleText,
      metadata: { attachments: attachments.map((a) => ({ name: a.name, type: a.type, dataUrl: a.dataUrl ?? null })) } as never,
    }).select("id,role,content,actions,metadata,created_at").single();
    if (umErr) throw umErr;


    // 3. contexto + histórico
    const [ctx, history] = await Promise.all([
      agent.loadContext(supabase, userId),
      supabase.from("assistant_messages").select("role,content")
        .eq("conversation_id", conversationId).eq("user_id", userId).order("created_at", { ascending: false }).limit(15),
    ]);
    const historyList = (history.data ?? []).slice().reverse().slice(0, -1);
    const protocolMode = !data.voiceMode && !images.length && isProtocolRequest(brainMessage, historyList);
    // Cálculo já executado no ambiente isolado da tela: a resposta é só a formatação nativa desse resultado.
    const codeResult = !data.voiceMode && !images.length && !protocolMode ? data.codeResult ?? null : null;

    // 3.1 Intelligence Router — decide fontes automaticamente
    const startedAt = Date.now();
    const { routeRequest } = await import("@/lib/assistant/router.server");
    const route = routeRequest(brainMessage, { hasHistory: historyList.length > 0 });
    const { detectIntent } = await import("@/lib/assistant/intents.server");
    const generativeIntent = detectIntent(brainMessage);

    const extraBlocks: string[] = [];
    // Nexora Talk: resposta falada, direta e completa (sem markdown/listas) — menos texto = voz sai antes.
    if (data.voiceMode) extraBlocks.push("MODO VOZ (prioridade sobre qualquer regra de formato acima): você está conversando em voz alta. Responda primeiro a resposta direta, depois no máximo 2 frases de explicação simples, como uma pessoa falaria. Sem markdown, listas, links, siglas soltas ou menção a fontes/pesquisa/crítico. Se a pergunta parecer incompleta ou ambígua, ofereça 2 opções curtas para a pessoa escolher em vez de adivinhar.");
    let researchSources: { title: string; url: string; tier: number }[] = [];

    // Pesquisa, base Nexora, curso e nível rodam em paralelo (mesmo conteúdo, menos espera).
    const [researchOut, kbDocs, course, levelState] = await Promise.all([
      route.needsResearch && !generativeIntent && !protocolMode && !codeResult
        ? import("@/lib/assistant/research.server").then((m) =>
            Promise.race([
              m.research(route.queries).then((r) => ({ block: m.formatResearchBlock(r), r })),
              // Voz: busca ao vivo tem teto de 2,5 s; sem resultado, o cérebro responde direto.
              ...(data.voiceMode ? [new Promise<null>((res) => setTimeout(() => res(null), 2500))] : []),
            ]),
          )
        : Promise.resolve(null),
      route.needsNexoraKb && !generativeIntent && !protocolMode && !codeResult
        ? import("@/lib/assistant/knowledge.server").then((m) =>
            m.loadKnowledge(supabase, brainMessage).then((docs) => ({ block: m.formatKnowledgeBlock(docs), docs })),
          )
        : Promise.resolve(null),
      // Banco do curso de concurso selecionado (questões reais/adaptadas, aulas, leis) — sem IA externa.
      !generativeIntent && !data.voiceMode && !protocolMode
        ? import("@/lib/education/concursos.server").then((m) => m.courseKnowledge(userId, brainMessage)).catch(() => null)
        : Promise.resolve(null),
      resolveAssistantLevelState(userId),
    ]);
    if (researchOut) {
      extraBlocks.push(researchOut.block);
      researchSources = researchOut.r.hits.map((h) => ({ title: h.title, url: h.url, tier: h.tier }));
    }
    if (kbDocs?.block) extraBlocks.push(kbDocs.block);
    if (course?.text) extraBlocks.push(`${course.text}\nUse esta base para responder sobre o curso; cite a fonte e não invente banca, ano ou gabarito.`);

    // 4. plano (imagens → análise visual real)
    let plan = null as Awaited<ReturnType<typeof agent.planTurn>> | null;
    if (protocolMode) {
      const { consumeRateLimit, rateSubject } = await import("@/lib/security/rate-limit.server");
      if (!(await consumeRateLimit("ai:chat", rateSubject(userId))).allowed) throw new Error("Muitos pedidos de integração. Tente novamente em instantes.");
      const { levelAllows, capabilityDeniedMessage } = await import("@/lib/assistant/levels");
      const { routeForUser } = await import("@/lib/capabilities/router.server");
      const routed = await routeForUser(userId, "protocol_synth", { text: brainMessage, area: "assistant", level: levelState.effective });
      plan = routed.decision !== "executar" && routed.message
        ? { reply: routed.message, intent: "integracao_bloqueada", actions: [], suggestions: [] }
        : levelAllows(levelState.effective, "external_orchestration")
        ? await (await import("@/lib/assistant/protocol-synth.server")).synthesizeProtocolTurn(brainMessage, historyList)
        : { reply: `${capabilityDeniedMessage("external_orchestration")}\n\n[Ver planos](/planos)`, intent: "integracao_sem_nivel", actions: [], suggestions: [] };
    }
    if (!plan && codeResult) plan = { reply: codeSummary(codeResult.output), intent: "calculo_codigo", actions: [], suggestions: [] };
    if (!plan && images.length) {
      const { analyzeImages } = await import("@/lib/assistant/vision.server");
      const vision = await analyzeImages({
        message: data.message.trim(),
        images,
        extraText: texts.map((t) => `[Arquivo: ${t.name}]\n${t.text}`).join("\n\n"),
      });
      if (vision) {
        plan = { reply: vision, intent: "analisar_imagem", actions: [], suggestions: [] };
      }
    }
    if (!plan && !images.length) {
      const { handleSocialCommand } = await import("@/lib/social/commands.server");
      plan = (await handleSocialCommand(supabase, userId, data.message.trim()).catch(() => null)) as typeof plan;
    }
    let orchestration: unknown = null;
    if (!plan) {
    const supervised = await superviseRead("assistant", "plan_turn", () => agent.planTurn({
      userId,
      message: brainMessage,
      history: historyList,
      context: ctx,
      extraBlocks,
      mode: route.mode,
      level: levelState.effective,
      voiceMode: data.voiceMode,
    }), (result) => typeof result.reply === "string" && result.reply.trim().length > 0 && Array.isArray(result.actions));
    plan = supervised.output;
    orchestration = supervised.telemetry;
    }


    // 5. execução real + verificação
    const executed = plan.actions.length
      ? await agent.executeActions(plan.actions, { supabase, userId, conversationId, level: levelState.effective })
      : [];

    const failed = executed.filter((a) => !a.ok);
    let reply = plan.reply;
    let talkReason: string | null = null;
    if (data.voiceMode) {
      // Nexora Talk Core: fala limpa, status real das ações e motivo honesto se a IA estiver fora.
      const [{ finalizeVoiceTurn }, { aiHealth }] = await Promise.all([
        import("@/lib/talk-core/core"),
        import("@/lib/talk-core/gateway-health"),
      ]);
      const out = finalizeVoiceTurn({ reply, intent: plan.intent, executed: executed as never, aiHealth: aiHealth() });
      reply = out.speech;
      if (out.reason !== "answer") talkReason = out.reason;
    } else if (failed.length) {
      reply += `\n\n> Não consegui concluir ${failed.length} ação(ões). Você pode tentar novamente.`;
    }

    // 6. persiste resposta
    const { data: aiMsg, error: amErr } = await supabase.from("assistant_messages").insert({
      conversation_id: conversationId, user_id: userId, role: "assistant", content: reply,
      actions: { executed, suggestions: plan.suggestions, ...(plan.protocol ? { protocol: plan.protocol } : {}), ...(codeResult && plan.intent === "calculo_codigo" ? { code: codeResult } : {}) } as never,
      metadata: { intent: plan.intent, mode: route.mode, sources: researchSources, orchestration } as never,
    }).select("id,role,content,actions,metadata,created_at").single();
    if (amErr) throw amErr;

    // 6.1 observabilidade interna + data da conversa, gravadas em paralelo.
    await Promise.all([
      supabase.from("assistant_turn_logs").insert({
        user_id: userId,
        conversation_id: conversationId,
        intent: plan.intent,
        mode: route.mode,
        researched: researchSources.length > 0,
        sources: researchSources as never,
        actions_count: executed.length,
        duration_ms: Date.now() - startedAt,
        error: [talkReason, ...failed.map((f) => f.error)].filter(Boolean).join(" | ").slice(0, 400) || null,
      }),
      supabase.from("assistant_conversations")
        .update({ last_message_at: new Date().toISOString() })
        .eq("id", conversationId).eq("user_id", userId),
    ]);

    return { conversationId, userMessage: userMsg, message: aiMsg, intent: plan.intent };
  });

// ----------------------------------------------------------------- memória

export const listMemories = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("assistant_memories").select("id,key,value,category,pinned,updated_at")
      .eq("user_id", context.userId).order("pinned", { ascending: false }).order("updated_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  });

export const saveMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid().optional(),
    key: z.string().min(1).max(80),
    value: z.string().min(1).max(8000),
    category: z.string().max(40).default("geral"),
    pinned: z.boolean().default(false),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const payload = {
      user_id: context.userId, key: data.key, value: data.value,
      category: data.category, pinned: data.pinned, source: "user",
    };
    const q = data.id
      ? context.supabase.from("assistant_memories").update(payload).eq("id", data.id).eq("user_id", context.userId).select("id").single()
      : context.supabase.from("assistant_memories").upsert(payload, { onConflict: "user_id,key" }).select("id").single();
    const { data: row, error } = await q;
    if (error) throw error;
    return row;
  });

export const deleteMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("assistant_memories").delete().eq("id", data.id).eq("user_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

export const clearMemories = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase.from("assistant_memories").delete().eq("user_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

// -------------------------------------------------------------- automações

const automationInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  schedule_kind: z.enum(["daily", "weekly", "once", "manual"]),
  weekday: z.number().int().min(0).max(6).nullable().optional(),
  run_time: z.string().regex(/^\d{2}:\d{2}$/).default("08:00"),
  run_at: z.string().optional(),
  action_kind: z.enum(["daily_organization", "weekly_review", "reminder", "task_followup", "planning", "custom_prompt", "owner_digest"]),
  action_payload: z.record(z.string(), z.unknown()).default({}),
  workflow_def: z.object({ steps: z.array(z.record(z.string(), z.unknown())).max(25) }).optional(),
});

export const listAutomations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("assistant_automations").select("*").eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  });

export const saveAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => automationInput.parse(d))
  .handler(async ({ data, context }) => {
    const { computeNextRun } = await import("@/lib/assistant/agent.server");
    const { levelAllows } = await import("@/lib/assistant/levels");
    const { hasHttpSteps } = await import("@/lib/assistant/http-request");
    if (hasHttpSteps(data.workflow_def)) throw new Error("Integrações HTTP precisam do formulário protegido e da revisão no Assistente.");
    if (data.id) {
      const { data: existing, error: readError } = await context.supabase.from("assistant_automations").select("workflow_def").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
      if (readError || !existing) throw new Error("Automação não encontrada.");
      if (hasHttpSteps(existing.workflow_def)) throw new Error("A configuração HTTP não pode ser substituída pelo editor de rotinas.");
    }
    const levelState = await resolveAssistantLevelState(context.userId);

    const steps = Array.isArray(data.workflow_def?.steps) ? data.workflow_def.steps : [];
    const complex = steps.length > 0;
    if (!levelAllows(levelState.effective, complex ? "complex_automation" : "simple_automation")) {
      throw new Response(complex ? "Automações complexas exigem o nível Plus." : "Automações exigem o nível Médio.", { status: 403 });
    }
    if (steps.length) {
      const { validateWorkflowDef } = await import("@/lib/assistant/workflow.server");
      const validation = validateWorkflowDef(data.workflow_def);
      if (!validation.ok) throw new Response(`Workflow inválido: ${validation.errors.join("; ")}`, { status: 400 });
    }

    const row = {
      user_id: context.userId,
      name: data.name,
      description: data.description ?? null,
      trigger_type: data.schedule_kind === "manual" ? "manual" : data.schedule_kind === "once" ? "once" : "schedule",
      schedule_kind: data.schedule_kind,
      weekday: data.schedule_kind === "weekly" ? (data.weekday ?? 0) : null,
      run_time: data.run_time,
      run_at: data.run_at ? new Date(data.run_at).toISOString() : null,
      timezone: "America/Sao_Paulo",
      action_kind: data.action_kind,
      action_payload: data.action_payload as never,
      required_level: complex ? "plus" : "medium",
      automation_kind: complex ? "complex" : "simple",
      workflow_def: (data.workflow_def ?? {}) as never,
    };
    const next_run_at = computeNextRun(row as never);
    const q = data.id
      ? context.supabase.from("assistant_automations").update({ ...row, next_run_at }).eq("id", data.id).eq("user_id", context.userId).select("id").single()
      : context.supabase.from("assistant_automations").insert({ ...row, next_run_at, status: "active" }).select("id").single();
    const { data: saved, error } = await q;
    if (error) throw error;
    await context.supabase.from("assistant_activity").insert({
      user_id: context.userId, action: data.id ? "update_automation" : "create_automation",
      entity: "automation", entity_id: saved.id,
      summary: `${data.id ? "Atualizou" : "Criou"} a automação "${data.name}"`, result: "ok",
    });
    return saved;
  });

export const toggleAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), status: z.enum(["active", "paused"]), confirmedExternal: z.boolean().optional(), updatedAt: z.string().max(100).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { computeNextRun } = await import("@/lib/assistant/agent.server");
    const { hasHttpSteps, assertHttpActivation } = await import("@/lib/assistant/http-request");
    const { data: current } = await context.supabase.from("assistant_automations").select("*")
      .eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (!current) throw new Error("Automação não encontrada.");
    if (hasHttpSteps(current.workflow_def) && data.status === "active") {
      const { levelAllows } = await import("@/lib/assistant/levels");
      if (!levelAllows((await resolveAssistantLevelState(context.userId)).effective, "external_orchestration")) throw new Error("Integrações externas exigem Plus.");
      assertHttpActivation(current, data.updatedAt, data.confirmedExternal);
    }
    const { data: row, error } = await context.supabase
      .from("assistant_automations").update({ status: data.status, next_run_at: data.status === "active" ? computeNextRun(current as never) : null, updated_at: new Date().toISOString() })
      .eq("id", data.id).eq("user_id", context.userId).eq("updated_at", current.updated_at)
      .select("id").maybeSingle();
    if (error) throw error;
    if (!row) throw new Error("A automação mudou; confira o estado antes de repetir.");
    return { ok: true };
  });

export const deleteAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("assistant_automations").delete().eq("id", data.id).eq("user_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

export const runAutomationNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { runAutomation } = await import("@/lib/assistant/agent.server");
    const { data: row, error } = await context.supabase
      .from("assistant_automations").select("*").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (error) throw error;
    if (!row) throw new Error("Automação não encontrada");
    const levelState = await resolveAssistantLevelState(context.userId);
    return runAutomation(context.supabase, context.userId, row, "manual", levelState.effective);
  });

export const listAutomationRuns = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ automationId: z.string().uuid().optional() }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    let q = context.supabase.from("assistant_automation_runs")
      .select("id,automation_id,status,output,error,trigger_source,created_at,output_json")
      .eq("user_id", context.userId).order("created_at", { ascending: false }).limit(30);
    if (data.automationId) q = q.eq("automation_id", data.automationId);
    const { data: rows, error } = await q;
    if (error) throw error;
    const { runDiagnosis } = await import("@/lib/assistant/run-diagnosis");
    // Metadata only: diagnosis replaces the raw output_json in the response.
    return (rows ?? []).map(({ output_json, ...r }) => ({ ...r, diagnosis: runDiagnosis({ ...r, output_json }) }));
  });

/** Telemetria dos últimos 7 dias: sucesso, falhas seguidas, duração e último diagnóstico. */
export const getAutomationHealth = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const { data: rows, error } = await context.supabase.from("assistant_automation_runs")
      .select("automation_id,status,error,output_json,created_at")
      .eq("user_id", context.userId).gte("created_at", since)
      .order("created_at", { ascending: false }).limit(500);
    if (error) throw error;
    const { buildHealthReport } = await import("@/lib/assistant/run-diagnosis");
    return buildHealthReport(rows ?? []);
  });

/** Executa automações vencidas do usuário quando solicitado pela interface. */
export const runDueAutomations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { runAutomation } = await import("@/lib/assistant/agent.server");
    const levelState = await resolveAssistantLevelState(context.userId);
    const { data: due } = await context.supabase
      .from("assistant_automations").select("*")
      .eq("user_id", context.userId).eq("status", "active")
      .not("next_run_at", "is", null)
      .lte("next_run_at", new Date().toISOString())
      .limit(5);
    let ran = 0;
    for (const row of due ?? []) {
      const res = await runAutomation(context.supabase, context.userId, row, "schedule", levelState.effective);
      if (res.status === "success") ran++;
    }
    return { ran, checked: (due ?? []).length };
  });

export const downloadAssistantArtifact = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: artifact, error } = await context.supabase.from("assistant_artifacts")
      .select("filename,mime_type,content_base64").eq("id", data.id).single();
    if (error || !artifact?.content_base64) throw new Response("Arquivo não encontrado.", { status: 404 });
    return artifact;
  });

// ---------------------------------------------------------------- atividade

export const listActivity = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("assistant_activity").select("id,action,entity,summary,result,created_at")
      .eq("user_id", context.userId).order("created_at", { ascending: false }).limit(60);
    if (error) throw error;
    return data ?? [];
  });
