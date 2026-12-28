import { z } from "zod";
import { parse } from "shell-quote";
import { connectionSchema, httpRequestSchema, publicHttpsUrl, type HttpConnection, type JsonValue } from "./http-request";

// Drafts contain configuration only. Credentials enter through the protected form.
export const PROTOCOL_MARK = "**Integração externa**";
export const DRAFT_CONNECTION = "00000000-0000-4000-8000-000000000001";
const SECRET = /authorization|cookie|password|passwd|secret|token|api[-_]?key|credential|senha|chave/i;
const HIDDEN = "[CHAVE_PROTEGIDA]";
const authSchema = connectionSchema.shape.auth;
const requestSchema = z.object({
  id: z.string().regex(/^[a-zA-Z][\w-]{0,79}$/),
  request: httpRequestSchema,
  auth: authSchema,
}).strict();
export const protocolDraftSchema = z.object({
  version: z.literal(1),
  name: z.string().min(1).max(120),
  steps: z.array(requestSchema).min(1).max(10),
  source: z.enum(["curl", "openapi", "documented"]),
  inputTypes: z.record(z.string().regex(/^[\w-]{1,80}$/), z.enum(["string", "number", "integer", "boolean"])).optional(),
}).strict();
export type ProtocolDraft = z.infer<typeof protocolDraftSchema>;
export type ProtocolStep = ProtocolDraft["steps"][number];
export type ProtocolResult = { draft?: ProtocolDraft; question?: string; warnings: string[] };
export const protocolScheduleSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("manual") }).strict(),
  z.object({ kind: z.literal("daily"), time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/) }).strict(),
  z.object({ kind: z.literal("weekly"), time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/), weekday: z.number().int().min(0).max(6) }).strict(),
]);
export type ProtocolSchedule = z.infer<typeof protocolScheduleSchema>;

