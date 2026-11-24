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
  waLink?: string;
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

// ---------- Evolution API (WhatsApp comum via QR Code) ----------
export class EvolutionProvider implements WhatsAppProvider {
  readonly type = "evolution" as const;
  constructor(private cfg: WaConfig) {}
  private base() { return String(this.cfg.base_url ?? "").replace(/\/+$/, ""); }
  private inst() { return encodeURIComponent(String(this.cfg.instance_id ?? "")); }
  private async call(path: string, init?: RequestInit) {
    if (!this.base() || !this.cfg.instance_id || !this.cfg.token) throw new Error("Preencha URL Base, Instance ID e Token");
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), Number(this.cfg.timeout_ms) || 15000);
    try {
      const r = await fetch(`${this.base()}${path}`, { ...init, signal: ctl.signal, headers: { apikey: String(this.cfg.token), "Content-Type": "application/json" } });
      const body = await r.json().catch(() => ({}));
      return { status: r.status, ok: r.ok, body: body as any };
    } finally { clearTimeout(t); }
  }
  formatPhone(raw: string) { return formatPhoneBR(raw); }
  async getQr(): Promise<{ ok: boolean; qr?: string; connected?: boolean; error?: string }> {
    try {
      const st = await this.getStatus();
      if (st.connected) return { ok: true, connected: true };
      const r = await this.call(`/instance/connect/${this.inst()}`);
      if (!r.ok) return { ok: false, error: `Evolution respondeu ${r.status}` };
      const b64 = r.body?.base64 ?? r.body?.qrcode?.base64;
      return b64 ? { ok: true, qr: String(b64) } : { ok: false, error: "QR Code não retornado" };
    } catch (e) { return { ok: false, error: (e as Error).message }; }
  }
  async connect() { const q = await this.getQr(); return { ok: q.ok, error: q.error }; }
  async disconnect() { try { await this.call(`/instance/logout/${this.inst()}`, { method: "DELETE" }); } catch { /* ignore */ } return { ok: true }; }
  async getStatus() {
    try {
      const r = await this.call(`/instance/connectionState/${this.inst()}`);
      const state = r.body?.instance?.state ?? r.body?.state;
      return state === "open" ? { connected: true } : { connected: false, last_error: `estado: ${state ?? r.status}` };
    } catch (e) { return { connected: false, last_error: (e as Error).message }; }
  }
  async validateConnection() {
    const s = await this.getStatus();
    return s.connected ? { ok: true } : { ok: false, error: `WhatsApp não conectado (${s.last_error}). Gere o QR Code e escaneie.` };
  }
  async sendMessage({ phone, message }: WaSendInput): Promise<WaSendResult> {
    const number = this.formatPhone(phone);
    if (!number) return { ok: false, provider: "evolution", error: "Telefone inválido" };
    try {
      const r = await this.call(`/message/sendText/${this.inst()}`, { method: "POST", body: JSON.stringify({ number, text: message }) });
      return r.ok ? { ok: true, provider: "evolution", http_code: r.status } : { ok: false, provider: "evolution", http_code: r.status, error: `Envio falhou (${r.status})` };
    } catch (e) { return { ok: false, provider: "evolution", error: (e as Error).message }; }
  }
}

export function getProvider(cfg: WaConfig | null | undefined): WhatsAppProvider {
  const type: WaProviderType = cfg?.provider_type ?? "manual";
  if (type === "manual") return new ManualProvider();
  if (type === "evolution") return new EvolutionProvider(cfg!);
  return new NotImplementedProvider(type, cfg!);
}
