/** Canal 5 (puro): eventos de saída dos apps criados, assinatura HMAC e trava de URL. */
export const WEBHOOK_EVENTS = ["order.created", "order.status_updated", "order.paid", "booking.created", "booking.status_updated", "webhook.test"] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

/** Só https público: bloqueia localhost, IPs privados e credenciais na URL (evita SSRF). */
export function isSafeWebhookUrl(raw: string): boolean {
  let u: URL;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== "https:" || u.username || u.password) return false;
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!h.includes(".") && !h.includes(":")) return false;
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return false;
  if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(h)) return false;
  if (h.includes(":") && (h === "::1" || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80") || h.startsWith("::"))) return false;
  return true;
}

export function buildWebhookBody(event: WebhookEvent, projectId: string, data: Record<string, unknown>, at = new Date()) {
  return JSON.stringify({ event, project_id: projectId, sent_at: at.toISOString(), data });
}

/** Assinatura `t=<unix>,v1=<hex>` sobre `${t}.${body}` com HMAC-SHA256. */
export async function signWebhook(secret: string, body: string, t: number): Promise<string> {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`${t}.${body}`)));
  return `t=${t},v1=${Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** Mensagem pronta de status para o dono enviar ao cliente pelo WhatsApp. */
export function statusMessage(kind: "order" | "booking", name: string | null, ref: string, status: string): string {
  const oi = name ? `Olá ${name.split(" ")[0]}, ` : "Olá, ";
  const M: Record<string, string> = kind === "order"
    ? { pago: `pagamento do pedido ${ref} confirmado!`, concluido: `seu pedido ${ref} foi entregue. Obrigado!`, cancelado: `seu pedido ${ref} foi cancelado.` }
    : { concluido: `obrigado pela visita (${ref})!`, cancelado: `seu horário de ${ref} foi cancelado.`, faltou: `sentimos sua falta no horário de ${ref}. Quer remarcar?`, confirmado: `seu horário de ${ref} está confirmado.` };
  return oi + (M[status] ?? `atualização: ${ref}.`);
}

/** Telefone BR para wa.me (55 + DDD + número); vazio se inválido. */
export function waDigits(phone: string | null | undefined): string {
  const d = (phone ?? "").replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) return "55" + d;
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) return d;
  return "";
}
