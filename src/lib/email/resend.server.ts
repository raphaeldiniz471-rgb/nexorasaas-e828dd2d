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

export function defaultFrom(): string {
  return process.env["EMAIL_FROM"] || "Nexora <naoresponda@mynexora.org>";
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
