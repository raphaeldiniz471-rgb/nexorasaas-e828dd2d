/**
 * NEXORA FINANCE AI — adaptador do provedor atual (Pluggy).
 * Reaproveita as credenciais já existentes no projeto. Nenhuma senha,
 * PIN ou código bancário é armazenado: apenas o identificador da conexão.
 */
import type {
  BankingProvider,
  ProviderAccount,
  ProviderFetchResult,
  ProviderItem,
  ProviderTransaction,
} from "./banking-provider";
import { ProviderUnavailableError } from "./banking-provider";

const PLUGGY_API = "https://api.pluggy.ai";
const PLUGGY_CONNECT = "https://connect.pluggy.ai";

const REAUTH_STATUSES = new Set([
  "LOGIN_ERROR",
  "WAITING_USER_INPUT",
  "WAITING_USER_ACTION",
  "USER_AUTHORIZATION_PENDING",
  "USER_AUTHORIZATION_NOT_GRANTED",
  "USER_INPUT_TIMEOUT",
  "CONSENT_REVOKED",
  "ALREADY_LOGGED_IN",
]);

function mapItem(raw: Record<string, unknown>): ProviderItem {
  const connector = (raw["connector"] ?? {}) as Record<string, unknown>;
  const status = String(raw["status"] ?? "UNKNOWN").toUpperCase();
  const execution = String(raw["executionStatus"] ?? "").toUpperCase();
  return {
    externalId: String(raw["id"] ?? ""),
    institutionName: String(connector["name"] ?? raw["name"] ?? "Instituição financeira"),
    status,
    needsReauthorization: REAUTH_STATUSES.has(status) || REAUTH_STATUSES.has(execution),
    createdAt: (raw["createdAt"] as string) ?? null,
  };
}

