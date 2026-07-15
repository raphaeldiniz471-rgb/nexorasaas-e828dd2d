/**
 * FASE 9.7 — Autoaperfeiçoamento cognitivo controlado.
 * Lê recomendações do meta-analytics, transforma em ações executáveis
 * (re-execução de cenários alvo via brain-orchestrate), compara qualidade
 * antes/depois, registra iterações de melhoria e reforça especialistas.
 */
import { createFileRoute } from "@tanstack/react-router";

type Body = { scenarios?: string[]; maxActions?: number };

const SCENARIO_PROMPTS: Record<string, string> = {
  saas: "Planejar um SaaS de gestão financeira para PMEs",
  campanha: "Criar uma campanha de lançamento para produto digital",
  site: "Construir uma landing page de captura de leads",
  default: "Assistente conversacional para atendimento",
  manual: "Fluxo manual de teste multi-cérebro",
};

export const Route = createFileRoute("/api/public/hooks/brain-self-improve")({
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

        const body = (await request.json().catch(() => ({}))) as Body;
        const maxActions = Math.max(1, Math.min(body.maxActions ?? 3, 6));

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // 1) Ler recomendações + estado atual das equipes/contribs.
        const [contribRes, specsRes, teamsRes] = await Promise.all([
          supabaseAdmin.from("nexora_brain_contributions").select("scenario_key, brain, runs, avg_quality"),
          supabaseAdmin.from("nexora_brain_specializations").select("brain, scenario_key, runs, avg_quality, stability"),
          supabaseAdmin.from("nexora_brain_teams").select("scenario_key, brains, runs, avg_quality"),
        ]);
        type ContribRow = { scenario_key: string; brain: string; runs: number; avg_quality: number };
        type SpecRow = { brain: string; scenario_key: string; runs: number; avg_quality: number; stability: number };
        type TeamRow = { scenario_key: string; brains: string[]; runs: number; avg_quality: number };
        const contribs = (contribRes.data ?? []) as ContribRow[];
        const specs = (specsRes.data ?? []) as SpecRow[];
        const teams = (teamsRes.data ?? []) as TeamRow[];

        // 2) Motor de ações executáveis a partir das recomendações.
        type Action = { type: string; scenario_key: string; reason: string; brain?: string };
        const actions: Action[] = [];

        // (a) Cenários subutilizados: runs<3 → re-executar para amadurecer.
        const scenarioRuns: Record<string, number> = {};
        for (const t of teams) scenarioRuns[t.scenario_key] = Math.max(scenarioRuns[t.scenario_key] ?? 0, t.runs);
        for (const scen of body.scenarios ?? Object.keys(SCENARIO_PROMPTS)) {
          if ((scenarioRuns[scen] ?? 0) < 3) {
            actions.push({ type: "mature_team", scenario_key: scen, reason: `runs=${scenarioRuns[scen] ?? 0}` });
          }
        }

        // (b) Cérebros subutilizados: total runs < mediana*0.5 → testar em cenários compatíveis.
        const brainRuns: Record<string, number> = {};
        for (const c of contribs) brainRuns[c.brain] = (brainRuns[c.brain] ?? 0) + c.runs;
        const runsArr = Object.values(brainRuns).sort((a, b) => a - b);
        const median = runsArr.length ? runsArr[Math.floor(runsArr.length / 2)] : 0;
        for (const [brain, runs] of Object.entries(brainRuns)) {
          if (runs < Math.max(1, median * 0.5)) {
            // Escolhe o cenário onde o cérebro já teve melhor qualidade (ou campanha por default).
            const best = contribs
              .filter((c) => c.brain === brain)
              .sort((a, b) => b.avg_quality - a.avg_quality)[0];
            actions.push({
              type: "explore_brain",
              scenario_key: best?.scenario_key ?? "campanha",
              brain,
              reason: `runs=${runs} < median*0.5=${(median * 0.5).toFixed(1)}`,
            });
          }
        }

        // Limitar ações desta rodada.
        const chosen = actions.slice(0, maxActions);

        // 3) Executar cada ação chamando brain-orchestrate internamente.
        const baseUrl = new URL(request.url);
        baseUrl.pathname = "/api/public/hooks/brain-orchestrate";
        const results: Array<Record<string, unknown>> = [];

        for (const act of chosen) {
          const scen = act.scenario_key;
          const prompt = SCENARIO_PROMPTS[scen] ?? SCENARIO_PROMPTS.default;

          // Baseline: melhor qualidade média no cenário antes da ação.
          const before = teams
            .filter((t) => t.scenario_key === scen)
            .reduce((m, t) => (t.avg_quality > m ? t.avg_quality : m), 0);

          const resp = await fetch(baseUrl.toString(), {
            method: "POST",
            headers: { "Content-Type": "application/json", apikey: expected },
            body: JSON.stringify({ scenario: prompt }),
          });
          const payload = (await resp.json().catch(() => ({}))) as {
            teamQuality?: number;
            teamSource?: string;
            brains?: string[];
            participants?: string[];
            scenarioKey?: string;
            consensus?: { avgQuality?: number; bestQuality?: number };
          };

          const after = Number(payload.teamQuality ?? payload.consensus?.avgQuality ?? 0);
          const delta = +(after - before).toFixed(3);

          // Registra iteração.
          await supabaseAdmin.from("nexora_brain_improvement_iterations").insert({
            brain_id: act.brain ?? "team",
            iteration: 1,
            critique: { type: act.type, reason: act.reason, scenario: scen } as never,
            improvement: {
              teamSource: payload.teamSource ?? null,
              brains: payload.brains ?? [],
              scenarioKey: payload.scenarioKey ?? scen,
            } as never,
            quality_before: before,
            quality_after: after,
          } as never);

          results.push({ action: act, before, after, delta, teamSource: payload.teamSource, brains: payload.brains ?? payload.participants });
        }

        // 4) Evolução dos especialistas: reforça labels quando estabilidade+runs alta.
        const evolved: Array<{ brain: string; scenario_key: string; label: string }> = [];
        for (const s of specs) {
          if (s.runs >= 6 && s.avg_quality >= 0.98 && s.stability >= 0.95) {
            const label = s.scenario_key === "saas" ? "saas_master" : `${s.scenario_key}_master`;
            const { error } = await supabaseAdmin
              .from("nexora_brain_specializations")
              .update({ label, updated_at: new Date().toISOString() } as never)
              .eq("brain", s.brain)
              .eq("scenario_key", s.scenario_key);
            if (!error) evolved.push({ brain: s.brain, scenario_key: s.scenario_key, label });
          }
        }

        // 5) Auto-benchmark: snapshot de melhoria média.
        const avgDelta = results.length
          ? +(results.reduce((a, r) => a + Number(r.delta ?? 0), 0) / results.length).toFixed(3)
          : 0;

        await supabaseAdmin.from("nexora_brain_execution_memory").insert({
          brain_id: "brain_self_improve",
          task_ref: "self_improve_cycle",
          decisions: chosen.map((a) => `${a.type}:${a.scenario_key}`) as never,
          errors: [] as never,
          improvements: results.map((r) => {
            const a = r.action as Action;
            return `${a.type}:${a.scenario_key}:Δ${r.delta}`;
          }) as never,
          alternatives: evolved.map((e) => `${e.brain}→${e.label}`) as never,
          duration_ms: 0,
          quality: avgDelta > 0 ? 1 : 0.5,
          confidence: 1,
          used_gateway: false,
        } as never);

        return new Response(
          JSON.stringify(
            {
              ok: true,
              plannedActions: actions.length,
              executedActions: chosen.length,
              results,
              evolvedSpecialists: evolved,
              benchmark: { avgDelta, positive: results.filter((r) => Number(r.delta) > 0).length },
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
