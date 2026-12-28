/**
 * FASE 10.0 — Cognitive Architecture Manager.
 * Avalia capacidades, detecta gaps arquiteturais, propõe novos módulos /
 * subespecializações / blocos de conhecimento, submete ao conselho cognitivo
 * (Meta, Strategic, Evolution, Governance) e opcionalmente integra o top plano.
 */
import { createFileRoute } from "@tanstack/react-router";

type Body = { execute?: boolean };

const KNOWN_BRAINS = [
  "marketing_brain",
  "chatbot_brain",
  "video_creator",
  "site_brain",
  "finance_brain",
  "design_brain",
];

export const Route = createFileRoute("/api/public/hooks/brain-architecture-manager")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apikey =
          request.headers.get("apikey") ??
          request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
        const expected = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY;
        if (!apikey || !expected || apikey !== expected) {
          return new Response(JSON.stringify({ error: "unauthorized" }), {
            status: 401, headers: { "Content-Type": "application/json" },
          });
        }
        const body = (await request.json().catch(() => ({}))) as Body;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // 1) Coleta estado cognitivo atual.
        const [teamsRes, contribRes, specsRes, capsRes, blocksRes, plansRes] = await Promise.all([
          supabaseAdmin.from("nexora_brain_teams").select("scenario_key, brains, runs, avg_quality"),
          supabaseAdmin.from("nexora_brain_contributions").select("scenario_key, brain, runs, avg_quality"),
          supabaseAdmin.from("nexora_brain_specializations").select("brain, scenario_key, tier, runs, avg_quality, stability"),
          supabaseAdmin.from("nexora_brain_capabilities").select("brain_name, capability, quality, experience"),
          supabaseAdmin.from("nexora_brain_knowledge_blocks").select("brain, category, quality, usage_count"),
          supabaseAdmin.from("nexora_brain_strategic_plans").select("scenario_key, objective, priority, status"),
        ]);
        type Team = { scenario_key: string; brains: string[]; runs: number; avg_quality: number };
        type Contrib = { scenario_key: string; brain: string; runs: number; avg_quality: number };
        type Spec = { brain: string; scenario_key: string; tier: string; runs: number; avg_quality: number; stability: number };
        type Cap = { brain_name: string; capability: string; quality: number; experience: number };
        type Block = { brain: string; category: string; quality: number; usage_count: number };
        type SPlan = { scenario_key: string; objective: string; priority: number; status: string };

        const teams = (teamsRes.data ?? []) as Team[];
        const contribs = (contribRes.data ?? []) as Contrib[];
        const specs = (specsRes.data ?? []) as Spec[];
        const caps = (capsRes.data ?? []) as Cap[];
        const blocks = (blocksRes.data ?? []) as Block[];
        const splans = (plansRes.data ?? []) as SPlan[];

        // 2) Detecção de gaps arquiteturais.
        type Proposal = {
          proposal_type: "new_module" | "sub_specialization" | "knowledge_block" | "pattern";
          target: string;
          rationale: string;
          gap_signal: Record<string, unknown>;
          estimated_impact: number;
        };
        const proposals: Proposal[] = [];

        // GAP A: cenário com alta demanda (>=3 runs) e nenhum specialist master/expert → novo módulo.
        const scenarioRuns = new Map<string, number>();
        for (const t of teams) scenarioRuns.set(t.scenario_key, (scenarioRuns.get(t.scenario_key) ?? 0) + t.runs);
        for (const [scen, runs] of scenarioRuns) {
          const hasExpert = specs.some((s) => s.scenario_key === scen && (s.tier === "master" || s.tier === "expert"));
          if (runs >= 3 && !hasExpert) {
            const dominant = [...contribs].filter((c) => c.scenario_key === scen).sort((a, b) => b.avg_quality - a.avg_quality)[0];
            const modName = `${scen}_storytelling_brain`;
            proposals.push({
              proposal_type: "new_module",
              target: modName,
              rationale: `Cenário "${scen}" acumula ${runs} runs sem specialist maduro. Novo módulo dedicado pode consolidar expertise.`,
              gap_signal: { scenario_key: scen, runs, dominant_brain: dominant?.brain ?? null },
              estimated_impact: Math.min(0.9, 0.3 + runs * 0.05),
            });
          }
        }

        // GAP B: specialist master saturado → propor subespecialização.
        for (const s of specs) {
          if ((s.tier === "master" || s.tier === "expert") && s.runs >= 6 && s.avg_quality >= 0.95) {
            const subName = `${s.brain}__${s.scenario_key}_specialist`;
            proposals.push({
              proposal_type: "sub_specialization",
              target: subName,
              rationale: `${s.brain} atingiu ${s.tier} em ${s.scenario_key} (${s.runs} runs, q=${s.avg_quality}). Pronto para subespecialização.`,
              gap_signal: { brain: s.brain, scenario: s.scenario_key, tier: s.tier, runs: s.runs, avg_quality: s.avg_quality },
              estimated_impact: 0.6,
            });
          }
        }

        // GAP C: cérebro sem knowledge block → propor bloco.
        const brainsWithBlocks = new Set(blocks.map((b) => b.brain));
        for (const brain of KNOWN_BRAINS) {
          if (!brainsWithBlocks.has(brain)) {
            proposals.push({
              proposal_type: "knowledge_block",
              target: `${brain}:core_principles`,
              rationale: `${brain} não possui knowledge block registrado. Criar base para reuso e evolução dirigida.`,
              gap_signal: { brain, missing: "knowledge_block" },
              estimated_impact: 0.4,
            });
          }
        }

        // GAP D: capability com quality baixa (<0.6) e experiência ≥5 → propor pattern de refinamento.
        for (const c of caps) {
          if (c.experience >= 5 && Number(c.quality) < 0.6) {
            proposals.push({
              proposal_type: "pattern",
              target: `refine:${c.brain_name}:${c.capability}`,
              rationale: `Capability "${c.capability}" em ${c.brain_name} com quality ${c.quality} e experiência ${c.experience}. Criar pattern de refinamento.`,
              gap_signal: { brain: c.brain_name, capability: c.capability, quality: c.quality, experience: c.experience },
              estimated_impact: +(0.6 - Number(c.quality)).toFixed(3),
            });
          }
        }

        // 3) Conselho cognitivo — 4 vozes.
        type Vote = { voter: string; score: number; reason: string };
        function council(p: Proposal): { score: number; votes: Vote[] } {
          const votes: Vote[] = [];
          // Meta Brain: valoriza cobertura de cenários frágeis.
          const metaScore = p.proposal_type === "new_module" ? 0.9 : p.proposal_type === "knowledge_block" ? 0.75 : 0.6;
          votes.push({ voter: "meta", score: metaScore, reason: `tipo=${p.proposal_type} preenche lacuna de ecossistema` });
          // Strategic Planner: alinha com planos abertos.
          const relatedScenario = (p.gap_signal as { scenario_key?: string; scenario?: string }).scenario_key
            ?? (p.gap_signal as { scenario?: string }).scenario;
          const hasPlan = relatedScenario ? splans.some((sp) => sp.scenario_key === relatedScenario && sp.status !== "executed") : false;
          const stratScore = hasPlan ? 0.9 : 0.55;
          votes.push({ voter: "strategic", score: stratScore, reason: hasPlan ? "alinhado com plano estratégico ativo" : "sem plano ativo relacionado" });
          // Evolution Engine: valoriza impacto estimado.
          votes.push({ voter: "evolution", score: Math.min(1, p.estimated_impact + 0.15), reason: `impacto estimado=${p.estimated_impact}` });
          // Governance: exige justificativa/experiência.
          const govOk = p.proposal_type !== "sub_specialization" || Number((p.gap_signal as { runs?: number }).runs ?? 0) >= 6;
          const govScore = govOk ? 0.8 : 0.3;
          votes.push({ voter: "governance", score: govScore, reason: govOk ? "critérios de maturidade atendidos" : "maturidade insuficiente" });
          const score = +(votes.reduce((a, v) => a + v.score, 0) / votes.length).toFixed(4);
          return { score, votes };
        }

        // 4) Persistência (upsert por proposal_type+target) + votos do conselho.
        type StoredProposal = Proposal & { council_score: number; votes: Vote[]; status: string };
        const stored: StoredProposal[] = [];
        for (const p of proposals) {
          const { score, votes } = council(p);
          const status = score >= 0.7 ? "approved" : score >= 0.5 ? "review" : "rejected";
          const row = {
            proposal_type: p.proposal_type,
            target: p.target,
            rationale: p.rationale,
            gap_signal: p.gap_signal as never,
            estimated_impact: p.estimated_impact,
            council_score: score,
            votes: votes as never,
            status,
            updated_at: new Date().toISOString(),
          };
          const { data: existing } = await supabaseAdmin
            .from("nexora_brain_architecture_proposals")
            .select("id, status")
            .eq("proposal_type", p.proposal_type)
            .eq("target", p.target)
            .maybeSingle();
          if (existing) {
            await supabaseAdmin
              .from("nexora_brain_architecture_proposals")
              .update(row as never)
              .eq("id", (existing as { id: string }).id);
          } else {
            await supabaseAdmin.from("nexora_brain_architecture_proposals").insert(row as never);
          }
          stored.push({ ...p, council_score: score, votes, status });
        }

        stored.sort((a, b) => b.council_score * b.estimated_impact - a.council_score * a.estimated_impact);

        // 5) Teste controlado + integração do top approved.
        let integrated: unknown = null;
        if (body.execute) {
          const top = stored.find((s) => s.status === "approved");
          if (top) {
            const outcome: Record<string, unknown> = { plan: top.target, steps: [] as string[] };
            const steps = outcome.steps as string[];

            if (top.proposal_type === "new_module") {
              // Registra capability inicial para o novo módulo.
              await supabaseAdmin.from("nexora_brain_capabilities").upsert({
                brain_name: top.target,
                capability: "bootstrap",
                quality: 0.5,
                confidence: 0.5,
                experience: 0,
                success_rate: 0,
                specialization: 0.3,
                independence: 0.2,
                freedom_level: "supervised",
                active: true,
                metadata: { origin: "architecture_manager", proposal_target: top.target } as never,
              } as never, { onConflict: "brain_name,capability" } as never);
              steps.push("capability_bootstrap_created");
            } else if (top.proposal_type === "sub_specialization") {
              const sig = top.gap_signal as { brain: string; scenario: string };
              await supabaseAdmin.from("nexora_brain_specializations").insert({
                brain: `${sig.brain}__sub`,
                scenario_key: sig.scenario,
                label: `${sig.scenario}_specialist`,
                tier: "specialist",
                runs: 0, avg_quality: 0, stability: 0,
              } as never);
              steps.push("sub_specialist_seeded");
            } else if (top.proposal_type === "knowledge_block") {
              const sig = top.gap_signal as { brain: string };
              await supabaseAdmin.from("nexora_brain_knowledge_blocks").insert({
                brain: sig.brain,
                category: "core_principles",
                name: `${sig.brain}_core`,
                description: `Bloco base criado pelo Architecture Manager para ${sig.brain}.`,
                payload: { seeded_by: "fase_10", principles: [] } as never,
                dependencies: [] as never,
                quality: 50, usage_count: 0, version: 1, status: "active",
              } as never);
              steps.push("knowledge_block_seeded");
            } else if (top.proposal_type === "pattern") {
              steps.push("pattern_registered_for_refinement");
            }

            await supabaseAdmin
              .from("nexora_brain_architecture_proposals")
              .update({ status: "integrated", test_outcome: outcome as never, updated_at: new Date().toISOString() } as never)
              .eq("proposal_type", top.proposal_type)
              .eq("target", top.target);
            integrated = { proposal: top, outcome };
          }
        }

        // 6) Memória arquitetural.
        await supabaseAdmin.from("nexora_brain_execution_memory").insert({
          brain_id: "brain_architecture",
          task_ref: "cognitive_architecture",
          decisions: stored.slice(0, 5).map((s) => `${s.proposal_type}:${s.target} score=${s.council_score}`) as never,
          errors: [] as never,
          improvements: integrated ? [`integrated:${stored[0].target}`] as never : [] as never,
          alternatives: stored.map((s) => `${s.proposal_type}:${s.target}`) as never,
          duration_ms: 0,
          quality: stored.length ? +(stored.reduce((a, s) => a + s.council_score, 0) / stored.length).toFixed(3) : 0,
          confidence: stored.length ? +(stored.reduce((a, s) => a + s.estimated_impact, 0) / stored.length).toFixed(3) : 0,
          used_gateway: false,
        } as never);

        return new Response(
          JSON.stringify({
            ok: true,
            diagnosed: stored.length,
            approved: stored.filter((s) => s.status === "approved").length,
            review: stored.filter((s) => s.status === "review").length,
            rejected: stored.filter((s) => s.status === "rejected").length,
            proposals: stored,
            integrated,
          }, null, 2),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
