import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { authorizationUrl, exchangeCode, encryptToken, signState, verifyState } from "./oauth.server";

const oauthPlatform = z.enum(["tiktok", "instagram"]);

// URI fixa e idêntica à cadastrada nos consoles (TikTok/Meta) — qualquer variação (www, lovable.app, preview) gera erro redirect_uri.
const OFFICIAL_REDIRECT = "https://mynexora.org/oauth/social/return";
function redirectUri(): string {
  if (!getRequest()) throw new Error("A conexão precisa partir de uma página do app.");
  return OFFICIAL_REDIRECT;
}

/** Inicia a conexão real: devolve a URL oficial do TikTok/Instagram para o popup. */
export const startSocialOAuth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ platform: oauthPlatform, accountId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: acc, error } = await context.supabase.from("social_accounts")
      .select("id,platform").eq("id", data.accountId).eq("user_id", context.userId).single();
    if (error || !acc || acc.platform !== data.platform) throw new Error("Conta inválida.");
    const state = signState({ uid: context.userId, platform: data.platform, accountId: data.accountId, ts: Date.now() });
    return { authorizationUrl: authorizationUrl(data.platform, redirectUri(), state) };
  });

/** Conclui a conexão: troca o código, guarda o token criptografado e marca a conta como conectada. */
export const completeSocialOAuth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: z.string().min(1), state: z.string().min(1) }).parse(d))
  .handler(async ({ data, context }) => {
    const state = verifyState(data.state);
    if (state.uid !== context.userId) throw new Error("Esta autorização não pertence à sua conta.");
    const { data: acc, error } = await context.supabase.from("social_accounts")
      .select("*").eq("id", state.accountId).eq("user_id", context.userId).single();
    if (error || !acc) throw new Error("Conta inválida.");
    const t = await exchangeCode(state.platform, data.code, redirectUri());
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: tokErr } = await supabaseAdmin.from("social_account_tokens").upsert({
      account_id: acc.id,
      external_user_id: t.externalUserId,
      access_token_ciphertext: encryptToken(t.accessToken),
      refresh_token_ciphertext: t.refreshToken ? encryptToken(t.refreshToken) : null,
      expires_at: t.expiresAt,
      updated_at: new Date().toISOString(),
    });
    if (tokErr) throw tokErr;
    await context.supabase.from("social_accounts").update({
      status: "connected",
      handle: t.handle ?? acc.handle,
    }).eq("id", acc.id).eq("user_id", context.userId);
    return { ok: true, handle: t.handle ?? acc.handle };
  });
