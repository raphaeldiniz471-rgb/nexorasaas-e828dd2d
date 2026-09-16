/**
 * Cliente Resend — SERVER ONLY.
 * A chave nunca aparece em resposta, log ou HTML.
 */

export type ResendSendResult =
  | { ok: true; id: string }
  | { ok: false; retryable: boolean; error: string };

const RESEND_URL = "https://api.resend.com/emails";

export function resendConfigured(): boolean {
  return Boolean(process.env["RESEND_API_KEY"]);
}

/** Endereço remetente único e autorizado no Resend. */
function senderAddress(): string {
  const configured = process.env["EMAIL_FROM"];
  if (configured) {
    const match = configured.match(/<([^>]+)>/);
    return match ? match[1] : configured;
  }
  return "naoresponda@mynexora.org";
}

/** Identidades oficiais — mesmo endereço verificado, nome profissional. */
export type SenderIdentity = "default" | "security" | "billing" | "support";
const IDENTITY_NAME: Record<SenderIdentity, string> = {
  default: "Nexora",
  security: "Nexora — Segurança",
  billing: "Nexora — Billing",
  support: "Nexora — Suporte",
};

export function senderFrom(identity: SenderIdentity = "default"): string {
  return `${IDENTITY_NAME[identity]} <${senderAddress()}>`;
}

export function defaultFrom(): string {
  return senderFrom("default");
}


export async function sendWithResend(input: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<ResendSendResult> {
  const apiKey = process.env["RESEND_API_KEY"];
  if (!apiKey) return { ok: false, retryable: false, error: "RESEND_API_KEY_NOT_CONFIGURED" };

  let response: Response;
  try {
    response = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: defaultFrom(),
        to: [input.to],
        subject: input.subject,
        html: input.html,
        ...(input.replyTo ? { reply_to: input.replyTo } : {}),
      }),
    });
  } catch (error) {
    return { ok: false, retryable: true, error: `NETWORK: ${(error as Error).message}` };
  }

  const text = await response.text();
  if (!response.ok) {
    // 429 e 5xx são temporários; 4xx restantes são definitivos.
    const retryable = response.status === 429 || response.status >= 500;
    return {
      ok: false,
      retryable,
      error: `RESEND_${response.status}: ${text.slice(0, 300)}`,
    };
  }

  let id = "";
  try {
    id = String((JSON.parse(text) as { id?: string }).id ?? "");
  } catch {
    id = "";
  }
  return { ok: true, id };
}
