/**
 * NEXORA FINANCE AI — serviço de sincronização.
 * Idempotente por identificador externo. Estados explícitos e registro
 * de cada execução em financial_sync_events.
 */
import type { Db } from "./categorize.server";
import { categorizeTransaction, loadCategoryIndex, signatureOf } from "./categorize.server";
import { activeBankingProvider } from "./provider/pluggy-adapter.server";
import { ProviderUnavailableError } from "./provider/banking-provider";
import { brl, loadPrefs, raiseAlert } from "./alerts.server";
import { detectPatterns } from "./intelligence.server";

export type SyncResult = {
  status: "synced" | "error" | "unavailable";
  imported: number;
  updated: number;
  accounts: number;
  message?: string;
};

async function logSyncEvent(
  db: Db,
  row: {
    userId: string | null;
    connectionId: string | null;
    eventId: string;
    eventType: string;
    status: string;
    result?: Record<string, unknown>;
    error?: string | null;
  },
) {
  try {
    await db.from("financial_sync_events").insert({
      user_id: row.userId,
      connection_id: row.connectionId,
      provider: activeBankingProvider().id,
      event_id: row.eventId,
      event_type: row.eventType,
      status: row.status,
      attempts: 1,
      result: (row.result ?? {}) as never,
      error: row.error ?? null,
      processed_at: new Date().toISOString(),
    });
  } catch {
    /* registro de trilha nunca interrompe a sincronização */
  }
}

