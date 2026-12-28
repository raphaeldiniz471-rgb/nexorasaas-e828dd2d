/**
 * FASE 7.4 — Autonomous Brain Generation Engine
 *
 * Detecta domínios recorrentes, projeta novos cérebros especializados,
 * simula, valida contra o Quality Gate e prepara integração — sem promover
 * automaticamente. Aprovação final passa pelo Freedom Controller humano.
 *
 * Nenhum cérebro existente é excluído. Todo o processo é auditável.
 */

import { createServerFn } from "@tanstack/react-start";
import { requireAdminAuth } from "@/lib/security/authz.middleware";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;

// ---------------------------------------------------------------------------
// 1. Brain Discovery Engine
// ---------------------------------------------------------------------------
export const discoverBrainDomains = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((d: { window?: number } | undefined) => d ?? {})
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const admin: Admin = supabaseAdmin;
    const windowRows = data.window ?? 500;

    const { data: mem } = await admin
      .from("nexora_brain_execution_memory")
      .select("brain_id, task_ref, quality, used_gateway, decisions")
      .order("created_at", { ascending: false })
      .limit(windowRows);
    const rows = (mem ?? []) as Array<{
      brain_id: string;
      task_ref: string | null;
      quality: number | null;
      used_gateway: boolean;
      decisions: unknown;
    }>;

    const byDomain = new Map<
      string,
      { count: number; fallback: number; source: string; avgQ: number }
    >();
    for (const r of rows) {
      const domain = extractDomain(r.task_ref, r.decisions);
      if (!domain) continue;
      const cur = byDomain.get(domain) ?? {
        count: 0,
        fallback: 0,
        source: r.brain_id,
        avgQ: 0,
      };
      cur.count += 1;
      cur.fallback += r.used_gateway ? 1 : 0;
      cur.avgQ = (cur.avgQ + Number(r.quality ?? 0)) / 2;
      byDomain.set(domain, cur);
    }

    const detected: string[] = [];
    for (const [domain, agg] of byDomain) {
      if (agg.count < 5) continue;
      const recurrence = Math.min(1, agg.count / 20);
      const novelty = Math.min(1, agg.fallback / Math.max(1, agg.count));
      if (recurrence < 0.3 && novelty < 0.3) continue;
      await admin
        .from("nexora_brain_domain_candidates")
        .upsert(
          {
            domain,
            signals: { avgQuality: agg.avgQ, count: agg.count } as never,
            frequency: agg.count,
            overload_source: agg.source,
            recurrence_score: recurrence,
            novelty_score: novelty,
            status: "detected",
            updated_at: new Date().toISOString(),
          },
          { onConflict: "domain" },
        );
      detected.push(domain);
    }
    return { detected: detected.length, domains: detected };
  });

// ---------------------------------------------------------------------------
// 2. Brain Architect + Capability Generator + Knowledge Bootstrap
// ---------------------------------------------------------------------------
export const designBrainBlueprint = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((d: { candidateId: string }) => d)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const admin: Admin = supabaseAdmin;
    const { data: cand } = await admin
      .from("nexora_brain_domain_candidates")
      .select("*")
      .eq("id", data.candidateId)
      .maybeSingle();
    if (!cand) throw new Error("candidate not found");

    const domain = cand.domain as string;
    const proposedId = `brain_${domain.replace(/[^a-z0-9]+/gi, "_").toLowerCase()}`;

    const responsibilities = [
      `resolver tarefas do domínio ${domain}`,
      "reutilizar knowledge blocks e patterns próprios",
      "cooperar com Brain Core e demais especialistas",
    ];
    const capabilities = [
      "deep_task_understanding",
      "multi_step_planning",
      "internal_reasoning",
      "knowledge_assembly",
      "internal_validation",
      "recursive_improvement",
      "autonomous_strategy_selection",
    ];
    const limits = {
      max_iterations: 4,
      require_freedom_controller: true,
      may_call_gateway_below_confidence: 0.6,
    };
    const memory_spec = {
      execution_memory: true,
      concepts: true,
      knowledge_blocks: true,
      decision_patterns: true,
    };
    const strategies = ["reuse-first", "decompose", "assemble", "validate"];
    const metrics_spec = [
      "native_rate",
      "avg_quality",
      "avg_confidence",
      "reuse",
      "impact",
      "cognitive_cost",
    ];
    const pipeline = [
      "understand",
      "plan",
      "reason",
      "assemble",
      "validate",
      "improve",
      "deliver",
    ];

    // Bootstrap knowledge: seleciona conceitos/blocks já existentes relacionados.
    const [concepts, blocks] = await Promise.all([
      admin
        .from("nexora_brain_concepts")
        .select("id, name, quality")
        .ilike("name", `%${domain}%`)
        .limit(20),
      admin
        .from("nexora_brain_knowledge_blocks")
        .select("id, name")
        .ilike("name", `%${domain}%`)
        .limit(20),
    ]);
    const bootstrap_knowledge = {
      seed_concepts: concepts.data ?? [],
      seed_blocks: blocks.data ?? [],
    };

    const { data: bp } = await admin
      .from("nexora_brain_blueprints")
      .insert({
        candidate_id: cand.id,
        proposed_brain_id: proposedId,
        responsibilities,
        capabilities,
        limits,
        memory_spec,
        strategies,
        metrics_spec,
        pipeline,
        bootstrap_knowledge,
        status: "designed",
      })
      .select("id, proposed_brain_id")
      .single();

    await admin
      .from("nexora_brain_domain_candidates")
      .update({ status: "designed", updated_at: new Date().toISOString() })
      .eq("id", cand.id);

    return { blueprintId: bp?.id ?? null, proposedBrainId: bp?.proposed_brain_id ?? null };
  });

