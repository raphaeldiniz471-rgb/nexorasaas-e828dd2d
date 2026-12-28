/**
 * FASE 9.8 — Ciclo cognitivo contínuo.
 * Encadeia meta-analytics → self-improve → confiança evolutiva → tier de especialistas
 * → memória de estratégia. Pode rodar sob pg_cron para evolução autônoma recorrente.
 */
import { createFileRoute } from "@tanstack/react-router";

const TIER_ORDER = ["specialist", "master", "expert"] as const;

export const Route = createFileRoute("/api/public/hooks/brain-evolution-cycle")({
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

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const base = new URL(request.url);

        // 1) Meta analytics (visão geral).
        const metaUrl = new URL("/api/public/hooks/brain-meta-analytics", base);
        let metaErr = "", impErr = "";
        const metaResp = await fetch(metaUrl.toString(), {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: expected },
          body: "{}",
        }).catch((e) => { metaErr = (e as Error).message; return null; });
        if (metaResp && !metaResp.ok) metaErr = `meta ${metaResp.status}`;
        const meta = (metaResp ? await metaResp.json().catch((e) => { metaErr ||= (e as Error).message; return {}; }) : {}) as {
          recommendations?: Array<{ type: string; target: string; reason: string }>;
        };

        // 2) Self-improve (executa até 4 ações).
        const impUrl = new URL("/api/public/hooks/brain-self-improve", base);
        const impResp = await fetch(impUrl.toString(), {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: expected },
          body: JSON.stringify({ maxActions: 4 }),
        }).catch((e) => { impErr = (e as Error).message; return null; });
        if (impResp && !impResp.ok) impErr = `improve ${impResp.status}`;
        const improve = (impResp ? await impResp.json().catch((e) => { impErr ||= (e as Error).message; return {}; }) : {}) as {
          results?: Array<{
            action: { type: string; scenario_key: string; brain?: string; reason: string };
            before: number;
            after: number;
            delta: number;
            brains?: string[];
          }>;
          evolvedSpecialists?: Array<{ brain: string; scenario_key: string; label: string }>;
          benchmark?: { avgDelta: number; positive: number };
        };
        if (metaErr || impErr) {
          console.error("[evolution-cycle] upstream failed", { metaErr, impErr });
        }

        // 3) Confiança evolutiva — upsert por hipótese acumulando testes/positivos.
        const results = improve.results ?? [];
        const hypotheses: Array<{
          scenario_key: string; hypothesis: string; target: string;
          tests: number; positives: number; confidence: number; status: string;
          quality_before: number; quality_after: number; impact: number;
        }> = [];

        for (const r of results) {
          const scen = r.action.scenario_key;
          const target = r.action.brain ?? (r.brains ?? []).sort().join("+") ?? "team";
          const hypothesis = `${r.action.type}:${target}`;
          const positive = r.delta > 0 ? 1 : 0;

          // Ler existente.
          const { data: existing } = await supabaseAdmin
            .from("nexora_brain_evolution_hypotheses")
            .select("id, tests, positives, quality_before, quality_after")
            .eq("scenario_key", scen)
            .eq("hypothesis", hypothesis)
            .eq("target", target)
            .maybeSingle();

          const prev = (existing as { id: string; tests: number; positives: number; quality_before: number; quality_after: number } | null) ?? null;
          const tests = (prev?.tests ?? 0) + 1;
          const positives = (prev?.positives ?? 0) + positive;
          const confidence = +(positives / tests).toFixed(3);
          // Governança: só adota com ≥3 execuções, confiança ≥0.66 e sem regressão.
          const status = tests >= 3 && confidence >= 0.66 && r.delta >= 0
            ? "adopted"
            : tests >= 3 && confidence < 0.34
              ? "rejected"
              : "exploring";
          const impact = +(r.after - r.before).toFixed(3);

          if (prev) {
            await supabaseAdmin
              .from("nexora_brain_evolution_hypotheses")
              .update({
                tests, positives, confidence, status,
                quality_before: r.before, quality_after: r.after, impact,
                updated_at: new Date().toISOString(),
              } as never)
              .eq("id", prev.id);
          } else {
            await supabaseAdmin.from("nexora_brain_evolution_hypotheses").insert({
              scenario_key: scen, hypothesis, target, tests, positives, confidence, status,
              quality_before: r.before, quality_after: r.after, impact,
              meta: { reason: r.action.reason, brains: r.brains ?? [] } as never,
            } as never);
          }
          hypotheses.push({ scenario_key: scen, hypothesis, target, tests, positives, confidence, status, quality_before: r.before, quality_after: r.after, impact });
        }

        // 4) Autoajuste de tier: brain→specialist→master→expert.
        const { data: specs } = await supabaseAdmin
          .from("nexora_brain_specializations")
          .select("id, brain, scenario_key, runs, avg_quality, stability, tier");
        type SpecRow = { id: string; brain: string; scenario_key: string; runs: number; avg_quality: number; stability: number; tier: string };
        const specRows = (specs ?? []) as SpecRow[];
        const promoted: Array<{ brain: string; scenario_key: string; from: string; to: string }> = [];
        for (const s of specRows) {
          let next = s.tier;
          if (s.runs >= 15 && s.avg_quality >= 0.98 && s.stability >= 0.95) next = "expert";
          else if (s.runs >= 8 && s.avg_quality >= 0.95 && s.stability >= 0.9) next = "master";
          else if (s.runs >= 3 && s.avg_quality >= 0.9) next = "specialist";
          if (next !== s.tier && TIER_ORDER.indexOf(next as (typeof TIER_ORDER)[number]) > TIER_ORDER.indexOf(s.tier as (typeof TIER_ORDER)[number])) {
            await supabaseAdmin
              .from("nexora_brain_specializations")
              .update({ tier: next, updated_at: new Date().toISOString() } as never)
              .eq("id", s.id);
            promoted.push({ brain: s.brain, scenario_key: s.scenario_key, from: s.tier, to: next });
          }
        }

        // 5) Memória de estratégia consolidada.
        const adopted = hypotheses.filter((h) => h.status === "adopted");
        await supabaseAdmin.from("nexora_brain_execution_memory").insert({
          brain_id: "brain_evolution_cycle",
          task_ref: "continuous_cycle",
          decisions: hypotheses.map((h) => `${h.hypothesis}@${h.scenario_key}=${h.status}`) as never,
          errors: [metaErr, impErr].filter(Boolean) as never,
          improvements: adopted.map((h) => `adopt:${h.hypothesis}@${h.scenario_key} conf=${h.confidence}`) as never,
          alternatives: promoted.map((p) => `${p.brain}:${p.from}→${p.to}`) as never,
          duration_ms: 0,
          quality: metaErr || impErr ? 0 : (hypotheses.length ? +(hypotheses.reduce((a, h) => a + h.quality_after, 0) / hypotheses.length).toFixed(3) : 0.9),
          confidence: hypotheses.length ? +(hypotheses.reduce((a, h) => a + h.confidence, 0) / hypotheses.length).toFixed(3) : 0,
          used_gateway: false,
        } as never);

        return new Response(
          JSON.stringify(
            {
              ok: true,
              cycle: {
                recommendations: meta.recommendations?.length ?? 0,
                executed: results.length,
                benchmark: improve.benchmark ?? null,
              },
              hypotheses,
              adopted: adopted.length,
              rejected: hypotheses.filter((h) => h.status === "rejected").length,
              exploring: hypotheses.filter((h) => h.status === "exploring").length,
              promotedSpecialists: promoted,
              evolvedSpecialists: improve.evolvedSpecialists ?? [],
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
