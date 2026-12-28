/**
 * NEXORA — APPLICATION DEPLOYMENT PIPELINE (Fase 9).
 * build → health check → release snapshot → deployment → rollback.
 * Sem regras de deployment específicas de SaaS.
 */
import type { ApplicationBuildResult } from "./application-build-orchestrator.server";
import type { ApplicationQualityReport } from "./application-quality-gate.server";

export type ApplicationDeploymentResult = {
  status: "DEPLOYED" | "BLOCKED" | "ROLLED_BACK";
  snapshot: { version: number; routes: string[]; createdAt: string } | null;
  healthCheck: "PASS" | "FAIL";
  reason?: string;
};

export function runApplicationDeployment(input: {
  build: ApplicationBuildResult;
  quality: ApplicationQualityReport;
  version?: number;
}): ApplicationDeploymentResult {
  if (!input.build.ok) {
    return { status: "BLOCKED", snapshot: null, healthCheck: "FAIL", reason: input.build.errors.join(" | ") };
  }
  if (!input.quality.ok) {
    return { status: "BLOCKED", snapshot: null, healthCheck: "FAIL", reason: input.quality.errors.join(" | ") };
  }
  const health = input.build.routes.includes("/") ? "PASS" : "FAIL";
  if (health === "FAIL") {
    return { status: "ROLLED_BACK", snapshot: null, healthCheck: "FAIL", reason: "health check falhou" };
  }
  return {
    status: "DEPLOYED",
    healthCheck: "PASS",
    snapshot: { version: input.version ?? 1, routes: input.build.routes, createdAt: new Date().toISOString() },
  };
}
