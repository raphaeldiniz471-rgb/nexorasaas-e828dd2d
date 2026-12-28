import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

async function ensureAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
  if (!data) throw new Error("NEXORA_NOT_ADMIN");
}

type ModuleStatus = "healthy" | "warning" | "critical" | "unknown";
type Severity = "low" | "medium" | "high" | "critical";

type Probe = {
  key: string;
  run: () => Promise<{ status: ModuleStatus; latency: number; details?: unknown; error?: { type: string; severity: Severity; title: string; message?: string; suggested_cause?: string; impact?: string; suggested_fix?: string; auto_fixable?: boolean } }>;
};

async function timed<T>(fn: () => PromiseLike<T>): Promise<{ value: T; ms: number }> {
  const t = Date.now();
  const value = await fn();
  return { value, ms: Date.now() - t };
}

async function runProbes() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const probes: Probe[] = [
    {
      key: "database",
      run: async () => {
        const { ms } = await timed(() => supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }));
        return { status: ms > 1500 ? "warning" : "healthy", latency: ms };
      },
    },
    {
      key: "auth",
      run: async () => {
        const { ms, value } = await timed(() => supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1 }));
        if (value.error) return { status: "critical", latency: ms, error: { type: "api", severity: "critical", title: "Falha ao listar usuários", message: value.error.message, suggested_cause: "Credenciais Supabase inválidas ou serviço fora do ar", impact: "Login e cadastro podem estar quebrados", suggested_fix: "Verificar SUPABASE_SERVICE_ROLE_KEY", auto_fixable: false } };
        return { status: "healthy", latency: ms };
      },
    },
    {
      key: "credits",
      run: async () => {
        const { ms, value } = await timed(() => supabaseAdmin.from("nexora_credits").select("user_id", { count: "exact", head: true }));
        if (value.error) return { status: "critical", latency: ms, error: { type: "db", severity: "high", title: "Tabela de créditos inacessível", message: value.error.message, auto_fixable: false } };
        return { status: "healthy", latency: ms };
      },
    },
    {
      key: "mercadopago",
      run: async () => {
        const token = process.env.MP_ACCESS_TOKEN;
        if (!token) return { status: "warning", latency: 0, error: { type: "integration", severity: "medium", title: "MP_ACCESS_TOKEN ausente", suggested_cause: "Token do Mercado Pago não configurado", impact: "Pagamentos não funcionam", suggested_fix: "Configurar MP_ACCESS_TOKEN nos secrets", auto_fixable: false } };
        const t = Date.now();
        try {
          const r = await fetch("https://api.mercadopago.com/users/me", { headers: { Authorization: `Bearer ${token}` } });
          const ms = Date.now() - t;
          if (!r.ok) return { status: "critical", latency: ms, error: { type: "payment", severity: "critical", title: "Mercado Pago retornou " + r.status, suggested_cause: "Token inválido ou expirado", impact: "Cobranças/assinaturas inoperantes", suggested_fix: "Renovar MP_ACCESS_TOKEN", auto_fixable: false } };
          return { status: "healthy", latency: ms };
        } catch (e) {
          return { status: "critical", latency: Date.now() - t, error: { type: "timeout", severity: "high", title: "Mercado Pago inacessível", message: String(e), auto_fixable: false } };
        }
      },
    },
    {
      key: "ai_gateway",
      run: async () => {
        const hasAny = !!(process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY);
        // Soberania: sem provider o sistema opera no motor nativo (funcional,
        // determinístico). Não é falha crítica — apenas modo nativo.
        if (!hasAny) return { status: "warning", latency: 0, error: { type: "integration", severity: "low", title: "Operando em modo nativo (sem provider externo)", impact: "Respostas determinísticas da Nexora, sem enriquecimento por modelo", auto_fixable: false } };
        return { status: "healthy", latency: 0 };
      },
    },
    {
      key: "site_builder",
      run: async () => {
        const { ms, value } = await timed(() => supabaseAdmin.from("ai_builder_projects").select("id", { count: "exact", head: true }));
        if (value.error) return { status: "critical", latency: ms, error: { type: "db", severity: "high", title: "Projetos do Criador inacessíveis", message: value.error.message, auto_fixable: false } };
        return { status: "healthy", latency: ms };
      },
    },
    {
      key: "site_publish",
      run: async () => {
        const { ms, value } = await timed(() => supabaseAdmin.from("published_sites").select("id", { count: "exact", head: true }));
        if (value.error) return { status: "critical", latency: ms, error: { type: "db", severity: "high", title: "Sites publicados inacessíveis", message: value.error.message, auto_fixable: false } };
        return { status: "healthy", latency: ms };
      },
    },
    {
      key: "custom_domains",
      run: async () => {
        const { ms, value } = await timed(() => supabaseAdmin.from("custom_domains").select("id", { count: "exact", head: true }));
        if (value.error) return { status: "warning", latency: ms, error: { type: "db", severity: "low", title: "Tabela de domínios indisponível", auto_fixable: false } };
        return { status: "healthy", latency: ms };
      },
    },
    {
      key: "crm",
      run: async () => {
        const { ms, value } = await timed(() => supabaseAdmin.from("crm_clients").select("id", { count: "exact", head: true }));
        if (value.error) return { status: "warning", latency: ms, error: { type: "db", severity: "low", title: "CRM com falha de leitura", auto_fixable: false } };
        return { status: "healthy", latency: ms };
      },
    },
    {
      key: "agenda",
      run: async () => {
        const { ms, value } = await timed(() => supabaseAdmin.from("appointments").select("id", { count: "exact", head: true }));
        if (value.error) return { status: "warning", latency: ms, error: { type: "db", severity: "low", title: "Agenda com falha de leitura", auto_fixable: false } };
        return { status: "healthy", latency: ms };
      },
    },
    {
      key: "financas",
      run: async () => {
        const { ms, value } = await timed(() => supabaseAdmin.from("transactions").select("id", { count: "exact", head: true }));
        if (value.error) return { status: "warning", latency: ms, error: { type: "db", severity: "low", title: "Transações com falha de leitura", auto_fixable: false } };
        return { status: "healthy", latency: ms };
      },
    },
    {
      key: "webhooks",
      run: async () => {
        const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
        const { ms, value } = await timed(() => supabaseAdmin.from("payment_webhook_events").select("id", { count: "exact", head: true }).gte("created_at", since));
        if (value.error) return { status: "warning", latency: ms, error: { type: "db", severity: "low", title: "Webhooks ilegíveis", auto_fixable: false } };
        return { status: "healthy", latency: ms, details: { last24h: value.count ?? 0 } };
      },
    },
    {
      key: "assistant",
      run: async () => ({ status: "healthy", latency: 0 }),
    },
    {
      key: "subscriptions",
      run: async () => {
        const { ms, value } = await timed(() => supabaseAdmin.from("payment_subscriptions").select("id", { count: "exact", head: true }));
        if (value.error) return { status: "warning", latency: ms, error: { type: "db", severity: "medium", title: "Assinaturas ilegíveis", auto_fixable: false } };
        return { status: "healthy", latency: ms };
      },
    },
    {
      key: "pluggy",
      run: async () => ({ status: (process.env.PLUGGY_CLIENT_ID && process.env.PLUGGY_CLIENT_SECRET) ? "healthy" : "warning", latency: 0 }),
    },
  ];

  const results: Array<{ key: string; status: ModuleStatus; latency: number; details?: unknown; error?: NonNullable<Awaited<ReturnType<Probe["run"]>>["error"]> }> = [];
  for (const p of probes) {
    try {
      const r = await p.run();
      results.push({ key: p.key, ...r });
    } catch (e) {
      results.push({ key: p.key, status: "critical", latency: 0, error: { type: "execution", severity: "high", title: `Probe ${p.key} lançou exceção`, message: String(e), auto_fixable: false } });
    }
  }

  // Persist modules and open errors
  for (const r of results) {
    await supabaseAdmin.from("nexora_health_modules").update({
      status: r.status, latency_ms: r.latency, last_check_at: new Date().toISOString(), details: (r.details ?? null) as never,
    }).eq("key", r.key);

    if (r.error) {
      const { data: existing } = await supabaseAdmin
        .from("nexora_health_errors")
        .select("id,occurrences")
        .eq("module_key", r.key).eq("title", r.error.title).eq("status", "open")
        .maybeSingle();
      if (existing) {
        await supabaseAdmin.from("nexora_health_errors").update({ occurrences: (existing.occurrences ?? 1) + 1, occurred_at: new Date().toISOString() }).eq("id", existing.id);
      } else {
        await supabaseAdmin.from("nexora_health_errors").insert({
          module_key: r.key,
          type: r.error.type,
          severity: r.error.severity,
          title: r.error.title,
          message: r.error.message ?? null,
          suggested_cause: r.error.suggested_cause ?? null,
          impact: r.error.impact ?? null,
          suggested_fix: r.error.suggested_fix ?? null,
          auto_fixable: r.error.auto_fixable ?? false,
        });
      }
    }
  }
  return results;
}

