/**
 * NEXORA FINANCE AI — fluxo de conexão bancária (Open Finance).
 *
 * O usuário nunca informa identificador, token, senha ou PIN: a Nexora cria
 * a sessão de autorização, abre o fluxo oficial do provedor e descobre o
 * identificador da conexão no servidor.
 */
import type { Db } from "./categorize.server";
import { activeBankingProvider } from "./provider/pluggy-adapter.server";
import { ProviderUnavailableError } from "./provider/banking-provider";
import { syncConnection, type SyncResult } from "./sync.server";

export type ConnectEvent =
  | "connection_started"
  | "authorization_created"
  | "authorization_redirected"
  | "authorization_completed"
  | "callback_received"
  | "connection_created"
  | "sync_started"
  | "sync_completed"
  | "sync_failed"
  | "token_refresh"
  | "reconnection_required"
  | "connection_disconnected";

/** Trilha interna. Nunca registra token, senha ou dado sensível. */
export async function logConnectEvent(
  db: Db,
  row: {
    userId: string | null;
    connectionId?: string | null;
    event: ConnectEvent;
    status?: string;
    result?: Record<string, unknown>;
    error?: string | null;
  },
) {
  try {
    await db.from("financial_sync_events").insert({
      user_id: row.userId,
      connection_id: row.connectionId ?? null,
      provider: activeBankingProvider().id,
      event_id: `${row.event}:${row.connectionId ?? row.userId ?? "anon"}:${Date.now()}:${Math.random()
        .toString(36)
        .slice(2, 8)}`,
      event_type: row.event,
      status: row.status ?? "processed",
      attempts: 1,
      result: (row.result ?? {}) as never,
      error: row.error ?? null,
      processed_at: new Date().toISOString(),
    });
  } catch {
    /* a trilha nunca interrompe o fluxo do usuário */
  }
}

export type StartResult =
  | { status: "unavailable" }
  | { status: "ready"; state: string; authorizationUrl: string; reconnect: boolean };

/** Cria a sessão de autorização e devolve somente a URL oficial do provedor. */
export async function startConnection(
  db: Db,
  userId: string,
  opts: { connectionId?: string; institutionId?: string; institutionName?: string } = {},
): Promise<StartResult> {
  const provider = activeBankingProvider();
  if (!provider.isConfigured()) return { status: "unavailable" };

  await logConnectEvent(db, {
    userId,
    connectionId: opts.connectionId ?? null,
    event: "connection_started",
    result: { reconnect: Boolean(opts.connectionId) },
  });

  let itemId: string | undefined;
  let institution: string | null = opts.institutionName ?? null;
  if (opts.connectionId) {
    const { data: conn } = await db
      .from("financial_connections")
      .select("provider_item_id, institution_name")
      .eq("id", opts.connectionId)
      .eq("user_id", userId)
      .maybeSingle();
    itemId = conn?.provider_item_id ?? undefined;
    institution = conn?.institution_name ?? institution;
  }

  let accessToken: string;
  try {
    accessToken = (await provider.createConsentToken({ userId, itemId })).accessToken;
  } catch (e) {
    console.warn("[finance-connect] consentimento indisponível:", (e as Error).message);
    await logConnectEvent(db, {
      userId,
      connectionId: opts.connectionId ?? null,
      event: "authorization_created",
      status: "failed",
      error: (e as Error).message,
    });
    return { status: "unavailable" };
  }

  const state = crypto.randomUUID().replace(/-/g, "");
  const { error } = await db.from("financial_connect_sessions").insert({
    user_id: userId,
    provider: provider.id,
    state,
    status: "awaiting_authorization",
    connection_id: opts.connectionId ?? null,
    provider_item_id: itemId ?? null,
    institution_name: institution,
    expires_at: new Date(Date.now() + 45 * 60000).toISOString(),
  });
  if (error) throw new Error(error.message);

  await logConnectEvent(db, {
    userId,
    connectionId: opts.connectionId ?? null,
    event: "authorization_created",
    result: { reconnect: Boolean(itemId) },
  });

  return {
    status: "ready",
    state,
    authorizationUrl: provider.authorizationUrl({
      accessToken,
      state,
      itemId,
      institutionId: opts.institutionId,
    }),
    reconnect: Boolean(itemId),
  };
}