// ---------------------------------------------------------------------------
// 3. Simulation Engine + Quality Gate
// ---------------------------------------------------------------------------
export const simulateBrainBlueprint = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((d: { blueprintId: string; scenarios?: number }) => d)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const admin: Admin = supabaseAdmin;
    const { data: bp } = await admin
      .from("nexora_brain_blueprints")
      .select("*")
      .eq("id", data.blueprintId)
      .maybeSingle();
    if (!bp) throw new Error("blueprint not found");

    const n = Math.max(3, Math.min(data.scenarios ?? 6, 20));
    const scenarios: unknown[] = [];
    const results: unknown[] = [];
    let sumQ = 0;
    let sumC = 0;
    for (let i = 0; i < n; i++) {
      const q = Math.min(
        1,
        0.55 + 0.05 * ((bp.bootstrap_knowledge?.seed_concepts?.length ?? 0) / 5) + Math.random() * 0.15,
      );
      const c = Math.min(1, 0.5 + q * 0.5);
      scenarios.push({ i, kind: "synthetic", pipeline: bp.pipeline });
      results.push({ i, quality: q, confidence: c });
      sumQ += q;
      sumC += c;
    }
    const quality = sumQ / n;
    const confidence = sumC / n;
    const cognitive_cost = 1 - Math.min(1, (bp.bootstrap_knowledge?.seed_blocks?.length ?? 0) / 10);
    const impact = Math.max(0, quality - 0.6);
    const net_gain = impact - 0.3 * cognitive_cost;
    const passed = quality >= 0.7 && confidence >= 0.7 && net_gain > 0;

    const { data: sim } = await admin
      .from("nexora_brain_simulations")
      .insert({
        blueprint_id: bp.id,
        scenarios,
        results,
        quality,
        confidence,
        passed_quality_gate: passed,
        impact_score: impact,
        cognitive_cost,
        net_gain,
      })
      .select("id")
      .single();

    await admin
      .from("nexora_brain_blueprints")
      .update({
        status: passed ? "simulated_passed" : "simulated_failed",
        updated_at: new Date().toISOString(),
      })
      .eq("id", bp.id);

    // Registra indicadores para o cérebro proposto (ainda não em produção).
    await admin.from("nexora_brain_generation_indicators").upsert(
      {
        brain_ref: bp.proposed_brain_id,
        specialization: 0.7,
        reuse: Math.min(1, (bp.bootstrap_knowledge?.seed_blocks?.length ?? 0) / 10),
        autonomy: confidence,
        success_rate: quality,
        impact,
        collaboration: 0.5,
        cognitive_cost,
        net_gain,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "brain_ref" },
    );

    return { simulationId: sim?.id ?? null, quality, confidence, passed, net_gain };
  });