function words(raw: string): string[] {
  if (raw.length > 25_000 || /`|\$\(|\$\{|[\r\0]/.test(raw)) throw new Error("Comandos de shell, arquivos e variáveis de ambiente não são executados. Envie somente o cURL da requisição.");
  const tokens = parse(raw.replace(/\\\n/g, " "), () => HIDDEN);
  if (tokens.some((t) => typeof t !== "string")) throw new Error("Operadores de shell não são permitidos no exemplo.");
  return tokens.filter((t): t is string => typeof t === "string");
}

/** Redacts recognized credentials before persistence, telemetry or model context. */
export function sanitizeProtocolText(raw: string): string {
  let safe = raw.replace(/(https:\/\/)([^\s/@]+(?::[^\s/@]*)?@)/gi, "$1")
    .replace(/([?&](?:[^=&#\s]*(?:token|key|secret|password|senha)[^=&#\s]*)=)[^&#\s'"<>]+/gi, `$1${HIDDEN}`)
    .replace(/((?:"|')(?:[^"']*(?:token|secret|password|api[_-]?key|senha|chave)[^"']*)(?:"|')\s*:\s*)("(?:\\.|[^"\\])*"|'[^']*')/gi, `$1"${HIDDEN}"`)
    .replace(/((?:["']?(?:authorization|[\w-]*(?:api[_-]?key|token|secret)|cookie)["']?)\s*:\s*)("(?:\\.|[^"\\])*"|'[^']*'|[^\r\n'"]+)/gi, (_, prefix: string, value: string) => {
      const quote = value.startsWith('"') ? '"' : value.startsWith("'") ? "'" : "";
      const content = quote ? value.slice(1, -1) : value;
      return `${prefix}${quote}${/^bearer\s/i.test(content) ? "Bearer " : /^basic\s/i.test(content) ? "Basic " : ""}${HIDDEN}${quote}`;
    })
    .replace(/\b((?:[\w-]*(?:api[_-]?key|token|secret|password|passwd)[\w-]*)\s*[=:]\s*)(?!\[CHAVE_PROTEGIDA\])[^\s,;'"&]+/gi, `$1${HIDDEN}`)
    .replace(/((?:senha|chave(?:\s+da\s+api)?|segredo)\s*(?:é|:|=)\s*)[^\s,;]+/gi, `$1${HIDDEN}`);
  // Basic credentials keep the original text layout so separate commands stay separate.
  return safe.replace(/((?:^|\s)(?:-u|--user)\s+)(?:'[^']*'|"[^"]*"|\S+)/g, `$1'${HIDDEN}'`);
}

export function isProtocolRequest(message: string, history: { role: string; content: string }[] = []): boolean {
  const t = message.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/\bcurl\b|["']openapi["']\s*:/.test(t)) return true;
  if (/\b(automatiz|integra|conect|requisicao|automacao|fluxo)/.test(t) && /\b(api|http|webhook|token|curl|integracao)\b|https:\/\//.test(t)) return true;
  const last = [...history].reverse().find((h) => h.role === "assistant");
  return !!last?.content.startsWith(PROTOCOL_MARK) && !last.content.includes("Configuração disponível") && !last.content.includes("cancelada");
}

function credentialAuth(name: string, value: string): HttpConnection["auth"] | undefined {
  if (name.toLowerCase() === "authorization") {
    if (/^bearer\s/i.test(value)) return { type: "bearer", secretField: "token" };
    if (/^basic\s/i.test(value)) return { type: "basic", usernameField: "username", passwordField: "password" };
    throw new Error("Este tipo de autenticação precisa de um adaptador específico. São aceitos Bearer, Basic e chave em cabeçalho.");
  }
  if (SECRET.test(name)) return authSchema.parse({ type: "header", name, secretField: "token" });
  return undefined;
}

export function parseCurl(raw: string, id = "etapa1"): ProtocolStep {
  const tokens = words(raw.trim());
  if (tokens[0] !== "curl") throw new Error("Exemplo deve começar com curl.");
  let url: string | undefined;
  let method: string | undefined;
  let body: unknown;
  let auth: HttpConnection["auth"] = { type: "none" };
  const headers: Record<string, string> = {};
  const setAuth = (next: HttpConnection["auth"]) => {
    if (auth.type !== "none") throw new Error("Múltiplas credenciais na mesma requisição precisam de um adaptador específico.");
    auth = next;
  };
  for (let i = 1; i < tokens.length; i++) {
    const arg = tokens[i];
    if (!arg) continue;
    if (["-s", "-S", "-f", "--silent", "--show-error", "--fail", "--globoff"].includes(arg)) continue;
    if (["-X", "--request", "-H", "--header", "-d", "--data", "--data-raw", "--json", "--url", "-u", "--user"].includes(arg)) {
      const value = tokens[++i];
      if (value === undefined) throw new Error("Opção sem valor no cURL.");
      if (arg === "-X" || arg === "--request") { if (method) throw new Error("Método duplicado."); method = value.toUpperCase(); }
      else if (arg === "--url") { if (url) throw new Error("Envie apenas um destino por cURL."); url = value; }
      else if (arg === "-u" || arg === "--user") setAuth({ type: "basic", usernameField: "username", passwordField: "password" });
      else if (arg === "-H" || arg === "--header") {
        const colon = value.indexOf(":");
        if (colon < 1) throw new Error("Cabeçalho inválido.");
        const name = value.slice(0, colon).trim(); const content = value.slice(colon + 1).trim();
        const credential = credentialAuth(name, content);
        if (credential) setAuth(credential);
        else { if (Object.keys(headers).some((h) => h.toLowerCase() === name.toLowerCase())) throw new Error("Cabeçalho duplicado."); headers[name] = content; }
      } else {
        if (body !== undefined || value.startsWith("@")) throw new Error("Envie um único corpo JSON literal; arquivos e multipart não são suportados.");
        try { body = JSON.parse(value); } catch { throw new Error("Corpo deve ser JSON válido; formulário e código executável não são suportados."); }
      }
    } else if (arg.startsWith("https://")) { if (url) throw new Error("Envie apenas um destino por cURL."); url = arg; }
    else throw new Error("Opção de cURL não suportada. Envie URL, método, cabeçalhos e corpo JSON; sem redirecionamentos, arquivos ou comandos.");
  }
  if (!url) throw new Error("Qual é a URL HTTPS completa da API?");
  const request = httpRequestSchema.parse({ connectionId: DRAFT_CONNECTION, url, method: method ?? (body !== undefined ? "POST" : "GET"), headers, ...(body !== undefined ? { body } : {}) });
  const parsed = requestSchema.parse({ id, request, auth });
  assertNoInlineSecrets(parsed.request);
  return parsed;
}

export function assertNoInlineSecrets(value: unknown, depth = 0): void {
  if (depth > 22) throw new Error("Configuração profunda demais.");
  if (typeof value === "string") {
    if (value.includes(HIDDEN)) throw new Error("Chaves na URL ou no corpo não são suportadas; use autenticação pelo formulário protegido.");
    if (/https:\/\//.test(value)) {
      try { const url = new URL(value); for (const key of url.searchParams.keys()) if (SECRET.test(key)) throw new Error("credential_query"); }
      catch (e) { if (e instanceof Error && e.message === "credential_query") throw new Error("Credenciais na URL não são suportadas."); }
    }
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      if (key !== "connectionId" && SECRET.test(key)) throw new Error("Credenciais devem ficar no formulário protegido, não na definição da automação.");
      assertNoInlineSecrets(child, depth + 1);
    }
  }
}

export function protocolInputs(draft: ProtocolDraft): string[] {
  return [...new Set([...JSON.stringify(draft.steps).matchAll(/\{\{input\.([\w-]+)\}\}/g)].map((m) => m[1]).filter((s): s is string => !!s))];
}

export function compileProtocol(draft: ProtocolDraft, connectionIds: string[], inputs: Record<string, string>) {
  const checked = protocolDraftSchema.parse(draft);
  for (const step of checked.steps) {
    assertNoInlineSecrets(step.request);
    if (step.request.connectionId !== DRAFT_CONNECTION) throw new Error("Rascunho não pode escolher uma conexão existente.");
  }
  if (connectionIds.length !== checked.steps.length) throw new Error("Conexões incompletas.");
  const required = protocolInputs(checked);
  if (required.some((key) => ["constructor", "prototype", "__proto__"].includes(key))) throw new Error("Campo de entrada reservado.");
  if (required.some((key) => !Object.hasOwn(inputs, key) || !inputs[key]?.trim() || /\{\{|\}\}/.test(inputs[key] ?? ""))) throw new Error("Preencha todos os campos necessários, sem novas variáveis.");
  const resolve = (value: JsonValue): JsonValue => {
    if (typeof value === "string") {
      const exact = value.match(/^\{\{input\.([\w-]+)\}\}$/)?.[1];
      const type = exact ? checked.inputTypes?.[exact] : undefined;
      const raw = exact ? inputs[exact] ?? "" : "";
      if (type === "integer" || type === "number") {
        const n = Number(raw); if (!Number.isFinite(n) || (type === "integer" && !Number.isInteger(n))) throw new Error(`Informe um número válido em ${exact}.`);
        return n;
      }
      if (type === "boolean") { if (!["true", "false"].includes(raw)) throw new Error(`Informe true ou false em ${exact}.`); return raw === "true"; }
      return value.replace(/\{\{input\.([\w-]+)\}\}/g, (_, key: string) => inputs[key] ?? "");
    }
    if (Array.isArray(value)) return value.map(resolve);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolve(v)]));
    return value;
  };
  return { steps: checked.steps.map((step, i) => {
    const id = connectionIds[i]; if (!id) throw new Error("Conexão ausente.");
    const url = step.request.url.replace(/\{\{input\.([\w-]+)\}\}/g, (_, key: string) => encodeURIComponent(inputs[key] ?? ""));
    const request = httpRequestSchema.parse({ ...step.request, connectionId: id, url,
      headers: Object.fromEntries(Object.entries(step.request.headers).map(([k, v]) => [k, String(resolve(v))])),
      ...(step.request.body !== undefined ? { body: resolve(step.request.body) } : {}),
    });
    assertNoInlineSecrets(request);
    const deps = [...new Set([...JSON.stringify(request).matchAll(/\{\{([\w-]+)(?:\.[\w-]+)*\}\}/g)].map((m) => m[1]).filter((s): s is string => !!s))];
    if (deps.some((id) => !checked.steps.slice(0, i).some((s) => s.id === id))) throw new Error("Variável deve apontar para uma etapa anterior existente.");
    // Preserve the declared order even when two requests have no data dependency.
    const previous = checked.steps[i - 1]?.id;
    return { id: step.id, kind: "http_request" as const, http: request, dependsOn: [...new Set([...deps, ...(previous ? [previous] : [])])], retries: 0 };
  }) };
}

export function synthesizeCurl(text: string): ProtocolResult {
  const safe = sanitizeProtocolText(text);
  const commands = safe.match(/(?:^|\n)\s*curl\b[\s\S]*?(?=\n\s*curl\b|\n```|$)/g) ?? [];
  if (!commands.length) return { question: "Envie o exemplo cURL ou a documentação da API, sem chaves. Não vou inventar endereços ou campos.", warnings: [] };
  try {
    const steps = commands.map((c, i) => parseCurl(c, `etapa${i + 1}`));
    const draft = protocolDraftSchema.parse({ version: 1, name: `Integração ${publicHttpsUrl(steps[0]?.request.url ?? "").hostname}`, steps, source: "curl" });
    compileProtocol(draft, steps.map(() => DRAFT_CONNECTION), Object.fromEntries(protocolInputs(draft).map((k) => [k, "valor"])));
    return { draft, warnings: safe !== text ? ["Credenciais reconhecidas foram removidas do texto; informe-as somente no formulário protegido."] : [] };
  } catch (e) {
    return { question: e instanceof z.ZodError ? "A requisição contém configuração inválida ou destino não permitido. Envie um cURL HTTPS público válido." : e instanceof Error ? e.message : "Não consegui validar o exemplo.", warnings: [] };
  }
}

