/** Autorização do Node Execution Worker (token dedicado, nunca credenciais admin). */
export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

export function authorizeExecutionWorker(
  request: Request,
): { ok: true } | { ok: false; response: Response } {
  const expected = process.env["NEXORA_EXECUTION_WORKER_TOKEN"];
  if (!expected) return { ok: false, response: jsonResponse({ error: "EXECUTION_PLANE_DISABLED" }, 503) };
  const header = request.headers.get("x-nexora-worker-token") ?? "";
  if (header.length !== expected.length) return { ok: false, response: jsonResponse({ error: "unauthorized" }, 401) };
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= header.charCodeAt(i) ^ expected.charCodeAt(i);
  if (diff !== 0) return { ok: false, response: jsonResponse({ error: "unauthorized" }, 401) };
  return { ok: true };
}
