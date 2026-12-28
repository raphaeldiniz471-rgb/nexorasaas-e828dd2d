import { z } from "zod";
export const telemetrySchema = z.object({
  version: z.literal(1), rootId: z.string(), guardian: z.string(), kind: z.string(),
  verification: z.literal("contract"), units: z.number(), verified: z.number(), failed: z.number(), ms: z.number(), peak: z.number(),
});
export async function requireMonitorOwner(db: { from: (table: string) => any }, userId: string) {
  const { data, error } = await db.from("user_roles").select("role").eq("user_id", userId).eq("role", "owner").maybeSingle();
  if (error || data?.role !== "owner") throw new Error("OWNER_ONLY");
}
export function measuredState(status: unknown): "concluído" | "falha" | "em andamento" | "desconhecido" {
  const value = String(status ?? "").toLowerCase();
  if (["success", "passed", "completed", "published", "ok", "healthy"].includes(value)) return "concluído";
  if (["failed", "error", "fail", "critical"].includes(value)) return "falha";
  if (["running", "processing", "pending", "queued"].includes(value)) return "em andamento";
  return "desconhecido";
}