export function documentedDraft(candidate: unknown, evidence: string): ProtocolDraft {
  const draft = protocolDraftSchema.parse(candidate);
  for (const step of draft.steps) {
    // The model can organize literal data, never invent the target or method.
    if (!evidence.includes(step.request.url) || !new RegExp(`\\b${step.request.method}\\b`, "i").test(evidence)) throw new Error("Endereço ou método sem evidência na documentação.");
    if ((step.auth.type === "bearer" && !/\bbearer\b/i.test(evidence)) || (step.auth.type === "basic" && !/\bbasic\b/i.test(evidence)) || (step.auth.type === "header" && !evidence.includes(step.auth.name))) throw new Error("Autenticação sem evidência na documentação.");
    assertNoInlineSecrets(step.request);
    for (const [key, value] of Object.entries(step.request.headers)) if (!evidence.includes(key) || !evidence.includes(value)) throw new Error("Cabeçalho sem evidência.");
    const checkBody = (v: JsonValue): void => {
      if (typeof v === "string" && /^\{\{(?:input|etapa\d+)\.[\w.-]+\}\}$/.test(v)) return;
      if (v && typeof v === "object") {
        for (const [k, child] of Object.entries(v)) { if (!Array.isArray(v) && !evidence.includes(k)) throw new Error("Campo sem evidência."); checkBody(child); }
      } else if (!evidence.includes(String(v))) throw new Error("Valor sem evidência; solicite ao usuário.");
    };
    if (step.request.body !== undefined) checkBody(step.request.body);
  }
  compileProtocol(draft, draft.steps.map(() => DRAFT_CONNECTION), Object.fromEntries(protocolInputs(draft).map((k) => [k, "valor"])));
  return draft;
}

export function readTestRequest(def: unknown, stepId: string) {
  const list = z.object({ steps: z.array(z.object({ id: z.string(), http: httpRequestSchema.optional() })) }).parse(def);
  const request = list.steps.find((s) => s.id === stepId)?.http;
  if (!request || request.method !== "GET" || /\{\{|\}\}/.test(JSON.stringify(request))) throw new Error("Teste automático só aceita GET sem variáveis pendentes; operações de escrita precisam de execução real confirmada.");
  return request;
}