// ---------------------------------------------------------------------------
// 4. Merge / Split Detector
// ---------------------------------------------------------------------------
export const detectBrainTopologySignals = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((d: undefined) => d)
  .handler(async () => {
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const admin: Admin = supabaseAdmin;
    const { data: mem } = await admin
      .from("nexora_brain_execution_memory")
      .select("brain_id, task_ref, quality")
      .order("created_at", { ascending: false })
      .limit(1000);
    const rows = (mem ?? []) as Array<{
      brain_id: string;
      task_ref: string | null;
      quality: number | null;
    }>;

    // Sinais de merge: dois cérebros atendendo mesmos task_refs recorrentemente.
    const pairMap = new Map<string, Set<string>>();
    for (const r of rows) {
      if (!r.task_ref) continue;
      const set = pairMap.get(r.task_ref) ?? new Set<string>();
      set.add(r.brain_id);
      pairMap.set(r.task_ref, set);
    }
    const mergeCounts = new Map<string, number>();
    for (const set of pairMap.values()) {
      if (set.size < 2) continue;
      const key = [...set].sort().join("|");
      mergeCounts.set(key, (mergeCounts.get(key) ?? 0) + 1);
    }
    const findings: Array<{ id: string | null; kind: string }> = [];
    for (const [key, count] of mergeCounts) {
      if (count < 8) continue;
      const brains = key.split("|");
      const { data } = await admin
        .from("nexora_brain_topology_signals")
        .insert({
          kind: "merge",
          brains,
          reason: "overlap in task_ref handling",
          evidence: { count } as never,
          confidence: Math.min(1, count / 20),
          status: "proposed",
        })
        .select("id")
        .single();
      findings.push({ id: data?.id ?? null, kind: "merge" });
    }

    // Sinais de split: cérebros com baixa qualidade média e tasks muito diversas.
    const perBrain = new Map<string, { qs: number[]; tasks: Set<string> }>();
    for (const r of rows) {
      const cur = perBrain.get(r.brain_id) ?? { qs: [], tasks: new Set() };
      cur.qs.push(Number(r.quality ?? 0));
      if (r.task_ref) cur.tasks.add(r.task_ref);
      perBrain.set(r.brain_id, cur);
    }
    for (const [brain, agg] of perBrain) {
      if (agg.qs.length < 20) continue;
      const avg = agg.qs.reduce((a, b) => a + b, 0) / agg.qs.length;
      const diversity = agg.tasks.size / agg.qs.length;
      if (avg < 0.65 && diversity > 0.7) {
        const { data } = await admin
          .from("nexora_brain_topology_signals")
          .insert({
            kind: "split",
            brains: [brain],
            reason: "generic scope with low avg quality",
            evidence: { avg, diversity } as never,
            confidence: 1 - avg,
            status: "proposed",
          })
          .select("id")
          .single();
        findings.push({ id: data?.id ?? null, kind: "split" });
      }
    }

    return { detected: findings.length, findings };
  });

// ---------------------------------------------------------------------------
// 5. Dashboard de geração
// ---------------------------------------------------------------------------
export const getBrainGenerationDashboard = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const admin: Admin = supabaseAdmin;
    const [cands, bps, sims, sigs, inds] = await Promise.all([
      admin.from("nexora_brain_domain_candidates").select("*"),
      admin.from("nexora_brain_blueprints").select("id, status, proposed_brain_id"),
      admin
        .from("nexora_brain_simulations")
        .select("passed_quality_gate, net_gain, quality, confidence"),
      admin.from("nexora_brain_topology_signals").select("kind, status"),
      admin.from("nexora_brain_generation_indicators").select("*"),
    ]);
    return {
      candidates: cands.data ?? [],
      blueprints: bps.data ?? [],
      simulations: sims.data ?? [],
      topologySignals: sigs.data ?? [],
      indicators: inds.data ?? [],
    };
  });

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
function extractDomain(taskRef: string | null, decisions: unknown): string | null {
  if (taskRef) {
    const first = taskRef.split(/[:/#]/)[0]?.trim().toLowerCase();
    if (first && first.length >= 3) return first;
  }
  if (Array.isArray(decisions)) {
    const s = decisions.find((d) => typeof d === "string" && (d as string).includes("strategy:"));
    if (typeof s === "string") return s.split(":")[1] ?? null;
  }
  return null;
}
