import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { EvolutionProvider, formatPhoneBR, getProvider, renderTemplate, type WaConfig } from "./whatsapp/provider";

const TEMPLATE_CATEGORIES = [
  "boas_vindas","pos_venda","pagamento","cobranca","lembrete",
  "consulta","nutricao","promocao","personalizado",
] as const;

// ---------------- Templates ----------------
export const waListTemplates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("wa_templates").select("*").order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const waUpsertTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid().optional(),
    name: z.string().trim().min(1).max(120),
    category: z.enum(TEMPLATE_CATEGORIES).default("personalizado"),
    body: z.string().trim().min(1).max(4000),
    is_active: z.boolean().default(true),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const row = { ...data, user_id: context.userId };
    if (data.id) {
      const { error } = await context.supabase.from("wa_templates").update(row).eq("id", data.id);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    const { data: ins, error } = await context.supabase.from("wa_templates").insert(row).select("id").single();
    if (error) throw new Error(error.message);
    return { id: ins.id };
  });

export const waDeleteTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("wa_templates").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const waDuplicateTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: t, error } = await context.supabase.from("wa_templates").select("*").eq("id", data.id).single();
    if (error) throw new Error(error.message);
    const { error: e2 } = await context.supabase.from("wa_templates").insert({
      user_id: context.userId,
      name: `${t.name} (cópia)`,
      category: t.category,
      body: t.body,
      is_active: t.is_active,
    });
    if (e2) throw new Error(e2.message);
    return { ok: true };
  });

// ---------------- Fila ----------------
export const waListQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    status: z.string().optional(),
    range: z.enum(["today","yesterday","7d","all"]).default("all"),
    q: z.string().optional(),
    product: z.string().optional(),
  }).partial().parse(d ?? {}))
  .handler(async ({ data, context }) => {
    let q = context.supabase.from("wa_queue").select("*").order("created_at", { ascending: false }).limit(500);
    if (data.status) q = q.eq("status", data.status);
    if (data.product) q = q.ilike("product", `%${data.product}%`);
    if (data.q) q = q.or(`customer_name.ilike.%${data.q}%,phone.ilike.%${data.q}%`);
    const now = new Date();
    if (data.range === "today") {
      const s = new Date(now); s.setHours(0,0,0,0);
      q = q.gte("purchase_date", s.toISOString());
    } else if (data.range === "yesterday") {
      const s = new Date(now); s.setDate(s.getDate()-1); s.setHours(0,0,0,0);
      const e = new Date(s); e.setDate(e.getDate()+1);
      q = q.gte("purchase_date", s.toISOString()).lt("purchase_date", e.toISOString());
    } else if (data.range === "7d") {
      const s = new Date(now); s.setDate(s.getDate()-7);
      q = q.gte("purchase_date", s.toISOString());
    }
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const waCreateQueueItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    customer_name: z.string().trim().min(1).max(200),
    phone: z.string().trim().min(6).max(30),
    product: z.string().max(200).optional().nullable(),
    amount: z.number().nonnegative().optional().nullable(),
    client_id: z.string().uuid().optional().nullable(),
    notes: z.string().max(2000).optional().nullable(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: ins, error } = await context.supabase.from("wa_queue").insert({
      user_id: context.userId,
      customer_name: data.customer_name,
      phone: formatPhoneBR(data.phone),
      product: data.product ?? null,
      amount: data.amount ?? null,
      client_id: data.client_id ?? null,
      notes: data.notes ?? null,
      status: "pendente",
    }).select("id").single();
    if (error) throw new Error(error.message);
    return { id: ins.id };
  });

