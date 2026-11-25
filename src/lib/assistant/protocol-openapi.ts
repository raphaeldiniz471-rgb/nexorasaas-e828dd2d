import { z } from "zod";
import { connectionSchema, HTTP_METHODS, httpRequestSchema, publicHttpsUrl, type JsonValue } from "./http-request";
import { DRAFT_CONNECTION, protocolDraftSchema, type ProtocolDraft, type ProtocolResult } from "./protocol-synth";

const object = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const list = (v: unknown): unknown[] => Array.isArray(v) ? v : [];
const str = (v: unknown) => typeof v === "string" ? v : "";

/** Narrow, native OpenAPI 3 reader: explicit operation, literal server, primitive required data. */
export function synthesizeOpenApi(text: string): ProtocolResult {
  try {
    const start = text.indexOf("{"); const end = text.lastIndexOf("}");
    const spec = object(JSON.parse(text.slice(start, end + 1)));
    if (!str(spec["openapi"]).startsWith("3.")) throw new Error("Envie uma especificação OpenAPI 3 em JSON ou um cURL.");
    const operations = Object.entries(object(spec["paths"])).flatMap(([path, value]) => Object.entries(object(value))
      .filter(([method]) => HTTP_METHODS.includes(method.toUpperCase() as typeof HTTP_METHODS[number]))
      .map(([method, operation]) => ({ path, method: method.toUpperCase(), item: object(value), operation: object(operation) })));
    const requested = text.slice(0, start) + text.slice(end + 1);
    const chosen = operations.filter((x) => str(x.operation["operationId"]) && requested.includes(str(x.operation["operationId"])));
    const op = chosen.length === 1 ? chosen[0] : operations.length === 1 ? operations[0] : undefined;
    if (!op) return { question: `Qual operação deseja usar? ${operations.slice(0, 15).map((x) => str(x.operation["operationId"]) || `${x.method} ${x.path}`).join("; ")}. Envie a especificação junto da operação escolhida.`, warnings: [] };
    const servers = list(op.operation["servers"] ?? op.item["servers"] ?? spec["servers"]);
    if (servers.length !== 1) throw new Error("Informe um único servidor da API na especificação, sem variáveis.");
    const server = str(object(servers[0])["url"]);
    if (server.includes("{")) throw new Error("Substitua as variáveis do servidor por um endereço real.");
    publicHttpsUrl(server);
    const inputTypes: NonNullable<ProtocolDraft["inputTypes"]> = {};
    const literal = (name: string, schema: unknown) => {
      const type = object(schema)["type"];
      if (!["string", "number", "integer", "boolean"].includes(String(type)) || !/^[\w-]{1,80}$/.test(name)) throw new Error("Campos complexos precisam de um exemplo cURL com JSON completo.");
      inputTypes[name] = type as NonNullable<ProtocolDraft["inputTypes"]>[string];
      return `{{input.${name}}}`;
    };
    let path = op.path; const query: string[] = []; const headers: Record<string, string> = {};
    for (const p of [...list(op.item["parameters"]), ...list(op.operation["parameters"])]) {
      const param = object(p); if (param["$ref"]) throw new Error("Parâmetros por referência precisam de um exemplo cURL.");
      if (!param["required"] && param["in"] !== "path") continue;
      const name = str(param["name"]); const value = literal(name, param["schema"]);
      if (param["in"] === "path") path = path.replace(`{${name}}`, value);
      else if (param["in"] === "query") query.push(`${encodeURIComponent(name)}=${value}`);
      else if (param["in"] === "header") headers[name] = value;
      else throw new Error("Autenticação por cookie não é suportada.");
    }
    if (path.replace(/\{\{input\.[\w-]+\}\}/g, "").includes("{")) throw new Error("Parâmetros de rota sem definição.");
    const url = `${server.replace(/\/$/, "")}${path}${query.length ? `?${query.join("&")}` : ""}`;
    let auth: ProtocolDraft["steps"][number]["auth"] = { type: "none" };
    const security = list(op.operation["security"] ?? spec["security"]);
    if (security.length) {
      if (security.length !== 1 || Object.keys(object(security[0])).length !== 1) throw new Error("Múltiplos esquemas de autenticação exigem um adaptador específico ou cURL.");
      const name = Object.keys(object(security[0]))[0] ?? "";
      const scheme = object(object(object(spec["components"])["securitySchemes"])[name]);
      auth = scheme["type"] === "http" && scheme["scheme"] === "bearer" ? { type: "bearer", secretField: "token" }
        : scheme["type"] === "http" && scheme["scheme"] === "basic" ? { type: "basic", usernameField: "username", passwordField: "password" }
          : scheme["type"] === "apiKey" && scheme["in"] === "header" ? { type: "header", name: str(scheme["name"]), secretField: "token" }
            : (() => { throw new Error("OAuth e chave na URL precisam de adaptador específico."); })();
      auth = connectionSchema.shape.auth.parse(auth);
    }
    let body: JsonValue | undefined;
    const rb = object(op.operation["requestBody"]);
    if (Object.keys(rb).length) {
      let schema = object(object(object(rb["content"])["application/json"])["schema"]);
      if (schema["$ref"]) {
        const ref = str(schema["$ref"]); if (!ref.startsWith("#/components/schemas/")) throw new Error("Referência externa não é suportada.");
        schema = object(object(object(spec["components"])["schemas"])[ref.split("/").pop() ?? ""]);
      }
      if (schema["type"] !== "object") throw new Error("Envie um exemplo cURL para corpos complexos ou multipart.");
      body = Object.fromEntries(list(schema["required"]).map((key) => { const name = str(key); return [name, literal(name, object(schema["properties"])[name])]; }));
    }
    const request = httpRequestSchema.parse({ connectionId: DRAFT_CONNECTION, method: op.method, url, headers, ...(body !== undefined ? { body } : {}) });
    const draft = protocolDraftSchema.parse({ version: 1, name: str(op.operation["summary"]) || str(op.operation["operationId"]) || "Integração API", steps: [{ id: "etapa1", request, auth }], source: "openapi", inputTypes });
    return { draft, warnings: ["Campos obrigatórios foram extraídos da especificação; campos opcionais não foram incluídos."] };
  } catch (e) { return { question: e instanceof z.ZodError ? "Especificação contém configuração ou destino não permitido." : e instanceof Error ? e.message : "Especificação inválida.", warnings: [] }; }
}