import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { withSecurityHeaders } from "./lib/security/headers";
import { withRequestLifecycle } from "./lib/request-lifecycle.server";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => ((m as { default?: ServerEntry }).default ?? (m as unknown as ServerEntry)),
    );
  }
  return serverEntryPromise;
}

function brandedErrorResponse(): Response {
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isCatastrophicSsrErrorBody(body: string, responseStatus: number): boolean {
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return false;
  }

  if (!payload || Array.isArray(payload) || typeof payload !== "object") {
    return false;
  }

  const fields = payload as Record<string, unknown>;
  const expectedKeys = new Set(["message", "status", "unhandled"]);
  if (!Object.keys(fields).every((key) => expectedKeys.has(key))) {
    return false;
  }

  return (
    fields.unhandled === true &&
    fields.message === "HTTPError" &&
    (fields.status === undefined || fields.status === responseStatus)
  );
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isCatastrophicSsrErrorBody(body, response.status)) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return brandedErrorResponse();
}

function isProduction(): boolean {
  const mode = process.env["NODE_ENV"] ?? process.env["MODE"];
  return mode === "production";
}

/**
 * ROTEADOR POR HOSTNAME — publicação externa.
 * Hosts que não pertencem à Nexora (subdomínio <slug>.mynexora.org ou domínio
 * personalizado) servem SOMENTE o site publicado, nunca o editor/dashboard.
 */
async function routePublicHost(request: Request, rawUrl: URL): Promise<Request | Response | null> {
  const { classifyHost } = await import("./lib/public-site-routing");
  // A borda (Cloudflare for SaaS) reescreve o Host para a Nexora e informa o
  // domínio original em `x-nexora-host`, autenticado por `x-nexora-edge-key`.
  const url = new URL(rawUrl.toString());
  const edgeKey = process.env["NEXORA_EDGE_KEY"];
  const fwd = request.headers.get("x-nexora-host");
  if (edgeKey && fwd && request.headers.get("x-nexora-edge-key") === edgeKey) url.hostname = fwd.split(":")[0]!;
  const classified = classifyHost(url.hostname);
  if (classified.kind === "app") return null;

  // Endpoints internos/estáticos continuam funcionando no host público.
  if (/^\/(api|_serverFn|assets|_build|favicon|robots\.txt|sitemap\.xml)/.test(url.pathname)) return null;
  if (url.pathname.startsWith("/s/")) return null;

  const { resolvePublicHost } = await import("./lib/public-site-resolver.server");
  const { publicErrorResponse } = await import("./lib/public-site-errors");
  let resolved: Awaited<ReturnType<typeof resolvePublicHost>>;
  try {
    resolved = await resolvePublicHost(url.hostname);
  } catch (error) {
    console.error("[public-host]", error);
    return publicErrorResponse("temporary");
  }
  if (!resolved) return null;
  if (!resolved.ok) {
    return publicErrorResponse(
      resolved.reason === "unpublished"
        ? "unpublished"
        : classified.kind === "custom-domain"
          ? "invalid-domain"
          : "not-found",
    );
  }

  const target = new URL(url.toString());
  target.pathname = `/s/${resolved.slug}`;
  target.searchParams.set("host", url.hostname);
  return new Request(target.toString(), request);
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    const prod = isProduction();
    try {
      // HTTPS obrigatório em produção: nunca aceitar credenciais em http.
      const url = new URL(request.url);
      if (prod && url.protocol === "http:" && !url.hostname.includes("localhost")) {
        url.protocol = "https:";
        return new Response(null, { status: 308, headers: { location: url.toString() } });
      }

      const routed = await routePublicHost(request, url);
      if (routed instanceof Response) return withSecurityHeaders(routed, request, prod);
      const effectiveRequest = routed ?? request;

      const handler = await getServerEntry();
      const response = await withRequestLifecycle(ctx, () => handler.fetch(effectiveRequest, env, ctx));
      const normalized = await normalizeCatastrophicSsrResponse(response);
      return withSecurityHeaders(normalized, request, prod);
    } catch (error) {
      console.error(error);
      return withSecurityHeaders(brandedErrorResponse(), request, prod);
    }
  },
};

