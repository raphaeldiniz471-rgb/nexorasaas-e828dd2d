/** Orquestrador (navegador): planeja → confere → executa isolado → corrige sozinho até o limite. */
import type { SandboxResult } from "../sandbox/contract";
import { checkScript, CODE_MAX_ATTEMPTS, codeOutputSchema, describeInput, type CodeOutput, type CodeRequest, type RepairReason } from "./route";

export type CodePlan = { route: "text" } | { route: "code"; code: string } | { route: "unavailable" };
export type CodeDeps = {
  plan: (request: CodeRequest & { attempt: number }) => Promise<CodePlan>;
  execute: (code: string, input: unknown, signal?: AbortSignal) => Promise<SandboxResult>;
};
export type CodeOutcome =
  | { kind: "text" }
  | { kind: "result"; output: CodeOutput; code: string; attempts: number; executionTimeMs: number; logs: string[] }
  | { kind: "failed"; reason: RepairReason | "unavailable" | "cancelled" | "busy" | "invalid_input"; attempts: number };

export async function runCodePipeline(message: string, input: unknown, deps: CodeDeps, signal?: AbortSignal): Promise<CodeOutcome> {
  const schema = describeInput(input);
  let previous: { code: string; error: RepairReason } | null = null;
  for (let attempt = 0; attempt < CODE_MAX_ATTEMPTS; attempt++) {
    if (signal?.aborted) return { kind: "failed", reason: "cancelled", attempts: attempt };
    let plan: CodePlan;
    try {
      plan = await deps.plan({ message, schema, attempt, ...(previous ? { previousCode: previous.code, previousError: previous.error } : {}) });
    } catch { return { kind: "failed", reason: "unavailable", attempts: attempt }; }
    if (plan.route === "unavailable") return { kind: "failed", reason: "unavailable", attempts: attempt };
    // A IA só pode desistir do código na primeira leitura; depois de uma falha o motivo é reportado.
    if (plan.route === "text") return previous ? { kind: "failed", reason: previous.error, attempts: attempt } : { kind: "text" };
    const code = plan.code;
    if (!checkScript(code)) { previous = { code: code.slice(0, 12000), error: "invalid_script" }; continue; }
    const result = await deps.execute(code, input, signal);
    if (result.status === "success") {
      const output = codeOutputSchema.safeParse(result.data);
      if (output.success) return { kind: "result", output: output.data, code, attempts: attempt + 1, executionTimeMs: result.executionTimeMs, logs: result.logs };
      previous = { code, error: "invalid_output" };
      continue;
    }
    // Só falhas do próprio script são corrigidas; cancelamento, ocupado e indisponível nunca repetem.
    if (result.error === "timeout" || result.error === "execution_error" || result.error === "invalid_output") { previous = { code, error: result.error }; continue; }
    return { kind: "failed", reason: result.error, attempts: attempt + 1 };
  }
  return { kind: "failed", reason: previous?.error ?? "unavailable", attempts: CODE_MAX_ATTEMPTS };
}
