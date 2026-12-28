/**
 * Configurações do dono aplicadas depois da criação (puro): chave Pix e cupons
 * mudam só o bloco de dados `#nx-data` do app de delivery — o resto do HTML fica intacto.
 */
import { PIX_ASK, parsePixKey } from "./pix";
import { extractOps, type AppCoupon } from "./app-blueprint";

const DATA_RE = /(<script type="application\/json" id="nx-data">)([\s\S]*?)(<\/script>)/;

type DeliveryData = { pays?: string[]; ops?: { pixKey?: string; city?: string; coupons?: AppCoupon[] } };

function read(html: string): DeliveryData | null {
  if (!/data-app="delivery"/.test(html)) return null;
  const m = html.match(DATA_RE);
  if (!m) return null;
  try { return JSON.parse(m[2]) as DeliveryData; } catch { return null; }
}

/** App aceita Pix mas ainda não tem chave → pedir no chat. */
export function needsPixKey(html: string): boolean {
  const d = read(String(html ?? ""));
  return !!d && (d.pays ?? []).includes("Pix") && !d.ops?.pixKey;
}

export type OwnerSettings = { pixKey?: string; coupons?: AppCoupon[] };

/** Lê o que o dono quer mudar. A chave só é aceita se a mensagem falar de Pix ou responder ao pedido da chave. */
export function parseOwnerSettings(message: string, lastAssistant: string): OwnerSettings | null {
  const msg = String(message ?? "");
  const out: OwnerSettings = {};
  if (/\bpix\b/i.test(msg) || String(lastAssistant ?? "").includes(PIX_ASK)) {
    const k = parsePixKey(msg);
    if (k) out.pixKey = k;
  }
  const cps = extractOps(msg).coupons;
  if (cps.length) out.coupons = cps;
  return out.pixKey || out.coupons ? out : null;
}

/** Devolve o HTML com as configurações aplicadas, ou null se não for app de delivery. */
export function applyOwnerSettings(html: string, s: OwnerSettings): string | null {
  const d = read(String(html ?? ""));
  if (!d) return null;
  const ops = { ...(d.ops ?? {}) };
  if (s.pixKey) ops.pixKey = s.pixKey;
  if (s.coupons?.length) {
    const map = new Map((ops.coupons ?? []).map((c) => [c.code, c]));
    for (const c of s.coupons) map.set(c.code, c);
    ops.coupons = [...map.values()].slice(0, 20);
  }
  const pays = d.pays ?? [];
  const next = { ...d, ops, pays: pays.includes("Pix") ? pays : ["Pix", ...pays] };
  const json = JSON.stringify(next).replace(/</g, "\\u003c");
  return html.replace(DATA_RE, (_a, o: string, _b, c: string) => o + json + c);
}

export function ownerSettingsReply(s: OwnerSettings): string {
  const parts: string[] = [];
  if (s.pixKey) parts.push(`Chave Pix **${s.pixKey}** configurada. O QR Code e o código copia e cola já saem com o valor exato de cada pedido.`);
  if (s.coupons?.length) parts.push(`Cupom ${s.coupons.map((c) => `**${c.code}** (${c.kind === "pct" ? `${c.value}%` : `R$ ${c.value.toFixed(2).replace(".", ",")}`}${c.min != null ? ` acima de R$ ${c.min.toFixed(2).replace(".", ",")}` : ""})`).join(", ")} ativo.`);
  return parts.join("\n\n") + "\n\nO aplicativo já foi atualizado. Para trocar a chave ou criar outro cupom, é só me mandar aqui a qualquer momento.";
}

export { PIX_ASK };

/** Pergunta de acesso feita pelo editor depois que o app com login fica pronto. */
export const ACCESS_ASK = "Seu aplicativo já tem **Entrar / Criar conta**. Você (quem criou o projeto) já é o **dono** e vê o painel com métricas, pedidos e entregadores. Quer dar acesso a mais alguém? Me mande assim:\n\n- dono: email@exemplo.com senha 123456\n- administrador: email@exemplo.com senha 123456\n\nQuem não for dono nem administrador vê só o cardápio, favoritos e os próprios pedidos com o mapa da entrega.";

/** App com contas (login no próprio app) → pode receber papéis de dono/admin. */
export function needsOwnerAccess(html: string): boolean {
  const h = String(html ?? "");
  return /data-app="delivery"/.test(h) && /"cloud":\{"url"/.test(h);
}

export function accessReply(res: Array<{ email: string; role: string; status: string }>): string {
  const lb = (r: string) => (r === "owner" ? "dono" : "administrador");
  const ok = res.filter((x) => x.status === "criada" || x.status === "existente");
  const bad = res.filter((x) => !ok.includes(x));
  const parts: string[] = [];
  if (ok.length) parts.push("Acesso liberado: " + ok.map((x) => `**${x.email}** como ${lb(x.role)}`).join(", ") + ". Essa pessoa entra pelo botão **Conta** do aplicativo e já vê o **Painel**.");
  if (bad.length) parts.push("Não consegui liberar " + bad.map((x) => `**${x.email}**`).join(", ") + (bad.some((x) => x.status === "sem_senha") ? ": essa conta ainda não existe — me mande junto uma senha (mínimo 6 caracteres) ou peça para ela criar a conta no app e me envie o e-mail de novo." : ". Tente novamente em instantes."));
  return parts.join("\n\n");
}
