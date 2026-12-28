// Server-only OAuth provider config + helpers for Ads Intelligence.
// Reads env at call time. Safe to import only inside server fn / server route handlers.

export type AdsProvider = "meta" | "google" | "ga4" | "gtm" | "meta_pixel";

export const SITE_URL = () =>
  process.env.SITE_URL || process.env.PUBLIC_SITE_URL || "https://mynexora.org";

export const CALLBACK_URL = () => `${SITE_URL()}/api/public/oauth/ads/callback`;

export type ProviderConfig = {
  family: "meta" | "google";
  authorizeUrl: string;
  tokenUrl: string;
  scope: string;
  extraAuthParams?: Record<string, string>;
};

export function providerConfig(p: AdsProvider): ProviderConfig {
  switch (p) {
    case "meta":
    case "meta_pixel":
      return {
        family: "meta",
        authorizeUrl: "https://www.facebook.com/v21.0/dialog/oauth",
        tokenUrl: "https://graph.facebook.com/v21.0/oauth/access_token",
        scope: "ads_read,business_management",
      };
    case "google":
      return {
        family: "google",
        authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
        tokenUrl: "https://oauth2.googleapis.com/token",
        scope: "https://www.googleapis.com/auth/adwords",
        extraAuthParams: { access_type: "offline", prompt: "consent" },
      };
    case "ga4":
      return {
        family: "google",
        authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
        tokenUrl: "https://oauth2.googleapis.com/token",
        scope: "https://www.googleapis.com/auth/analytics.readonly",
        extraAuthParams: { access_type: "offline", prompt: "consent" },
      };
    case "gtm":
      return {
        family: "google",
        authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
        tokenUrl: "https://oauth2.googleapis.com/token",
        scope: "https://www.googleapis.com/auth/tagmanager.readonly",
        extraAuthParams: { access_type: "offline", prompt: "consent" },
      };
  }
}

export function clientCreds(family: "meta" | "google") {
  if (family === "meta") {
    const id = process.env.META_APP_ID;
    const secret = process.env.META_APP_SECRET;
    if (!id || !secret) {
      throw new Error("META_APP_ID/META_APP_SECRET não configurados. Adicione em Configurações → Secrets.");
    }
    return { clientId: id, clientSecret: secret };
  }
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!id || !secret) {
    throw new Error("GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET não configurados. Adicione em Configurações → Secrets.");
  }
  return { clientId: id, clientSecret: secret };
}

export function buildAuthorizeUrl(
  provider: AdsProvider,
  state: string,
): string {
  const cfg = providerConfig(provider);
  const { clientId } = clientCreds(cfg.family);
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: CALLBACK_URL(),
    response_type: "code",
    scope: cfg.scope,
    state,
    ...(cfg.extraAuthParams || {}),
  });
  return `${cfg.authorizeUrl}?${params.toString()}`;
}

export async function exchangeCodeForTokens(
  provider: AdsProvider,
  code: string,
): Promise<{
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
}> {
  const cfg = providerConfig(provider);
  const { clientId, clientSecret } = clientCreds(cfg.family);

  if (cfg.family === "meta") {
    // Meta uses GET with query params for token exchange
    const url = new URL(cfg.tokenUrl);
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("client_secret", clientSecret);
    url.searchParams.set("redirect_uri", CALLBACK_URL());
    url.searchParams.set("code", code);
    const r = await fetch(url.toString());
    if (!r.ok) throw new Error(`Meta token exchange falhou: ${await r.text()}`);
    const j = (await r.json()) as { access_token: string; expires_in?: number };
    return { access_token: j.access_token, expires_in: j.expires_in };
  }

  const body = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: CALLBACK_URL(),
    grant_type: "authorization_code",
  });
  const r = await fetch(cfg.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!r.ok) throw new Error(`Google token exchange falhou: ${await r.text()}`);
  return (await r.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
  };
}

export async function refreshGoogleToken(refreshToken: string) {
  const { clientId, clientSecret } = clientCreds("google");
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!r.ok) throw new Error(`Google refresh falhou: ${await r.text()}`);
  return (await r.json()) as { access_token: string; expires_in?: number };
}
