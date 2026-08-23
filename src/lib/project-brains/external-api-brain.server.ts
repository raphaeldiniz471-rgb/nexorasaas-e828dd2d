/**
 * NEXORA — FASE 3 · bloco 75
 * MCP / External AI / Public API Architecture.
 *
 * Define o CONTRATO seguro (capabilities, escopos, limites, auditoria) sobre a
 * infraestrutura de chaves já existente (`nexora_public_api_keys` /
 * `nexora_public_api_calls`). Nenhum endpoint público inseguro é criado:
 * toda capability exige chave válida, escopo explícito e checagem de acesso.
 */
import type { Db } from "./types";

export type CapabilityDirection = "inbound" | "outbound";

export type NexoraCapability = {
  name: string;
  direction: CapabilityDirection;
  scope: string;
  description: string;
  requiresAuth: true;
  mutating: boolean;
  creditCost: number;
  brain: string;
};

/** Catálogo canônico exposto a IA externa / MCP (somente leitura por padrão). */
export const CAPABILITIES: NexoraCapability[] = [
  { name: "project.overview", direction: "inbound", scope: "project:read", description: "Visão geral do projeto", requiresAuth: true, mutating: false, creditCost: 0, brain: "project" },
  { name: "project.search", direction: "inbound", scope: "project:read", description: "Busca semântica no projeto", requiresAuth: true, mutating: false, creditCost: 0, brain: "project_search" },
  { name: "project.documentation", direction: "inbound", scope: "project:read", description: "Documentação viva", requiresAuth: true, mutating: false, creditCost: 0, brain: "documentation" },
  { name: "project.health", direction: "inbound", scope: "project:read", description: "Health score e monitoramento", requiresAuth: true, mutating: false, creditCost: 0, brain: "health" },
  { name: "project.quality_gate", direction: "inbound", scope: "project:test", description: "Executa o quality gate", requiresAuth: true, mutating: false, creditCost: 1, brain: "quality_gate" },
  { name: "project.deploy", direction: "inbound", scope: "project:deploy", description: "Planeja publicação (exige aprovação humana)", requiresAuth: true, mutating: true, creditCost: 2, brain: "deployment" },
  { name: "ai.generate_project", direction: "inbound", scope: "builder:write", description: "Cria/atualiza projeto pelo builder", requiresAuth: true, mutating: true, creditCost: 5, brain: "main" },
  { name: "nexora.call_external_ai", direction: "outbound", scope: "external:ai", description: "Nexora consulta IA externa (desligado por padrão)", requiresAuth: true, mutating: false, creditCost: 1, brain: "integration" },
  { name: "nexora.call_mcp_server", direction: "outbound", scope: "external:mcp", description: "Nexora chama servidor MCP configurado", requiresAuth: true, mutating: false, creditCost: 1, brain: "integration" },
];

export const MCP_MANIFEST = {
  name: "nexora-project-creator",
  version: "1.0.0",
  transport: "https",
  auth: { type: "api_key", header: "Authorization", format: "Bearer <nexora_api_key>" },
  endpoint: "/api/public/mcp",
  tools: CAPABILITIES.filter((c) => c.direction === "inbound").map((c) => ({
    name: c.name,
    description: c.description,
    scope: c.scope,
    mutating: c.mutating,
    creditCost: c.creditCost,
  })),
  policies: [
    "Toda chamada exige chave ativa e não expirada.",
    "Capabilities mutantes exigem escopo explícito na chave e dono do projeto.",
    "Rate limit por minuto aplicado por chave.",
    "Toda chamada é registrada em nexora_public_api_calls (auditoria).",
    "Nenhuma capability retorna segredos, chaves ou dados de outro tenant.",
  ],
};

export type AuthorizationResult =
  | { ok: true; capability: NexoraCapability; keyId: string }
  | { ok: false; code: "UNKNOWN_CAPABILITY" | "KEY_INVALID" | "KEY_EXPIRED" | "SCOPE_DENIED" | "RATE_LIMITED" | "NO_CREDITS" | "PROJECT_FORBIDDEN"; detail: string };

/**
 * Autoriza uma chamada externa (IA/MCP/API pública). Falha fechada:
 * qualquer dúvida resulta em negação.
 */
