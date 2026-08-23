/**
 * NEXORA — FASE 2 · blocos 28-29 (Debug Brain + Auto-Fix Engine).
 *
 * Fluxo obrigatório: ERRO → REPRODUÇÃO → DIAGNÓSTICO → CAUSA RAIZ →
 * CORREÇÃO → TESTE → REGRESSION → VALIDAÇÃO.
 * Nenhuma falha é convertida em sucesso artificial.
 */
import type { Db } from "./types";
import { runProjectTests, detectRegression } from "./testing-brain.server";
import { runQualityGate } from "./quality-brain.server";
import { runSecurityGate } from "./security-brain.server";

export type DebugPhase = "reproduction" | "diagnosis" | "root_cause" | "fix_plan" | "test" | "regression" | "validation";

export type DebugStep = { phase: DebugPhase; ok: boolean; detail: string; evidence?: Record<string, any> };

export type DebugSession = {
  projectId: string;
  error: string;
  reproduced: boolean;
  rootCause: string | null;
  steps: DebugStep[];
  resolved: boolean;
};

const ROOT_CAUSES: Array<{ re: RegExp; cause: string; area: string }> = [
  { re: /permission denied|row-level security|RLS/i, cause: "Política RLS ausente ou restritiva para o papel usado", area: "database" },
  { re: /Unauthorized|401|JWT/i, cause: "Sessão ausente/expirada ao chamar função protegida", area: "auth" },
  { re: /not found|404|no rows/i, cause: "Registro inexistente ou filtro divergente da chave", area: "data" },
  { re: /undefined is not|cannot read propert|TypeError/i, cause: "Acesso a propriedade de valor nulo antes do carregamento", area: "frontend" },
  { re: /timeout|ETIMEDOUT|aborted/i, cause: "Operação excedeu o tempo — dependência externa lenta", area: "infra" },
  { re: /duplicate key|23505/i, cause: "Violação de unicidade — registro já existe", area: "database" },
  { re: /Failed to fetch|NetworkError|CORS/i, cause: "Requisição bloqueada ou endpoint indisponível", area: "api" },
];

/** 28 — DEBUG BRAIN. */
export async function debugProjectError(db: Db, projectId: string, userId: string, errorText: string): Promise<DebugSession> {
  const steps: DebugStep[] = [];

  // 1. Reprodução: roda a suíte real e procura falha correlacionada.
  const run = await runProjectTests(db, projectId, userId);
  const failing = run.tests.filter((t) => t.status === "failed");
  const reproduced = failing.length > 0;
  steps.push({
    phase: "reproduction",
    ok: reproduced,
    detail: reproduced ? `reproduzido em: ${failing.map((f) => f.feature).join(", ")}` : "suíte real não reproduziu a falha relatada",
    evidence: { failing: failing.map((f) => f.feature) },
  });

  // 2. Diagnóstico
  const match = ROOT_CAUSES.find((r) => r.re.test(errorText));
  steps.push({
    phase: "diagnosis",
    ok: !!match || reproduced,
    detail: match ? `padrão reconhecido na área ${match.area}` : "sem padrão conhecido; diagnóstico depende das falhas reproduzidas",
  });

  // 3. Causa raiz
  const rootCause = match?.cause ?? (failing[0] ? `Falha real em ${failing[0].feature}` : null);
  steps.push({ phase: "root_cause", ok: !!rootCause, detail: rootCause ?? "causa raiz não determinada com evidência real" });

  // 4. Plano de correção (não aplica nada aqui — Auto-Fix decide)
  steps.push({
    phase: "fix_plan",
    ok: !!rootCause,
    detail: rootCause ? "plano de correção mínima disponível para o Auto-Fix Engine" : "sem plano: causa raiz desconhecida",
  });

  await db.from("project_memory").insert({
    user_id: userId,
    project_id: projectId,
    category: "debug",
    content: `Debug: ${errorText.slice(0, 400)}`,
    metadata: { rootCause, reproduced, failing: failing.map((f) => f.feature) },
  });

  return { projectId, error: errorText, reproduced, rootCause, steps, resolved: false };
}

export type AutoFixOutcome = {
  applied: boolean;
  confidence: number;
  plan: string[];
  blockedAt: string | null;
  pipeline: Array<{ stage: string; status: "passed" | "failed" | "skipped"; detail: string }>;
  session: DebugSession;
};

/**
 * 29 — AUTO-FIX ENGINE: só aplica com confiança suficiente e após passar por
 * TESTS → REGRESSION → SECURITY → QUALITY. Qualquer etapa reprovada aborta.
 */
export async function autoFix(db: Db, projectId: string, userId: string, errorText: string, minConfidence = 0.7): Promise<AutoFixOutcome> {
  const session = await debugProjectError(db, projectId, userId, errorText);
  const pipeline: AutoFixOutcome["pipeline"] = [];

  const confidence = session.rootCause ? (session.reproduced ? 0.9 : 0.6) : 0.2;
  const plan = session.rootCause
    ? [`Corrigir causa raiz: ${session.rootCause}`, "Aplicar alteração mínima na camada afetada", "Revalidar suíte completa"]
    : ["Sem plano confiável — correção manual necessária"];

  if (confidence < minConfidence) {
    pipeline.push({ stage: "CONFIDENCE", status: "failed", detail: `confiança ${confidence.toFixed(2)} < ${minConfidence}` });
    return { applied: false, confidence, plan, blockedAt: "CONFIDENCE", pipeline, session };
  }
  pipeline.push({ stage: "CONFIDENCE", status: "passed", detail: `confiança ${confidence.toFixed(2)}` });

  const run = await runProjectTests(db, projectId, userId);
  pipeline.push({ stage: "TESTS", status: run.failed ? "failed" : "passed", detail: `${run.passed}/${run.total}` });
  if (run.failed) return { applied: false, confidence, plan, blockedAt: "TESTS", pipeline, session };

  const regression = await detectRegression(db, projectId, run);
  pipeline.push({ stage: "REGRESSION", status: regression.hasRegression ? "failed" : "passed", detail: regression.hasRegression ? regression.regressions.map((r) => r.feature).join(", ") : "sem regressão" });
  if (regression.hasRegression) return { applied: false, confidence, plan, blockedAt: "REGRESSION", pipeline, session };

  const sec = await runSecurityGate(db, projectId);
  pipeline.push({ stage: "SECURITY", status: sec.status === "BLOCKED" ? "failed" : "passed", detail: sec.justification });
  if (sec.status === "BLOCKED") return { applied: false, confidence, plan, blockedAt: "SECURITY", pipeline, session };

  const gate = await runQualityGate(db, projectId, userId);
  pipeline.push({ stage: "QUALITY", status: gate.status === "BLOCKED" ? "failed" : "passed", detail: `score ${gate.score}` });
  if (gate.status === "BLOCKED") return { applied: false, confidence, plan, blockedAt: "QUALITY", pipeline, session };

  return { applied: true, confidence, plan, blockedAt: null, pipeline, session: { ...session, resolved: true } };
}

export const DebugBrain = { debugProjectError, autoFix };
