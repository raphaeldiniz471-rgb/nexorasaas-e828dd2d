import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

async function ensureOwner(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "owner")
    .maybeSingle();
  if (!data) throw new Error("OWNER_ONLY");
}

const dayMs = 86400000;

export const ownerPanelOverview = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const startYesterday = new Date(now.getTime() - dayMs).toISOString();
    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const startYear = new Date(now.getFullYear(), 0, 1).toISOString();
    const onlineCutoff = new Date(now.getTime() - 5 * 60 * 1000).toISOString();

    const [
      usersList,
      profilesToday,
      profilesYesterday,
      onlineProfiles,
      projectsToday,
      projectsYesterday,
      builderPagesToday,
      generatedSitesToday,
      publishedToday,
      salesToday,
      salesYesterday,
      salesMonth,
      salesYear,
      creditsToday,
      creditsYesterday,
      purchasesMonth,
      subsActive,
    ] = await Promise.all([
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", startToday),
      supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", startYesterday).lt("created_at", startToday),
      supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }).gte("last_seen_at", onlineCutoff),
      supabaseAdmin.from("ai_builder_projects").select("id,category", { count: "exact" }).gte("created_at", startToday),
      supabaseAdmin.from("ai_builder_projects").select("id", { count: "exact", head: true }).gte("created_at", startYesterday).lt("created_at", startToday),
      supabaseAdmin.from("builder_pages").select("id", { count: "exact", head: true }).gte("created_at", startToday),
      supabaseAdmin.from("generated_sites").select("id", { count: "exact", head: true }).gte("created_at", startToday),
      supabaseAdmin.from("published_sites").select("id", { count: "exact", head: true }).gte("created_at", startToday),
      supabaseAdmin.from("payment_sales").select("amount").eq("status", "paid").gte("occurred_at", startToday),
      supabaseAdmin.from("payment_sales").select("amount").eq("status", "paid").gte("occurred_at", startYesterday).lt("occurred_at", startToday),
      supabaseAdmin.from("payment_sales").select("amount").eq("status", "paid").gte("occurred_at", startMonth),
      supabaseAdmin.from("payment_sales").select("amount").eq("status", "paid").gte("occurred_at", startYear),
      supabaseAdmin.from("nexora_credit_ledger").select("delta").lt("delta", 0).gte("created_at", startToday),
      supabaseAdmin.from("nexora_credit_ledger").select("delta").lt("delta", 0).gte("created_at", startYesterday).lt("created_at", startToday),
      supabaseAdmin.from("nexora_credit_purchases").select("amount").eq("status", "paid").gte("paid_at", startMonth),
      supabaseAdmin.from("payment_subscriptions").select("id", { count: "exact", head: true }).eq("status", "active"),
    ]);

    const authUsers = usersList.data?.users ?? [];
    const totalUsers = authUsers.length;
    const newUsersToday = profilesToday.count ?? 0;
    const newUsersYesterday = profilesYesterday.count ?? 0;
    const usersOnline = onlineProfiles.count ?? 0;

    const projectsList = projectsToday.data ?? [];
    const projectsTodayTotal = projectsList.length;
    const catCount = (c: string) => projectsList.filter((p: any) => p.category === c).length;

    const sumAmt = (rows: any[] | null | undefined) =>
      (rows ?? []).reduce((s, r) => s + Number(r.amount ?? 0), 0);
    const revToday = sumAmt(salesToday.data) + sumAmt(purchasesMonth.data ?? []).valueOf() * 0;
    const revYesterday = sumAmt(salesYesterday.data);
    const revMonth = sumAmt(salesMonth.data) + sumAmt(purchasesMonth.data);
    const revYear = sumAmt(salesYear.data);

    const creditsUsedToday = Math.abs((creditsToday.data ?? []).reduce((s, r) => s + Number(r.delta ?? 0), 0));
    const creditsUsedYesterday = Math.abs((creditsYesterday.data ?? []).reduce((s, r) => s + Number(r.delta ?? 0), 0));

    const pct = (a: number, b: number) => (b > 0 ? Math.round(((a - b) / b) * 100) : a > 0 ? 100 : 0);

    return {
      usersOnline,
      totalUsers,
      newUsersToday,
      newUsersYesterday,
      newUsersDelta: pct(newUsersToday, newUsersYesterday),
      projectsToday: projectsTodayTotal,
      projectsYesterday: projectsYesterday.count ?? 0,
      projectsDelta: pct(projectsTodayTotal, projectsYesterday.count ?? 0),
      sitesToday: (generatedSitesToday.count ?? 0) + (publishedToday.count ?? 0),
      landingsToday: catCount("landing"),
      saasToday: catCount("saas"),
      storesToday: catCount("ecommerce"),
      appsToday: catCount("dashboard") + catCount("marketplace") + catCount("internal"),
      builderPagesToday: builderPagesToday.count ?? 0,
      revenueToday: revToday,
      revenueYesterday: revYesterday,
      revenueDelta: pct(revToday, revYesterday),
      revenueMonth: revMonth,
      revenueYear: revYear,
      creditsUsedToday,
      creditsUsedYesterday,
      creditsDelta: pct(creditsUsedToday, creditsUsedYesterday),
      subsActive: subsActive.count ?? 0,
      conversionRate: totalUsers > 0 ? Math.round((((subsActive.count ?? 0) / totalUsers) * 100) * 10) / 10 : 0,
    };
  });

