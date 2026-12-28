/** Pagamentos dos apps V2 (regras puras): o cliente usa o PRÓPRIO gateway e as PRÓPRIAS chaves. */
export type PayProvider = "mercadopago" | "stripe" | "asaas";
export const PAY_LABEL: Record<PayProvider, string> = { mercadopago: "Mercado Pago", stripe: "Stripe", asaas: "Asaas" };
export const PAY_QUESTION = "Você vai integrar algum sistema para os pagamentos dentro do seu aplicativo?";

const KEY_RE: Array<[PayProvider, RegExp]> = [
  ["stripe", /\bsk_(?:live|test)_[A-Za-z0-9]{10,}\b/],
  ["mercadopago", /\b(?:APP_USR|TEST)-(?![0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b)[A-Za-z0-9-]{20,}\b/],
  ["asaas", /\$aact_[A-Za-z0-9_$=:-]{20,}/],
];

/** Chave secreta reconhecida pelo formato (o provedor sai da própria chave). */
export function extractPaymentKeyV2(text: string): { provider: PayProvider; secret: string } | null {
  for (const [provider, re] of KEY_RE) { const m = text.match(re); if (m) return { provider, secret: m[0] }; }
  return null;
}

/** Remove qualquer chave do texto antes de salvar no histórico ou montar o app. */
export function stripPaymentKeysV2(text: string): string {
  return KEY_RE.reduce((t, [, re]) => t.replace(new RegExp(re.source, "g"), "[chave protegida]"), text);
}

export function pickProviderV2(text: string): PayProvider | null {
  const t = text.toLowerCase();
  if (/mercado\s*pago/.test(t)) return "mercadopago";
  if (/\bstripe\b/.test(t)) return "stripe";
  if (/\basaas\b/.test(t)) return "asaas";
  return null;
}

export const isNoV2 = (t: string) => /^\s*(n[aã]o|nao quero|sem pagamento|nenhum)\b/i.test(t);
export const isYesV2 = (t: string) => /^\s*(sim|s|quero|vou)\b/i.test(t);

export function keyHelpV2(p: PayProvider): string {
  return {
    mercadopago: "Mercado Pago: entre em mercadopago.com.br/developers → Suas integrações → Credenciais de produção e copie o **Access Token** (começa com APP_USR-). Para o cliente pagar com cartão sem sair do app, cole também a **Public Key**.",
    stripe: "Stripe: entre em dashboard.stripe.com → Desenvolvedores → Chaves de API e copie a **Chave secreta** (começa com sk_live_ ou sk_test_).",
    asaas: "Asaas: entre em asaas.com → Integrações → Chave de API e copie a chave (começa com $aact_).",
  }[p];
}

export function providerMenuV2(): string {
  return `Qual sistema de pagamento você usa?\n\n- Mercado Pago\n- Stripe\n- Asaas\n\nDepois é só colar aqui a chave secreta da sua conta. Ela fica guardada com criptografia e nunca aparece no seu aplicativo.`;
}

export const paymentApprovedMsgV2 = (p: PayProvider, label?: string | null) =>
  `Integração com ${PAY_LABEL[p]} aprovada e testada${label ? ` (conta ${label})` : ""}. Já estou montando o aplicativo com o pagamento ativo.`;

/** Public Key do Mercado Pago (formato UUID): só cifra o cartão no navegador, não cobra nada. */
const MP_PK = /\b(?:APP_USR|TEST)-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/;
export function extractMpPublicKeyV2(text: string): string | null { return text.match(MP_PK)?.[0] ?? null; }

/** Parcelas válidas do checkout transparente (1–12). */
export function clampInstallmentsV2(n: unknown): number { const v = Math.floor(Number(n)); return Number.isFinite(v) ? Math.min(12, Math.max(1, v)) : 1; }
