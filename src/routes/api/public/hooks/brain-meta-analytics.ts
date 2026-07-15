/**
 * FASE 9.6 — Meta-cognição do ecossistema.
 * Agrega dados de todas as camadas cognitivas e devolve gargalos,
 * equipes dominantes, rede de especialistas, ranking de conhecimento,
 * benchmark histórico e recomendações estratégicas.
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/brain-meta-analytics")({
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

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const [teamsRes, contribRes, specsRes, propRes, callsRes] = await Promise.all([
          supabaseAdmin.from("nexora_brain_teams").select("scenario_key, brains, runs, avg_quality, best_quality, updated_at"),
          supabaseAdmin.from("nexora_brain_contributions").select("scenario_key, brain, runs, avg_quality, best_quality, avg_latency_ms"),
          supabaseAdmin.from("nexora_brain_specializations").select("brain, scenario_key, label, runs, avg_quality, stability"),
          supabaseAdmin.from("nexora_brain_governance_proposals").select("scenario_key, decision, delta, created_at").order("created_at", { ascending: false }).limit(50),
          supabaseAdmin.from("ai_gateway_calls").select("brain, flow, quality, native, created_at").not("brain", "is", null).gte("created_at", new Date(Date.now() - 14 * 86400000).toISOString()),
        ]);

        type TeamRow = { scenario_key: string; brains: string[]; runs: number; avg_quality: number; best_quality: number; updated_at: string };
        type ContribRow = { scenario_key: string; brain: string; runs: number; avg_quality: number; best_quality: number; avg_latency_ms: number };
        type SpecRow = { brain: string; scenario_key: string; label: string; runs: number; avg_quality: number; stability: number };
        type PropRow = { scenario_key: string; decision: string; delta: number; created_at: string };
        type CallRow = { brain: string | null; flow: string | null; quality: number | null; native: boolean | null; created_at: string };

        const teams = (teamsRes.data ?? []) as TeamRow[];
        const contribs = (contribRes.data ?? []) as ContribRow[];
        const specs = (specsRes.data ?? []) as SpecRow[];
        const proposals = (propRes.data ?? []) as PropRow[];
        const calls = (callsRes.data ?? []) as CallRow[];

        // 1) Equipes dominantes por cenário.
        const dominantByScenario: Record<string, { brains: string[]; runs: number; avg_quality: number }> = {};
        for (const t of teams) {
          const cur = dominantByScenario[t.scenario_key];
          if (!cur || t.avg_quality > cur.avg_quality) {
            dominantByScenario[t.scenario_key] = { brains: t.brains, runs: t.runs, avg_quality: t.avg_quality };
          }
        }

        // 2) Gargalos: cérebros com uso baixo e/ou qualidade abaixo da mediana.
        const brainAgg: Record<string, { runs: number; qSum: number; scenarios: Set<string>; latSum: number }> = {};
        for (const c of contribs) {
          const a = (brainAgg[c.brain] ??= { runs: 0, qSum: 0, scenarios: new Set(), latSum: 0 });
          a.runs += c.runs;
          a.qSum += c.avg_quality * c.runs;
          a.scenarios.add(c.scenario_key);
          a.latSum += c.avg_latency_ms * c.runs;
        }
        const brainStats = Object.entries(brainAgg).map(([brain, a]) => ({
          brain,
          runs: a.runs,
          avg_quality: a.runs ? +(a.qSum / a.runs).toFixed(3) : 0,
          scenarios: a.scenarios.size,
          avg_latency_ms: a.runs ? Math.round(a.latSum / a.runs) : 0,
        }));
        const medianRuns = brainStats.length
          ? [...brainStats].map((b) => b.runs).sort((a, b) => a - b)[Math.floor(brainStats.length / 2)]
          : 0;
        const bottlenecks = brainStats
          .filter((b) => b.runs < Math.max(1, medianRuns * 0.5) || b.avg_quality < 0.9)
          .map((b) => ({ ...b, reason: b.runs < medianRuns * 0.5 ? "subutilizado" : "qualidade_abaixo" }));

        // 3) Rede de especialistas: agrupa specs por brain.
        const specialistNet: Record<string, Array<{ scenario_key: string; label: string; runs: number; avg_quality: number; stability: number }>> = {};
        for (const s of specs) {
          (specialistNet[s.brain] ??= []).push({
            scenario_key: s.scenario_key,
            label: s.label,
            runs: s.runs,
            avg_quality: s.avg_quality,
            stability: s.stability,
          });
        }

        // 4) Knowledge/flow ranking: qualidade média por flow.
        const flowAgg: Record<string, { sum: number; n: number; native: number }> = {};
        for (const c of calls) {
          if (!c.flow) continue;
          const f = (flowAgg[c.flow] ??= { sum: 0, n: 0, native: 0 });
          f.sum += Number(c.quality ?? 0);
          f.n += 1;
          if (c.native) f.native += 1;
        }
        const knowledgeRanking = Object.entries(flowAgg)
          .map(([flow, a]) => ({
            flow,
            avg_quality: +(a.sum / a.n).toFixed(3),
            executions: a.n,
            nativeRate: +(a.native / a.n).toFixed(3),
          }))
          .sort((a, b) => b.avg_quality - a.avg_quality);

        // 5) Benchmark histórico: última semana vs semana anterior.
        const now = Date.now();
        const wk1: Record<string, { sum: number; n: number }> = {};
        const wk2: Record<string, { sum: number; n: number }> = {};
        for (const c of calls) {
          if (!c.brain || c.quality == null) continue;
          const age = now - new Date(c.created_at).getTime();
          const bucket = age <= 7 * 86400000 ? wk1 : wk2;
          const b = (bucket[c.brain] ??= { sum: 0, n: 0 });
          b.sum += Number(c.quality);
          b.n += 1;
        }
        const benchmark = Array.from(new Set([...Object.keys(wk1), ...Object.keys(wk2)])).map((brain) => {
          const cur = wk1[brain] ? wk1[brain].sum / wk1[brain].n : null;
          const prev = wk2[brain] ? wk2[brain].sum / wk2[brain].n : null;
          const evolution = cur != null && prev != null ? +(cur - prev).toFixed(3) : null;
          return {
            brain,
            currentWeek: cur != null ? +cur.toFixed(3) : null,
            previousWeek: prev != null ? +prev.toFixed(3) : null,
            evolution,
          };
        });

        // 6) Governança recente: taxa de aprovação/rejeição.
        const govStats = proposals.reduce(
          (a, p) => {
            a.total += 1;
            a[p.decision as "approved" | "rejected" | "trial"] = (a[p.decision as "approved" | "rejected" | "trial"] ?? 0) + 1;
            return a;
          },
          { total: 0 } as { total: number; approved?: number; rejected?: number; trial?: number },
        );

        // 7) Recomendações estratégicas geradas pela meta-camada.
        const recommendations: Array<{ type: string; target: string; reason: string }> = [];
        for (const b of bottlenecks) {
          recommendations.push({
            type: b.reason === "subutilizado" ? "explore_more" : "improve_quality",
            target: b.brain,
            reason: `${b.brain}: runs=${b.runs}, avg=${b.avg_quality} — ${b.reason}.`,
          });
        }
        // Cérebros dominantes sem especialização registrada.
        const specSet = new Set(specs.map((s) => `${s.brain}:${s.scenario_key}`));
        for (const c of contribs) {
          if (c.runs >= 3 && c.avg_quality >= 0.95 && !specSet.has(`${c.brain}:${c.scenario_key}`)) {
            recommendations.push({
              type: "promote_specialist",
              target: c.brain,
              reason: `${c.brain} pronto para especialização em ${c.scenario_key} (q=${c.avg_quality}).`,
            });
          }
        }
        // Cenários sem equipe madura (runs<3).
        for (const [scen, dom] of Object.entries(dominantByScenario)) {
          if (dom.runs < 3) {
            recommendations.push({
              type: "mature_team",
              target: scen,
              reason: `Cenário ${scen} tem apenas ${dom.runs} execução(ões); ampliar amostragem.`,
            });
          }
        }

        // Persistir snapshot na memória meta.
        await supabaseAdmin.from("nexora_brain_execution_memory").insert({
          brain_id: "brain_meta",
          task_ref: "meta_analytics_snapshot",
          decisions: [`teams=${teams.length}`, `brains=${brainStats.length}`, `specs=${specs.length}`] as never,
          errors: [] as never,
          improvements: recommendations.slice(0, 8).map((r) => `${r.type}:${r.target}`) as never,
          alternatives: [] as never,
          duration_ms: 0,
          quality: brainStats.length ? +(brainStats.reduce((a, b) => a + b.avg_quality, 0) / brainStats.length).toFixed(3) : 0,
          confidence: 1,
          used_gateway: false,
        } as never);

        return new Response(
          JSON.stringify(
            {
              ok: true,
              snapshot: {
                teams: teams.length,
                brains: brainStats.length,
                specializations: specs.length,
                scenarios: Object.keys(dominantByScenario).length,
              },
              brainStats,
              bottlenecks,
              dominantByScenario,
              specialistNet,
              knowledgeRanking,
              benchmark,
              governance: govStats,
              recommendations,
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
