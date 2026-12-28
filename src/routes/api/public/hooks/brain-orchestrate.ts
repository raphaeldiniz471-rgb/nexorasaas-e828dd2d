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

function routeScenario(scenario: string): { key: string; brains: Array<{ name: string; flow: string }> } {
  for (const r of ROUTES) if (r.match.test(scenario)) {
    const key = r.match.source.split("|")[0].replace(/[^a-z]/gi, "") || "generic";
    return { key, brains: r.brains };
  }
  return { key: "default", brains: DEFAULT_BRAINS };
}

const FLOW_BY_BRAIN: Record<string, string> = {
  project_creator: "project_generation",
  site_builder: "site_generation",
  marketing_brain: "marketing_generation",
  creative_creator: "creative_generation",
  video_creator: "video_generation",
  assistant_brain: "assistant",
  chatbot_brain: "conversation",
};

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

        const routed = routeScenario(scenario);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // FASE 9.2 — se cliente não forneceu brains, tenta usar melhor equipe histórica.
        let scenarioKey = routed.key;
        let teamSource: "learned" | "default" | "manual" | "explored" = "default";
        let selected: Array<{ name: string; flow: string }>;
        // FASE 9.5 — baseline para governança/regressão.
        let baselineHash: string | null = null;
        let baselineQuality: number | null = null;
        if (body.brains && body.brains.length > 0) {
          selected = body.brains.map((n) => ({ name: n, flow: FLOW_BY_BRAIN[n] ?? n }));
          scenarioKey = "manual";
          teamSource = "manual";
        } else {
          const { data: learned } = await supabaseAdmin
            .from("nexora_brain_teams")
            .select("brains, avg_quality, runs")
            .eq("scenario_key", routed.key)
            .gte("runs", 1)
            .order("avg_quality", { ascending: false })
            .limit(1);
          const top = (learned ?? [])[0] as { brains: string[]; avg_quality: number; runs: number } | undefined;
          if (top && top.brains?.length >= 2) {
            selected = top.brains.map((n) => ({ name: n, flow: FLOW_BY_BRAIN[n] ?? n }));
            teamSource = "learned";
            baselineHash = [...top.brains].sort().join(",");
            baselineQuality = top.avg_quality;
          } else {
            selected = routed.brains;
          }

          // FASE 9.4 — Exploração autônoma (epsilon-greedy). Com prob=0.2 e após >=3 runs
          // testa variante: adiciona o melhor cérebro fora da equipe OU remove o pior.
          const shouldExplore = top && top.runs >= 3 && Math.random() < 0.2;
          if (shouldExplore) {
            const { data: contribRows } = await supabaseAdmin
              .from("nexora_brain_contributions")
              .select("brain, avg_quality, runs")
              .eq("scenario_key", routed.key)
              .gte("runs", 1);
            const contribs = (contribRows ?? []) as Array<{ brain: string; avg_quality: number; runs: number }>;
            const currentNames = new Set(selected.map((s) => s.name));
            const outsiders = contribs.filter((c) => !currentNames.has(c.brain)).sort((a, b) => b.avg_quality - a.avg_quality);
            const insiders = contribs.filter((c) => currentNames.has(c.brain)).sort((a, b) => a.avg_quality - b.avg_quality);
            if (outsiders[0] && outsiders[0].avg_quality >= 0.9) {
              const add = outsiders[0].brain;
              selected = [...selected, { name: add, flow: FLOW_BY_BRAIN[add] ?? add }];
              teamSource = "explored";
            } else if (insiders[0] && selected.length > 2 && insiders[0].avg_quality < 0.85) {
              selected = selected.filter((s) => s.name !== insiders[0].brain);
              teamSource = "explored";
            }
          }
        }



        const { composeNativeResponse } = await import("@/lib/brain-native-response.server");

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

        // FASE 9.2 — Team learning: upsert combinação usada com métricas.
        const teamBrains = contributions.map((c) => c.brain).sort();
        const teamHash = teamBrains.join(",");
        const { data: existingTeam } = await supabaseAdmin
          .from("nexora_brain_teams")
          .select("id, runs, avg_quality, best_quality")
          .eq("scenario_key", scenarioKey)
          .eq("team_hash", teamHash)
          .maybeSingle();
        const prev = existingTeam as { id: string; runs: number; avg_quality: number; best_quality: number } | null;
        if (prev) {
          const newRuns = prev.runs + 1;
          const newAvg = (prev.avg_quality * prev.runs + avgQuality) / newRuns;
          await supabaseAdmin
            .from("nexora_brain_teams")
            .update({
              runs: newRuns,
              avg_quality: +newAvg.toFixed(4),
              best_quality: Math.max(prev.best_quality, bestQuality),
              last_quality: +avgQuality.toFixed(4),
              updated_at: new Date().toISOString(),
            } as never)
            .eq("id", prev.id);
        } else {
          await supabaseAdmin.from("nexora_brain_teams").insert({
            scenario_key: scenarioKey,
            brains: teamBrains,
            team_hash: teamHash,
            runs: 1,
            avg_quality: +avgQuality.toFixed(4),
            best_quality: +bestQuality.toFixed(4),
            last_quality: +avgQuality.toFixed(4),
          } as never);
        }

        // FASE 9.4 — Contribution learning por cérebro no cenário.
        const { data: contribExisting } = await supabaseAdmin
          .from("nexora_brain_contributions")
          .select("id, brain, runs, avg_quality, best_quality, avg_latency_ms")
          .eq("scenario_key", scenarioKey)
          .in("brain", contributions.map((c) => c.brain));
        const contribMap = new Map(
          ((contribExisting ?? []) as Array<{ id: string; brain: string; runs: number; avg_quality: number; best_quality: number; avg_latency_ms: number }>).map(
            (r) => [r.brain, r],
          ),
        );
        await Promise.all(
          contributions.map(async (c) => {
            const prev = contribMap.get(c.brain);
            if (prev) {
              const newRuns = prev.runs + 1;
              await supabaseAdmin
                .from("nexora_brain_contributions")
                .update({
                  runs: newRuns,
                  avg_quality: +((prev.avg_quality * prev.runs + c.confidence) / newRuns).toFixed(4),
                  best_quality: Math.max(prev.best_quality, c.confidence),
                  avg_latency_ms: +((prev.avg_latency_ms * prev.runs + c.latencyMs) / newRuns).toFixed(1),
                  last_quality: +c.confidence.toFixed(4),
                  updated_at: new Date().toISOString(),
                } as never)
                .eq("id", prev.id);
            } else {
              await supabaseAdmin.from("nexora_brain_contributions").insert({
                scenario_key: scenarioKey,
                brain: c.brain,
                runs: 1,
                avg_quality: +c.confidence.toFixed(4),
                best_quality: +c.confidence.toFixed(4),
                avg_latency_ms: c.latencyMs,
                last_quality: +c.confidence.toFixed(4),
              } as never);
            }
          }),
        );

        // Autoavaliação: melhor e pior contribuidor, sugestão de evolução.
        const sortedByQ = contributions.slice().sort((a, b) => b.confidence - a.confidence);
        const bestBrain = sortedByQ[0];
        const worstBrain = sortedByQ[sortedByQ.length - 1];
        const suggestions: string[] = [];
        if (worstBrain && worstBrain.confidence < 0.85 && contributions.length > 2) {
          suggestions.push(`Considerar remover ${worstBrain.brain} (q=${worstBrain.confidence.toFixed(2)}).`);
        }
        if (bestBrain && bestBrain.confidence >= 0.95) {
          suggestions.push(`Reforçar peso de ${bestBrain.brain} (q=${bestBrain.confidence.toFixed(2)}).`);
        }
        // Descoberta: se média < 0.95, sugerir cérebro externo top do cenário.
        if (avgQuality < 0.95) {
          const { data: outsiderRows } = await supabaseAdmin
            .from("nexora_brain_contributions")
            .select("brain, avg_quality, runs")
            .eq("scenario_key", scenarioKey)
            .gte("runs", 1)
            .order("avg_quality", { ascending: false })
            .limit(5);
          const currentSet = new Set(contributions.map((c) => c.brain));
          const outsider = ((outsiderRows ?? []) as Array<{ brain: string; avg_quality: number; runs: number }>)
            .find((o) => !currentSet.has(o.brain) && o.avg_quality >= avgQuality);
          if (outsider) suggestions.push(`Testar adicionar ${outsider.brain} (histórico q=${outsider.avg_quality.toFixed(2)}).`);
        }
        const selfEvaluation = {
          bestContributor: bestBrain ? { brain: bestBrain.brain, quality: bestBrain.confidence } : null,
          worstContributor: worstBrain ? { brain: worstBrain.brain, quality: worstBrain.confidence } : null,
          delta: bestBrain && worstBrain ? +(bestBrain.confidence - worstBrain.confidence).toFixed(3) : 0,
          suggestions,
        };

        // Strategy Memory: registra estratégia vencedora para o cenário.
        await supabaseAdmin.from("nexora_brain_execution_memory").insert({
          brain_id: "brain_strategy",
          task_ref: `strategy:${scenarioKey}`,
          decisions: [`team=${teamHash}`, `source=${teamSource}`] as never,
          errors: worstBrain && worstBrain.confidence < 0.85 ? [`weak:${worstBrain.brain}`] as never : [] as never,
          improvements: suggestions as never,
          alternatives: [] as never,
          duration_ms: Date.now() - started,
          quality: avgQuality,
          confidence: avgQuality,
          used_gateway: false,
        } as never);

        // FASE 9.5 — Governança: proposta + regressão (compara variante x baseline).
        let governance: {
          proposal: null | { baseline: string; variant: string; baselineQuality: number; variantQuality: number; delta: number; decision: string; reason: string };
        } = { proposal: null };
        if (teamSource === "explored" && baselineHash && baselineHash !== teamHash && baselineQuality !== null) {
          const delta = +(avgQuality - baselineQuality).toFixed(4);
          const decision = delta >= 0.01 ? "approved" : delta <= -0.02 ? "rejected" : "trial";
          const reason =
            decision === "approved" ? "Variante superou baseline (>=+0.01)."
            : decision === "rejected" ? "Regressão detectada; baseline preservada."
            : "Diferença dentro da margem; manter em observação.";
          await supabaseAdmin.from("nexora_brain_governance_proposals").insert({
            scenario_key: scenarioKey,
            baseline_hash: baselineHash,
            variant_hash: teamHash,
            baseline_quality: baselineQuality,
            variant_quality: +avgQuality.toFixed(4),
            delta,
            decision,
            reason,
            meta: { participants: teamBrains } as never,
          } as never);
          governance = {
            proposal: {
              baseline: baselineHash,
              variant: teamHash,
              baselineQuality: +baselineQuality.toFixed(4),
              variantQuality: +avgQuality.toFixed(4),
              delta,
              decision,
              reason,
            },
          };
        }

        // FASE 9.5 — Especializações emergentes: brain com runs>=3 e avg>=0.95 no cenário.
        const specializedNow: Array<{ brain: string; label: string; quality: number }> = [];
        for (const c of contributions) {
          if (c.confidence < 0.9) continue;
          const { data: cRow } = await supabaseAdmin
            .from("nexora_brain_contributions")
            .select("runs, avg_quality, best_quality")
            .eq("scenario_key", scenarioKey)
            .eq("brain", c.brain)
            .maybeSingle();
          const cr = cRow as { runs: number; avg_quality: number; best_quality: number } | null;
          if (cr && cr.runs >= 3 && cr.avg_quality >= 0.95) {
            const label = `${scenarioKey}_specialist`;
            const stability = +(1 - Math.abs(cr.best_quality - cr.avg_quality)).toFixed(3);
            await supabaseAdmin
              .from("nexora_brain_specializations")
              .upsert({
                brain: c.brain,
                scenario_key: scenarioKey,
                label,
                runs: cr.runs,
                avg_quality: +cr.avg_quality.toFixed(4),
                stability,
                updated_at: new Date().toISOString(),
              } as never, { onConflict: "brain,scenario_key" });
            specializedNow.push({ brain: c.brain, label, quality: cr.avg_quality });
          }
        }

        const { data: specsRows } = await supabaseAdmin
          .from("nexora_brain_specializations")
          .select("brain, scenario_key, label, runs, avg_quality, stability")
          .order("avg_quality", { ascending: false })
          .limit(20);

        // Reputação por cenário (maturidade).
        const { data: matRows } = await supabaseAdmin
          .from("nexora_brain_contributions")
          .select("brain, scenario_key, runs, avg_quality, best_quality")
          .gte("runs", 1);
        const maturity: Record<string, { scenarios: number; avg: number; runs: number }> = {};
        for (const r of (matRows ?? []) as Array<{ brain: string; scenario_key: string; runs: number; avg_quality: number }>) {
          const m = (maturity[r.brain] ??= { scenarios: 0, avg: 0, runs: 0 });
          m.scenarios += 1;
          m.avg += r.avg_quality;
          m.runs += r.runs;
        }
        const brainMaturity = Object.entries(maturity)
          .map(([brain, m]) => ({ brain, scenarios: m.scenarios, runs: m.runs, avg: +(m.avg / m.scenarios).toFixed(3) }))
          .sort((a, b) => b.avg - a.avg);




        // Team ranking global.
        const { data: teamsRows } = await supabaseAdmin
          .from("nexora_brain_teams")
          .select("scenario_key, brains, runs, avg_quality, best_quality")
          .order("avg_quality", { ascending: false })
          .limit(10);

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
              teamStrategy: { scenarioKey, source: teamSource, brains: teamBrains },
              teamRanking: teamsRows ?? [],
              selfEvaluation,
              governance,
              specializations: specsRows ?? [],
              specializedNow,
              brainMaturity,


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
