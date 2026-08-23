/**
 * NEXORA — FASE 3 · blocos 51-54
 * Monitoring Brain · Health Brain · Alert System · Auto-Healing.
 *
 * Todas as medições vêm de fatos reais: HTTP do site publicado, estado de
 * runtime, domínios/SSL e relatórios de qualidade já persistidos.
 */
import type { Db } from "./types";
import { describeEnvironments } from "./deployment-brain.server";

export type MonitorSignal = {
  target: "site" | "api" | "domain" | "ssl" | "runtime" | "performance";
  status: "ok" | "degraded" | "down" | "unknown";
  detail: string;
  latencyMs?: number;
  httpStatus?: number;
};

export type MonitoringReport = {
  projectId: string;
  url: string | null;
  signals: MonitorSignal[];
  availability: "up" | "degraded" | "down" | "unpublished";
};

/** 51 — MONITORING BRAIN. */
export async function monitorProject(db: Db, projectId: string, userId: string): Promise<MonitoringReport> {
  const envs = await describeEnvironments(db, projectId);
  const prod = envs.find((e) => e.id === "production")!;
  const signals: MonitorSignal[] = [];

  if (!prod.url) {
    signals.push({ target: "site", status: "unknown", detail: "projeto não publicado" });
  } else {
    const started = Date.now();
    try {
      const res = await fetch(prod.url, { headers: { accept: "text/html" } });
      const latencyMs = Date.now() - started;
      const body = await res.text();
      signals.push({
        target: "site",
        status: res.ok ? "ok" : res.status >= 500 ? "down" : "degraded",
        detail: `HTTP ${res.status} · ${body.length} bytes`,
        latencyMs,
        httpStatus: res.status,
      });
      signals.push({
        target: "performance",
        status: latencyMs < 1500 ? "ok" : latencyMs < 4000 ? "degraded" : "down",
        detail: `resposta em ${latencyMs}ms`,
        latencyMs,
      });
      signals.push({
        target: "ssl",
        status: prod.url.startsWith("https://") && res.ok ? "ok" : "degraded",
        detail: prod.url.startsWith("https://") ? "TLS válido" : "sem TLS",
      });
    } catch (e) {
      signals.push({ target: "site", status: "down", detail: (e as Error).message });
    }
  }

  const { data: runtime } = await db
    .from("project_runtime_states")
    .select("runtime_status,last_synchronized_at")
    .eq("project_id", projectId)
    .maybeSingle();
  signals.push({
    target: "runtime",
    status: !runtime ? "unknown" : runtime.runtime_status === "synchronized" ? "ok" : "degraded",
    detail: runtime ? `runtime ${runtime.runtime_status}` : "sem estado de runtime",
  });

  const { data: domains } = await db.from("custom_domains").select("domain,status,ssl_status").eq("project_id", projectId);
  for (const d of domains ?? []) {
    signals.push({
      target: "domain",
      status: d.status === "active" ? "ok" : d.status === "verifying" ? "degraded" : "down",
      detail: `${d.domain}: ${d.status} · SSL ${d.ssl_status ?? "pending"}`,
    });
  }

  const availability: MonitoringReport["availability"] = !prod.url
    ? "unpublished"
    : signals.some((s) => s.status === "down")
      ? "down"
      : signals.some((s) => s.status === "degraded")
        ? "degraded"
        : "up";

  const site = signals.find((s) => s.target === "site");
  await db.from("project_monitoring_checks").insert({
    user_id: userId,
    project_id: projectId,
    target: "site",
    status: availability,
    latency_ms: site?.latencyMs ?? null,
    http_status: site?.httpStatus ?? null,
    detail: { signals },
  });

  for (const s of signals.filter((x) => x.status === "down")) {
    await raiseAlert(db, userId, {
      projectId,
      kind: s.target,
      severity: "critical",
      title: `${s.target} indisponível`,
      message: s.detail,
    });
  }

  return { projectId, url: prod.url, signals, availability };
}

export type HealthScore = {
  projectId: string;
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  breakdown: Record<string, { score: number; measured: boolean; detail: string }>;
  unmeasured: string[];
};

/** 52 — HEALTH BRAIN: score consolidado (só dimensões com evidência real). */
export async function computeHealthScore(db: Db, projectId: string, userId: string): Promise<HealthScore> {
  const monitoring = await monitorProject(db, projectId, userId);
  const { data: quality } = await db
    .from("project_quality_reports")
    .select("score,dimensions,decision,created_at")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const dims = (quality?.dimensions ?? {}) as Record<string, { score: number; measured: boolean; evidence: string }>;
  const pick = (key: string, label: string) => {
    const d = dims[key];
    return { score: d?.score ?? 0, measured: !!d?.measured, detail: d?.evidence ?? `sem relatório de qualidade para ${label}` };
  };

  const availabilityScore =
    monitoring.availability === "up" ? 100 : monitoring.availability === "degraded" ? 60 : monitoring.availability === "down" ? 0 : 0;

  const breakdown: HealthScore["breakdown"] = {
    stability: pick("STABILITY", "estabilidade"),
    security: pick("SECURITY", "segurança"),
    performance: pick("PERFORMANCE", "performance"),
    functionality: pick("FUNCTIONALITY", "funcionalidade"),
    seo: pick("SEO", "SEO"),
    ux: pick("UX", "UX"),
    availability: {
      score: availabilityScore,
      measured: monitoring.availability !== "unpublished",
      detail: `disponibilidade: ${monitoring.availability}`,
    },
  };

  const measured = Object.entries(breakdown).filter(([, v]) => v.measured);
  const score = measured.length ? Math.round(measured.reduce((a, [, v]) => a + v.score, 0) / measured.length) : 0;
  const grade: HealthScore["grade"] = score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "F";

  await db.from("project_monitoring_checks").insert({
    user_id: userId,
    project_id: projectId,
    target: "health",
    status: grade,
    health_score: score,
    detail: { breakdown },
  });

  if (score < 60 && measured.length) {
    await raiseAlert(db, userId, {
      projectId,
      kind: "health",
      severity: score < 40 ? "critical" : "warning",
      title: `Health score baixo (${score})`,
      message: Object.entries(breakdown)
        .filter(([, v]) => v.measured && v.score < 60)
        .map(([k, v]) => `${k}: ${v.detail}`)
        .join(" · ") || "múltiplas dimensões abaixo do mínimo",
    });
  }

  return {
    projectId,
    score,
    grade,
    breakdown,
    unmeasured: Object.entries(breakdown).filter(([, v]) => !v.measured).map(([k]) => k),
  };
}

