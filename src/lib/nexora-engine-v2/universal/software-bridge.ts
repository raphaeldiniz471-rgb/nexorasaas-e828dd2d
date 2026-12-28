import { recordsRequest, type RecordsRequest } from "../../app-records";

type Request = Exclude<RecordsRequest, { a: "inspect" }>;
/** Parent-owned boundary for NATIVE regenerated modules only. No token, URL or inspect action from the frame. */
export function softwareRequest(raw: unknown, project: string, entities: readonly string[]): Request | null {
  if (!raw || typeof raw !== "object") return null;
  try { if (new TextEncoder().encode(JSON.stringify(raw)).length > 60_000) return null; } catch { return null; }
  const parsed = recordsRequest.safeParse({ ...raw, p: project });
  if (!parsed.success || parsed.data.a === "inspect") return null;
  const requested = parsed.data.a === "list" ? parsed.data.e : [parsed.data.e];
  return requested.every(e => entities.includes(e)) ? parsed.data : null;
}

export class SoftwareOutcomeUnknown extends Error {
  constructor() { super("Alteração não confirmada: ela pode ter sido salva. Confira o registro na prévia antes de iniciar outro teste."); }
}

/** Captures one approved operation. Never replays failed/unknown writes. Response is scoped to the owning effect. */
export async function sendSoftwareRequest(request: Request, token: string, signal: AbortSignal, transport: typeof fetch = fetch) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal.addEventListener("abort", cancel, { once: true });
  if (signal.aborted) cancel();
  const timer = setTimeout(cancel, 25_000);
  let response: Response, result: Record<string, unknown>;
  try {
    response = await transport("/api/public/app-records", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + token }, body: JSON.stringify(request), signal: controller.signal, cache: "no-store", redirect: "error" });
    result = await response.json();
    if (!result || typeof result !== "object" || (request.a !== "list" && response.status >= 500)) throw new Error("Unknown response");
  } catch { throw request.a === "list" ? new Error("Não foi possível carregar. Tente novamente.") : new SoftwareOutcomeUnknown(); }
  finally { clearTimeout(timer); signal.removeEventListener("abort", cancel); }
  if (!response.ok || result["error"]) throw new Error(String(result["error"] || "Não foi possível concluir a alteração."));
  if (result["ok"] !== true) throw request.a === "list" ? new Error("Leitura não confirmada.") : new SoftwareOutcomeUnknown();
  return result;
}

/** Runs in the native frame; only bounded operations cross to the parent, never a session. */
export function frameClient(nonce: string) {
  let seq = 0, blocked = false;
  const pending = new Map<string, { resolve: (v: Record<string, unknown>) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();
  addEventListener("message", e => {
    if (e.source !== parent || e.data?.nx !== nonce || e.data?.kind !== "record-result") return;
    const job = pending.get(e.data.id);
    if (!job) return;
    pending.delete(e.data.id); clearTimeout(job.timer);
    if (e.data.error) { if (e.data.unknown) blocked = true; job.reject(new Error(String(e.data.error).slice(0, 300))); }
    else job.resolve(e.data.result ?? {});
  });
  const request = (body: Record<string, unknown>) => new Promise<Record<string, unknown>>((resolve, reject) => {
    if (blocked && body["a"] !== "list") { reject(new Error("Confira a alteração não confirmada antes de continuar.")); return; }
    if (pending.size || JSON.stringify(body).length > 60_000) { reject(new Error("Aguarde a operação anterior.")); return; }
    const id = String(++seq);
    const timer = setTimeout(() => { pending.delete(id); if (body["a"] !== "list") blocked = true; reject(new Error("Operação não confirmada. Confira os registros antes de tentar novamente.")); }, 90_000);
    pending.set(id, { resolve, reject, timer });
    parent.postMessage({ nx: nonce, kind: "records", id, body }, "*");
  });
  return {
    async list(entity: string) { const r = await request({ a: "list", e: [entity] }); return { rows: (r["rows"] as Record<string, unknown[]> | undefined)?.[entity] ?? [], complete: false as const }; },
    async put(entity: string, row: Record<string, unknown>) { const { id, user_id: _u, created_at: _c, ...values } = row; return request({ a: "put", e: entity, id, row: values }); },
    async remove(entity: string, id: string) { return request({ a: "del", e: entity, id }); },
  };
}