import { measuredState, telemetrySchema } from "./monitor";
import { superviseRead } from "./integration";
type Db = { from: (table: string) => any };
const sources = [
  { name: "Projetos e sites", table: "nexora_pipeline_executions", columns: "id,status,duration_ms,created_at", guardian: "code" as const },
  { name: "Código e aplicações", table: "project_code_builds", columns: "id,status,created_at", guardian: "code" as const },
  { name: "Assistente e Talk", table: "assistant_turn_logs", columns: "id,error,duration_ms,created_at", guardian: "assistant" as const },
  { name: "Automações sociais", table: "social_publish_runs", columns: "id,status,created_at", guardian: "automation" as const },
  { name: "Saúde dos módulos", table: "nexora_health_modules", columns: "key,status,last_check_at,latency_ms", guardian: "security" as const, time: "last_check_at" },
  { name: "Incidentes", table: "nexora_health_errors", columns: "id,status,created_at", guardian: "security" as const },
  { name: "APIs e IA", table: "ai_gateway_calls", columns: "id,status,latency_ms,created_at", guardian: "data" as const },
];
/** Chamador valida owner antes de importar cliente privilegiado; nenhum conteúdo privado é devolvido. */
export async function readMonitor(db: Db) {
  const since = new Date(Date.now() - 86400000).toISOString();
  const modules = await Promise.all(sources.map(async (source) => {
    try {
      const { output } = await superviseRead(source.guardian, `monitor_${source.table}`, async () => {
        const result = await db.from(source.table).select(source.columns).gte(source.time ?? "created_at", since)
          .order(source.time ?? "created_at", { ascending: false }).limit(30);
        if (result.error) throw new Error("MONITOR_SOURCE_UNAVAILABLE");
        return result.data ?? [];
      }, Array.isArray);
      return { name: source.name, available: true, rows: (output as Record<string, unknown>[]).map((row) => ({
        id: String(row.id ?? row.key),
        status: source.table === "assistant_turn_logs" ? (row.error ? "falha" : "concluído") : measuredState(row.status),
        at: String(row.created_at ?? row.last_check_at ?? ""),
        ms: typeof (row.duration_ms ?? row.latency_ms) === "number" ? Number(row.duration_ms ?? row.latency_ms) : null,
      })) };
    } catch { return { name: source.name, available: false, rows: [] }; }
  }));
  const { data, error } = await db.from("assistant_messages").select("id,created_at,metadata")
    .eq("role", "assistant").gte("created_at", since).not("metadata->orchestration", "is", null)
    .order("created_at", { ascending: false }).limit(30);
  const records = (data ?? []) as { id: string; created_at: string; metadata: unknown }[];
  const executions = error ? [] : records.flatMap((row) => {
    const metadata = row.metadata && typeof row.metadata === "object" ? row.metadata as Record<string, unknown> : {};
    const parsed = telemetrySchema.safeParse(metadata.orchestration);
    return parsed.success ? [{ id: row.id, at: row.created_at, ...parsed.data }] : [];
  });
  return { updatedAt: new Date().toISOString(), modules, executions, executionsAvailable: !error };
}