export const ownerPanelOnlineUsers = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const cutoff = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const { data: profs } = await supabaseAdmin
      .from("profiles")
      .select("id,full_name,avatar_url,plan,last_seen_at")
      .gte("last_seen_at", cutoff)
      .order("last_seen_at", { ascending: false })
      .limit(20);
    const ids = (profs ?? []).map((p) => p.id);
    let emails = new Map<string, string>();
    if (ids.length) {
      const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      emails = new Map((list?.users ?? []).map((u) => [u.id, u.email ?? ""]));
    }
    return (profs ?? []).map((p) => ({
      id: p.id,
      full_name: p.full_name,
      avatar_url: p.avatar_url,
      email: emails.get(p.id) ?? null,
      plan: p.plan ?? "free",
      last_seen_at: p.last_seen_at,
    }));
  });

export const ownerPanelProjects = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id,name,category,user_id,created_at,updated_at")
      .order("created_at", { ascending: false })
      .limit(50);
    return data ?? [];
  });

export const ownerPanelRevenueSeries = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { days?: number } | undefined) => ({ days: Math.min(90, Math.max(7, d?.days ?? 30)) }))
  .handler(async ({ data, context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - data.days * dayMs).toISOString();
    const [{ data: sales }, { data: purchases }] = await Promise.all([
      supabaseAdmin.from("payment_sales").select("amount,occurred_at").eq("status", "paid").gte("occurred_at", since),
      supabaseAdmin.from("nexora_credit_purchases").select("amount,paid_at").eq("status", "paid").gte("paid_at", since),
    ]);
    const byDay = new Map<string, number>();
    for (let i = data.days - 1; i >= 0; i--) {
      byDay.set(new Date(Date.now() - i * dayMs).toISOString().slice(0, 10), 0);
    }
    for (const s of sales ?? []) {
      const k = (s.occurred_at ?? "").slice(0, 10);
      if (byDay.has(k)) byDay.set(k, byDay.get(k)! + Number(s.amount ?? 0));
    }
    for (const p of purchases ?? []) {
      const k = (p.paid_at ?? "").slice(0, 10);
      if (byDay.has(k)) byDay.set(k, byDay.get(k)! + Number(p.amount ?? 0));
    }
    return Array.from(byDay.entries()).map(([date, revenue]) => ({ date, revenue }));
  });

