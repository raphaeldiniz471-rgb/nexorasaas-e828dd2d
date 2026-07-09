import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

const ProviderSchema = z.enum(["meta", "google", "ga4", "gtm", "meta_pixel"]);

function randomState() {
  const arr = new Uint8Array(24);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

export const startAdsOAuth = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({ provider: ProviderSchema }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { buildAuthorizeUrl } = await import("@/lib/ads-oauth.server");
    const state = randomState();

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("ads_oauth_states").insert({
      state,
      user_id: context.userId,
      provider: data.provider,
    });
    if (error) throw new Error(error.message);

    const url = buildAuthorizeUrl(data.provider, state);
    return { url };
  });

export const listAdsConnections = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("ads_connections")
      .select("id, provider, account_id, account_name, status, expires_at, updated_at, metadata")
      .order("updated_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { items: data ?? [] };
  });

export const disconnectAdsAccount = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({ provider: ProviderSchema }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("ads_connections")
      .delete()
      .eq("user_id", context.userId)
      .eq("provider", data.provider);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

type Json = string | number | boolean | null | { [k: string]: Json } | Json[];
const toJson = (v: unknown): Json => JSON.parse(JSON.stringify(v ?? null));

export const syncAdsAccount = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({ provider: ProviderSchema }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: conn, error } = await supabaseAdmin
      .from("ads_connections")
      .select("*")
      .eq("user_id", context.userId)
      .eq("provider", data.provider)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!conn || !conn.access_token) {
      throw new Error("Conexão não encontrada. Conecte sua conta primeiro.");
    }

    // Refresh google token if needed
    let accessToken = conn.access_token as string;
    const expiresAt = conn.expires_at ? new Date(conn.expires_at).getTime() : 0;
    const isGoogle = ["google", "ga4", "gtm"].includes(data.provider);
    if (isGoogle && conn.refresh_token && expiresAt && expiresAt < Date.now() + 60_000) {
      const { refreshGoogleToken } = await import("@/lib/ads-oauth.server");
      const r = await refreshGoogleToken(conn.refresh_token as string);
      accessToken = r.access_token;
      const newExp = new Date(Date.now() + (r.expires_in ?? 3600) * 1000).toISOString();
      await supabaseAdmin
        .from("ads_connections")
        .update({ access_token: r.access_token, expires_at: newExp })
        .eq("id", conn.id);
    }


    // Provider-specific basic probe (lists accounts/properties)
    let summary: Json = {};
    try {
      if (data.provider === "meta" || data.provider === "meta_pixel") {
        const r = await fetch(
          `https://graph.facebook.com/v21.0/me/adaccounts?fields=id,name,account_status,currency&access_token=${encodeURIComponent(accessToken)}`,
        );
        summary = toJson(await r.json());
      } else if (data.provider === "google") {
        const r = await fetch("https://googleads.googleapis.com/v18/customers:listAccessibleCustomers", {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "developer-token": process.env.GOOGLE_ADS_DEVELOPER_TOKEN || "",
          },
        });
        summary = toJson(await r.json());
      } else if (data.provider === "ga4") {
        const r = await fetch("https://analyticsadmin.googleapis.com/v1beta/accountSummaries", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        summary = toJson(await r.json());
      } else if (data.provider === "gtm") {
        const r = await fetch("https://www.googleapis.com/tagmanager/v2/accounts", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        summary = toJson(await r.json());
      }
    } catch (e) {
      summary = { error: (e as Error).message };
    }

    const prevMeta = (conn.metadata && typeof conn.metadata === "object" ? conn.metadata : {}) as Record<string, Json>;
    await context.supabase
      .from("ads_connections")
      .update({ metadata: { ...prevMeta, last_sync: new Date().toISOString(), summary } })
      .eq("id", conn.id);

    return { ok: true, summary };
  });

