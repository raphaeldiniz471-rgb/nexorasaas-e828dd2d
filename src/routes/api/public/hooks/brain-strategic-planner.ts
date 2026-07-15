/**
 * FASE 9.9 — Strategic Brain.
 * Diagnostica lacunas do ecossistema, gera planos priorizados
 * (impacto × confiança × necessidade) e opcionalmente executa o de maior prioridade.
 */
import { createFileRoute } from "@tanstack/react-router";

type Body = { execute?: boolean };

const SCENARIOS = ["saas", "campanha", "site", "default", "manual"];

export const Route = createFileRoute("/api/public/hooks/brain-strategic-planner")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apikey =
          request.headers.get("apikey") ??
          request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
        const expected = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY;
        if (!apikey || !expected || apikey !== expected) {
          return new Response(JSON.stringify({ error: "unauthorized" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }

        const body = (await request.json().catch(() => ({}))) as Body;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // 1) Diagnóstico: lê camadas cognitivas.
        const [teamsRes, contribRes, specsRes, hypRes] = await Promise.all([
          supabaseAdmin.from("nexora_brain_teams").select("scenario_key, brains, runs, avg_quality"),
          supabaseAdmin.from("nexora_brain_contributions").select("scenario_key, brain, runs, avg_quality"),
          supabaseAdmin.from("nexora_brain_specializations").select("brain, scenario_key, tier, avg_quality"),
          supabaseAdmin.from("nexora_brain_evolution_hypotheses").select("scenario_key, status, confidence"),
        ]);
        type Team = { scenario_key: string; brains: string[]; runs: number; avg_quality: number };
        type Contrib = { scenario_key: string; brain: string; runs: number; avg_quality: number };
        type Spec = { brain: string; scenario_key: string; tier: string; avg_quality: number };
        type Hyp = { scenario_key: string; status: string; confidence: number };

        const teams = (teamsRes.data ?? []) as Team[];
        const contribs = (contribRes.data ?? []) as Contrib[];
        const specs = (specsRes.data ?? []) as Spec[];
        const hyps = (hypRes.data ?? []) as Hyp[];

        // 2) Lacunas por cenário: cobertura, especialista, qualidade.
        type Plan = {
          scenario_key: string; objective: string; gap: string; steps: string[];
          impact: number; confidence: number; necessity: number; priority: number;
        };
        const plans: Plan[] = [];

        for (const scen of SCENARIOS) {
          const scenTeams = teams.filter((t) => t.scenario_key === scen);
          const scenSpecs = specs.filter((s) => s.scenario_key === scen);
          const scenContrib = contribs.filter((c) => c.scenario_key === scen);
          const scenHyps = hyps.filter((h) => h.scenario_key === scen);

          const totalRuns = scenTeams.reduce((a, t) => a + t.runs, 0);
          const avgQ = scenTeams.length ? scenTeams.reduce((a, t) => a + t.avg_quality, 0) / scenTeams.length : 0;
          const hasExpert = scenSpecs.some((s) => s.tier === "expert" || s.tier === "master");
          const confAvg = scenHyps.length ? scenHyps.reduce((a, h) => a + h.confidence, 0) / scenHyps.length : 0.5;

          // Lacuna 1: sem especialista maduro.
          if (!hasExpert && scenContrib.length > 0) {
            const bestBrain = [...scenContrib].sort((a, b) => b.avg_quality - a.avg_quality)[0];
            plans.push({
              scenario_key: scen,
              objective: `promover_especialista:${scen}`,
              gap: `Nenhum specialist master/expert em ${scen}`,
              steps: [
                `Executar cenário "${scen}" ≥5x`,
                `Reforçar cérebro dominante (${bestBrain.brain})`,
                `Monitorar estabilidade e avg_quality`,
                `Promover tier para master`,
              ],
              impact: +(1 - avgQ).toFixed(3),
              confidence: +confAvg.toFixed(3),
              necessity: +(1 - Math.min(1, totalRuns / 10)).toFixed(3),
              priority: 0,
            });
          }
          // Lacuna 2: baixa cobertura (poucas execuções).
          if (totalRuns < 5) {
            plans.push({
              scenario_key: scen,
              objective: `ampliar_cobertura:${scen}`,
              gap: `Cenário ${scen} com apenas ${totalRuns} execução(ões)`,
              steps: [
                `Rodar brain-evolution-cycle 3x`,
                `Coletar contribuições de todos os cérebros`,
                `Registrar hipóteses de equipe`,
              ],
              impact: 0.3,
              confidence: 0.7,
              necessity: +(1 - Math.min(1, totalRuns / 5)).toFixed(3),
              priority: 0,
            });
          }
          // Lacuna 3: qualidade abaixo de 0.9.
          if (avgQ > 0 && avgQ < 0.9) {
            plans.push({
              scenario_key: scen,
              objective: `elevar_qualidade:${scen}`,
              gap: `Qualidade média ${avgQ.toFixed(2)} < 0.9`,
              steps: [
                `Explorar novas combinações de cérebros`,
                `Rejeitar equipes com regressão`,
                `Adotar equipe com Δ≥+0.05`,
              ],
              impact: +(0.9 - avgQ).toFixed(3),
              confidence: +confAvg.toFixed(3),
              necessity: 0.8,
              priority: 0,
            });
          }
        }

        // 3) Prioridade = impacto × confiança × necessidade.
        for (const p of plans) {
          p.priority = +(p.impact * Math.max(p.confidence, 0.1) * p.necessity).toFixed(4);
        }
        plans.sort((a, b) => b.priority - a.priority);

        // 4) Persistir planos (upsert por scenario+objective).
        for (const p of plans) {
          const { data: existing } = await supabaseAdmin
            .from("nexora_brain_strategic_plans")
            .select("id")
            .eq("scenario_key", p.scenario_key)
            .eq("objective", p.objective)
            .maybeSingle();
          const row = {
            scenario_key: p.scenario_key, objective: p.objective, gap: p.gap,
            steps: p.steps as never, impact: p.impact, confidence: p.confidence,
            necessity: p.necessity, priority: p.priority,
            updated_at: new Date().toISOString(),
          };
          if (existing) {
            await supabaseAdmin.from("nexora_brain_strategic_plans").update(row as never).eq("id", (existing as { id: string }).id);
          } else {
            await supabaseAdmin.from("nexora_brain_strategic_plans").insert({ ...row, status: "proposed" } as never);
          }
        }

        // 5) Execução controlada opcional do plano top.
        let executed: unknown = null;
        if (body.execute && plans[0]) {
          const top = plans[0];
          await supabaseAdmin
            .from("nexora_brain_strategic_plans")
            .update({ status: "executing", updated_at: new Date().toISOString() } as never)
            .eq("scenario_key", top.scenario_key)
            .eq("objective", top.objective);
          const url = new URL("/api/public/hooks/brain-evolution-cycle", request.url);
          const resp = await fetch(url.toString(), {
            method: "POST",
            headers: { "Content-Type": "application/json", apikey: expected },
            body: "{}",
          });
          const outcome = await resp.json().catch(() => ({}));
          executed = { plan: top, outcome };
          await supabaseAdmin
            .from("nexora_brain_strategic_plans")
            .update({ status: "executed", outcome: outcome as never, updated_at: new Date().toISOString() } as never)
            .eq("scenario_key", top.scenario_key)
            .eq("objective", top.objective);
        }

        // 6) Memória estratégica de longo prazo.
        await supabaseAdmin.from("nexora_brain_execution_memory").insert({
          brain_id: "brain_strategic",
          task_ref: "strategic_planning",
          decisions: plans.slice(0, 5).map((p) => `${p.objective} prio=${p.priority}`) as never,
          errors: [] as never,
          improvements: executed ? [`executed:${plans[0].objective}`] as never : [] as never,
          alternatives: plans.map((p) => `${p.scenario_key}:${p.gap}`) as never,
          duration_ms: 0,
          quality: plans.length ? +(plans.reduce((a, p) => a + p.priority, 0) / plans.length).toFixed(3) : 0,
          confidence: plans.length ? +(plans.reduce((a, p) => a + p.confidence, 0) / plans.length).toFixed(3) : 0,
          used_gateway: false,
        } as never);

        return new Response(
          JSON.stringify({ ok: true, diagnosed: plans.length, plans, executed }, null, 2),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