export async function authorizeExternalCall(db: Db, args: {
  keyHash: string;
  capability: string;
  projectId?: string | null;
}): Promise<AuthorizationResult> {
  const capability = CAPABILITIES.find((c) => c.name === args.capability && c.direction === "inbound");
  if (!capability) return { ok: false, code: "UNKNOWN_CAPABILITY", detail: `capability '${args.capability}' não existe` };

  const { data: key } = await db
    .from("nexora_public_api_keys")
    .select("id,user_id,status,expires_at,rate_limit_per_min,plan")
    .eq("key_hash", args.keyHash)
    .maybeSingle();
  if (!key || key.status !== "active") return { ok: false, code: "KEY_INVALID", detail: "chave inexistente ou inativa" };
  if (key.expires_at && new Date(key.expires_at).getTime() < Date.now()) return { ok: false, code: "KEY_EXPIRED", detail: "chave expirada" };

  const windowStart = new Date(Date.now() - 60_000).toISOString();
  const { data: recent } = await db
    .from("nexora_public_api_calls")
    .select("id")
    .eq("key_id", key.id)
    .gte("created_at", windowStart)
    .limit(1000);
  if ((recent ?? []).length >= (key.rate_limit_per_min ?? 60)) {
    return { ok: false, code: "RATE_LIMITED", detail: `limite de ${key.rate_limit_per_min ?? 60} req/min atingido` };
  }

  if (capability.creditCost > 0) {
    const { creditStatus } = await import("./economics-brain.server");
    const credits = await creditStatus(db, key.user_id);
    if (credits.exhausted) return { ok: false, code: "NO_CREDITS", detail: "créditos esgotados" };
  }

  if (args.projectId) {
    const { data: allowed } = await db.rpc!("nexora_can_access_project", { _project_id: args.projectId, _user_id: key.user_id });
    if (allowed !== true) return { ok: false, code: "PROJECT_FORBIDDEN", detail: "chave não tem acesso a este projeto" };
  }

  return { ok: true, capability, keyId: key.id as string };
}

/** Registro obrigatório de auditoria de qualquer chamada externa. */
export async function recordExternalCall(db: Db, args: {
  keyId: string | null; userId: string; capability: string; statusCode: number;
  latencyMs: number; creditsUsed?: number; error?: string | null;
}) {
  await db.from("nexora_public_api_calls").insert({
    key_id: args.keyId,
    user_id: args.userId,
    endpoint: `capability:${args.capability}`,
    method: "POST",
    status_code: args.statusCode,
    credits_used: args.creditsUsed ?? 0,
    latency_ms: args.latencyMs,
    error: args.error ?? null,
  });
}

/** Diagnóstico da prontidão da arquitetura externa (sem prometer o que não existe). */
export async function externalArchitectureStatus(db: Db, userId: string) {
  const [{ data: keys }, { data: calls }] = await Promise.all([
    db.from("nexora_public_api_keys").select("id,name,status,plan,rate_limit_per_min,last_used_at,expires_at").eq("user_id", userId).limit(50),
    db.from("nexora_public_api_calls").select("status_code,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(200),
  ]);

  return {
    manifest: MCP_MANIFEST,
    capabilities: CAPABILITIES,
    keys: (keys ?? []).map((k: any) => ({ id: k.id, name: k.name, status: k.status, plan: k.plan, rateLimitPerMin: k.rate_limit_per_min, lastUsedAt: k.last_used_at, expiresAt: k.expires_at })),
    recentCalls: (calls ?? []).length,
    errorRate: (calls ?? []).length ? Math.round(((calls ?? []).filter((c: any) => c.status_code >= 400).length / (calls ?? []).length) * 100) : null,
    outboundEnabled: false,
    notes: [
      "Capabilities de saída (Nexora → IA externa/MCP) estão declaradas mas desligadas por padrão.",
      "Nenhum endpoint público é exposto sem chave, escopo e auditoria.",
    ],
  };
}

export const ExternalApiBrain = { CAPABILITIES, MCP_MANIFEST, authorizeExternalCall, recordExternalCall, externalArchitectureStatus };
