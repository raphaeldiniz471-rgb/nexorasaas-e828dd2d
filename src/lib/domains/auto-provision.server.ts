/**
 * NEXORA — CONFIGURAÇÃO AUTOMÁTICA DE DOMÍNIO (server-only).
 *
 * Depois que a entrega do domínio é confirmada (pagamento aprovado OU resgate
 * do domínio incluído no plano Pro/Pro+), o sistema configura sozinho:
 *   1. DNS (A @, A www, TXT de verificação) quando a Nexora gerencia o DNS;
 *   2. verificação real de propagação e emissão de certificado (SSL);
 *   3. vínculo do domínio ao projeto escolhido como domínio PRINCIPAL;
 *   4. atualização da URL pública do site publicado para o novo domínio.
 *
 * Nada é marcado como ativo sem checagem real — quando a propagação ainda não
 * concluiu, o domínio fica em `verifying` e o ciclo de reconciliação
 * (`/api/public/hooks/domain-auto-configure`) termina o trabalho sozinho.
 */
import { NEXORA_A_RECORD } from "../project-brains/domain-brain.server";
import { invalidatePublicHost } from "../public-site-resolver.server";

export type DnsRecord = { type: "A" | "TXT" | "CNAME"; name: string; value: string };

export type AutoConfigureResult = {
  domain: string;
  domainId: string;
  status: "active" | "verifying" | "failed";
  sslStatus: "issued" | "pending" | "failed";
  dnsApplied: boolean;
  dnsReason?: string;
  records: DnsRecord[];
  checks: Array<{ area: "dns" | "ownership" | "ssl" | "http"; ok: boolean; detail: string }>;
  projectId: string | null;
  publicUrl: string | null;
  isPrimary: boolean;
};

async function desiredRecords(_domain: string, token: string): Promise<DnsRecord[]> {
  const { edgeRecords } = await import("./registrar-payload");
  const { edgeCnameTarget, edgeApexIps } = await import("./edge-cloudflare.server");
  return edgeRecords({ token, cnameTarget: edgeCnameTarget(), apexIps: edgeApexIps(), fallbackIp: NEXORA_A_RECORD });
}