export type CompleteResult =
  | { status: "unavailable" }
  | { status: "expired" }
  | { status: "cancelled" }
  | { status: "not_found" }
  | { status: "waiting" }
  | { status: "reconnect_required"; connectionId: string; institution: string }
  | { status: "error"; reason: "sync" | "provider" }
  | {
      status: "connected";
      connectionId: string;
      institution: string;
      imported: number;
      updated: number;
      accounts: number;
    };

async function resolveItemId(
  db: Db,
  userId: string,
  session: { provider_item_id: string | null },
  hintedItemId?: string,
): Promise<{ itemId: string | null; institution: string | null; needsReauth: boolean }> {
  const provider = activeBankingProvider();
  const candidate = hintedItemId || session.provider_item_id || null;

  if (candidate) {
    const item = await provider.getItem({ itemId: candidate });
    if (item && item.externalId) {
      return { itemId: item.externalId, institution: item.institutionName, needsReauth: item.needsReauthorization };
    }
  }

  // Descoberta automática: conexões do próprio usuário no provedor.
  const items = await provider.listUserItems({ userId });
  if (items.length === 0) return { itemId: null, institution: null, needsReauth: false };

  const known = new Set<string>();
  const { data: rows } = await db
    .from("financial_connections")
    .select("provider_item_id")
    .eq("user_id", userId)
    .eq("provider", provider.id);
  for (const r of rows ?? []) if (r.provider_item_id) known.add(r.provider_item_id);

  const fresh = items.filter((i) => !known.has(i.externalId));
  const pick = (fresh.length > 0 ? fresh : items).sort((a, b) =>
    String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")),
  )[0];
  if (!pick) return { itemId: null, institution: null, needsReauth: false };
  return { itemId: pick.externalId, institution: pick.institutionName, needsReauth: pick.needsReauthorization };
}

/**
 * Conclui a autorização: valida a sessão, descobre o identificador no
 * servidor, grava a conexão sem duplicar e sincroniza.
 */