export type AlertInput = {
  projectId?: string | null;
  kind: string;
  severity: "info" | "warning" | "critical";
  title: string;
  message: string;
  detail?: Record<string, unknown>;
};

/** 53 — ALERT SYSTEM: deduplicado por fingerprint, sempre com evidência. */
export async function raiseAlert(db: Db, userId: string, input: AlertInput) {
  const fingerprint = `${input.projectId ?? "global"}:${input.kind}:${input.title}`.slice(0, 300);
  const { data: existing } = await db
    .from("project_alerts")
    .select("id,status")
    .eq("user_id", userId)
    .eq("fingerprint", fingerprint)
    .maybeSingle();

  if (existing) {
    await db
      .from("project_alerts")
      .update({ message: input.message, severity: input.severity, status: existing.status === "resolved" ? "open" : existing.status, detail: input.detail ?? {} })
      .eq("id", existing.id);
    return { id: existing.id as string, deduplicated: true };
  }

  const { data } = await db
    .from("project_alerts")
    .insert({
      user_id: userId,
      project_id: input.projectId ?? null,
      kind: input.kind,
      severity: input.severity,
      title: input.title,
      message: input.message,
      fingerprint,
      detail: input.detail ?? {},
    })
    .select("id")
    .single();
  return { id: data?.id as string, deduplicated: false };
}

export async function listAlerts(db: Db, userId: string, status?: string) {
  let q = db.from("project_alerts").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(200);
  if (status) q = q.eq("status", status);
  const { data } = await q;
  return data ?? [];
}

export async function updateAlertStatus(db: Db, userId: string, id: string, status: "open" | "acknowledged" | "resolved") {
  const patch: Record<string, any> = { status };
  if (status === "acknowledged") patch['acknowledged_at'] = new Date().toISOString();
  if (status === "resolved") patch['resolved_at'] = new Date().toISOString();
  const { data } = await db.from("project_alerts").update(patch).eq("id", id).eq("user_id", userId).select("*").maybeSingle();
  if (!data) throw new Error("ALERT_NOT_FOUND");
  return data;
}

export type HealingOutcome = {
  attempted: boolean;
  applied: boolean;
  reason: string;
  destructiveBlocked: boolean;
  pipeline: Array<{ stage: string; status: string; detail: string }>;
};

/**
 * 54 — AUTO-HEALING: só age em falhas não-destrutivas e sempre pelo caminho
 * Detectar → Diagnosticar → Corrigir → Testar → Quality Gate → Aplicar.
 */
export async function autoHeal(db: Db, projectId: string, userId: string): Promise<HealingOutcome> {
  const monitoring = await monitorProject(db, projectId, userId);
  const broken = monitoring.signals.filter((s) => s.status === "down" || s.status === "degraded");
  if (!broken.length) {
    return { attempted: false, applied: false, reason: "nenhuma anomalia detectada", destructiveBlocked: false, pipeline: [] };
  }

  // Guardrail: nada que exija ação destrutiva é automatizado.
  const destructive = broken.filter((s) => s.target === "domain" || s.target === "ssl");
  if (destructive.length) {
    await raiseAlert(db, userId, {
      projectId,
      kind: "auto_healing",
      severity: "warning",
      title: "Auto-healing bloqueado (ação destrutiva)",
      message: destructive.map((d) => d.detail).join(" · "),
    });
    return {
      attempted: true,
      applied: false,
      reason: "correção exigiria alteração de DNS/SSL — requer confirmação humana",
      destructiveBlocked: true,
      pipeline: [{ stage: "GUARDRAIL", status: "blocked", detail: destructive.map((d) => d.target).join(", ") }],
    };
  }

  const { autoFix } = await import("./debug-brain.server");
  const errorText = broken.map((b) => `${b.target}: ${b.detail}`).join(" | ");
  const fix = await autoFix(db, projectId, userId, errorText);

  if (!fix.applied) {
    await raiseAlert(db, userId, {
      projectId,
      kind: "auto_healing",
      severity: "warning",
      title: "Auto-healing não aplicado",
      message: `bloqueado em ${fix.blockedAt ?? "diagnóstico"}`,
      detail: { pipeline: fix.pipeline },
    });
  }

  return {
    attempted: true,
    applied: fix.applied,
    reason: fix.applied ? "correção validada por testes, regressão, segurança e quality gate" : `bloqueado em ${fix.blockedAt}`,
    destructiveBlocked: false,
    pipeline: fix.pipeline,
  };
}

export const MonitoringBrain = { monitorProject, computeHealthScore, raiseAlert, listAlerts, updateAlertStatus, autoHeal };