async function resolveDns(name: string, type: "A" | "TXT" | "CNAME"): Promise<string[]> {
  try {
    const res = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`, {
      headers: { accept: "application/dns-json" },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { Answer?: Array<{ data: string }> };
    return (json.Answer ?? []).map((a) => a.data.replace(/^"|"$/g, ""));
  } catch {
    return [];
  }
}

/**
 * Executa a configuração completa de um domínio já entregue.
 * Idempotente: pode ser chamada quantas vezes for necessário.
 */
export async function autoConfigureDomain(args: {
  domainId: string;
  /** Quando informado, garante que o domínio pertence a este usuário. */
  userId?: string;
  /** Projeto de destino (usado quando o domínio ainda não está vinculado). */
  projectId?: string | null;
}): Promise<AutoConfigureResult | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  let q = supabaseAdmin.from("custom_domains").select("*").eq("id", args.domainId);
  if (args.userId) q = q.eq("user_id", args.userId);
  const { data: row } = await q.maybeSingle();
  if (!row) return null;

  const rec = row as Record<string, any>;
  const domain = String(rec["domain"]);
  const userId = String(rec["user_id"]);
  const token = String(rec["verification_token"] ?? "");
  const projectId: string | null = (args.projectId ?? rec["project_id"] ?? null) as string | null;
  const records = await desiredRecords(domain, token);
  const checks: AutoConfigureResult["checks"] = [];

  // Subdomínio Nexora: DNS e SSL já são gerenciados (wildcard).
  const managed = String(rec["kind"] ?? "custom") === "nexora_subdomain";

  let dnsApplied = managed;
  let dnsReason: string | undefined;

  if (!managed && String(rec["dns_mode"] ?? "nexora") === "nexora") {
    const { providerConfigureDns } = await import("./provider-adapter.server");
    const applied = await providerConfigureDns({
      domain,
      provider: String(rec["provider"] ?? "generic") === "br" ? "br" : "generic",
      records,
    });
    dnsApplied = applied.applied;
    if (!applied.applied) dnsReason = applied.reason;
  }

  let status: AutoConfigureResult["status"] = "verifying";
  let sslStatus: AutoConfigureResult["sslStatus"] = "pending";

  if (managed) {
    checks.push({ area: "ownership", ok: true, detail: "subdomínio gerenciado pela Nexora" });
    checks.push({ area: "dns", ok: true, detail: "DNS wildcard Nexora" });
    checks.push({ area: "ssl", ok: true, detail: "certificado wildcard Nexora" });
    status = "active";
    sslStatus = "issued";
  } else {
    const edge = await import("./edge-cloudflare.server");
    const target = edge.edgeCnameTarget();
    const apexIps = edge.edgeApexIps();
    const [a, cname, wwwCname, txt] = await Promise.all([
      resolveDns(domain, "A"),
      resolveDns(domain, "CNAME"),
      resolveDns(`www.${domain}`, "CNAME"),
      resolveDns(`_nexora.${domain}`, "TXT"),
    ]);
    const okIps = apexIps.length ? apexIps : [NEXORA_A_RECORD];
    const pointed =
      a.some((ip) => okIps.includes(ip)) ||
      [...cname, ...wwwCname].some((c) => (target && c.includes(target)) || c.includes("mynexora.org"));
    const anyRecord = a.length > 0 || cname.length > 0;
    const ownership = !!token && txt.some((v) => v.includes(token));

    checks.push({
      area: "dns",
      ok: pointed,
      detail: pointed
        ? `apontando para a Nexora (${[...a, ...cname, ...wwwCname].join(", ")})`
        : anyRecord
          ? `aponta para ${[...a, ...cname].join(", ")} — esperado ${okIps.join(", ")}`
          : "DNS ainda propagando",
    });
    checks.push({ area: "ownership", ok: ownership, detail: ownership ? "verificação confirmada" : "TXT de verificação ainda não visível" });

    // SSL e roteamento: confirmados pela borda (estado real do certificado).
    let sslOk = false;
    let edgeFailed = false;
    if (edge.edgeConfigured()) {
      try {
        const hosts = [domain, `www.${domain}`];
        const states = await Promise.all(hosts.map((h) => edge.ensureEdgeHostname(h)));
        sslOk = states[0]!.ssl === "issued";
        edgeFailed = states[0]!.status === "failed";
        checks.push({ area: "ssl", ok: sslOk, detail: sslOk ? "certificado ativo (HTTPS)" : `certificado ${states[0]!.raw.ssl ?? "sendo emitido"}` });
      } catch (e) {
        checks.push({ area: "ssl", ok: false, detail: "borda indisponível, nova tentativa automática" });
        console.warn("[domain-edge]", (e as Error).message);
      }
    } else if (pointed) {
      try {
        const res = await fetch(`https://${domain}/`, { method: "HEAD", signal: AbortSignal.timeout(5000) });
        sslOk = res.status < 500;
      } catch {
        sslOk = false;
      }
      checks.push({ area: "ssl", ok: sslOk, detail: sslOk ? "certificado ativo (HTTPS)" : "certificado sendo emitido" });
    }

    if (pointed && sslOk) {
      status = "active";
      sslStatus = "issued";
    } else if (edgeFailed) {
      status = "failed";
      sslStatus = "failed";
    }
  }

  const now = new Date().toISOString();
  const patch: Record<string, any> = {
    status,
    ssl_status: sslStatus,
    dns_mode: "nexora",
    last_checked_at: now,
    health: { state: status === "active" ? "CONNECTED" : "PENDING_DNS", checks, dnsApplied, at: now },
    updated_at: now,
  };
  if (status === "active" && !rec["verified_at"]) patch["verified_at"] = now;
  if (projectId && rec["project_id"] !== projectId) patch["project_id"] = projectId;

  // O domínio escolhido passa a ser o PRINCIPAL do projeto automaticamente.
  let isPrimary = !!rec["is_primary"];
  if (projectId) {
    await supabaseAdmin
      .from("custom_domains")
      .update({ is_primary: false, updated_at: now } as never)
      .eq("user_id", userId)
      .eq("project_id", projectId)
      .neq("id", args.domainId);
    patch["is_primary"] = true;
    isPrimary = true;
  }

  await supabaseAdmin.from("custom_domains").update(patch as never).eq("id", args.domainId);

  // URL pública do site publicado passa a ser o novo domínio.
  let publicUrl: string | null = null;
  if (projectId) {
    const { data: site } = await supabaseAdmin
      .from("published_sites")
      .select("id,slug,primary_domain")
      .eq("project_id", projectId)
      .maybeSingle();
    if (site) {
      const s = site as Record<string, any>;
      if (status === "active" && s["primary_domain"] !== domain) {
        await supabaseAdmin
          .from("published_sites")
          .update({ primary_domain: domain, updated_at: now } as never)
          .eq("id", s["id"]);
      }
      publicUrl = status === "active" ? `https://${domain}` : `https://mynexora.org/s/${s["slug"]}`;
    }
  }

  invalidatePublicHost(domain);
  invalidatePublicHost(`www.${domain}`);

  await supabaseAdmin.from("project_domain_events").insert({
    user_id: userId,
    domain_id: args.domainId,
    project_id: projectId,
    domain,
    event: "auto_configure",
    status,
    detail: { dnsApplied, dnsReason: dnsReason ?? null, checks, ssl: sslStatus, publicUrl },
  } as never);

  return {
    domain,
    domainId: args.domainId,
    status,
    sslStatus,
    dnsApplied,
    ...(dnsReason ? { dnsReason } : {}),
    records,
    checks,
    projectId,
    publicUrl,
    isPrimary,
  };
}

