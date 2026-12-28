/**
 * NEXORA — LIQUIDAÇÃO DE PEDIDO DE DOMÍNIO (SERVER ONLY).
 *
 * Só é chamada depois que o pagamento foi APROVADO (webhook, retorno do
 * checkout ou reconciliação). É idempotente: o mesmo pedido nunca é registrado
 * duas vezes. Ao concluir, o domínio já nasce conectado ao site escolhido.
 */

export type SettleResult = {
  settled: boolean;
  reason?: "not_found" | "already_settled" | "payment_not_approved";
  domainId?: string | null;
  state?: string;
  errorCode?: string | null;
  /** Estado da conexão automática (DNS/SSL) e URL pública resultante. */
  connectionStatus?: string;
  sslStatus?: string;
  publicUrl?: string | null;
};

export async function settleDomainOrder(args: {
  orderId: string;
  paymentId: string;
  method?: string | null;
}): Promise<SettleResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { providerRegister } = await import("./provider-adapter.server");

  const { data: order } = await supabaseAdmin
    .from("domain_orders")
    .select("*")
    .eq("id", args.orderId)
    .maybeSingle();
  if (!order) return { settled: false, reason: "not_found" };

  const o = order as Record<string, any>;
  if (o["payment_status"] === "paid" && o["domain_id"]) {
    return { settled: false, reason: "already_settled", domainId: o["domain_id"] };
  }

  // Marca pago de forma atômica (garante um único registro por pedido).
  const { data: claimed } = await supabaseAdmin
    .from("domain_orders")
    .update({
      payment_status: "paid",
      payment_id: String(args.paymentId),
      payment_method: args.method ?? null,
      paid_at: new Date().toISOString(),
      status: "PENDING_REGISTRATION",
      updated_at: new Date().toISOString(),
    } as never)
    .eq("id", args.orderId)
    .neq("payment_status", "paid")
    .select("id")
    .maybeSingle();
  if (!claimed) return { settled: false, reason: "already_settled", domainId: o["domain_id"] ?? null };

  const userId = o["user_id"] as string;
  const domain = o["domain"] as string;
  const provider = (o["provider"] as string) === "br" ? "br" : "generic";

  const op = await providerRegister({
    domain,
    provider,
    years: Number(o["years"] ?? 1),
    idempotencyKey: String(o["idempotency_key"] ?? args.orderId),
    registrant: (o["registrant"] as never) ?? null,
  });

  // O site escolhido na compra só é aplicado se ainda pertencer ao usuário.
  let projectId: string | null = (o["project_id"] as string | null) ?? null;
  if (projectId) {
    const { data: proj } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id")
      .eq("id", projectId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!proj) projectId = null;
  }

  const { data: primaryExisting } = await supabaseAdmin
    .from("custom_domains")
    .select("id")
    .eq("user_id", userId)
    .eq("is_primary", true)
    .maybeSingle();

  const { data: domainRow } = await supabaseAdmin
    .from("custom_domains")
    .insert({
      user_id: userId,
      project_id: projectId,
      domain,
      status: op.state === "ACTIVE" ? "active" : "pending",
      kind: "custom",
      provider: o["provider"] ?? provider,
      dns_mode: "nexora",
      auto_renew: true,
      is_primary: !primaryExisting,
      registrant: o["registrant"] ?? null,
      registered_at: new Date().toISOString(),
    } as never)
    .select("*")
    .single();

  await supabaseAdmin
    .from("domain_orders")
    .update({
      status: op.state,
      provider_reference: op.reference ?? null,
      error_code: op.errorCode ?? null,
      domain_id: (domainRow as { id?: string } | null)?.id ?? null,
      updated_at: new Date().toISOString(),
    } as never)
    .eq("id", args.orderId);

  await supabaseAdmin.from("project_domain_events").insert({
    user_id: userId,
    domain_id: (domainRow as { id?: string } | null)?.id ?? null,
    project_id: projectId,
    domain,
    event: "registration_paid",
    status: op.state,
    detail: { payment_id: String(args.paymentId), method: args.method ?? null, project_id: projectId },
  } as never);

  // Configuração automática: DNS, SSL, domínio principal do projeto e URL pública.
  const newDomainId = (domainRow as { id?: string } | null)?.id ?? null;
  let autoConfig: { status?: string; sslStatus?: string; publicUrl?: string | null } | null = null;
  if (newDomainId) {
    try {
      const { autoConfigureDomain } = await import("./auto-provision.server");
      const r = await autoConfigureDomain({ domainId: newDomainId, userId, projectId });
      if (r) autoConfig = { status: r.status, sslStatus: r.sslStatus, publicUrl: r.publicUrl };
    } catch (e) {
      console.warn("[domain-settle] auto-config falhou", (e as Error).message);
    }
  }

  try {
    const { logSecurityAudit } = await import("../security/audit-log.server");
    await logSecurityAudit({
      actorId: userId,
      event: "domain.register",
      resource: "custom_domains",
      resourceId: (domainRow as { id?: string } | null)?.id ?? null,
      details: { domain, state: op.state, code: op.errorCode, paid: true, autoConfig },
    });
  } catch {
    /* auditoria nunca quebra a liquidação */
  }

  return {
    settled: true,
    domainId: newDomainId,
    state: op.state,
    errorCode: op.errorCode ?? null,
    ...(autoConfig
      ? { connectionStatus: autoConfig.status, sslStatus: autoConfig.sslStatus, publicUrl: autoConfig.publicUrl ?? null }
      : {}),
  };
}
