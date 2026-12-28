/**
 * Contas dos usuários finais dos apps gerados (criar conta, entrar, sessão e Google).
 * Rota pública: cada ação valida o projeto, limita contas por rede e bloqueia
 * tentativas de senha repetidas. Nunca devolve hash de senha.
 */
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { APP_LOCALES, APP_THEMES, publicApiOrigin } from "@/lib/app-auth";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const email = z.string().trim().email().max(255);
const pw = z.string().min(6).max(128);
const pid = z.string().uuid();
const body = z.discriminatedUnion("a", [
  z.object({ a: z.literal("signup"), p: pid, n: z.string().trim().min(2).max(80), e: email, pw }),
  z.object({ a: z.literal("login"), p: pid, e: email, pw }),
  z.object({ a: z.literal("me"), s: z.string().min(10).max(1000) }),
  z.object({ a: z.literal("accounts"), s: z.string().min(10).max(1000) }).strict(),
  z.object({
    a: z.literal("profile"), s: z.string().min(10).max(1000), n: z.string().trim().min(2).max(80).optional(),
    t: z.enum(APP_THEMES).optional(), l: z.enum(APP_LOCALES).optional(),
    ph: z.string().min(1).max(2_800_000).regex(/^[A-Za-z0-9+/]*={0,2}$/).nullable().optional(),
  }).strict(),
]);
const MAX_BODY = 3_000_000;
/** Leitura limitada: nem um envio em pedaços consegue ocupar memória sem teto. */
async function boundedJson(request: Request): Promise<unknown> {
  if (Number(request.headers.get("content-length")) > MAX_BODY) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = []; let size = 0;
  while (true) { const part = await reader.read(); if (part.done) break; size += part.value.length; if (size > MAX_BODY) { await reader.cancel(); return null; } chunks.push(part.value); }
  const all = new Uint8Array(size); let at = 0;
  for (const c of chunks) { all.set(c, at); at += c.length; }
  try { return JSON.parse(new TextDecoder().decode(all)); } catch { return null; }
}
const ipOf = (r: Request) => r.headers.get("cf-connecting-ip") ?? r.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";

export const Route = createFileRoute("/api/public/app-auth")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: cors }),
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const { googleStartUrl, AppAuthError } = await import("@/lib/app-auth.server");
        const { SITE_URL } = await import("@/lib/ads-oauth.server");
        try {
          const p = pid.parse(url.searchParams.get("p"));
          const go = await googleStartUrl(p, url.searchParams.get("r") ?? "", [publicApiOrigin(request), url.origin, SITE_URL()]);
          return Response.redirect(go, 302);
        } catch (e) {
          const msg = e instanceof AppAuthError ? e.message : "Login com Google indisponível";
          return new Response(msg, { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        }
      },
      POST: async ({ request }) => {
        const { appSignup, appLogin, appMe, appProfile, appAccounts, AppAuthError } = await import("@/lib/app-auth.server");
        try {
          const parsed = body.safeParse(await boundedJson(request));
          if (!parsed.success) return Response.json({ error: "Dados inválidos" }, { status: 400, headers: cors });
          const d = parsed.data;
          const out =
            d.a === "signup" ? await appSignup(d.p, d.n, d.e, d.pw, ipOf(request))
            : d.a === "login" ? await appLogin(d.p, d.e, d.pw)
            : d.a === "profile" ? await appProfile(d.s, { n: d.n, t: d.t, l: d.l, ph: d.ph })
            : d.a === "accounts" ? await appAccounts(d.s)
            : await appMe(d.s);
          return Response.json(out, { headers: { ...cors, "Cache-Control": "no-store" } });
        } catch (e) {
          if (e instanceof AppAuthError) return Response.json({ error: e.message }, { status: e.status, headers: cors });
          console.error("[app-auth]", e);
          return Response.json({ error: "Não foi possível concluir" }, { status: 500, headers: cors });
        }
      },
    },
  },
});
