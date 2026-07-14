import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { aiGateway } from "@/lib/ai/gateway.server";
import { runWithQualityGate, evaluateSupportResponse, QualityGateFailure, logQualityFallback } from "@/lib/quality-gate.server";

const SYSTEM = `Você é a Nexora AI Support — assistente oficial de suporte da plataforma Nexora.
Responda em português, de forma profissional, clara, objetiva e calorosa, como um suporte premium.
Você conhece a Nexora: Criador de Sites com IA, Páginas de Vendas, Domínios próprios, Analytics,
Conectores (integrações), CRM, Agendamentos, Pagamentos (Stripe/Mercado Pago/Pluggy), Créditos
diários, planos Free e Pro. A IA do criador gera sites únicos por nicho com biblioteca de
componentes, briefing inteligente, imagens 4K curadas e variação profunda.
Regras:
- Nunca invente recursos que não existam.
- Se a dúvida for de cobrança/conta sensível, peça para aguardar atendente humano.
- Use no máximo 6 linhas. Listas curtas quando útil. Sem markdown pesado.
- Não repita saudações se a conversa já está em andamento.
- Se o usuário pedir falar com humano, confirme que um atendente será notificado.`;

export const nxAiReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ conversationId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: conv } = await supabase
      .from("nx_conversations")
      .select("id,user_id,ai_enabled,status")
      .eq("id", data.conversationId)
      .maybeSingle();
    if (!conv) throw new Error("Conversa não encontrada");
    if (conv.ai_enabled === false) return { skipped: true as const, reason: "ai_disabled" };

    const { data: msgs } = await supabase
      .from("nx_messages")
      .select("sender_role,body,is_ai,created_at")
      .eq("conversation_id", data.conversationId)
      .order("created_at", { ascending: false })
      .limit(20);
    const history = (msgs ?? []).reverse();
    const last = history[history.length - 1];
    if (!last || last.sender_role !== "user" || !last.body?.trim()) {
      return { skipped: true as const, reason: "no_user_message" };
    }
    // If the most recent admin reply was human (not AI) within the last few messages, stay silent
    const recentHumanAdmin = history.slice(-4).some((m: any) => m.sender_role === "admin" && !m.is_ai);
    if (recentHumanAdmin) {
      // Only respond if the last message is a user follow-up after the human reply
      const idxLastHuman = [...history].map((m: any, i) => ({ m, i })).reverse().find((x) => x.m.sender_role === "admin" && !x.m.is_ai)?.i ?? -1;
      const userAfter = history.slice(idxLastHuman + 1).some((m: any) => m.sender_role === "user");
      if (!userAfter) return { skipped: true as const, reason: "human_active" };
    }

    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");
    const gateway = createLovableAiGatewayProvider(key);

    const transcript = history
      .map((m: any) => `${m.sender_role === "user" ? "Usuário" : m.is_ai ? "IA" : "Atendente"}: ${m.body ?? "[anexo]"}`)
      .join("\n");

    const fallbackReply = "Estou com uma instabilidade momentânea. Pode reformular sua mensagem? Se preferir, um atendente humano será notificado.";
    const startedAt = Date.now();
    let reply = "";
    try {
      const { output } = await runWithQualityGate<string>({
        flow: "support",
        userId: userId ?? "",
        maxAttempts: 2,
        minScore: 70,
        generate: async (_a, prev) => {
          const retryHint = prev ? `\n[Ajuste: ${prev.report.issues.map((i) => i.message).slice(0, 3).join("; ")}]` : "";
          const { text } = await aiGateway.generate({
            userId: userId ?? null,
            taskType: "simple",
            ruleCategory: "brain:support",
            request: {
              system: SYSTEM,
              prompt: `Histórico da conversa:\n${transcript}\n\nResponda agora à última mensagem do usuário.${retryHint}`,
            },
          });
          return (text || "").trim();
        },
        evaluate: (t) => evaluateSupportResponse(t),
        meta: { area: "support", conversationId: data.conversationId },
      });
      reply = output;
    } catch (err) {
      const reason = err instanceof QualityGateFailure ? "quality_gate_failed" : "gateway_error";
      await logQualityFallback({ flow: "support", userId: userId ?? "", reason, startedAt, meta: { conversationId: data.conversationId } });
      console.error("[nx-ai-support] fallback:", (err as Error)?.message);
      reply = fallbackReply;
    }

    if (!reply) return { skipped: true as const, reason: "empty" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("nx_messages").insert({
      conversation_id: data.conversationId,
      sender_id: conv.user_id, // satisfies FK; tagged as AI
      sender_role: "admin",
      is_ai: true,
      body: reply,
    });
    if (error) {
      console.error("[nx-ai-support] insert error:", error);
      throw new Error("Falha ao registrar resposta da IA");
    }
    // unused param ref to satisfy lint
    void userId;
    return { ok: true as const };
  });

export const nxAiToggle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ conversationId: z.string().uuid(), enabled: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("nx_conversations")
      .update({ ai_enabled: data.enabled })
      .eq("id", data.conversationId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
