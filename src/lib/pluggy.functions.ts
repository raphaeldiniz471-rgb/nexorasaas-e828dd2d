import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const PLUGGY_API = "https://api.pluggy.ai";

async function getApiKey() {
  const clientId = process.env.PLUGGY_CLIENT_ID;
  const clientSecret = process.env.PLUGGY_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("Pluggy credentials missing");
  const res = await fetch(`${PLUGGY_API}/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId, clientSecret }),
  });
  if (!res.ok) throw new Error(`Pluggy auth failed: ${res.status}`);
  const j = (await res.json()) as { apiKey: string };
  return j.apiKey;
}

export const createConnectToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { itemId?: string }) => d)
  .handler(async ({ data, context }) => {
    const apiKey = await getApiKey();
    const res = await fetch(`${PLUGGY_API}/connect_token`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-KEY": apiKey },
      body: JSON.stringify({
        options: { clientUserId: context.userId },
        ...(data.itemId ? { itemId: data.itemId } : {}),
      }),
    });
    if (!res.ok) throw new Error(`connect_token: ${res.status}`);
    const j = (await res.json()) as { accessToken: string };
    return { accessToken: j.accessToken };
  });

export const syncPluggyItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { itemId: string }) => d)
  .handler(async ({ data, context }) => {
    const apiKey = await getApiKey();
    const h = { "X-API-KEY": apiKey, "Content-Type": "application/json" };

    // accounts
    const accRes = await fetch(`${PLUGGY_API}/accounts?itemId=${data.itemId}`, { headers: h });
    if (!accRes.ok) throw new Error(`accounts: ${accRes.status}`);
    const accJson = (await accRes.json()) as { results: any[] };
    const accounts = accJson.results || [];
    const bankName = accounts[0]?.name || accounts[0]?.marketingName || "Conta bancária";
    const totalBalance = accounts.reduce((s, a) => s + (Number(a.balance) || 0), 0);

    // upsert bank_connection (api_key stores pluggy itemId)
    const { supabase } = context;
    const { data: existing } = await supabase
      .from("bank_connections")
      .select("id")
      .eq("api_key", data.itemId)
      .maybeSingle();

    if (existing) {
      await supabase.from("bank_connections").update({
        balance: totalBalance, last_synced_at: new Date().toISOString(), account_name: bankName,
      }).eq("id", existing.id);
    } else {
      await supabase.from("bank_connections").insert({
        user_id: context.userId, provider: "pluggy", api_key: data.itemId,
        account_name: bankName, balance: totalBalance, last_synced_at: new Date().toISOString(),
      });
    }

    // transactions: last 90 days
    const from = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
    let imported = 0;
    for (const acc of accounts) {
      const txRes = await fetch(
        `${PLUGGY_API}/transactions?accountId=${acc.id}&from=${from}&pageSize=200`,
        { headers: h }
      );
      if (!txRes.ok) continue;
      const txJson = (await txRes.json()) as { results: any[] };
      const txs = txJson.results || [];
      if (!txs.length) continue;

      const rows = txs.map((t) => ({
        user_id: context.userId,
        external_id: t.id,
        type: Number(t.amount) >= 0 ? "income" : "expense",
        description: t.description || t.descriptionRaw || "Transação",
        category: t.category || null,
        amount: Math.abs(Number(t.amount) || 0),
        occurred_at: (t.date || "").slice(0, 10) || new Date().toISOString().slice(0, 10),
      }));
      // upsert by external_id (requires unique constraint); fallback to ignore duplicates manually
      for (const r of rows) {
        const { data: dup } = await supabase
          .from("transactions").select("id").eq("external_id", r.external_id).maybeSingle();
        if (dup) continue;
        const { error } = await supabase.from("transactions").insert(r);
        if (!error) imported++;
      }
    }

    return { imported, bankName, balance: totalBalance };
  });

export const listBankConnections = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("bank_connections").select("*").order("created_at", { ascending: false });
    return data || [];
  });