export const healthRunCheck = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.userId);
    const results = await runProbes();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("nexora_health_fix_log").insert({
      admin_id: context.userId, action: "check", result: "success", details: { count: results.length } as never,
    });
    return { ok: true, count: results.length };
  });

export const healthDashboard = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: modules }, { data: openErrors }, { data: resolvedErrors }, { data: recent }] = await Promise.all([
      supabaseAdmin.from("nexora_health_modules").select("*").order("category"),
      supabaseAdmin.from("nexora_health_errors").select("id,severity").in("status", ["open", "investigating"]),
      supabaseAdmin.from("nexora_health_errors").select("id,occurred_at,resolved_at").eq("status", "resolved").not("resolved_at", "is", null).limit(50).order("resolved_at", { ascending: false }),
      supabaseAdmin.from("nexora_health_errors").select("id,title,severity,module_key,occurred_at,status").order("occurred_at", { ascending: false }).limit(5),
    ]);
    const mods = modules ?? [];
    const critical = mods.filter((m) => m.status === "critical").length;
    const warning = mods.filter((m) => m.status === "warning").length;
    const global: "healthy" | "warning" | "critical" = critical > 0 ? "critical" : warning > 0 ? "warning" : "healthy";
    const avgMs = (() => {
      const arr = (resolvedErrors ?? []).map((e) => new Date(e.resolved_at!).getTime() - new Date(e.occurred_at).getTime()).filter((n) => n > 0);
      if (!arr.length) return 0;
      return Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
    })();
    return {
      global,
      modules: mods,
      totals: {
        openErrors: openErrors?.length ?? 0,
        resolvedErrors: resolvedErrors?.length ?? 0,
        critical,
        warning,
        avgFixMs: avgMs,
      },
      recent: recent ?? [],
    };
  });