export const waUpdateQueueStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid(),
    status: z.enum(["novo","pendente","enviando","enviado","aguardando","finalizado","erro","cancelado"]),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("wa_queue").update({ status: data.status }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------------- Envio ----------------
export const waPrepareMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    queue_id: z.string().uuid(),
    template_id: z.string().uuid().optional().nullable(),
    override_body: z.string().max(4000).optional().nullable(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const [{ data: item }, { data: cfg }] = await Promise.all([
      context.supabase.from("wa_queue").select("*").eq("id", data.queue_id).single(),
      context.supabase.from("wa_config").select("*").maybeSingle(),
    ]);
    if (!item) throw new Error("Item da fila não encontrado");

    let body = data.override_body ?? "";
    if (!body && data.template_id) {
      const { data: t } = await context.supabase.from("wa_templates").select("body").eq("id", data.template_id).single();
      body = t?.body ?? "";
    }
    const firstName = (item.customer_name || "").split(" ")[0] || "";
    const message = renderTemplate(body, {
      nome: item.customer_name,
      primeiro_nome: firstName,
      telefone: item.phone,
      produto: item.product ?? "",
      valor: item.amount != null ? `R$ ${Number(item.amount).toFixed(2)}` : "",
      data_compra: new Date(item.purchase_date).toLocaleDateString("pt-BR"),
      empresa: cfg?.company_name ?? "",
      consultor: "",
      link: "",
      pix: "",
      pedido: item.id.slice(0, 8),
      codigo: item.id.slice(0, 8),
    });

    const provider = getProvider(cfg as WaConfig | null);
    const result = await provider.sendMessage({ phone: item.phone, message });
    return { message, phone: provider.formatPhone(item.phone), result };
  });

export const waMarkSent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    queue_id: z.string().uuid(),
    template_id: z.string().uuid().optional().nullable(),
    phone: z.string(),
    message: z.string().min(1),
    provider: z.string().default("manual"),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { error: e1 } = await context.supabase.from("wa_message_log").insert({
      user_id: context.userId,
      queue_id: data.queue_id,
      template_id: data.template_id ?? null,
      phone: data.phone,
      message: data.message,
      provider: data.provider,
      status: "sent",
      sent_by: context.userId,
    });
    if (e1) throw new Error(e1.message);
    const { error: e2 } = await context.supabase.from("wa_queue")
      .update({ status: "enviado" }).eq("id", data.queue_id);
    if (e2) throw new Error(e2.message);
    return { ok: true };
  });

// Helper interno: monta { item, cfg, tpl, message, phoneFmt, waLink } para o template ativo de "boas_vindas".
async function buildWelcomePayload(supabase: any, queueId: string) {
  const [{ data: item }, { data: cfg }, { data: tpl }] = await Promise.all([
    supabase.from("wa_queue").select("*").eq("id", queueId).single(),
    supabase.from("wa_config").select("*").maybeSingle(),
    supabase.from("wa_templates")
      .select("id, body, name")
      .eq("category", "boas_vindas")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (!item) throw new Error("Item da fila não encontrado");
  if (!tpl) throw new Error("Nenhum template ativo de 'Boas-vindas' encontrado. Crie um em Templates.");

  const firstName = (item.customer_name || "").split(" ")[0] || "";
  const message = renderTemplate(tpl.body, {
    nome: item.customer_name,
    primeiro_nome: firstName,
    telefone: item.phone,
    produto: item.product ?? "",
    valor: item.amount != null ? `R$ ${Number(item.amount).toFixed(2)}` : "",
    data_compra: new Date(item.purchase_date).toLocaleDateString("pt-BR"),
    empresa: cfg?.company_name ?? "",
    consultor: "", link: "", pix: "",
    pedido: item.id.slice(0, 8),
    codigo: item.id.slice(0, 8),
  });
  const phoneFmt = formatPhoneBR(item.phone);
  const waLink = `https://wa.me/${phoneFmt}?text=${encodeURIComponent(message)}`;
  return { item, cfg, tpl, message, phoneFmt, waLink };
}

// Preview do template ativo de boas-vindas (sem efeito colateral).
export const waPreviewWelcome = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ queue_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const p = await buildWelcomePayload(context.supabase, data.queue_id);
    return {
      template_id: p.tpl.id,
      template_name: p.tpl.name,
      message: p.message,
      phone: p.phoneFmt,
      wa_link: p.waLink,
      customer_name: p.item.customer_name,
      product: p.item.product,
    };
  });

