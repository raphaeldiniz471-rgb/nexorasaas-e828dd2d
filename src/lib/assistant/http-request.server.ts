import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { decryptValue, deriveKeys, TOKEN_PREFIX } from "../vault/crypto";
import {
  connectionSchema, httpRequestSchema, HTTP_MAX_BYTES, interpolateHttpBody,
  interpolateWorkflowText, isPublicAddress, publicHttpsUrl, redactHttpResponse,
  type HttpRequest, type JsonValue,
} from "./http-request";

export class HttpStepError extends Error {
  constructor(message: string, readonly code: string, readonly httpStatus?: number) { super(message); }
}

/** Bounded, cancelable reads, including DNS and error bodies. No URLs/headers in errors. */
async function readLimited(response: Response, maxBytes: number, signal: AbortSignal): Promise<string> {
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (declared > maxBytes) {
    await response.body?.cancel();
    throw new HttpStepError("Resposta excede o limite permitido.", "response_too_large");
  }
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  const onAbort = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener("abort", onAbort, { once: true });
  try {
    while (true) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) throw new HttpStepError("Resposta excede o limite permitido.", "response_too_large");
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    signal.removeEventListener("abort", onAbort);
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

/** Defense-in-depth DNS preflight, NOT IP pinning. Authorize trusted origins first. */
async function verifyPublicDns(host: string, signal: AbortSignal): Promise<void> {
  if (isPublicAddress(host)) return;
  let found = false;
  for (const type of ["A", "AAAA"]) {
    const resolver = new URL("https://cloudflare-dns.com/dns-query");
    resolver.searchParams.set("name", host);
    resolver.searchParams.set("type", type);
    let response: Response;
    try { response = await fetch(resolver, { headers: { accept: "application/dns-json" }, redirect: "manual", signal }); }
    catch (error) {
      if (signal.aborted) throw error;
      throw new HttpStepError("Verificação do destino indisponível; nenhuma chamada foi enviada ao serviço.", "dns_unavailable");
    }
    if (!response.ok) { await response.body?.cancel(); throw new HttpStepError("Não foi possível verificar o destino.", "dns_unavailable"); }
    const data: unknown = JSON.parse(await readLimited(response, 32_768, signal));
    if (!data || typeof data !== "object" || (data as { Status?: unknown }).Status !== 0) {
      throw new HttpStepError("Destino não confirmado pelo DNS.", "dns_unavailable");
    }
    const records = (data as { Answer?: unknown }).Answer;
    if (records === undefined) continue;
    if (!Array.isArray(records) || records.length > 32) throw new HttpStepError("Resposta DNS inválida.", "dns_unavailable");
    for (const record of records) {
      if (!record || typeof record !== "object" || typeof record.data !== "string") throw new HttpStepError("Resposta DNS inválida.", "dns_unavailable");
      if (record.type === 1 || record.type === 28) {
        if (!isPublicAddress(record.data)) throw new HttpStepError("Destino privado ou reservado bloqueado.", "ssrf_blocked");
        found = true;
      } else if (record.type === 5) {
        publicHttpsUrl(`https://${record.data.replace(/\.$/, "")}`);
      } else throw new HttpStepError("Resposta DNS não suportada.", "dns_unavailable");
    }
  }
  if (!found) throw new HttpStepError("Nenhum endereço público confirmado para o destino.", "dns_unavailable");
}

export async function executeHttpRequestStep(input: {
  supabase: SupabaseClient<Database>;
  userId: string;
  request: HttpRequest;
  results: ReadonlyMap<string, { output?: string; data?: JsonValue }>;
}): Promise<{ output: string; data: JsonValue; httpStatus: number }> {
  try {
    const request = httpRequestSchema.parse(input.request);
    const url = publicHttpsUrl(interpolateWorkflowText(request.url, input.results, true, true));
    const { data: row, error } = await input.supabase.from("nx_vault_files")
      .select("user_id,project_id,data,encrypted_fields").eq("id", request.connectionId).eq("user_id", input.userId).maybeSingle();
    if (error || !row || row.user_id !== input.userId) throw new HttpStepError("Conexão não encontrada na sua conta.", "connection_unavailable");
    const content = row.data as Record<string, unknown>;
    const connection = connectionSchema.parse(content);
    if (!connection.allowedOrigins.includes(url.origin) || !connection.allowedMethods.includes(request.method)) {
      throw new HttpStepError("Destino ou ação não autorizado nesta conexão.", "connection_denied");
    }
    const headers = new Headers();
    for (const [name, value] of Object.entries(request.headers)) headers.set(name, interpolateWorkflowText(value, input.results, true));
    const body = request.body === undefined ? undefined : JSON.stringify(interpolateHttpBody(request.body, input.results));
    // Bound again after interpolation; a small placeholder may expand to a large response.
    httpRequestSchema.parse({ ...request, url: url.href, headers: Object.fromEntries(headers), ...(body !== undefined ? { body: JSON.parse(body) } : {}) });
    if (body && new TextEncoder().encode(body).length > HTTP_MAX_BYTES) throw new HttpStepError("Corpo excede o limite permitido.", "request_too_large");
    if (body && !headers.has("content-type")) headers.set("content-type", "application/json");
    const secrets: string[] = [];
    const secret = async (field: string): Promise<string> => {
      const stored = content[field];
      if (!row.encrypted_fields.includes(field) || typeof stored !== "string" || !stored.startsWith(TOKEN_PREFIX)) {
        throw new HttpStepError("Credencial deve estar cifrada no cofre.", "credential_unavailable");
      }
      const keys = await deriveKeys(process.env["NEXORA_VAULT_MASTER_KEY"] ?? "", `${input.userId}:${row.project_id ?? "root"}`);
      const value = await decryptValue(keys, stored);
      if (typeof value !== "string" || !value || value.length > 8192 || /[\r\n]/.test(value)) throw new HttpStepError("Credencial inválida.", "credential_unavailable");
      secrets.push(value);
      return value;
    };
    if (connection.auth.type === "bearer") headers.set("authorization", `Bearer ${await secret(connection.auth.secretField)}`);
    if (connection.auth.type === "header") headers.set(connection.auth.name, await secret(connection.auth.secretField));
    if (connection.auth.type === "basic") {
      const user = await secret(connection.auth.usernameField);
      const password = await secret(connection.auth.passwordField);
      if (user.includes(":")) throw new HttpStepError("Usuário da conexão inválido.", "credential_unavailable");
      const combined = `${user}:${password}`;
      const encoded = btoa(String.fromCharCode(...new TextEncoder().encode(combined)));
      secrets.push(combined, encoded);
      headers.set("authorization", `Basic ${encoded}`);
    }
    const signal = AbortSignal.timeout(request.timeoutMs);
    await verifyPublicDns(url.hostname.replace(/^\[|\]$/g, ""), signal);
    const response = await fetch(url, { method: request.method, headers, ...(body !== undefined ? { body } : {}), redirect: "manual", signal });
    if (!response.ok) {
      await response.body?.cancel();
      const code = response.status >= 300 && response.status < 400 ? "redirect_blocked" : "http_error";
      throw new HttpStepError(`Serviço retornou HTTP ${response.status}; a chamada não foi repetida.`, code, response.status);
    }
    const type = response.headers.get("content-type") ?? "";
    if (response.status !== 204 && !/application\/(?:[\w.-]+\+)?json|text\//i.test(type)) {
      await response.body?.cancel();
      throw new HttpStepError("Resposta binária não suportada nesta etapa.", "unsupported_response", response.status);
    }
    const text = await readLimited(response, HTTP_MAX_BYTES, signal);
    let data: JsonValue = text;
    if (text && /application\/(?:[\w.-]+\+)?json/i.test(type)) {
      try { data = JSON.parse(text) as JsonValue; }
      catch { throw new HttpStepError("Serviço retornou JSON inválido; a chamada não foi repetida.", "invalid_json", response.status); }
    }
    data = redactHttpResponse(data, secrets);
    const output = typeof data === "string" ? data : JSON.stringify(data);
    return { output: output || `HTTP ${response.status}: concluído.`, data, httpStatus: response.status };
  } catch (error) {
    if (error instanceof HttpStepError) throw error;
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      throw new HttpStepError("Tempo de conexão esgotado; resultado externo incerto. A chamada não foi repetida.", "timeout");
    }
    // Never echo a provider body, URL, ciphertext, Zod issue or network error.
    throw new HttpStepError("Não foi possível concluir a conexão. Confira configuração e autorização; a chamada não foi repetida.", "connection_failed");
  }
}