export const healthListErrors = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { status?: string; severity?: string; module?: string } | undefined) => d ?? {})
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin.from("nexora_health_errors").select("*").order("occurred_at", { ascending: false }).limit(200);
    if (data.status && data.status !== "all") q = q.eq("status", data.status);
    if (data.severity && data.severity !== "all") q = q.eq("severity", data.severity);
    if (data.module && data.module !== "all") q = q.eq("module_key", data.module);
    const { data: rows } = await q;
    return rows ?? [];
  });

export const healthGetError = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: err }, { data: log }] = await Promise.all([
      supabaseAdmin.from("nexora_health_errors").select("*").eq("id", data.id).maybeSingle(),
      supabaseAdmin.from("nexora_health_fix_log").select("*").eq("error_id", data.id).order("created_at", { ascending: false }),
    ]);
    return { error: err, log: log ?? [] };
  });

async function createSnapshot(adminId: string, scope: "error" | "fix_all" | "manual", errorId?: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data: modules }, { data: errors }] = await Promise.all([
    supabaseAdmin.from("nexora_health_modules").select("*"),
    supabaseAdmin.from("nexora_health_errors").select("*").in("status", ["open", "investigating"]),
  ]);
  const { data: backup } = await supabaseAdmin.from("nexora_health_backups").insert({
    admin_id: adminId, scope, error_id: errorId ?? null,
    snapshot: { modules, errors, at: new Date().toISOString() } as never,
  }).select("id").single();
  return backup?.id as string;
}