// Envio (ou reenvio) do template ativo de boas-vindas.
// - Trata erro do provedor: NÃO marca como enviado; grava log com status='error' e queue.status='erro'.
// - Não duplica registros: usa upsert (queue_id, template_id) — reenvios apenas incrementam `attempts`.
export const waQuickSendWelcome = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ queue_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const p = await buildWelcomePayload(context.supabase, data.queue_id);

    const provider = getProvider(p.cfg as WaConfig | null);
    let sendOk = true;
    let sendError: string | null = null;
    let httpCode: number | null = null;
    try {
      const result = await provider.sendMessage({ phone: p.item.phone, message: p.message });
      sendOk = result.ok !== false;
      sendError = result.error ?? null;
      httpCode = result.http_code ?? null;
    } catch (e: any) {
      sendOk = false;
      sendError = e?.message ?? "Falha ao contatar o provedor";
    }

    // Existe log anterior para (queue, template)? Se sim, atualiza (evita duplicar).
    const { data: existing } = await context.supabase
      .from("wa_message_log")
      .select("id, attempts")
      .eq("queue_id", p.item.id)
      .eq("template_id", p.tpl.id)
      .maybeSingle();

    const logRow = {
      user_id: context.userId,
      queue_id: p.item.id,
      template_id: p.tpl.id,
      phone: p.phoneFmt,
      message: p.message,
      provider: provider.type,
      status: sendOk ? "sent" : "error",
      error: sendError,
      http_code: httpCode,
      sent_by: context.userId,
      sent_at: new Date().toISOString(),
    };

    if (existing) {
      const { error: eUp } = await context.supabase
        .from("wa_message_log")
        .update({ ...logRow, attempts: (existing.attempts ?? 1) + 1 })
        .eq("id", existing.id);
      if (eUp) throw new Error(eUp.message);
    } else {
      const { error: eIn } = await context.supabase
        .from("wa_message_log")
        .insert({ ...logRow, attempts: 1 });
      if (eIn) throw new Error(eIn.message);
    }

    // Só atualiza status da fila se o envio realmente foi bem-sucedido.
    const nextStatus = sendOk ? "enviado" : "erro";
    await context.supabase.from("wa_queue").update({ status: nextStatus }).eq("id", p.item.id);

    if (!sendOk) {
      throw new Error(sendError ?? "Falha no envio");
    }

    return {
      ok: true,
      waLink: p.waLink,
      message: p.message,
      phone: p.phoneFmt,
      resent: !!existing,
      attempts: existing ? (existing.attempts ?? 1) + 1 : 1,
    };
  });

// Endpoint público consumido por /obrigado/:queue_id (sem auth).
// Só retorna campos seguros e usa o template ativo de "boas_vindas" do dono da fila.
// @security public-endpoint: exposição intencional; validado + rate-limited no handler.
export const waPublicThankYou = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ queue_id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { consumeRateLimit, rateSubject } = await import("./security/rate-limit.server");
    const gate = await consumeRateLimit("api:public", rateSubject(null));
    if (!gate.allowed) return { found: false as const };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: item, error } = await supabaseAdmin
      .from("wa_queue")
      .select("id, user_id, customer_name, phone, product, amount, purchase_date")
      .eq("id", data.queue_id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!item) return { found: false as const };

    const [{ data: cfg }, { data: tpl }] = await Promise.all([
      supabaseAdmin.from("wa_config")
        .select("company_name, sender_number, provider_type")
        .eq("user_id", item.user_id).maybeSingle(),
      supabaseAdmin.from("wa_templates")
        .select("body")
        .eq("user_id", item.user_id)
        .eq("category", "boas_vindas")
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    const firstName = (item.customer_name || "").split(" ")[0] || "";
    const body = tpl?.body || "Olá {{primeiro_nome}}, obrigado pela sua compra! 💚";
    const message = renderTemplate(body, {
      nome: item.customer_name,
      primeiro_nome: firstName,
      telefone: item.phone,
      produto: item.product ?? "",
      valor: item.amount != null ? `R$ ${Number(item.amount).toFixed(2)}` : "",
      data_compra: new Date(item.purchase_date).toLocaleDateString("pt-BR"),
      empresa: cfg?.company_name ?? "",
      consultor: "", link: "", pix: "",
      pedido: item.id.slice(0, 8),
      codigo: item.id.slice(0, 8),
    });

    // Número que o cliente contata (número do vendedor), se configurado.
    const contactPhone = formatPhoneBR(cfg?.sender_number ?? "");
    const waLink = contactPhone
      ? `https://wa.me/${contactPhone}?text=${encodeURIComponent(message)}`
      : null;

    return {
      found: true as const,
      customer_name: item.customer_name,
      first_name: firstName,
      product: item.product,
      company_name: cfg?.company_name ?? null,
      message,
      wa_link: waLink,
    };
  });

