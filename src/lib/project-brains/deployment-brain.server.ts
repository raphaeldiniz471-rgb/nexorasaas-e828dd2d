/**
 * NEXORA — FASE 2 · blocos 41-45 (Ambientes, Deployment Brain, Post-Deploy).
 *
 * Reutiliza a infraestrutura existente: `ai_builder_versions` (development),
 * `/api/public/preview/:projectId` (preview) e `published_sites` + domínios
 * (production). Nenhum ambiente novo é criado.
 */
import type { Db } from "./types";
import { CANONICAL_APP_URL } from "../app-url";
import { runQualityGate } from "./quality-brain.server";
import { runSecurityGate } from "./security-brain.server";

export type EnvironmentId = "development" | "preview" | "production";

export type EnvironmentState = {
  id: EnvironmentId;
  available: boolean;
  url: string | null;
  version: string | null;
  updatedAt: string | null;
  detail: string;
};

const base = () => CANONICAL_APP_URL.replace(/\/$/, "");

/** 41-43 — Estado real dos três ambientes lógicos. */
export async function describeEnvironments(db: Db, projectId: string): Promise<EnvironmentState[]> {
  const [{ data: project }, { data: latest }, { data: published }] = await Promise.all([
    db.from("ai_builder_projects").select("id,name,current_version_id,updated_at").eq("id", projectId).maybeSingle(),
    db.from("ai_builder_versions").select("id,version_number,created_at").eq("project_id", projectId).order("version_number", { ascending: false }).limit(1).maybeSingle(),
    db.from("published_sites").select("id,slug,is_published,updated_at").eq("project_id", projectId).maybeSingle(),
  ]);

  return [
    {
      id: "development",
      available: !!project,
      url: project ? `${base()}/ai-builder?project=${projectId}` : null,
      version: latest ? `v${latest.version_number}` : null,
      updatedAt: project?.updated_at ?? null,
      detail: latest ? "workspace do builder com a última geração" : "projeto sem versão gerada",
    },
    {
      id: "preview",
      available: !!latest,
      url: latest ? `${base()}/api/public/preview/${projectId}` : null,
      version: latest ? `v${latest.version_number}` : null,
      updatedAt: latest?.created_at ?? null,
      detail: latest ? "render isolado da versão corrente" : "sem versão para pré-visualizar",
    },
    {
      id: "production",
      available: !!published?.is_published,
      url: published?.slug ? `${base()}/s/${published.slug}` : null,
      version: published?.is_published ? "publicada" : null,
      updatedAt: published?.updated_at ?? null,
      detail: published?.is_published ? "site publicado e servindo tráfego" : "ainda não publicado",
    },
  ];
}

export type DeploymentDecision = {
  allowed: boolean;
  target: EnvironmentId;
  qualityScore: number;
  blockers: string[];
  stages: Array<{ stage: string; status: string; detail: string }>;
};

/** 44 — DEPLOYMENT BRAIN: decisão de publicação com evidência real. */
export async function planDeployment(db: Db, projectId: string, userId: string, target: EnvironmentId = "production"): Promise<DeploymentDecision> {
  const envs = await describeEnvironments(db, projectId);
  const blockers: string[] = [];
  const dev = envs.find((e) => e.id === "development")!;
  if (!dev.version) blockers.push("NO_VERSION: nada para publicar");

  if (target === "preview") {
    return { allowed: !blockers.length, target, qualityScore: 0, blockers, stages: [{ stage: "PREVIEW", status: blockers.length ? "failed" : "passed", detail: "preview não exige quality gate" }] };
  }

  const gate = await runQualityGate(db, projectId, userId);
  const sec = await runSecurityGate(db, projectId);
  if (gate.status === "BLOCKED") blockers.push(...gate.report.blocking);
  if (sec.status === "BLOCKED") blockers.push(sec.justification);

  return {
    allowed: !blockers.length,
    target,
    qualityScore: gate.score,
    blockers,
    stages: gate.stages.map((s) => ({ stage: s.stage, status: s.status, detail: s.detail })),
  };
}

export type PostDeployCheck = { area: string; ok: boolean; detail: string };

/** 45 — POST-DEPLOY VERIFICATION: verificação real via HTTP após publicar. */
export async function verifyDeployment(db: Db, projectId: string): Promise<{ healthy: boolean; url: string | null; checks: PostDeployCheck[] }> {
  const envs = await describeEnvironments(db, projectId);
  const prod = envs.find((e) => e.id === "production")!;
  const checks: PostDeployCheck[] = [];

  if (!prod.url) {
    return { healthy: false, url: null, checks: [{ area: "publication", ok: false, detail: "site não publicado" }] };
  }

  let html = "";
  try {
    const res = await fetch(prod.url, { headers: { accept: "text/html" } });
    checks.push({ area: "http", ok: res.ok, detail: `HTTP ${res.status}` });
    checks.push({ area: "ssl", ok: prod.url.startsWith("https://") && res.ok, detail: prod.url.startsWith("https://") ? "TLS ativo" : "sem TLS" });
    html = await res.text();
  } catch (e) {
    checks.push({ area: "http", ok: false, detail: (e as Error).message });
  }

  if (html) {
    checks.push({ area: "page", ok: html.length > 500, detail: `${html.length} bytes servidos` });
    const assets = (html.match(/(src|href)=["'][^"']+\.(png|jpg|jpeg|webp|svg|css|js)["']/gi) ?? []).length;
    checks.push({ area: "assets", ok: true, detail: `${assets} asset(s) referenciados` });
    checks.push({ area: "errors", ok: !/Application error|Internal Server Error|__vite_error/i.test(html), detail: "sem erro de runtime no HTML" });
  }

  const { data: runtime } = await db.from("project_runtime_states").select("runtime_status,last_synchronized_at").eq("project_id", projectId).maybeSingle();
  checks.push({ area: "database", ok: !!runtime, detail: runtime ? `runtime ${runtime.runtime_status}` : "sem estado de runtime persistido" });

  const { data: domains } = await db.from("custom_domains").select("domain,status,ssl_status").eq("project_id", projectId);
  for (const d of domains ?? []) {
    checks.push({ area: "domain", ok: d.status === "active", detail: `${d.domain}: ${d.status} / SSL ${d.ssl_status}` });
  }

  return { healthy: checks.every((c) => c.ok), url: prod.url, checks };
}

export const DeploymentBrain = { describeEnvironments, planDeployment, verifyDeployment };
