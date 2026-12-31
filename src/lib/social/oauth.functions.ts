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

/**
 * Conclui o OAuth usando exclusivamente o state HMAC validado no servidor.
 * A rota de retorno pode abrir em outra aba/dispositivo sem a sessão do navegador original.
 */
// @security public-endpoint - valida state HMAC emitido pelo servidor antes de gravar tokens com supabaseAdmin
export const completeSocialOAuth = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ code: z.string().min(1), state: z.string().min(1) }).parse(d))
  .handler(async ({ data }) => {
    const state = verifyState(data.state);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: acc, error: accountError } = await supabaseAdmin.from("social_accounts")
      .select("*")
      .eq("id", state.accountId)
      .eq("user_id", state.uid)
      .eq("platform", state.platform)
      .single();
    if (accountError || !acc) throw new Error("A conta de rede social não existe ou não pertence à autorização informada.");

    const t = await exchangeCode(state.platform, data.code, redirectUri());
    const { error: tokErr } = await supabaseAdmin.from("social_account_tokens").upsert({
      account_id: acc.id,
      external_user_id: t.externalUserId,
      access_token_ciphertext: encryptToken(t.accessToken),
      refresh_token_ciphertext: t.refreshToken ? encryptToken(t.refreshToken) : null,
      expires_at: t.expiresAt,
      updated_at: new Date().toISOString(),
    });
    if (tokErr) throw tokErr;

    const { error: updateError } = await supabaseAdmin.from("social_accounts").update({
      status: "connected",
      handle: t.handle ?? acc.handle,
    }).eq("id", acc.id).eq("user_id", state.uid);
    if (updateError) throw updateError;

    return { ok: true as const, handle: t.handle ?? acc.handle };
  });