/** Sincroniza uma conexão do usuário. Nunca lança: devolve o estado. */
export async function syncConnection(
  db: Db,
  userId: string,
  connectionId: string,
  opts: { sinceDays?: number; eventId?: string } = {},
): Promise<SyncResult> {
  const provider = activeBankingProvider();
  const { data: conn } = await db
    .from("financial_connections")
    .select("*")
    .eq("id", connectionId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!conn) return { status: "error", imported: 0, updated: 0, accounts: 0, message: "CONNECTION_NOT_FOUND" };
  if (!conn.provider_item_id) {
    return { status: "error", imported: 0, updated: 0, accounts: 0, message: "CONNECTION_INCOMPLETE" };
  }
  if (!provider.isConfigured()) {
    await db.from("financial_connections").update({ status: "unavailable" }).eq("id", connectionId);
    return { status: "unavailable", imported: 0, updated: 0, accounts: 0, message: "PROVIDER_UNAVAILABLE" };
  }

  await db.from("financial_connections").update({ status: "syncing" }).eq("id", connectionId);

  try {
    const data = await provider.fetchData({
      itemId: conn.provider_item_id,
      sinceDays: opts.sinceDays ?? 90,
    });

    const accountIdByExternal = new Map<string, string>();
    for (const acc of data.accounts) {
      const isCard = acc.kind === "credit_card";
      const { data: existing } = await db
        .from("financial_accounts")
        .select("id")
        .eq("user_id", userId)
        .eq("external_account_id", acc.externalId)
        .maybeSingle();

      const payload = {
        user_id: userId,
        connection_id: connectionId,
        external_account_id: acc.externalId,
        institution_name: acc.institutionName ?? data.institutionName,
        name: acc.name,
        kind: acc.kind,
        currency: acc.currency ?? "BRL",
        masked_number: acc.maskedNumber ?? null,
        balance: acc.balance ?? null,
        balance_updated_at: new Date().toISOString(),
        status: "active",
        last_synced_at: new Date().toISOString(),
      };

      if (existing) {
        await db.from("financial_accounts").update(payload).eq("id", existing.id);
        accountIdByExternal.set(acc.externalId, existing.id);
      } else {
        const { data: created } = await db.from("financial_accounts").insert(payload).select("id").maybeSingle();
        if (created) accountIdByExternal.set(acc.externalId, created.id);
      }

      if (isCard) {
        const { data: card } = await db
          .from("financial_cards")
          .select("id")
          .eq("user_id", userId)
          .eq("external_card_id", acc.externalId)
          .maybeSingle();
        const cardPayload = {
          user_id: userId,
          connection_id: connectionId,
          account_id: accountIdByExternal.get(acc.externalId) ?? null,
          external_card_id: acc.externalId,
          institution_name: acc.institutionName ?? data.institutionName,
          name: acc.name,
          kind: "credit",
          brand: acc.brand ?? null,
          masked_number: acc.maskedNumber ?? null,
          credit_limit: acc.creditLimit ?? null,
          available_limit: acc.availableLimit ?? null,
          status: "active",
          last_synced_at: new Date().toISOString(),
        };
        if (card) await db.from("financial_cards").update(cardPayload).eq("id", card.id);
        else await db.from("financial_cards").insert(cardPayload);
      }
    }

    const index = await loadCategoryIndex(db, userId);
    const prefs = await loadPrefs(db, userId);
    let imported = 0;
    let updated = 0;
    const novos: Array<{ id: string; amount: number; date: string; categoryId: string | null; kind: string; description: string }> = [];

    for (const tx of data.transactions) {
      const { data: existing } = await db
        .from("financial_transactions")
        .select("id, status, amount")
        .eq("user_id", userId)
        .eq("provider", provider.id)
        .eq("external_transaction_id", tx.externalId)
        .maybeSingle();

      const cat = categorizeTransaction(index, tx);
      const payload = {
        user_id: userId,
        connection_id: connectionId,
        account_id: accountIdByExternal.get(tx.accountExternalId) ?? null,
        category_id: cat.categoryId,
        provider: provider.id,
        external_transaction_id: tx.externalId,
        direction: tx.direction,
        kind: tx.kind,
        payment_method: tx.paymentMethod ?? tx.kind,
        amount: tx.amount,
        currency: tx.currency ?? "BRL",
        description: tx.description,
        merchant: tx.merchant ?? null,
        transaction_date: tx.date,
        status: tx.status ?? "posted",
        category_source: cat.source === "learned" ? "learned" : "auto",
        source: "sync",
        synced_at: new Date().toISOString(),
      };

      if (existing) {
        await db
          .from("financial_transactions")
          .update({ amount: payload.amount, status: payload.status, synced_at: payload.synced_at })
          .eq("id", existing.id);
        updated++;
        continue;
      }

      const { data: created, error } = await db
        .from("financial_transactions")
        .insert(payload)
        .select("id")
        .maybeSingle();
      if (error) {
        if (String(error.code) !== "23505") console.warn("[finance-ai] tx não gravada:", error.message);
        continue;
      }
      imported++;
      if (created) {
        novos.push({
          id: created.id,
          amount: tx.amount,
          date: tx.date,
          categoryId: cat.categoryId,
          kind: tx.kind,
          description: tx.description,
        });
      }
    }

    await db
      .from("financial_connections")
      .update({
        status: "synced",
        last_synced_at: new Date().toISOString(),
        last_error: null,
        sync_attempts: 0,
        institution_name: data.institutionName,
      })
      .eq("id", connectionId);

    // Avisos de novas movimentações (respeitando preferências e valor mínimo).
    const catNames = new Map<string, string>();
    const { data: cats } = await db
      .from("financial_categories")
      .select("id, name")
      .or(`user_id.is.null,user_id.eq.${userId}`);
    for (const c of cats ?? []) catNames.set(c.id, c.name);

    for (const n of novos.slice(0, 20)) {
      if (n.amount < prefs.min_amount) continue;
      await raiseAlert(db, prefs, {
        userId,
        prefKey: n.kind === "pix" ? "pix" : "new_transaction",
        alertType: "new_transaction",
        title: "Nova movimentação identificada",
        message: `${n.description} — ${brl(n.amount)}`,
        dedupeKey: `tx:${n.id}`,
        transactionId: n.id,
        metadata: { amount: n.amount, date: n.date },
        email: {
          eventType: "FINANCE_NEW_TRANSACTION",
          vars: {
            amount: brl(n.amount),
            category: (n.categoryId && catNames.get(n.categoryId)) || "Não categorizado",
            method: n.kind,
            date: n.date.split("-").reverse().join("/"),
          },
        },
      });
    }

    try {
      await detectPatterns(db, userId);
    } catch (e) {
      console.warn("[finance-ai] detecção de padrões falhou:", (e as Error).message);
    }

    await logSyncEvent(db, {
      userId,
      connectionId,
      eventId: opts.eventId ?? `sync:${connectionId}:${Date.now()}`,
      eventType: "sync.completed",
      status: "processed",
      result: { imported, updated, accounts: data.accounts.length },
    });

    return { status: "synced", imported, updated, accounts: data.accounts.length };
  } catch (e) {
    const unavailable = e instanceof ProviderUnavailableError;
    const message = (e as Error).message || "SYNC_FAILED";
    await db
      .from("financial_connections")
      .update({
        status: unavailable ? "unavailable" : "error",
        last_error: message,
        sync_attempts: (conn.sync_attempts ?? 0) + 1,
      })
      .eq("id", connectionId);

    await logSyncEvent(db, {
      userId,
      connectionId,
      eventId: opts.eventId ?? `sync:${connectionId}:${Date.now()}`,
      eventType: "sync.failed",
      status: "failed",
      error: message,
    });

    if (!unavailable) {
      const prefs = await loadPrefs(db, userId);
      await raiseAlert(db, prefs, {
        userId,
        prefKey: "new_transaction",
        alertType: "sync_failed",
        priority: "high",
        title: "Falha na sincronização",
        message: "Não conseguimos atualizar suas movimentações na última tentativa.",
        dedupeKey: `sync_failed:${connectionId}:${new Date().toISOString().slice(0, 10)}`,
        email: {
          eventType: "FINANCE_SYNC_FAILED",
          vars: {
            institution: conn.institution_name,
            reason: "A conexão não respondeu como esperado.",
            date: new Date().toLocaleDateString("pt-BR"),
          },
        },
      });
    }

    return {
      status: unavailable ? "unavailable" : "error",
      imported: 0,
      updated: 0,
      accounts: 0,
      message,
    };
  }
}

export { signatureOf };
