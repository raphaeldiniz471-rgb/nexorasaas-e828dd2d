import { z } from "zod";
import ipaddr from "ipaddr.js";

export const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
export const HTTP_MAX_BYTES = 256 * 1024;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const PRIVATE_NAME = /(^|\.)(localhost|local|internal|lan|home|test|invalid|onion)$/i;
const SECRET_KEY = /authorization|cookie|password|passwd|secret|token|api[-_]?key|credential/i;
const FORBIDDEN_HEADER = /^(host|connection|content-length|transfer-encoding|proxy-.*|forwarded|x-forwarded-.*|upgrade|trailer|te|origin|referer|authorization|cookie|set-cookie)$/i;
export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
function boundedJson(value: unknown): value is JsonValue {
  const queue: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  const seen = new Set<object>();
  let nodes = 0;
  while (queue.length) {
    const next = queue.pop();
    if (!next || ++nodes > 10_000 || next.depth > 20) return false;
    const v = next.value;
    if (v === null || typeof v === "boolean") continue;
    if (typeof v === "number") { if (!Number.isFinite(v)) return false; continue; }
    if (typeof v === "string") {
      if (v.length > HTTP_MAX_BYTES || /\{\{|\}\}/.test(v.replace(/\{\{[\w-]+(?:\.[\w-]+)*\}\}/g, ""))) return false;
      continue;
    }
    if (!v || typeof v !== "object" || seen.has(v)) return false;
    seen.add(v);
    if (!Array.isArray(v) && Object.getPrototypeOf(v) !== Object.prototype && Object.getPrototypeOf(v) !== null) return false;
    for (const [key, child] of Object.entries(v)) {
      if (FORBIDDEN_KEYS.has(key)) return false;
      queue.push({ value: child, depth: next.depth + 1 });
    }
  }
  return true;
}
const jsonSchema = z.custom<JsonValue>(boundedJson, "JSON inválido, profundo ou grande demais.");

/** Only globally routable IPs; ipaddr normalizes mapped IPv6 before classification. */
export function isPublicAddress(address: string): boolean {
  try { return ipaddr.process(address.replace(/^\[|\]$/g, "")).range() === "unicast"; }
  catch { return false; }
}

export function publicHttpsUrl(raw: string): URL {
  const url = new URL(raw);
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (url.protocol !== "https:" || url.username || url.password || url.hash || (url.port && url.port !== "443")) {
    throw new Error("Destino deve usar HTTPS público, sem credenciais, fragmento ou porta alternativa.");
  }
  if (host.endsWith(".") || PRIVATE_NAME.test(host) || (!host.includes(".") && !host.includes(":"))) {
    throw new Error("Destino local ou reservado bloqueado.");
  }
  if (ipaddr.isValid(host) && !isPublicAddress(host)) throw new Error("Endereço privado ou reservado bloqueado.");
  if (!ipaddr.isValid(host) && !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$/i.test(host)) {
    throw new Error("Nome de destino inválido.");
  }
  return url;
}