async function apiKey(): Promise<string> {
  const clientId = process.env["PLUGGY_CLIENT_ID"];
  const clientSecret = process.env["PLUGGY_CLIENT_SECRET"];
  if (!clientId || !clientSecret) throw new ProviderUnavailableError();
  const res = await fetch(`${PLUGGY_API}/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId, clientSecret }),
  });
  if (!res.ok) throw new ProviderUnavailableError(`PROVIDER_AUTH_${res.status}`);
  return ((await res.json()) as { apiKey: string }).apiKey;
}

function mapKind(subtype: string | undefined, type: string | undefined): ProviderAccount["kind"] {
  const s = `${type ?? ""} ${subtype ?? ""}`.toUpperCase();
  if (s.includes("CREDIT")) return "credit_card";
  if (s.includes("SAVING")) return "savings";
  if (s.includes("PAYMENT") || s.includes("PREPAID")) return "payment";
  if (s.includes("BANK") || s.includes("CHECKING")) return "checking";
  return "other";
}

function mapTxKind(t: Record<string, unknown>): string {
  const raw = `${String(t["type"] ?? "")} ${String(t["description"] ?? "")}`.toUpperCase();
  if (raw.includes("PIX")) return "pix";
  if (raw.includes("TRANSFER") || raw.includes("TED") || raw.includes("DOC")) return "transfer";
  if (raw.includes("SAQUE") || raw.includes("WITHDRAW")) return "withdrawal";
  if (raw.includes("PAGAMENTO") || raw.includes("PAYMENT") || raw.includes("BOLETO")) return "payment";
  if (raw.includes("CREDIT")) return "credit";
  if (raw.includes("DEBIT")) return "debit";
  return "other";
}

export const pluggyProvider: BankingProvider = {
  id: "pluggy",

  isConfigured() {
    return Boolean(process.env["PLUGGY_CLIENT_ID"] && process.env["PLUGGY_CLIENT_SECRET"]);
  },

  async createConsentToken({ userId, itemId }) {
    const key = await apiKey();
    const res = await fetch(`${PLUGGY_API}/connect_token`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-KEY": key },
      body: JSON.stringify({
        options: { clientUserId: userId },
        ...(itemId ? { itemId } : {}),
      }),
    });
    if (!res.ok) throw new ProviderUnavailableError(`PROVIDER_TOKEN_${res.status}`);
    const json = (await res.json()) as { accessToken: string };
    return { accessToken: json.accessToken };
  },

  async listInstitutions() {
    const key = await apiKey();
    const res = await fetch(`${PLUGGY_API}/connectors?countries=BR&sandbox=false&pageSize=200`, {
      headers: { "X-API-KEY": key },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { results?: Record<string, unknown>[] };
    return (json.results ?? []).map((c) => ({
      id: String(c["id"] ?? ""),
      name: String(c["name"] ?? "Instituição"),
      logoUrl: (c["imageUrl"] as string) ?? null,
      color: (c["primaryColor"] as string) ?? null,
      kind: String(c["type"] ?? "").toUpperCase(),
    }));
  },

  authorizationUrl({ accessToken, state, itemId, institutionId }) {
    const params = new URLSearchParams({ connect_token: accessToken, state });
    if (itemId) params.set("updateItem", itemId);
    if (institutionId) params.set("connectorIds", institutionId);
    return `${PLUGGY_CONNECT}/?${params.toString()}`;
  },

  async listUserItems({ userId }) {
    const key = await apiKey();
    const res = await fetch(`${PLUGGY_API}/items?clientUserId=${encodeURIComponent(userId)}&pageSize=50`, {
      headers: { "X-API-KEY": key },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { results?: Record<string, unknown>[] };
    return (json.results ?? []).map(mapItem);
  },

  async getItem({ itemId }) {
    const key = await apiKey();
    const res = await fetch(`${PLUGGY_API}/items/${encodeURIComponent(itemId)}`, {
      headers: { "X-API-KEY": key },
    });
    if (!res.ok) return null;
    return mapItem((await res.json()) as Record<string, unknown>);
  },

  async fetchData({ itemId, sinceDays = 90 }): Promise<ProviderFetchResult> {
    const key = await apiKey();
    const headers = { "X-API-KEY": key, "Content-Type": "application/json" };

    const accRes = await fetch(`${PLUGGY_API}/accounts?itemId=${encodeURIComponent(itemId)}`, { headers });
    if (!accRes.ok) throw new ProviderUnavailableError(`PROVIDER_ACCOUNTS_${accRes.status}`);
    const accJson = (await accRes.json()) as { results?: Record<string, unknown>[] };
    const raw = accJson.results ?? [];

    const accounts: ProviderAccount[] = raw.map((a) => {
      const credit = (a["creditData"] ?? {}) as Record<string, unknown>;
      return {
        externalId: String(a["id"]),
        name: String(a["name"] ?? a["marketingName"] ?? "Conta"),
        kind: mapKind(a["subtype"] as string, a["type"] as string),
        institutionName: (a["marketingName"] as string) || (a["owner"] as string) || undefined,
        maskedNumber: (a["number"] as string) ?? null,
        balance: a["balance"] == null ? null : Number(a["balance"]),
        currency: (a["currencyCode"] as string) || "BRL",
        creditLimit: credit["creditLimit"] == null ? null : Number(credit["creditLimit"]),
        availableLimit: credit["availableCreditLimit"] == null ? null : Number(credit["availableCreditLimit"]),
        brand: (credit["brand"] as string) ?? null,
      };
    });

    const from = new Date(Date.now() - sinceDays * 86400000).toISOString().slice(0, 10);
    const transactions: ProviderTransaction[] = [];
    for (const acc of accounts) {
      const txRes = await fetch(
        `${PLUGGY_API}/transactions?accountId=${encodeURIComponent(acc.externalId)}&from=${from}&pageSize=500`,
        { headers },
      );
      if (!txRes.ok) continue;
      const txJson = (await txRes.json()) as { results?: Record<string, unknown>[] };
      for (const t of txJson.results ?? []) {
        const amount = Number(t["amount"] ?? 0);
        transactions.push({
          externalId: String(t["id"]),
          accountExternalId: acc.externalId,
          date: String(t["date"] ?? "").slice(0, 10) || new Date().toISOString().slice(0, 10),
          description: String(t["description"] ?? t["descriptionRaw"] ?? "Movimentação"),
          merchant: ((t["merchant"] as Record<string, unknown> | null)?.["name"] as string) ?? null,
          amount: Math.abs(amount),
          direction: amount >= 0 ? "inflow" : "outflow",
          kind: mapTxKind(t),
          paymentMethod: (t["paymentData"] as Record<string, unknown> | null) ? "pix" : null,
          currency: (t["currencyCode"] as string) || "BRL",
          status: String(t["status"] ?? "posted").toLowerCase(),
          providerCategory: (t["category"] as string) ?? null,
        });
      }
    }

    return {
      accounts,
      transactions,
      institutionName: accounts[0]?.institutionName || accounts[0]?.name || "Instituição financeira",
    };
  },

  async revoke({ itemId }) {
    const key = await apiKey();
    const res = await fetch(`${PLUGGY_API}/items/${encodeURIComponent(itemId)}`, {
      method: "DELETE",
      headers: { "X-API-KEY": key },
    });
    return { revoked: res.ok };
  },
};

/** Provedor ativo. Trocar aqui não exige reescrever o Finance AI. */
export function activeBankingProvider(): BankingProvider {
  return pluggyProvider;
}
