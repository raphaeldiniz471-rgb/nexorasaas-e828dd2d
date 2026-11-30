import type { BusinessBindings } from "./nexora-engine-v2/saas/business-execution";

/** Public HTTP boundary, authorized solely by a verified generated-app session. */
export async function appBusinessSession(request: Request, projectId: string) {
  const secret = process.env["APP_AUTH_SECRET"];
  if (!secret) return { error: "Serviço indisponível", status: 503 } as const;
  const { verifyToken } = await import("./app-auth");
  const claims = await verifyToken<{ u: string; p: string; k: string }>(request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "", secret);
  if (!claims || claims.k !== "s" || claims.p !== projectId) return { error: "Entre novamente", status: 401 } as const;
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: account } = await db.from("app_end_users").select("id").eq("id", claims.u).eq("project_id", projectId).maybeSingle();
  if (!account) return { error: "Entre novamente", status: 401 } as const;
  const { data: project } = await db.from("ai_builder_projects").select("id").eq("id", projectId).is("deleted_at", null).maybeSingle();
  if (!project) return { error: "App indisponível", status: 404 } as const;
  const { consumeRateLimit } = await import("./security/rate-limit.server");
  const limit = await consumeRateLimit("api:public", `app-attachments:${account.id}`, { max: 60, windowSeconds: 60 });
  if (!limit.allowed) return { error: "Muitas ações seguidas. Tente em instantes.", status: 429 } as const;
  const { data: config } = await db.from("nx_saas_business").select("bindings,tables").eq("project_id", projectId).maybeSingle();
  if (!config) return { error: "Anexos indisponíveis neste app", status: 404 } as const;
  return { db, userId: account.id, bindings: config.bindings as unknown as BusinessBindings, tables: config.tables as Record<string, string> };
}