export function validateHttpUrlTemplate(raw: string): boolean {
  try {
    // The origin is literal: earlier results cannot move credentials to another host.
    const authority = raw.match(/^https:\/\/([^/?#]+)/)?.[1];
    if (!authority || authority.includes("{{")) return false;
    publicHttpsUrl(raw.replace(/\{\{[^{}]+\}\}/g, "value"));
    return !/\{\{|\}\}/.test(raw.replace(/\{\{[\w-]+(?:\.[\w-]+)*\}\}/g, ""));
  } catch { return false; }
}

const field = z.string().regex(/^[a-zA-Z][\w-]{0,79}$/).refine((s) => !FORBIDDEN_KEYS.has(s));
const headerName = z.string().regex(/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/);
export const connectionSchema = z.object({
  allowedOrigins: z.array(z.string().refine((s) => {
    try { return publicHttpsUrl(s).origin === s; } catch { return false; }
  })).min(1).max(10),
  allowedMethods: z.array(z.enum(HTTP_METHODS)).min(1).max(5),
  auth: z.discriminatedUnion("type", [
    z.object({ type: z.literal("none") }).strict(),
    z.object({ type: z.literal("bearer"), secretField: field }).strict(),
    z.object({ type: z.literal("header"), name: headerName.refine((s) => !FORBIDDEN_HEADER.test(s)), secretField: field }).strict(),
    z.object({ type: z.literal("basic"), usernameField: field, passwordField: field }).strict(),
  ]),
});
export type HttpConnection = z.infer<typeof connectionSchema>;

export const httpRequestSchema = z.object({
  connectionId: z.string().uuid(),
  url: z.string().min(8).max(4000).refine(validateHttpUrlTemplate, "Destino HTTPS público obrigatório; domínio não pode ser variável."),
  method: z.enum(HTTP_METHODS).default("POST"),
  headers: z.record(z.string().max(4000)).default({}),
  body: jsonSchema.optional(),
  timeoutMs: z.number().int().min(1000).max(60_000).default(30_000),
}).strict().superRefine((r, ctx) => {
  for (const [name, value] of Object.entries(r.headers)) {
    if (!headerName.safeParse(name).success || FORBIDDEN_HEADER.test(name) || SECRET_KEY.test(name) || /[\r\n]/.test(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Cabeçalho reservado ou credencial inline bloqueada." });
    }
    if (/\{\{|\}\}/.test(value.replace(/\{\{[\w-]+(?:\.[\w-]+)*\}\}/g, ""))) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Variável de cabeçalho inválida." });
  }
  if (Object.keys(r.headers).length > 40) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Cabeçalhos demais." });
  if (r.method === "GET" && r.body !== undefined) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "GET não aceita corpo." });
  if (new TextEncoder().encode(JSON.stringify(r)).length > HTTP_MAX_BYTES) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Requisição excede o limite de tamanho." });
});
export type HttpRequest = z.input<typeof httpRequestSchema>;
type ResultValue = { output?: string; data?: JsonValue };
const TEMPLATE = /\{\{([\w-]+(?:\.[\w-]+)*)\}\}/g;

function reference(path: string, results: ReadonlyMap<string, ResultValue>, strict: boolean): JsonValue {
  const [id, ...parts] = path.split(".");
  const result = id ? results.get(id) : undefined;
  let value: unknown = parts.length ? result?.data : result?.output;
  for (const part of parts) {
    if (FORBIDDEN_KEYS.has(part) || !value || typeof value !== "object" || !Object.hasOwn(value, part)) { value = undefined; break; }
    value = (value as Record<string, unknown>)[part];
  }
  if (value === undefined) {
    if (strict) throw new Error("Variável ausente na resposta da etapa anterior.");
    return "";
  }
  return value as JsonValue;
}

export function interpolateWorkflowText(text: string, results: ReadonlyMap<string, ResultValue>, strict = false, urlEncode = false): string {
  return text.replace(TEMPLATE, (_, path: string) => {
    const value = reference(path, results, strict);
    const str = typeof value === "string" ? value : JSON.stringify(value);
    return urlEncode ? encodeURIComponent(str) : str;
  });
}

export function interpolateHttpBody(value: JsonValue, results: ReadonlyMap<string, ResultValue>, depth = 0): JsonValue {
  if (depth > 20) throw new Error("Corpo de requisição muito profundo.");
  if (typeof value === "string") {
    const exact = value.match(/^\{\{([\w-]+(?:\.[\w-]+)*)\}\}$/);
    return exact?.[1] ? reference(exact[1], results, true) : interpolateWorkflowText(value, results, true);
  }
  if (Array.isArray(value)) return value.map((v) => interpolateHttpBody(v, results, depth + 1));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, v]) => {
    if (FORBIDDEN_KEYS.has(key)) throw new Error("Campo reservado bloqueado.");
    return [key, interpolateHttpBody(v, results, depth + 1)];
  }));
  return value;
}

export function redactHttpResponse(value: JsonValue, secrets: readonly string[], depth = 0): JsonValue {
  if (depth > 20) return "[profundidade omitida]";
  if (typeof value === "string") {
    let safe = value;
    for (const secret of secrets.filter(Boolean)) {
      const encoded = btoa(String.fromCharCode(...new TextEncoder().encode(secret)));
      for (const variant of [secret, encodeURIComponent(secret), encoded]) safe = safe.split(variant).join("[credencial omitida]");
    }
    return safe;
  }
  if (Array.isArray(value)) return value.map((v) => redactHttpResponse(v, secrets, depth + 1));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value)
    .filter(([key]) => !FORBIDDEN_KEYS.has(key))
    .map(([key, v]) => [key, SECRET_KEY.test(key) ? "[credencial omitida]" : redactHttpResponse(v, secrets, depth + 1)]));
  return value;
}

/** Never retry entire HTTP workflows: prior writes might already have happened. */
export function hasHttpSteps(def: unknown): boolean {
  return !!def && typeof def === "object" && Array.isArray((def as { steps?: unknown }).steps)
    && ((def as { steps: unknown[] }).steps).some((s) => !!s && typeof s === "object" && (s as { kind?: unknown }).kind === "http_request");
}

/** Activation is consent for a specific saved version, never an in-flight request. */
export function assertHttpActivation(current: { updated_at: string; processing_status: string }, updatedAt: string | undefined, confirmed: boolean | undefined): void {
  if (!confirmed || updatedAt !== current.updated_at || current.processing_status === "running") throw new Error("Confirme a configuração atual e o resultado externo antes de reativar.");
}