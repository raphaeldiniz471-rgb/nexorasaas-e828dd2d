import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import type { FeedbackSignals, SaasHealthManifest, EvolutionCycleResult } from "@/lib/saas-health.manifest";

/**
 * C1.3 — a identidade Nexora (`context.userId`) NUNCA é o usuário final do
 * SaaS. Resolve o `saas_users.id` correspondente pela referência de auth.
 */
async function resolveSaasUserId(
  supabase: { from: (t: string) => any },
  organizationId: string,
  authReference: string,
): Promise<string | null> {
  const { getCurrentSaasUser } = await import("@/lib/saas-auth.server");
  const user = await getCurrentSaasUser({ supabase: supabase as never, organizationId, authReference });
  return user?.id ?? null;
}

async function resolveOrganization(
  supabase: { from: (t: string) => any },
  projectId: string,
): Promise<string | null> {
  const { data } = await supabase
    .from("organizations")
    .select("id")
    .eq("project_id", projectId)
    .maybeSingle();
  return (data as { id?: string } | null)?.id ?? null;
}

/** Coleta de feedback por página / componente / fluxo / módulo. */
export const submitComponentFeedback = createServerFn({ method: "POST" })
  .inputValidator(
    (input: {
      projectId: string;
      component: string;
      page?: string | null;
      flow?: string | null;
      module?: string | null;
      sentiment: "positive" | "negative";
      reasons?: string[];
      comment?: string | null;
      version?: string | null;
    }) => input,
  )
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: any; userId: string };
    const organizationId = await resolveOrganization(supabase, data.projectId);
    if (!organizationId) throw new Error("SAAS_FEEDBACK_ORG_NOT_FOUND");
    const saasUserId = await resolveSaasUserId(supabase, organizationId, userId);
    const { error } = await supabase.from("saas_component_feedback").insert({
      project_id: data.projectId,
      organization_id: organizationId,
      saas_user_id: saasUserId,
      page: data.page ?? null,
      component: data.component,
      flow: data.flow ?? null,
      module: data.module ?? null,
      sentiment: data.sentiment,
      reasons: data.reasons ?? [],
      comment: data.comment ?? null,
      version: data.version ?? null,
      context: { collectedAt: new Date().toISOString() },
    });
    if (error) throw error;
    return { ok: true };
  });

/** Registro de sinais reais de uso (acesso, ação, erro, abandono, conversão, performance). */
export const recordUsageSignal = createServerFn({ method: "POST" })
  .inputValidator(
    (input: {
      projectId: string;
      kind: "page_view" | "action" | "error" | "abandon" | "conversion" | "performance";
      target: string;
      value?: number;
      metadata?: Record<string, unknown>;
    }) => input,
  )
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as { supabase: any };
    const organizationId = await resolveOrganization(supabase, data.projectId);
    if (!organizationId) throw new Error("SAAS_SIGNAL_ORG_NOT_FOUND");
    const { error } = await supabase.from("saas_usage_signals").insert({
      project_id: data.projectId,
      organization_id: organizationId,
      kind: data.kind,
      target: data.target,
      value: data.value ?? 1,
      metadata: data.metadata ?? {},
    });
    if (error) throw error;
    return { ok: true };
  });

async function loadSignals(supabase: any, projectId: string): Promise<FeedbackSignals> {
  const [{ data: fb }, { data: usage }] = await Promise.all([
    supabase
      .from("saas_component_feedback")
      .select("component,page,flow,module,sentiment,reasons,comment,version,saas_user_id,created_at")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(2000),
    supabase
      .from("saas_usage_signals")
      .select("kind,target,value,metadata,created_at")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(5000),
  ]);
  return {
    feedback: (fb ?? []).map((f: any) => ({
      component: f.component,
      page: f.page,
      flow: f.flow,
      module: f.module,
      sentiment: f.sentiment,
      reasons: f.reasons ?? [],
      comment: f.comment,
      version: f.version,
      userId: f.saas_user_id,
      createdAt: f.created_at,
    })),
    usage: (usage ?? []).map((u: any) => ({
      kind: u.kind,
      target: u.target,
      value: Number(u.value) || 0,
      metadata: u.metadata ?? {},
      createdAt: u.created_at,
    })),
  };
}

/** SaaS Health Dashboard — somente dados reais coletados. */
export const getSaasHealth = createServerFn({ method: "POST" })
  .inputValidator((input: { projectId: string }) => input)
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }): Promise<SaasHealthManifest> => {
    const { supabase } = context as unknown as { supabase: any };
    const { buildHealthManifest } = await import("@/lib/feedback-intelligence-engine.server");
    const signals = await loadSignals(supabase, data.projectId);
    return buildHealthManifest(signals);
  });

/**
 * Ciclo de evolução controlada:
 * Feedback → Evolution Agent → auditoria (why + evidence) → recomendações.
 * Recomendações aprovadas seguem para Simulation → Autonomous QA → Publicação.
 */
export const runSaasEvolutionCycle = createServerFn({ method: "POST" })
  .inputValidator((input: { projectId: string }) => input)
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }): Promise<EvolutionCycleResult> => {
    const { supabase } = context as unknown as { supabase: any };
    const { runEvolutionCycle } = await import("@/lib/feedback-intelligence-engine.server");
    const signals = await loadSignals(supabase, data.projectId);

    // Contexto de evolução controlada vem do spec persistido do projeto.
    const { data: spec } = await supabase
      .from("system_specs")
      .select("spec")
      .eq("project_id", data.projectId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const specJson = (spec as { spec?: Record<string, any> } | null)?.spec ?? {};

    const cycle = runEvolutionCycle(signals, {
      runtime: specJson.businessRuntime ?? null,
      schema: specJson.schema ?? null,
      qaDecision: specJson.autonomousQA?.finalDecision ?? null,
      criticalFeatures: (specJson.blueprint?.modules ?? []) as string[],
    });

    const organizationId = await resolveOrganization(supabase, data.projectId);
    if (organizationId) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("saas_health_snapshots").insert({
        project_id: data.projectId,
        organization_id: organizationId,
        score: cycle.health.overallScore,
        manifest: JSON.parse(JSON.stringify(cycle.health)),
      });
      if (cycle.approved.length || cycle.blocked.length) {
        await supabaseAdmin.from("saas_evolution_recommendations").insert([
          ...cycle.approved.map((r) => ({
            project_id: data.projectId,
            organization_id: organizationId,
            title: r.title,
            why: r.why,
            evidence: r.evidence,
            priority: r.priority,
            responsible_agent: r.responsibleAgent,
            impact: r.expectedImpact,
            status: "approved",
            audit: { ok: true },
          })),
          ...cycle.blocked.map((b) => ({
            project_id: data.projectId,
            organization_id: organizationId,
            title: b.recommendation.title,
            why: b.recommendation.why,
            evidence: b.recommendation.evidence,
            priority: b.recommendation.priority,
            responsible_agent: b.recommendation.responsibleAgent,
            impact: b.recommendation.expectedImpact,
            status: "blocked",
            audit: JSON.parse(JSON.stringify(b.audit)),
          })),
        ]);
      }
    }

    return cycle;
  });
