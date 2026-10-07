import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { opportunityScore } from "./score";

const COST = 10;
const KEYS = () => [1, 2, 3, 4].map((i) => process.env[`GOOGLE_MAPS_API_KEY_${i}`]).filter(Boolean) as string[];

/** Tenta cada chave em ordem; pula as recusadas pelo Google (403/REQUEST_DENIED). */
async function withKey<T>(label: string, call: (key: string) => Promise<Response>, ok: (j: any) => boolean): Promise<T> {
  const keys = KEYS();
  if (!keys.length) throw new Error("Nenhuma chave do Google configurada.");
  let last = "";
  for (const k of keys) {
    const r = await call(k);
    const j: any = await r.json().catch(() => ({}));
    if (r.ok && ok(j)) return j as T;
    last = j?.error?.message || j?.error_message || `HTTP ${r.status}`;
    if (r.status === 429) break;
  }
  console.error(`[prospect ${label}]`, last);
  throw new Error(`O Google recusou ${label} em todas as chaves: ${last.slice(0, 220)}`);
}

async function geocode(address: string) {
  const j = await withKey<any>("a localização", (k) => fetch(`https://maps.googleapis.com/maps/api/geocode/json?language=pt-BR&address=${encodeURIComponent(address)}&key=${k}`), (j) => j.status === "OK");
  const g = j.results[0];
  return { lat: g.geometry.location.lat as number, lng: g.geometry.location.lng as number, label: g.formatted_address as string };
}

async function checkSite(url?: string): Promise<"ok" | "problem" | "none"> {
  if (!url) return "none";
  if (url.startsWith("http://")) return "problem";
  try {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), 4000);
    const r = await fetch(url, { method: "GET", redirect: "follow", signal: c.signal });
    clearTimeout(t);
    return r.status < 400 ? "ok" : "problem";
  } catch { return "problem"; }
}

export const pxSearch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ niche: z.string().trim().min(2).max(80), location: z.string().trim().min(2).max(120), radiusKm: z.number().int().min(1).max(50) }).parse(d))
  .handler(async ({ data, context }) => {
    const supabaseAdmin: any = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const uid = context.userId;
    await supabaseAdmin.from("px_credits").upsert({ user_id: uid }, { onConflict: "user_id", ignoreDuplicates: true });
    const { data: cr } = await supabaseAdmin.from("px_credits").select("balance").eq("user_id", uid).single();
    if (!cr || cr.balance < COST) throw new Error(`Créditos insuficientes. Cada pesquisa usa ${COST} créditos.`);
    const query = `${data.niche} em ${data.location}`;
    try {
      const geo = await geocode(data.location);
      const j = await withKey<any>("a pesquisa de empresas", (k) => fetch("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Goog-Api-Key": k, "X-Goog-FieldMask": "places.id,places.displayName,places.primaryTypeDisplayName,places.formattedAddress,places.nationalPhoneNumber,places.websiteUri,places.rating,places.userRatingCount,places.location,places.googleMapsUri,places.regularOpeningHours.weekdayDescriptions,places.businessStatus" },
        body: JSON.stringify({ textQuery: query, languageCode: "pt-BR", pageSize: 20, locationBias: { circle: { center: { latitude: geo.lat, longitude: geo.lng }, radius: Math.min(50000, data.radiusKm * 1000) } } }),
      }), () => true);
      const places: any[] = (j.places ?? []).filter((p: any) => p.businessStatus !== "CLOSED_PERMANENTLY");
      const statuses = await Promise.all(places.map((p) => checkSite(p.websiteUri)));
      const rows = places.map((p, i) => {
        const base = {
          user_id: uid, place_id: p.id as string, name: p.displayName?.text ?? "Sem nome",
          category: p.primaryTypeDisplayName?.text ?? data.niche, address: p.formattedAddress ?? null,
          phone: p.nationalPhoneNumber ?? null, website: p.websiteUri ?? null, maps_url: p.googleMapsUri ?? null,
          rating: p.rating ?? null, reviews: p.userRatingCount ?? null,
          lat: p.location?.latitude ?? null, lng: p.location?.longitude ?? null,
          hours: p.regularOpeningHours?.weekdayDescriptions ?? null, site_status: statuses[i],
        };
        return { ...base, score: opportunityScore(base), updated_at: new Date().toISOString() };
      });
      if (rows.length) {
        const { error } = await supabaseAdmin.from("px_leads").upsert(rows, { onConflict: "user_id,place_id" });
        if (error) throw new Error("Não foi possível salvar os resultados.");
      }
      await supabaseAdmin.from("px_credits").update({ balance: cr.balance - COST, updated_at: new Date().toISOString() }).eq("user_id", uid);
      await supabaseAdmin.from("px_searches").insert({ user_id: uid, query, location: geo.label, radius_km: data.radiusKm, results: rows.length, cost: COST });
      return { found: rows.length, center: { lat: geo.lat, lng: geo.lng }, placeIds: rows.map((r) => r.place_id) };
    } catch (e: any) {
      await supabaseAdmin.from("px_searches").insert({ user_id: uid, query, location: data.location, radius_km: data.radiusKm, results: 0, cost: 0, error: String(e?.message).slice(0, 300) });
      throw e;
    }
  });

export const pxRoute = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ from: z.object({ lat: z.number(), lng: z.number() }), to: z.object({ lat: z.number(), lng: z.number() }) }).parse(d))
  .handler(async ({ data }) => {
    const ll = (p: { lat: number; lng: number }) => ({ location: { latLng: { latitude: p.lat, longitude: p.lng } } });
    const j = await withKey<any>("o cálculo de rota", (k) => fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": k, "X-Goog-FieldMask": "routes.distanceMeters,routes.duration" },
      body: JSON.stringify({ origin: ll(data.from), destination: ll(data.to), travelMode: "DRIVE" }),
    }), (j) => Array.isArray(j.routes) && j.routes.length > 0);
    const r = j.routes[0];
    return { km: (r.distanceMeters ?? 0) / 1000, minutes: Math.round(parseFloat(String(r.duration ?? "0")) / 60) };
  });