export async function completeConnection(
  db: Db,
  userId: string,
  input: { state: string; itemId?: string; cancelled?: boolean },
): Promise<CompleteResult> {
  const provider = activeBankingProvider();
  if (!provider.isConfigured()) return { status: "unavailable" };

  const { data: session } = await db
    .from("financial_connect_sessions")
    .select("*")
    .eq("user_id", userId)
    .eq("state", input.state)
    .maybeSingle();
  if (!session) return { status: "not_found" };

  await logConnectEvent(db, {
    userId,
    connectionId: session.connection_id,
    event: "callback_received",
    result: { cancelled: Boolean(input.cancelled) },
  });

  // Idempotência: sessão já concluída devolve o mesmo resultado.
  if (session.status === "connected" && session.connection_id) {
    return {
      status: "connected",
      connectionId: session.connection_id,
      institution: session.institution_name ?? "Instituição financeira",
      imported: 0,
      updated: 0,
      accounts: 0,
    };
  }

  if (input.cancelled) {
    await db.from("financial_connect_sessions").update({ status: "cancelled" }).eq("id", session.id);
    return { status: "cancelled" };
  }

  if (new Date(session.expires_at).getTime() < Date.now()) {
    await db.from("financial_connect_sessions").update({ status: "expired" }).eq("id", session.id);
    return { status: "expired" };
  }

  let resolved: { itemId: string | null; institution: string | null; needsReauth: boolean };
  try {
    resolved = await resolveItemId(db, userId, session, input.itemId);
  } catch (e) {
    const unavailable = e instanceof ProviderUnavailableError;
    await logConnectEvent(db, {
      userId,
      connectionId: session.connection_id,
      event: "sync_failed",
      status: "failed",
      error: (e as Error).message,
    });
    return unavailable ? { status: "unavailable" } : { status: "error", reason: "provider" };
  }

  if (!resolved.itemId) return { status: "waiting" };

  const institution = resolved.institution || session.institution_name || "Instituição financeira";

  // Conexão única por usuário + provedor + identificador externo.
  const { data: existing } = await db
    .from("financial_connections")
    .select("id")
    .eq("user_id", userId)
    .eq("provider", provider.id)
    .eq("provider_item_id", resolved.itemId)
    .maybeSingle();

  let connectionId = existing?.id ?? session.connection_id ?? null;

  if (connectionId) {
    await db
      .from("financial_connections")
      .update({
        provider_item_id: resolved.itemId,
        institution_name: institution,
        status: resolved.needsReauth ? "reconnect_required" : "pending",
        consent_granted_at: new Date().toISOString(),
        revoked_at: null,
        last_error: null,
      })
      .eq("id", connectionId)
      .eq("user_id", userId);
  } else {
    const { data: created, error } = await db
      .from("financial_connections")
      .insert({
        user_id: userId,
        provider: provider.id,
        provider_item_id: resolved.itemId,
        institution_name: institution,
        status: resolved.needsReauth ? "reconnect_required" : "pending",
        consent_granted_at: new Date().toISOString(),
        consent_scopes: ["accounts", "transactions", "balances"],
      })
      .select("id")
      .maybeSingle();
    if (error || !created) {
      await logConnectEvent(db, {
        userId,
        event: "connection_created",
        status: "failed",
        error: error?.message ?? "CONNECTION_NOT_CREATED",
      });
      return { status: "error", reason: "provider" };
    }
    connectionId = created.id;
    await logConnectEvent(db, { userId, connectionId, event: "connection_created", result: { institution } });

    try {
      const { enqueueEmailEvent, siteUrl } = await import("@/lib/email/engine.server");
      await enqueueEmailEvent({
        userId,
        eventType: "FINANCE_CONNECTION_CREATED",
        referenceId: `connection:${connectionId}`,
        payload: {
          institution,
          date: new Date().toLocaleDateString("pt-BR"),
          finance_url: `${siteUrl()}/financas`,
        },
      });
    } catch {
      /* e-mail nunca bloqueia a conexão */
    }
  }

  await db
    .from("financial_connect_sessions")
    .update({
      status: resolved.needsReauth ? "reconnect_required" : "connected",
      connection_id: connectionId,
      provider_item_id: resolved.itemId,
      institution_name: institution,
    })
    .eq("id", session.id);

  await logConnectEvent(db, { userId, connectionId, event: "authorization_completed", result: { institution } });

  if (resolved.needsReauth) {
    await logConnectEvent(db, { userId, connectionId, event: "reconnection_required" });
    return { status: "reconnect_required", connectionId: connectionId!, institution };
  }

  const result = await runSync(db, userId, connectionId!);
  if (result.status !== "synced") {
    return result.status === "unavailable" ? { status: "unavailable" } : { status: "error", reason: "sync" };
  }

  return {
    status: "connected",
    connectionId: connectionId!,
    institution,
    imported: result.imported,
    updated: result.updated,
    accounts: result.accounts,
  };
}

/** Sincroniza registrando início e fim na trilha. */
export async function runSync(db: Db, userId: string, connectionId: string): Promise<SyncResult> {
  await logConnectEvent(db, { userId, connectionId, event: "sync_started" });
  const result = await syncConnection(db, userId, connectionId);
  await logConnectEvent(db, {
    userId,
    connectionId,
    event: result.status === "synced" ? "sync_completed" : "sync_failed",
    status: result.status === "synced" ? "processed" : "failed",
    result: { imported: result.imported, updated: result.updated, accounts: result.accounts },
    error: result.status === "synced" ? null : (result.message ?? null),
  });
  return result;
}

/** Usado pelo webhook do provedor: conclui sessões pendentes sem o usuário. */
export async function reconcileSessionByItem(
  db: Db,
  input: { userId: string; itemId: string },
): Promise<void> {
  const provider = activeBankingProvider();
  const { data: sessions } = await db
    .from("financial_connect_sessions")
    .select("state, status")
    .eq("user_id", input.userId)
    .eq("provider", provider.id)
    .in("status", ["awaiting_authorization", "reconnect_required"])
    .order("created_at", { ascending: false })
    .limit(1);
  const session = sessions?.[0];
  if (!session) return;
  await completeConnection(db, input.userId, { state: session.state, itemId: input.itemId });
}
