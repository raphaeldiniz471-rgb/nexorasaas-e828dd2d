import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";

function verifySignature(req: Request, dataId: string | null): boolean {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret) return true; // sem segredo configurado: não bloqueia
  const sig = req.headers.get("x-signature");
  const reqId = req.headers.get("x-request-id");
  if (!sig || !reqId || !dataId) return false;
  const parts = Object.fromEntries(sig.split(",").map(p => p.trim().split("=")));
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;
  const manifest = `id:${dataId};request-id:${reqId};ts:${ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(v1, "hex"), Buffer.from(expected, "hex"));
  } catch { return false; }
}

export const Route = createFileRoute("/api/public/webhooks/mp")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = process.env.MP_ACCESS_TOKEN;
        if (!token) return new Response("no token", { status: 500 });

        const raw = await request.text();
        let payload: { type?: string; action?: string; data?: { id?: string }; id?: string | number } = {};
        try { payload = JSON.parse(raw); } catch { /* ignore */ }
        const url = new URL(request.url);
        const type = payload.type || payload.action?.split(".")[0] || url.searchParams.get("type") || url.searchParams.get("topic") || "";
        const dataId = payload.data?.id || url.searchParams.get("id") || url.searchParams.get("data.id") || null;
        const eventId = String(payload.id ?? `${type}:${dataId}`);

        if (!verifySignature(request, dataId)) {
          return new Response("invalid signature", { status: 401 });
        }
        if (!dataId || !type.startsWith("preapproval")) return new Response("ok");

        // Buscar preapproval para obter usuário (external_reference)
        const r = await fetch(`https://api.mercadopago.com/preapproval/${dataId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const pa = (await r.json()) as { status?: string; external_reference?: string };
        const userId = pa.external_reference;
        if (!userId) return new Response("ok");

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Idempotência (event_id único por user/gateway)
        const { error: insErr } = await supabaseAdmin
          .from("payment_webhook_events")
          .insert({ user_id: userId, gateway: "mercadopago", event_id: eventId, event_type: type, payload: payload as never });
        if (insErr && (insErr as { code?: string }).code === "23505") {
          return new Response("duplicate");
        }

        const plan = pa.status === "authorized" ? "pro" : "free";
        await supabaseAdmin.from("profiles").update({ plan }).eq("id", userId);

        return new Response("ok");
      },
      GET: async () => new Response("ok"),
    },
  },
});
