import { createFileRoute } from "@tanstack/react-router";
import { publicApiOrigin } from "@/lib/app-auth";
import { effectivePrices, type OwnerListing } from "@/lib/nexora-engine-v2/catalog-overrides";

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type" } });

export const Route = createFileRoute("/api/public/app-pay")({
  server: {
    handlers: {
      OPTIONS: async () => json({}),
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const origin = publicApiOrigin(request);
        const pay = await import("@/lib/nexora-engine-v2/payments.server");
        const body = (await request.json().catch(() => ({}))) as Record<string, any>;
        // Webhook do provedor: status reconsultado no provedor, nunca aceito do corpo.
        if (url.searchParams.get("webhook")) {
          const app = url.searchParams.get("app") ?? "";
          if (!app) return json({ ok: false }, 400);
          return json({ ok: true, result: await pay.confirmFromWebhookV2(app, body) });
        }
        // Checkout transparente: o cartão chega já tokenizado pelo Mercado Pago; valor vem do pedido salvo.
        if (body.charge) {
          const { clampInstallmentsV2 } = await import("@/lib/nexora-engine-v2/payments");
          const appId = String(body.app ?? ""), orderId = String(body.order ?? "");
          const method = body.method === "card" ? "card" : "pix";
          const email = String(body.email ?? "").trim().slice(0, 160);
          const cpf = String(body.cpf ?? "").replace(/\D/g, "");
          if (!appId || !/^[0-9a-f-]{36}$/i.test(orderId) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || cpf.length !== 11) return json({ ok: false, error: "confira e-mail e CPF" }, 400);
          if (method === "card" && (!body.token || !body.paymentMethodId)) return json({ ok: false, error: "dados do cartão incompletos" }, 400);
          try {
            const r = await pay.chargeTransparentV2({ appId, orderId, method, email, cpf, token: String(body.token ?? "").slice(0, 200) || undefined, paymentMethodId: String(body.paymentMethodId ?? "").slice(0, 40) || undefined, issuerId: body.issuerId ? String(body.issuerId).slice(0, 20) : undefined, installments: clampInstallmentsV2(body.installments), origin });
            return json({ ok: r.status !== "rejected", ...r, error: r.status === "rejected" ? "pagamento recusado — confira os dados ou use outro cartão" : undefined });
          } catch (e) {
            console.warn("[app-pay][charge]", (e as Error).message);
            return json({ ok: false, error: "não foi possível processar o pagamento" }, 502);
          }
        }
        // Loja sem login: preço vem só do catálogo publicado; totais recalculados pelo gatilho.
        if (body.guest) {
          const appId = String(body.app ?? "");
          const email = String(body.email ?? "").trim().slice(0, 160);
          const items = Array.isArray(body.items) ? body.items.slice(0, 60) : [];
          if (!appId || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !items.length) return json({ ok: false, error: "dados ausentes" }, 400);
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: v } = await supabaseAdmin.from("ai_builder_versions").select("html").eq("project_id", appId).order("version_number", { ascending: false }).limit(1).maybeSingle();
          const m = String((v as { html?: string } | null)?.html ?? "").match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/);
          let D: { kind?: string; items?: Array<{ name: string; price: string | null }>; cloud?: { guest?: boolean } } = {};
          try { D = m ? JSON.parse(m[1]) : {}; } catch { /* catálogo ilegível */ }
          if (D.kind !== "store" || !D.cloud?.guest) return json({ ok: false, error: "loja não aceita compra sem login" }, 403);
          const { data: ol } = await supabaseAdmin.from("nx_app_listings").select("name,price,base_key,hidden,by_staff,created_at").eq("app_id", appId).eq("by_staff", true).order("created_at", { ascending: true }).limit(300);
          const price = effectivePrices(D.items ?? [], (ol ?? []) as OwnerListing[]);
          const clean = [];
          for (const it of items) { const n = String(it?.name ?? ""); if (!price.has(n)) return json({ ok: false, error: "produto indisponível" }, 400); clean.push({ name: n, price: price.get(n), size: String(it?.size ?? "").slice(0, 8) }); }
          const { data: ins, error } = await supabaseAdmin.from("nx_app_orders" as never).insert({ app_id: appId, buyer_email: email, items: clean, coupon_code: body.coupon ?? null, shipping: body.shipping ?? {} } as never).select("id,total").single();
          if (error || !ins) return json({ ok: false, error: error?.message?.replace(/^.*?:\s*/, "") || "pedido não registrado" }, 400);
          const order = ins as { id: string; total: number };
          const ret = String(body.returnUrl ?? "").startsWith("https://") ? String(body.returnUrl) : origin;
          try {
            const r = await pay.createCheckoutV2({ appId, orderId: order.id, title: clean.map((i) => i.name).join(", ").slice(0, 120), total: Number(order.total), email, origin, returnUrl: ret });
            await supabaseAdmin.from("nx_app_orders" as never).update({ pay_ref: r.ref } as never).eq("id", order.id);
            const c = await pay.getPaymentConfigV2(appId);
            return json({ ok: true, url: r.url, order: order.id, total: Number(order.total), transparent: c?.provider === "mercadopago" && c.publicKey ? { pk: c.publicKey } : null });
          } catch (e) {
            console.warn("[app-pay][guest]", (e as Error).message);
            return json({ ok: false, error: "não foi possível gerar o pagamento" }, 502);
          }
        }
        // Comprador logado pede o link de pagamento do próprio pedido.
        const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
        const appId = String(body.app ?? ""), orderId = String(body.order ?? "");
        if (!token || !appId || !orderId) return json({ ok: false, error: "dados ausentes" }, 400);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: u } = await supabaseAdmin.auth.getUser(token);
        if (!u?.user) return json({ ok: false, error: "faça login" }, 401);
        const { data: o } = await supabaseAdmin.from("nx_app_orders" as never).select("id,items,total,status,user_id").eq("id", orderId).eq("app_id", appId).maybeSingle();
        const order = o as { id: string; items: Array<{ name: string }>; total: number; status: string; user_id: string } | null;
        if (!order || order.user_id !== u.user.id) return json({ ok: false, error: "pedido não encontrado" }, 404);
        if (order.status !== "Aguardando pagamento") return json({ ok: false, error: "pedido já processado" }, 409);
        const ret = String(body.returnUrl ?? "").startsWith("https://") ? String(body.returnUrl) : origin;
        try {
          const r = await pay.createCheckoutV2({ appId, orderId, title: (order.items ?? []).map((i) => i.name).join(", ").slice(0, 120) || "Pedido", total: Number(order.total), email: u.user.email ?? null, origin, returnUrl: ret });
          await supabaseAdmin.from("nx_app_orders" as never).update({ pay_ref: r.ref } as never).eq("id", orderId);
          const c = await pay.getPaymentConfigV2(appId);
          return json({ ok: true, url: r.url, order: orderId, total: Number(order.total), email: u.user.email ?? null, transparent: c?.provider === "mercadopago" && c.publicKey ? { pk: c.publicKey } : null });
        } catch (e) {
          console.warn("[app-pay]", (e as Error).message);
          return json({ ok: false, error: "não foi possível gerar o pagamento" }, 502);
        }
      },
    },
  },
});