export const waListLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ queue_id: z.string().uuid().optional() }).partial().parse(d ?? {}))
  .handler(async ({ data, context }) => {
    let q = context.supabase.from("wa_message_log").select("*").order("sent_at", { ascending: false }).limit(200);
    if (data.queue_id) q = q.eq("queue_id", data.queue_id);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

// ---------------- Config ----------------
export const waGetConfig = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("wa_config").select("*").maybeSingle();
    if (error) throw new Error(error.message);
    return data ?? null;
  });

export const waSaveConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    provider_type: z.enum(["manual","wapi","zapi","evolution","meta_cloud"]).default("manual"),
    base_url: z.string().max(500).optional().nullable(),
    instance_id: z.string().max(200).optional().nullable(),
    token: z.string().max(1000).optional().nullable(),
    client_token: z.string().max(1000).optional().nullable(),
    secret_key: z.string().max(1000).optional().nullable(),
    webhook_url: z.string().max(500).optional().nullable(),
    webhook_token: z.string().max(500).optional().nullable(),
    sender_number: z.string().max(30).optional().nullable(),
    timeout_ms: z.number().int().min(1000).max(60000).default(15000),
    is_active: z.boolean().default(false),
    company_name: z.string().max(200).optional().nullable(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const payload = { ...data, user_id: context.userId };
    const { error } = await context.supabase.from("wa_config").upsert(payload, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const waTestConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: cfg } = await context.supabase.from("wa_config").select("*").maybeSingle();
    const provider = getProvider(cfg as WaConfig | null);
    const res = await provider.validateConnection();
    await context.supabase.from("wa_config")
      .update({ last_sync_at: new Date().toISOString(), last_error: res.ok ? null : (res.error ?? null) })
      .eq("user_id", context.userId);
    return { provider: provider.type, ...res };
  });

export const waEvolutionQr = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: cfg } = await context.supabase.from("wa_config").select("*").maybeSingle();
    if (!cfg || (cfg as WaConfig).provider_type !== "evolution") return { ok: false, error: "Salve a configuração como Evolution API primeiro" };
    return new EvolutionProvider(cfg as WaConfig).getQr();
  });

// ---------------- KPIs ----------------
export const waStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const s = new Date(); s.setHours(0,0,0,0);
    const iso = s.toISOString();
    const [purchasesToday, pending, sentToday, total] = await Promise.all([
      context.supabase.from("wa_queue").select("id", { count: "exact", head: true }).gte("purchase_date", iso),
      context.supabase.from("wa_queue").select("id", { count: "exact", head: true }).in("status", ["novo","pendente"]),
      context.supabase.from("wa_message_log").select("id", { count: "exact", head: true }).gte("sent_at", iso),
      context.supabase.from("wa_queue").select("id", { count: "exact", head: true }),
    ]);
    const totalCount = total.count ?? 0;
    const sentTotal = totalCount - (pending.count ?? 0);
    return {
      purchases_today: purchasesToday.count ?? 0,
      pending: pending.count ?? 0,
      sent_today: sentToday.count ?? 0,
      send_rate: totalCount > 0 ? Math.round((sentTotal / totalCount) * 100) : 0,
    };
  });