export const ownerPanelCredits = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = Date.now();
    const startDay = new Date(now - dayMs).toISOString();
    const startWeek = new Date(now - 7 * dayMs).toISOString();
    const startMonth = new Date(now - 30 * dayMs).toISOString();

    const [{ data: sold }, { data: dayL }, { data: weekL }, { data: monthL }, { data: balances }, { data: topUsers }] = await Promise.all([
      supabaseAdmin.from("nexora_credit_purchases").select("credits").eq("status", "paid"),
      supabaseAdmin.from("nexora_credit_ledger").select("delta").lt("delta", 0).gte("created_at", startDay),
      supabaseAdmin.from("nexora_credit_ledger").select("delta").lt("delta", 0).gte("created_at", startWeek),
      supabaseAdmin.from("nexora_credit_ledger").select("delta").lt("delta", 0).gte("created_at", startMonth),
      supabaseAdmin.from("nexora_credits").select("daily_balance,bonus_balance"),
      supabaseAdmin.from("nexora_credit_ledger").select("user_id,delta").lt("delta", 0).gte("created_at", startMonth),
    ]);
    const sumAbs = (rows: any[] | null) => Math.abs((rows ?? []).reduce((s, r) => s + Number(r.delta ?? 0), 0));
    const creditsSold = (sold ?? []).reduce((s, r) => s + Number(r.credits ?? 0), 0);
    const remaining = (balances ?? []).reduce((s, r) => s + Number(r.daily_balance ?? 0) + Number(r.bonus_balance ?? 0), 0);
    const usedDay = sumAbs(dayL);
    const usedWeek = sumAbs(weekL);
    const usedMonth = sumAbs(monthL);

    const rankMap = new Map<string, number>();
    for (const r of topUsers ?? []) {
      rankMap.set(r.user_id, (rankMap.get(r.user_id) ?? 0) + Math.abs(Number(r.delta ?? 0)));
    }
    const ranking = Array.from(rankMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([user_id, used]) => ({ user_id, used }));
    return { creditsSold, remaining, usedDay, usedWeek, usedMonth, ranking };
  });

export const ownerPanelFinance = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = Date.now();
    const s1 = new Date(now - dayMs).toISOString();
    const s7 = new Date(now - 7 * dayMs).toISOString();
    const s30 = new Date(now - 30 * dayMs).toISOString();
    const s365 = new Date(now - 365 * dayMs).toISOString();
    const [d, w, m, y, subs, cancels, refunds] = await Promise.all([
      supabaseAdmin.from("payment_sales").select("amount").eq("status", "paid").gte("occurred_at", s1),
      supabaseAdmin.from("payment_sales").select("amount").eq("status", "paid").gte("occurred_at", s7),
      supabaseAdmin.from("payment_sales").select("amount").eq("status", "paid").gte("occurred_at", s30),
      supabaseAdmin.from("payment_sales").select("amount").eq("status", "paid").gte("occurred_at", s365),
      supabaseAdmin.from("payment_subscriptions").select("id,amount", { count: "exact" }).eq("status", "active"),
      supabaseAdmin.from("payment_subscriptions").select("id", { count: "exact", head: true }).eq("status", "cancelled"),
      supabaseAdmin.from("payment_sales").select("amount").eq("status", "refunded"),
    ]);
    const sum = (r: any) => (r.data ?? []).reduce((s: number, x: any) => s + Number(x.amount ?? 0), 0);
    const mrr = (subs.data ?? []).reduce((s, x: any) => s + Number(x.amount ?? 0), 0);
    const revMonth = sum(m);
    const salesCount = (m.data ?? []).length;
    return {
      revDay: sum(d),
      revWeek: sum(w),
      revMonth,
      revYear: sum(y),
      mrr,
      subsActive: subs.count ?? 0,
      cancels: cancels.count ?? 0,
      refundsTotal: sum(refunds),
      avgTicket: salesCount > 0 ? revMonth / salesCount : 0,
    };
  });

export const ownerPanelAudit = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("audit_logs")
      .select("id,user_id,entity,entity_id,action,ip,created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    return data ?? [];
  });

export const ownerPanelErrors = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("nexora_health_errors")
      .select("id,module,message,severity,created_at,resolved_at")
      .order("created_at", { ascending: false })
      .limit(100);
    return data ?? [];
  });

export const ownerPanelNotifications = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: sec }, { data: sales }, { data: newUsers }] = await Promise.all([
      supabaseAdmin.from("security_events").select("id,event,severity,created_at").order("created_at", { ascending: false }).limit(20),
      supabaseAdmin.from("payment_sales").select("id,amount,customer_name,status,occurred_at").order("occurred_at", { ascending: false }).limit(20),
      supabaseAdmin.from("profiles").select("id,full_name,created_at").order("created_at", { ascending: false }).limit(20),
    ]);
    return {
      security: sec ?? [],
      sales: sales ?? [],
      newUsers: newUsers ?? [],
    };
  });