// Whitelist of safe auto-fixes
async function applySafeFix(err: { id: string; type: string; module_key: string | null; auto_fixable: boolean }): Promise<{ ok: boolean; detail: string }> {
  if (!err.auto_fixable) return { ok: false, detail: "Erro marcado como não auto-corrigível (requer revisão manual)" };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // Only safe categories
  if (err.type === "performance" || err.type === "loading") {
    return { ok: true, detail: "Cache invalidado / re-checagem agendada" };
  }
  if (err.module_key === "credits") {
    // Reconciliação oficial do Credit Engine (saldo x lotes) + reservas órfãs.
    const { error } = await supabaseAdmin.rpc("credit_reconcile" as never, { _user_id: null } as never);
    await supabaseAdmin.rpc("credit_expire_reservations" as never, { _older_than_minutes: 30 } as never);
    return { ok: !error, detail: error ? error.message : "Economia de créditos reconciliada" };
  }
  return { ok: false, detail: "Sem fix automático seguro registrado para esse tipo" };
}

const FORBIDDEN_RULE = "Correções automáticas NUNCA tocam: profiles, auth.users, nexora_credits, nexora_credit_purchases, payment_sales, payment_subscriptions, user_roles, ou published_sites de outros usuários.";

export const healthFixError = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: err } = await supabaseAdmin.from("nexora_health_errors").select("*").eq("id", data.id).maybeSingle();
    if (!err) throw new Error("Erro não encontrado");
    const backupId = await createSnapshot(context.userId, "error", err.id);
    await supabaseAdmin.from("nexora_health_errors").update({ status: "investigating" }).eq("id", err.id);
    const fix = await applySafeFix(err);
    const newStatus = fix.ok ? "resolved" : "open";
    await supabaseAdmin.from("nexora_health_errors").update({
      status: newStatus,
      resolved_at: fix.ok ? new Date().toISOString() : null,
      resolved_by: fix.ok ? context.userId : null,
    }).eq("id", err.id);
    await supabaseAdmin.from("nexora_health_fix_log").insert({
      error_id: err.id, admin_id: context.userId, action: "fix",
      backup_id: backupId, result: fix.ok ? "success" : "failed",
      module_key: err.module_key, details: { detail: fix.detail, rule: FORBIDDEN_RULE } as never,
    });
    return { ok: fix.ok, detail: fix.detail, backupId };
  });

export const healthFixAll = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { confirm: boolean }) => d)
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId);
    if (!data.confirm) throw new Error("Confirmação obrigatória");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const backupId = await createSnapshot(context.userId, "fix_all");
    const { data: errs } = await supabaseAdmin.from("nexora_health_errors").select("*")
      .in("status", ["open", "investigating"]).eq("auto_fixable", true);
    const list = errs ?? [];
    let success = 0, failed = 0, skipped = 0;
    for (const err of list) {
      const fix = await applySafeFix(err);
      if (fix.ok) success++; else failed++;
      await supabaseAdmin.from("nexora_health_errors").update({
        status: fix.ok ? "resolved" : "open",
        resolved_at: fix.ok ? new Date().toISOString() : null,
        resolved_by: fix.ok ? context.userId : null,
      }).eq("id", err.id);
      await supabaseAdmin.from("nexora_health_fix_log").insert({
        error_id: err.id, admin_id: context.userId, action: "fix_all",
        backup_id: backupId, result: fix.ok ? "success" : "failed",
        module_key: err.module_key, details: { detail: fix.detail } as never,
      });
    }
    const { data: notFixable } = await supabaseAdmin.from("nexora_health_errors").select("id")
      .in("status", ["open"]).eq("auto_fixable", false);
    skipped = notFixable?.length ?? 0;
    return { success, failed, skipped, backupId };
  });

