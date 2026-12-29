import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type VerifiedUserCacheEntry = { user: any; expiresAt: number };
const verifiedUserCache = new Map<string, VerifiedUserCacheEntry>();
const VERIFIED_USER_CACHE_TTL_MS = 60_000;
const VERIFIED_USER_CACHE_MAX_ENTRIES = 1_000;

function getJwtExpiryMs(token: string): number | null {
  try {
    const payloadPart = token.split(".")[1];
    if (!payloadPart) return null;
    const base64 = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    const exp = Number(payload.exp);
    return Number.isFinite(exp) && exp > 0 ? exp * 1_000 : null;
  } catch {
    return null;
  }
}

function getCachedVerifiedUser(token: string, now: number): any | null {
  const cached = verifiedUserCache.get(token);
  if (!cached) return null;
  if (now >= cached.expiresAt) {
    verifiedUserCache.delete(token);
    return null;
  }
  verifiedUserCache.delete(token);
  verifiedUserCache.set(token, cached);
  return cached.user;
}

function cacheVerifiedUser(token: string, user: any, now: number): void {
  const tokenExpiry = getJwtExpiryMs(token);
  if (!tokenExpiry || tokenExpiry <= now) return;
  for (const [key, entry] of verifiedUserCache) {
    if (now >= entry.expiresAt) verifiedUserCache.delete(key);
  }
  while (verifiedUserCache.size >= VERIFIED_USER_CACHE_MAX_ENTRIES) {
    const oldestKey = verifiedUserCache.keys().next().value;
    if (oldestKey === undefined) break;
    verifiedUserCache.delete(oldestKey);
  }
  verifiedUserCache.set(token, {
    user,
    expiresAt: Math.min(now + VERIFIED_USER_CACHE_TTL_MS, tokenExpiry),
  });
}

export const requireVerifiedAuth = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const authHeader = getRequest()?.headers.get("authorization");
  if (!url || !key || !authHeader?.startsWith("Bearer ")) {
    throw new Response("Unauthorized", { status: 401 });
  }
  const token = authHeader.slice(7);
  const supabase = createClient<Database>(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  const now = Date.now();
  let user = getCachedVerifiedUser(token, now);
  if (!user) {
    try {
      const { data, error } = await supabase.auth.getUser(token);
      if (error || !data.user) {
        verifiedUserCache.delete(token);
        throw new Response("Unauthorized", { status: 401 });
      }
      user = data.user;
      cacheVerifiedUser(token, user, now);
    } catch (error) {
      verifiedUserCache.delete(token);
      if (error instanceof Response && error.status === 401) throw error;
      throw new Response("Unauthorized", { status: 401 });
    }
  }
  return next({
    context: {
      supabase,
      userId: user.id,
      claims: { ...user.app_metadata, ...user.user_metadata, sub: user.id, email: user.email },
    },
  });
});
