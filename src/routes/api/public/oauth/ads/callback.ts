import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/oauth/ads/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        const error = url.searchParams.get("error");
        const errorDesc = url.searchParams.get("error_description");

        const escHtml = (s: string) =>
          String(s)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");

        const html = (title: string, body: string, ok = false) =>
          new Response(
            `<!doctype html><html><head><meta charset="utf-8"><title>${escHtml(title)}</title>
<style>body{font-family:system-ui;background:#0b0b14;color:#eee;display:flex;align-items:center;justify-content:center;height:100vh;margin:0}
.card{max-width:480px;padding:32px;border:1px solid #2a2a3d;border-radius:12px;background:#13131f}
h1{margin:0 0 8px;font-size:20px}p{color:#9aa;margin:8px 0}
.b{display:inline-block;margin-top:16px;padding:10px 18px;background:#7c3aed;color:#fff;border-radius:8px;text-decoration:none}
.ok{color:#34d399}.err{color:#f87171}</style></head>
<body><div class="card"><h1 class="${ok ? "ok" : "err"}">${escHtml(title)}</h1><p>${escHtml(body)}</p>
<a class="b" href="/ads-intelligence">Voltar ao painel</a></div>
<script>setTimeout(()=>{location.href="/ads-intelligence"},2500)</script>
</body></html>`,
            { headers: { "Content-Type": "text/html; charset=utf-8" } },
          );

        // Login Google dos usuários finais dos apps gerados (estado assinado "app.").
        if (state?.startsWith("app.")) {
          const { googleCallback } = await import("@/lib/app-auth.server");
          try {
            const ip = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
            return Response.redirect(await googleCallback(state, error ? null : code, ip), 302);
          } catch {
            return html("Login expirado", "Volte ao app e tente entrar novamente.");
          }
        }

        if (error) {
          console.error("[OAuth callback] provider error", { error, errorDesc });
          return html("Autorização negada", "Não foi possível concluir a autorização.");
        }
        if (!code || !state) return html("Parâmetros ausentes", "code/state não recebidos.");

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: stateRow, error: stErr } = await supabaseAdmin
            .from("ads_oauth_states")
            .select("*")
            .eq("state", state)
            .maybeSingle();
          if (stErr || !stateRow) return html("State inválido", "Sessão de autorização expirou.");

          await supabaseAdmin.from("ads_oauth_states").delete().eq("state", state);

          const { exchangeCodeForTokens } = await import("@/lib/ads-oauth.server");
          const provider = stateRow.provider as
            | "meta" | "google" | "ga4" | "gtm" | "meta_pixel";
          const tokens = await exchangeCodeForTokens(provider, code);

          const expiresAt = tokens.expires_in
            ? new Date(Date.now() + tokens.expires_in * 1000).toISOString()
            : null;

          await supabaseAdmin.from("ads_connections").upsert(
            {
              user_id: stateRow.user_id,
              provider,
              access_token: tokens.access_token,
              refresh_token: tokens.refresh_token ?? null,
              expires_at: expiresAt,
              scope: tokens.scope ?? null,
              status: "connected",
              metadata: { connected_at: new Date().toISOString() },
            },
            { onConflict: "user_id,provider" },
          );

          return html("Conta conectada com sucesso", `Provedor: ${provider}. Você já pode sincronizar campanhas.`, true);
        } catch (e) {
          console.error("[OAuth callback] exception", e);
          return html("Falha na conexão", "Não foi possível concluir a autorização. Tente novamente.");
        }
      },
    },
  },
});
