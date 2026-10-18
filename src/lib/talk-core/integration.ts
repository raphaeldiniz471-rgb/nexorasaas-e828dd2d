import { orchestrate, summarize, type GuardianId, type WorkUnit } from "./orchestrator";

/** Adapta uma leitura/plano existente; nunca repete mutações nem registra conteúdo. */
export async function superviseRead<T>(guardian: GuardianId, kind: string, run: () => Promise<T>, verify: (output: T) => boolean) {
  let output: T | undefined;
  let originalError: unknown;
  const report = await orchestrate({ guardian, kind, input: null, priority: 0 }, {
    [guardian]: {
      id: guardian,
      run: async () => {
        try { output = await run(); return output; }
        catch (error) { originalError = error; throw error; }
      },
      verify: (_unit: WorkUnit, value: unknown) => verify(value as T),
    },
  }, { maxUnits: 1, maxDepth: 0, maxConcurrency: 1, maxRetries: 0, unitTimeoutMs: 120_000, deadlineMs: 120_000 });
  const result = [...report.results.values()][0];
  if (!result?.ok || output === undefined) throw originalError ?? new Error("Supervisão: resultado indisponível ou inválido");
  return { output, telemetry: { version: 1, rootId: report.rootId, guardian, kind, verification: "contract", ...summarize(report) } };
}

/** A conversa precisa pertencer ao usuário antes de qualquer escrita/histórico. */
export async function assertConversationOwner(db: { from: (table: string) => any }, conversationId: string, userId: string) {
  const { data, error } = await db.from("assistant_conversations").select("id")
    .eq("id", conversationId).eq("user_id", userId).maybeSingle();
  if (error || !data) throw new Error("CONVERSATION_NOT_FOUND_OR_FORBIDDEN");
}