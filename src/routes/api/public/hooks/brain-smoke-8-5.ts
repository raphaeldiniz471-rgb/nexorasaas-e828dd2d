/**
 * FASE 8.5 — Smoke test do ciclo cognitivo real.
 * Dispara composeNativeResponse + logCall + execution_memory + selfGrowth para
 * os 3 cérebros principais e retorna evidências.
 */
import { createFileRoute } from "@tanstack/react-router";

type BrainSpec = { brainName: string; flow: string; prompt: string };

const SPECS: BrainSpec[] = [
  { brainName: "project_creator", flow: "project_generation", prompt: "Crie um SaaS completo de gestão financeira para pequenas empresas." },
  { brainName: "creative_creator", flow: "creative_generation", prompt: "Crie um criativo premium da Nexora para TikTok." },
  { brainName: "site_builder", flow: "site_generation", prompt: "Crie uma landing page SaaS premium." },
  { brainName: "assistant_brain", flow: "assistant", prompt: "Explique como organizar as tarefas do dia usando a Nexora." },
  { brainName: "chatbot_brain", flow: "conversation", prompt: "Cliente pergunta: qual é o plano ideal para começar?" },
  { brainName: "marketing_brain", flow: "marketing_generation", prompt: "Crie uma estratégia de funil para lançar um SaaS de gestão." },
  { brainName: "video_creator", flow: "video_generation", prompt: "Escreva o roteiro de um vídeo curto sobre produtividade com IA." },
];

export const Route = createFileRoute("/api/public/hooks/brain-smoke-8-5")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apikey =
          request.headers.get("apikey") ??
          request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
        const expected =
          process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY;
        if (!apikey || !expected || apikey !== expected) {
          return new Response(JSON.stringify({ error: "unauthorized" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }

        const { composeNativeResponse } = await import(
          "@/lib/brain-native-response.server"
        );
        const { supabaseAdmin } = await import(
          "@/integrations/supabase/client.server"
        );

        const results: unknown[] = [];
        for (const s of SPECS) {
          const brainId = `brain_${s.brainName.toLowerCase()}`;
          const started = Date.now();
          const native = await composeNativeResponse({
            brainId,
            domain: s.flow,
            objective: s.flow,
            prompt: s.prompt,
          });
          const latency = Date.now() - started;

          // Log em ai_gateway_calls (mesma telemetria do gateway).
          await supabaseAdmin.from("ai_gateway_calls").insert({
            user_id: null,
            task_type: "medium",
            provider: native.passed ? "lovable" : "none",
            model: native.passed ? "native-brain" : "none",
            status: native.passed ? "ok" : "error",
            latency_ms: latency,
            attempt: 0,
            brain: s.brainName,
            flow: s.flow,
            native: native.passed,
            quality: native.confidence,
          } as never);

          // Execution memory.
          await supabaseAdmin
            .from("nexora_brain_execution_memory")
            .insert({
              brain_id: brainId,
              task_ref: s.flow,
              decisions: [
                `native:blocks=${native.used.blocks}`,
                `templates=${native.used.templates}`,
                `patterns=${native.used.patterns}`,
                `components=${native.used.components}`,
              ] as never,
              errors: [] as never,
              improvements: [] as never,
              alternatives: [] as never,
              duration_ms: latency,
              quality: native.confidence,
              confidence: native.confidence,
              used_gateway: !native.passed,
            } as never);

          // Self-growth ingest.
          if (native.passed) {
            try {
              const sg = await import("@/lib/brain-self-growth.server");
              await sg.knowledgeFactoryIngest({
                brainId,
                brainName: s.brainName,
                task: s.flow,
                output: native.text,
                quality: native.confidence,
              });
              await sg.selfGrowthTick(s.brainName);
            } catch (e) {
              console.warn("[smoke-8.5] selfGrowth failed", (e as Error).message);
            }
          }

          results.push({
            brain: s.brainName,
            flow: s.flow,
            passed: native.passed,
            confidence: native.confidence,
            used: native.used,
            textPreview: native.text.slice(0, 200),
            latencyMs: latency,
          });
        }

        // AGB tick por cérebro (opcional).
        try {
          const agb = await import("@/lib/brain-agb.server");
          for (const s of SPECS) {
            await agb.agbTick(s.brainName).catch(() => undefined);
          }
        } catch { /* noop */ }


        return new Response(JSON.stringify({ ok: true, results }, null, 2), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
