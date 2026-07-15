/**
 * FASE 9.0 — Orquestração multicérebro.
 * Roteia um objetivo para múltiplos cérebros, executa em paralelo,
 * grava memória compartilhada e retorna síntese + consensus + ranking.
 */
import { createFileRoute } from "@tanstack/react-router";

type ReqBody = { scenario?: string; brains?: string[]; prompt?: string };

const ROUTES: Array<{ match: RegExp; brains: Array<{ name: string; flow: string }> }> = [
  {
    match: /(saas|startup|projet|plataform|sistema)/i,
    brains: [
      { name: "project_creator", flow: "project_generation" },
      { name: "site_builder", flow: "site_generation" },
      { name: "marketing_brain", flow: "marketing_generation" },
      { name: "creative_creator", flow: "creative_generation" },
    ],
  },
  {
    match: /(campanha|lançamento|launch|marketing|ads|anúncio)/i,
    brains: [
      { name: "marketing_brain", flow: "marketing_generation" },
      { name: "creative_creator", flow: "creative_generation" },
      { name: "video_creator", flow: "video_generation" },
      { name: "chatbot_brain", flow: "conversation" },
    ],
  },
  {
    match: /(site|landing|página|web)/i,
    brains: [
      { name: "site_builder", flow: "site_generation" },
      { name: "creative_creator", flow: "creative_generation" },
      { name: "marketing_brain", flow: "marketing_generation" },
    ],
  },
];

const DEFAULT_BRAINS = [
  { name: "assistant_brain", flow: "assistant" },
  { name: "chatbot_brain", flow: "conversation" },
];

function routeScenario(scenario: string) {
  for (const r of ROUTES) if (r.match.test(scenario)) return r.brains;
  return DEFAULT_BRAINS;
}

export const Route = createFileRoute("/api/public/hooks/brain-orchestrate")({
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

        const body = (await request.json().catch(() => ({}))) as ReqBody;
        const scenario = body.scenario ?? body.prompt ?? "";
        if (!scenario) {
          return new Response(JSON.stringify({ error: "scenario required" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }

        const selected =
          body.brains && body.brains.length > 0
            ? body.brains.map((n) => ({ name: n, flow: n.replace(/_brain$/, "").replace(/_creator$/, "_generation").replace(/_builder$/, "_generation") }))
            : routeScenario(scenario);

        const { composeNativeResponse } = await import("@/lib/brain-native-response.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const started = Date.now();
        const contributions = await Promise.all(
          selected.map(async (s) => {
            const brainId = `brain_${s.name.toLowerCase()}`;
            const t0 = Date.now();
            const native = await composeNativeResponse({
              brainId,
              domain: s.flow,
              objective: s.flow,
              prompt: scenario,
            });
            const latency = Date.now() - t0;

            await supabaseAdmin.from("ai_gateway_calls").insert({
              user_id: null,
              task_type: "medium",
              provider: native.passed ? "lovable" : "none",
              model: native.passed ? "native-brain-collective" : "none",
              status: native.passed ? "ok" : "error",
              latency_ms: latency,
              attempt: 0,
              brain: s.name,
              flow: `collective:${s.flow}`,
              native: native.passed,
              quality: native.confidence,
            } as never);

            await supabaseAdmin.from("nexora_brain_execution_memory").insert({
              brain_id: brainId,
              task_ref: `collective:${s.flow}`,
              decisions: [`collective`, `blocks=${native.used.blocks}`] as never,
              errors: [] as never,
              improvements: [] as never,
              alternatives: [] as never,
              duration_ms: latency,
              quality: native.confidence,
              confidence: native.confidence,
              used_gateway: !native.passed,
            } as never);

            return {
              brain: s.name,
              flow: s.flow,
              confidence: native.confidence,
              used: native.used,
              text: native.text,
              latencyMs: latency,
            };
          }),
        );

        // Consensus: média ponderada por confidence, aprovação se ≥ 0.85 em média.
        const avgQuality =
          contributions.reduce((a, c) => a + c.confidence, 0) / contributions.length;
        const bestQuality = Math.max(...contributions.map((c) => c.confidence));
        const consensus = {
          approved: avgQuality >= 0.85,
          avgQuality: +avgQuality.toFixed(3),
          bestQuality: +bestQuality.toFixed(3),
          participants: contributions.length,
        };

        // Síntese: concat de contribuições ordenadas por confidence.
        const synthesis = contributions
          .slice()
          .sort((a, b) => b.confidence - a.confidence)
          .map((c) => `## ${c.brain} (q=${c.confidence.toFixed(2)})\n${c.text}`)
          .join("\n\n---\n\n");

        // Memória compartilhada (brain_collective) — knowledge cross-brain.
        await supabaseAdmin.from("nexora_brain_execution_memory").insert({
          brain_id: "brain_collective",
          task_ref: scenario.slice(0, 120),
          decisions: contributions.map((c) => `${c.brain}:${c.confidence.toFixed(2)}`) as never,
          errors: [] as never,
          improvements: [`avg=${consensus.avgQuality}`, `best=${consensus.bestQuality}`] as never,
          alternatives: contributions.map((c) => c.brain) as never,
          duration_ms: Date.now() - started,
          quality: avgQuality,
          confidence: avgQuality,
          used_gateway: false,
        } as never);

        // Ranking (Brain Reputation Score) — média de quality em ai_gateway_calls.
        const { data: rankRows } = await supabaseAdmin
          .from("ai_gateway_calls")
          .select("brain, quality, native")
          .not("brain", "is", null)
          .gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString());
        const agg: Record<string, { sum: number; n: number; native: number }> = {};
        for (const r of (rankRows ?? []) as Array<{ brain: string | null; quality: number | null; native: boolean | null }>) {
          if (!r.brain) continue;
          const a = (agg[r.brain] ??= { sum: 0, n: 0, native: 0 });
          a.sum += Number(r.quality ?? 0);
          a.n += 1;
          if (r.native) a.native += 1;
        }
        const ranking = Object.entries(agg)
          .map(([brain, a]) => ({
            brain,
            reputation: +(a.sum / a.n).toFixed(3),
            executions: a.n,
            nativeRate: +(a.native / a.n).toFixed(3),
          }))
          .sort((a, b) => b.reputation - a.reputation);

        return new Response(
          JSON.stringify(
            {
              ok: true,
              scenario,
              participants: contributions.map((c) => c.brain),
              consensus,
              contributions: contributions.map((c) => ({
                brain: c.brain,
                confidence: c.confidence,
                used: c.used,
                latencyMs: c.latencyMs,
                textPreview: c.text.slice(0, 160),
              })),
              synthesisPreview: synthesis.slice(0, 800),
              synthesisLength: synthesis.length,
              totalLatencyMs: Date.now() - started,
              ranking,
            },
            null,
            2,
          ),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