/**
 * Reconciliação: termina automaticamente a configuração dos domínios que ainda
 * não ficaram ativos (propagação de DNS/SSL leva tempo).
 */
export async function reconcilePendingDomains(limit = 5): Promise<AutoConfigureResult[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await retryPaidRegistrations(supabaseAdmin);
  const { data } = await supabaseAdmin
    .from("custom_domains")
    .select("id,project_id")
    .in("status", ["pending", "verifying", "failed"])
    .order("last_checked_at", { ascending: true, nullsFirst: true })
    .limit(Math.max(1, Math.min(5, Math.floor(limit) || 5)));

  const out: AutoConfigureResult[] = [];
  for (const d of (data ?? []) as Array<{ id: string; project_id: string | null }>) {
    try {
      const r = await autoConfigureDomain({ domainId: d.id });
      if (r) out.push(r);
    } catch (e) {
      console.warn("[domain-auto-configure] falhou", d.id, (e as Error).message);
    }
  }
  return out;
}

/**
 * Pedidos PAGOS cujo registro ficou em fila (registrador fora do ar ou sem
 * credencial no momento do pagamento) são registrados agora — idempotente.
 */
async function retryPaidRegistrations(db: any) {
  const { registrarConfigured, providerRegister, providerDomainState } = await import("./provider-adapter.server");
  if (!registrarConfigured()) return;
  const { data } = await db
    .from("domain_orders")
    .select("id,domain,provider,years,idempotency_key,registrant,status,domain_id")
    .eq("payment_status", "paid")
    .in("status", ["PENDING_REGISTRATION", "REGISTERING"])
    .order("updated_at", { ascending: true })
    .limit(5);
  for (const o of (data ?? []) as any[]) {
    try {
      const op =
        o.status === "REGISTERING"
          ? await providerDomainState(o.domain).then((s) => (s ? { state: s.state, reference: s.id, errorCode: null } : null))
          : await providerRegister({
              domain: o.domain,
              provider: o.provider === "br" ? "br" : "generic",
              years: Number(o.years ?? 1),
              idempotencyKey: String(o.idempotency_key ?? o.id),
              registrant: o.registrant ?? null,
            });
      if (!op) continue;
      const now = new Date().toISOString();
      await db
        .from("domain_orders")
        .update({ status: op.state, provider_reference: op.reference ?? null, error_code: op.errorCode ?? null, updated_at: now })
        .eq("id", o.id);
      if (op.state === "ACTIVE" && o.domain_id) {
        await db.from("custom_domains").update({ registered_at: now, updated_at: now }).eq("id", o.domain_id);
      }
    } catch (e) {
      console.warn("[domain-register-retry]", o.id, (e as Error).message);
    }
  }
}
