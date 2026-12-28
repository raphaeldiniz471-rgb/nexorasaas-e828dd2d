/**
 * NEXORA FINANCE AI — abstração de provedor bancário (Open Finance).
 *
 * Qualquer provedor (Pluggy hoje, outros depois) implementa esta interface.
 * O módulo Finance AI nunca fala com um provedor diretamente.
 */

export type ProviderAccount = {
  externalId: string;
  name: string;
  kind: "checking" | "savings" | "payment" | "credit_card" | "other";
  institutionName?: string;
  maskedNumber?: string | null;
  balance?: number | null;
  currency?: string;
  creditLimit?: number | null;
  availableLimit?: number | null;
  brand?: string | null;
};

export type ProviderTransaction = {
  externalId: string;
  accountExternalId: string;
  date: string; // YYYY-MM-DD
  description: string;
  merchant?: string | null;
  amount: number; // sempre positivo
  direction: "inflow" | "outflow";
  kind: string; // pix, debit, credit, transfer, payment, withdrawal, other
  paymentMethod?: string | null;
  currency?: string;
  status?: string;
  providerCategory?: string | null;
};

export type ProviderFetchResult = {
  accounts: ProviderAccount[];
  transactions: ProviderTransaction[];
  institutionName: string;
};

export type ProviderItem = {
  externalId: string;
  institutionName: string;
  status: string;
  /** true quando o provedor indica que é necessária nova autorização. */
  needsReauthorization: boolean;
  createdAt?: string | null;
};

export type ProviderInstitution = {
  /** Identificador real da instituição no provedor. */
  id: string;
  name: string;
  logoUrl?: string | null;
  color?: string | null;
  kind: string;
};

export type BankingProvider = {
  readonly id: string;
  /** Credenciais presentes no ambiente do servidor. */
  isConfigured(): boolean;
  /** Instituições realmente suportadas pelo provedor. */
  listInstitutions(): Promise<ProviderInstitution[]>;
  /** Token de consentimento para o fluxo oficial do provedor. */
  createConsentToken(input: { userId: string; itemId?: string }): Promise<{ accessToken: string }>;
  /**
   * URL oficial de autorização do provedor. Nenhuma credencial do cliente
   * trafega aqui: apenas o token de consentimento de uso único.
   */
  authorizationUrl(input: {
    accessToken: string;
    state: string;
    itemId?: string;
    institutionId?: string;
  }): string;
  /** Conexões existentes do usuário no provedor (descoberta automática do identificador). */
  listUserItems(input: { userId: string }): Promise<ProviderItem[]>;
  /** Situação de uma conexão específica. */
  getItem(input: { itemId: string }): Promise<ProviderItem | null>;
  /** Busca contas e movimentações autorizadas. */
  fetchData(input: { itemId: string; sinceDays?: number }): Promise<ProviderFetchResult>;
  /** Revoga a conexão no provedor, quando suportado. */
  revoke(input: { itemId: string }): Promise<{ revoked: boolean }>;
};

export class ProviderUnavailableError extends Error {
  constructor(message = "PROVIDER_UNAVAILABLE") {
    super(message);
    this.name = "ProviderUnavailableError";
  }
}
