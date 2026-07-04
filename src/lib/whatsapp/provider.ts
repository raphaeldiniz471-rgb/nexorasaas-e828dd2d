// Arquitetura desacoplada — todos os providers implementam esta interface.
// Novos providers (W-API, Z-API, Evolution, Meta Cloud) podem ser plugados
// sem alterar rotas, dashboard ou fila.

export type WaProviderType = "manual" | "wapi" | "zapi" | "evolution" | "meta_cloud";

export type WaConfig = {
  provider_type: WaProviderType;
  base_url?: string | null;
  instance_id?: string | null;
  token?: string | null;
  client_token?: string | null;
  secret_key?: string | null;
  sender_number?: string | null;
  timeout_ms?: number | null;
};

export type WaSendInput = { phone: string; message: string };
export type WaSendResult = {
  ok: boolean;
  provider: WaProviderType;
  http_code?: number;
  waLink?: string; // sempre presente para modo manual
  response?: unknown;
  error?: string;
};

export interface WhatsAppProvider {
  readonly type: WaProviderType;
  connect(): Promise<{ ok: boolean; error?: string }>;
  disconnect(): Promise<{ ok: boolean }>;
  sendMessage(input: WaSendInput): Promise<WaSendResult>;
  getStatus(): Promise<{ connected: boolean; last_error?: string }>;
  validateConnection(): Promise<{ ok: boolean; error?: string }>;
  formatPhone(raw: string): string;
}

// Normalização BR: só dígitos, prefixa 55 quando parece nº nacional (10-11 dígitos).
export function formatPhoneBR(raw: string): string {
  let d = (raw || "").replace(/\D+/g, "").replace(/^0+/, "");
  if (!d) return "";
  if (d.length >= 10 && d.length <= 11) d = "55" + d;
  return d;
}

// Substitui {{variaveis}} do template.
export function renderTemplate(body: string, vars: Record<string, string | number | null | undefined>): string {
  return body.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    const v = vars[key];
    return v == null ? "" : String(v);
  });
}

// ---------- Provider manual: gera wa.me e devolve link para o admin ----------
export class ManualProvider implements WhatsAppProvider {
  readonly type = "manual" as const;
  async connect() { return { ok: true }; }
  async disconnect() { return { ok: true }; }
  async getStatus() { return { connected: true }; }
  async validateConnection() { return { ok: true }; }
  formatPhone(raw: string) { return formatPhoneBR(raw); }
  async sendMessage({ phone, message }: WaSendInput): Promise<WaSendResult> {
    const digits = this.formatPhone(phone);
    if (!digits) return { ok: false, provider: "manual", error: "Telefone inválido" };
    return {
      ok: true,
      provider: "manual",
      waLink: `https://wa.me/${digits}?text=${encodeURIComponent(message)}`,
    };
  }
}

// ---------- Stubs para futura implementação (não removem, não quebram) -----
class NotImplementedProvider implements WhatsAppProvider {
  constructor(public readonly type: WaProviderType, private cfg: WaConfig) {}
  async connect() { return { ok: false, error: `${this.type} ainda não implementado` }; }
  async disconnect() { return { ok: true }; }
  async getStatus() { return { connected: false, last_error: "não implementado" }; }
  async validateConnection() { return { ok: false, error: `${this.type} ainda não implementado` }; }
  formatPhone(raw: string) { return formatPhoneBR(raw); }
  async sendMessage(_i: WaSendInput): Promise<WaSendResult> {
    void _i; void this.cfg;
    return { ok: false, provider: this.type, error: `${this.type} ainda não implementado` };
  }
}

export function getProvider(cfg: WaConfig | null | undefined): WhatsAppProvider {
  const type: WaProviderType = cfg?.provider_type ?? "manual";
  if (type === "manual") return new ManualProvider();
  return new NotImplementedProvider(type, cfg!);
}
