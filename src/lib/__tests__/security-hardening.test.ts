/**
 * SUÍTE AUTOMATIZADA DE SEGURANÇA — NEXORA.
 * Cobre headers, redaction, indexação, exposição de secrets e autorização
 * de server functions privilegiadas (análise estática do código real).
 */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "fs";
import { join } from "path";
import { SECURITY_CSP, SECURITY_STATIC_HEADERS, isPrivatePath, withSecurityHeaders } from "../security/headers";
import { redact, maskIp } from "../security/audit-log.server";
import { limitsFor } from "../security/rate-limit.server";

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === "__tests__") continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full);
  }
  return out;
}

const SRC = join(process.cwd(), "src");
const FILES = walk(SRC);

describe("headers de segurança", () => {
  it("CSP não usa curinga em connect-src nem unsafe-eval em produção", () => {
    expect(SECURITY_CSP).not.toContain("unsafe-eval");
    expect(SECURITY_CSP).not.toContain("connect-src *");
    expect(SECURITY_CSP).toContain("object-src 'none'");
    expect(SECURITY_CSP).toContain("frame-ancestors");
    expect(SECURITY_CSP).toContain("base-uri 'self'");
    expect(SECURITY_CSP).toContain("form-action 'self'");
  });

  it("headers estáticos obrigatórios estão definidos", () => {
    expect(SECURITY_STATIC_HEADERS["x-content-type-options"]).toBe("nosniff");
    expect(SECURITY_STATIC_HEADERS["referrer-policy"]).toBeTruthy();
    expect(SECURITY_STATIC_HEADERS["permissions-policy"]).toBeTruthy();
  });

  it("aplica HSTS e CSP em produção", () => {
    const res = withSecurityHeaders(new Response("ok"), new Request("https://mynexora.org/"), true);
    expect(res.headers.get("strict-transport-security")).toContain("max-age=31536000");
    expect(res.headers.get("content-security-policy")).toBeTruthy();
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("não envia HSTS em desenvolvimento", () => {
    const res = withSecurityHeaders(new Response("ok"), new Request("http://localhost:8080/"), false);
    expect(res.headers.get("strict-transport-security")).toBeNull();
  });

  it("marca rotas privadas como noindex e no-store", () => {
    const res = withSecurityHeaders(new Response("ok"), new Request("https://mynexora.org/admin"), true);
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  it("não marca a home pública como noindex", () => {
    const res = withSecurityHeaders(new Response("ok"), new Request("https://mynexora.org/"), true);
    expect(res.headers.get("x-robots-tag")).toBeNull();
  });

  it("permite abrir a pré-visualização em abas móveis incorporadas", () => {
    for (const path of ["/api/public/preview/project-id?t=token", "/sys/project-id?t=token"]) {
      const res = withSecurityHeaders(new Response("ok"), new Request(`https://mynexora.org${path}`), true);
      expect(res.headers.get("x-frame-options")).toBeNull();
      expect(res.headers.get("content-security-policy")).toContain("frame-ancestors *");
    }
  });
});

describe("indexação", () => {
  it("classifica rotas privadas corretamente", () => {
    for (const p of ["/api/anything", "/admin", "/central", "/owner-core/x", "/ai-builder", "/auth", "/sys.abc"]) {
      expect(isPrivatePath(p)).toBe(true);
    }
    expect(isPrivatePath("/")).toBe(false);
    expect(isPrivatePath("/terms")).toBe(false);
  });

  it("robots.txt bloqueia áreas privadas", () => {
    const robots = readFileSync(join(SRC, "routes", "robots[.]txt.ts"), "utf8");
    for (const path of ["/api/", "/admin", "/central", "/owner-core", "/ai-builder"]) {
      expect(robots).toContain(`Disallow: ${path}`);
    }
  });
});

describe("auditoria: redaction e mascaramento", () => {
  it("remove senha, token e secrets", () => {
    const out = redact({
      password: "123456",
      access_token: "abc",
      api_key: "k",
      SUPABASE_SERVICE_ROLE_KEY: "x",
      nested: { senha: "y", ok: 1 },
      ok: "visivel",
    }) as Record<string, unknown>;
    expect(out.password).toBe("[REDACTED]");
    expect(out.access_token).toBe("[REDACTED]");
    expect(out.api_key).toBe("[REDACTED]");
    expect(out.SUPABASE_SERVICE_ROLE_KEY).toBe("[REDACTED]");
    expect((out.nested as Record<string, unknown>).senha).toBe("[REDACTED]");
    expect(out.ok).toBe("visivel");
  });

  it("mascara IPv4 e IPv6", () => {
    expect(maskIp("189.10.20.30")).toBe("189.10.20.0/24");
    expect(maskIp("2001:db8:abcd:1234::1")).toBe("2001:db8:abcd::/48");
    expect(maskIp(null)).toBeNull();
  });
});

describe("rate limiting", () => {
  it("define limites mais rígidos para autenticação que para APIs públicas", () => {
    expect(limitsFor("auth:login").max).toBeLessThan(limitsFor("api:public").max);
    expect(limitsFor("auth:signup").max).toBeLessThanOrEqual(5);
    expect(limitsFor("ai:generate").windowSeconds).toBeGreaterThan(0);
  });
});

describe("exposição de secrets", () => {
  const CLIENT_FILES = FILES.filter(
    (f) => !/\.server\.tsx?$/.test(f) && !f.includes("/security/") && !f.includes("/codegen/"),
  );

  it("nenhum arquivo de cliente lê a service role key", () => {
    const offenders = CLIENT_FILES.filter((f) => {
      const src = readFileSync(f, "utf8");
      return /import\.meta\.env\.[A-Z_]*SERVICE_ROLE/.test(src) || /VITE_[A-Z_]*SERVICE_ROLE/.test(src);
    });
    expect(offenders).toEqual([]);
  });

  it("nenhum componente/rota React importa o client admin", () => {
    const offenders = FILES.filter((f) => /\.tsx$/.test(f) && /from ["'].*client\.server["']/.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });

  it("não há JWT/secret hardcoded em código de cliente", () => {
    const offenders = CLIENT_FILES.filter((f) => /sb_secret_[A-Za-z0-9_-]{10,}/.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });
});

describe("autorização de server functions privilegiadas", () => {
  it("toda server function que usa supabaseAdmin exige middleware de autorização", () => {
    const offenders: string[] = [];
    for (const f of FILES.filter((x) => x.endsWith(".functions.ts"))) {
      const src = readFileSync(f, "utf8");
      if (!src.includes("createServerFn")) continue;
      if (!src.includes("supabaseAdmin")) continue;
      if (!/\.middleware\(\[/.test(src)) offenders.push(f);
    }
    expect(offenders).toEqual([]);
  });

  it("toda function privilegiada sem middleware é explicitamente anotada como pública", () => {
    const offenders: string[] = [];
    for (const f of FILES.filter((x) => x.endsWith(".functions.ts"))) {
      const src = readFileSync(f, "utf8");
      if (!src.includes("supabaseAdmin")) continue;
      const re = /(\/\/ @security public-endpoint[^\n]*\n)?export const (\w+) = createServerFn\(/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(src))) {
        const annotated = Boolean(m[1]);
        // Cabeça da declaração: tudo até o handler (onde a cadeia de middleware precisa estar).
        const head = src.slice(m.index, src.indexOf(".handler(", m.index));
        const hasMiddleware = head.includes(".middleware([");
        if (!annotated && !hasMiddleware) offenders.push(`${f}:${m[2]}`);
      }

    }
    expect(offenders).toEqual([]);
  });
});


describe("erros seguros", () => {
  it("respostas de negação não revelam existência do recurso", async () => {
    const mod = await import("../security/authz.middleware");
    let status = 0;
    try {
      mod.notFoundOrForbidden();
    } catch (err) {
      status = (err as Response).status;
    }
    expect(status).toBe(404);

    let forbiddenStatus = 0;
    try {
      mod.forbidden();
    } catch (err) {
      forbiddenStatus = (err as Response).status;
    }
    expect(forbiddenStatus).toBe(403);
  });
});