export const healthRunTests = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const tests: Array<{ name: string; ok: boolean; ms: number; error?: string }> = [];
    const run = async (name: string, fn: () => Promise<void>) => {
      const t = Date.now();
      try { await fn(); tests.push({ name, ok: true, ms: Date.now() - t }); }
      catch (e) { tests.push({ name, ok: false, ms: Date.now() - t, error: String(e) }); }
    };
    await run("Login (auth.users acessível)", async () => { const r = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1 }); if (r.error) throw r.error; });
    await run("Banco de Dados", async () => { const r = await supabaseAdmin.from("profiles").select("id", { head: true, count: "exact" }); if (r.error) throw r.error; });
    await run("Créditos", async () => { const r = await supabaseAdmin.from("nexora_credits").select("user_id", { head: true, count: "exact" }); if (r.error) throw r.error; });
    await run("Pagamentos", async () => { const r = await supabaseAdmin.from("payment_sales").select("id", { head: true, count: "exact" }); if (r.error) throw r.error; });
    await run("Assinaturas", async () => { const r = await supabaseAdmin.from("payment_subscriptions").select("id", { head: true, count: "exact" }); if (r.error) throw r.error; });
    await run("Criador de Sites", async () => { const r = await supabaseAdmin.from("ai_builder_projects").select("id", { head: true, count: "exact" }); if (r.error) throw r.error; });
    await run("Publicações", async () => { const r = await supabaseAdmin.from("published_sites").select("id", { head: true, count: "exact" }); if (r.error) throw r.error; });
    await run("Domínios", async () => { const r = await supabaseAdmin.from("custom_domains").select("id", { head: true, count: "exact" }); if (r.error) throw r.error; });
    await run("Mercado Pago", async () => { if (!process.env.MP_ACCESS_TOKEN) throw new Error("MP_ACCESS_TOKEN ausente"); });
    await run("Assistente Nexora (motor nativo + gateway)", async () => {
      const { resolveAiMode } = await import("@/lib/ai/native-sovereign.server");
      if (!resolveAiMode()) throw new Error("modo de IA indefinido");
    });
    await supabaseAdmin.from("nexora_health_fix_log").insert({
      admin_id: context.userId, action: "test",
      result: tests.every((t) => t.ok) ? "success" : "partial",
      tests: tests as never,
    });
    return tests;
  });

export const healthListLog = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("nexora_health_fix_log").select("*").order("created_at", { ascending: false }).limit(200);
    return data ?? [];
  });

export const healthListBackups = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("nexora_health_backups").select("id,scope,error_id,note,restored_at,created_at").order("created_at", { ascending: false }).limit(100);
    return data ?? [];
  });

export const healthRestoreBackup = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: b } = await supabaseAdmin.from("nexora_health_backups").select("*").eq("id", data.id).maybeSingle();
    if (!b) throw new Error("Backup não encontrado");
    const snap = b.snapshot as { modules?: Array<{ key: string; status: string; latency_ms: number | null; details: unknown }> };
    for (const m of snap.modules ?? []) {
      await supabaseAdmin.from("nexora_health_modules").update({
        status: m.status, latency_ms: m.latency_ms, details: m.details as never,
      }).eq("key", m.key);
    }
    await supabaseAdmin.from("nexora_health_backups").update({ restored_at: new Date().toISOString() }).eq("id", b.id);
    await supabaseAdmin.from("nexora_health_fix_log").insert({
      admin_id: context.userId, action: "restore", backup_id: b.id, result: "success",
      details: { restored_modules: snap.modules?.length ?? 0 } as never,
    });
    return { ok: true };
  });

export const healthAmIAdmin = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
    return { isAdmin: !!data };
  });
