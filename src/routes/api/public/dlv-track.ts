import { createFileRoute } from "@tanstack/react-router";
import { haversineKm, liveEtaMin, newToken, signalState, validCoord } from "@/lib/nexora-engine-v2/tracking";

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type" } });
const HEX = /^[a-f0-9]{16,64}$/;

async function geocode(q: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=${encodeURIComponent(q)}`, { headers: { "User-Agent": "Nexora-Delivery/1.0 (mynexora.org)", "Accept-Language": "pt-BR" }, signal: AbortSignal.timeout(6000) });
    const j = (await r.json()) as Array<{ lat: string; lon: string }>;
    return j[0] ? { lat: +j[0].lat, lng: +j[0].lon } : null;
  } catch { return null; }
}

type Row = { code: string; order_no: number; status: string; address: string; courier_name: string | null; lat: number | null; lng: number | null; speed: number | null; pos_at: string | null; dest_lat: number | null; dest_lng: number | null };
const view = (t: Row) => {
  const live = t.lat != null && t.lng != null;
  const km = live && t.dest_lat != null && t.dest_lng != null ? haversineKm({ lat: t.lat!, lng: t.lng! }, { lat: t.dest_lat, lng: t.dest_lng }) : null;
  return { code: t.code, n: t.order_no, status: t.status, courier: t.courier_name, pos: live ? { lat: t.lat, lng: t.lng } : null, dest: t.dest_lat != null ? { lat: t.dest_lat, lng: t.dest_lng } : null, signal: signalState(t.pos_at), posAt: t.pos_at, km, etaMin: km != null && t.status === "a_caminho" ? liveEtaMin(km, t.speed) : null };
};
const COLS = "code,order_no,status,address,courier_name,lat,lng,speed,pos_at,dest_lat,dest_lng";

export const Route = createFileRoute("/api/public/dlv-track")({
  server: {
    handlers: {
      OPTIONS: async () => json({}),
      // Leitura pública só pelo código do pedido (não adivinhável); nunca expõe token do entregador.
      GET: async ({ request }) => {
        const u = new URL(request.url);
        const codes = (u.searchParams.get("codes") ?? "").split(",").filter((c) => HEX.test(c)).slice(0, 40);
        const ct = u.searchParams.get("courier") ?? "";
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        if (HEX.test(ct)) {
          const { data } = await supabaseAdmin.from("nx_dlv_tracks").select(COLS).eq("courier_token", ct).maybeSingle();
          return data ? json({ ok: true, track: { ...view(data as Row), address: (data as Row).address } }) : json({ ok: false }, 404);
        }
        if (!codes.length) return json({ ok: false }, 400);
        const { data } = await supabaseAdmin.from("nx_dlv_tracks").select(COLS).in("code", codes);
        return json({ ok: true, tracks: (data ?? []).map((t) => view(t as Row)) });
      },
      POST: async ({ request }) => {
        const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        if (b.action === "create") {
          const app = String(b.app ?? "").slice(0, 80), n = Number(b.n), addr = String(b.addr ?? "").slice(0, 300), city = String(b.city ?? "").slice(0, 80);
          if (!app || !Number.isInteger(n) || n < 1 || !addr) return json({ ok: false }, 400);
          const { count } = await supabaseAdmin.from("nx_dlv_tracks").select("id", { count: "exact", head: true }).eq("app_id", app).gte("created_at", new Date(Date.now() - 3600_000).toISOString());
          if ((count ?? 0) > 200) return json({ ok: false, error: "limite" }, 429);
          const dest = await geocode(city && city !== "BRASIL" ? `${addr}, ${city}` : addr) ?? (city ? await geocode(city) : null);
          const row = { app_id: app, order_no: n, code: newToken(), courier_token: newToken(), address: addr, dest_lat: dest?.lat ?? null, dest_lng: dest?.lng ?? null };
          const { error } = await supabaseAdmin.from("nx_dlv_tracks").insert(row);
          return error ? json({ ok: false }, 500) : json({ ok: true, code: row.code, courier: row.courier_token, dest });
        }
        const ct = String(b.courier ?? "");
        if (!HEX.test(ct)) return json({ ok: false }, 400);
        const { data: t } = await supabaseAdmin.from("nx_dlv_tracks").select("id,status,pos_at").eq("courier_token", ct).maybeSingle();
        if (!t || t.status === "entregue") return json({ ok: false, error: "encerrado" }, 409);
        if (b.action === "start") {
          await supabaseAdmin.from("nx_dlv_tracks").update({ status: "a_caminho", courier_name: String(b.name ?? "").slice(0, 60) || null }).eq("id", t.id);
          return json({ ok: true });
        }
        if (b.action === "ping") {
          if (!validCoord(b.lat, b.lng)) return json({ ok: false }, 400);
          if (t.pos_at && Date.now() - Date.parse(t.pos_at) < 2000) return json({ ok: true, throttled: true });
          const sp = typeof b.speed === "number" && Number.isFinite(b.speed) ? Math.max(0, Math.min(70, b.speed)) : null;
          await supabaseAdmin.from("nx_dlv_tracks").update({ lat: b.lat as number, lng: b.lng as number, speed: sp, pos_at: new Date().toISOString(), status: "a_caminho" }).eq("id", t.id);
          return json({ ok: true });
        }
        if (b.action === "done") {
          await supabaseAdmin.from("nx_dlv_tracks").update({ status: "entregue", delivered_at: new Date().toISOString() }).eq("id", t.id);
          return json({ ok: true });
        }
        return json({ ok: false }, 400);
      },
    },
  },
});
