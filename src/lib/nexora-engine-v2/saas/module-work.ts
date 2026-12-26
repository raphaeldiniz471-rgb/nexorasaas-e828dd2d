/** Durable, bounded module work. No inference begins after its budget; an in-flight call still completes. */
import type { Finding } from "./inspect";
export const CREATION_TARGET_MS = 240_000;
export const CREATION_CEILING_MS = 300_000;
export const REPAIR_CEILING_MS = 60_000;
export const MAX_AI_REPAIRS = 2;
export type ModuleResult = { id: string; status: "applied" | "native"; reason?: string };
export type RepairRequest = { hash: string; found: Finding[]; startedAt: number; attempts: number };
export function nextModule(ids: string[], results: ModuleResult[]): string | null {
  const finished = new Set(results.map(r => r.id));
  return ids.find(id => !finished.has(id)) ?? null;
}
export function canBeginDesign(startedAt: number, now: number): boolean {
  return startedAt <= 0 || now - startedAt < CREATION_CEILING_MS;
}
export function canBeginRepair(request: RepairRequest, now: number): boolean {
  return request.attempts < MAX_AI_REPAIRS && now - request.startedAt < REPAIR_CEILING_MS;
}
/** Only observed defects are sent, never a browser-provided instruction or raw error message. */
export function repairDiagnostic(found: Finding[]): string {
  return JSON.stringify(found.slice(0, 20).map(f => ({ screen: f.screen, kind: f.kind, width: f.width })));
}