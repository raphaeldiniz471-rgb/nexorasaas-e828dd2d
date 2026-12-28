import { z } from "zod";

export const SANDBOX_LIMITS = Object.freeze({
  timeoutMs: 3_000,
  memoryBytes: 16 * 1024 * 1024,
  stackBytes: 512 * 1024,
  codeBytes: 64 * 1024,
  inputBytes: 1024 * 1024,
  outputBytes: 1024 * 1024,
  logCount: 20,
  logLength: 256,
  startupMs: 15_000,
});
export type SandboxError = "invalid_input" | "timeout" | "execution_error" | "invalid_output" | "unavailable" | "cancelled" | "busy";
export type SandboxResult =
  | { status: "success"; executionTimeMs: number; data: Record<string, unknown>; logs: string[] }
  | { status: "error"; executionTimeMs: number; error: SandboxError; logs: string[] };
export const resultSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("success"), executionTimeMs: z.number().finite().nonnegative(), data: z.record(z.unknown()), logs: z.array(z.string().max(256)).max(20) }).strict(),
  z.object({ status: z.literal("error"), executionTimeMs: z.number().finite().nonnegative(), error: z.enum(["invalid_input", "timeout", "execution_error", "invalid_output", "unavailable", "cancelled", "busy"]), logs: z.array(z.string().max(256)).max(20) }).strict(),
]);
export function failure(error: SandboxError, executionTimeMs = 0): SandboxResult {
  return { status: "error", error, executionTimeMs, logs: [] };
}
export function prepareInput(code: string, input: unknown): string | null {
  try {
    const json = JSON.stringify(input);
    if (!code.trim() || new TextEncoder().encode(code).length > SANDBOX_LIMITS.codeBytes ||
      typeof json !== "string" || new TextEncoder().encode(json).length > SANDBOX_LIMITS.inputBytes) return null;
    return json;
  } catch { return null; }
}