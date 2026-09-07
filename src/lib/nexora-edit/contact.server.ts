/**
 * NEXORA — CONTACT & WHATSAPP ENGINE (Edit Engine V53).
 *
 * Resolve qualquer pedido de contato em linguagem natural:
 *  "adiciona meu whatsapp 21 99700-2538 nas informações de contato"
 *  "coloca um botão que leva pro whatsapp 21997002538"
 *  "troca o e-mail para contato@x.com", "muda o telefone", "põe o endereço"
 *
 * Atualiza TODOS os pontos do site (links, textos visíveis, rodapé, botões) e,
 * quando não existir ponto de contato, cria um botão com a chamada certa
 * conforme o contexto do site (agendar, orçamento, comprar, falar).
 */

export type ContactKind = "whatsapp" | "phone" | "email" | "address" | "instagram";

export type ContactIntent = {
  kind: ContactKind;
  /** valor cru informado (número, e-mail, @perfil, endereço) */
  value: string;
  /** o pedido menciona explicitamente criar um botão / link */
  wantsButton: boolean;
  /** ação desejada, quando dita ("agendar", "orçamento", "comprar"...) */
  action?: string | null;
};

const deburr = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function normalizeBrPhone(raw: string): string {
  let d = (raw || "").replace(/\D+/g, "").replace(/^0+/, "");
  if (!d) return "";
  if (d.length >= 10 && d.length <= 11) d = `55${d}`;
  if (d.length < 12 || d.length > 15) return d.length >= 10 ? d : "";
  return d;
}

export function prettyBrPhone(digits: string): string {
  const d = digits.replace(/\D/g, "");
  if (d.length >= 12 && d.startsWith("55")) {
    const ddd = d.slice(2, 4);
    const rest = d.slice(4);
    const head = rest.length > 8 ? rest.slice(0, rest.length - 4) : rest.slice(0, rest.length - 4);
    return `+55 (${ddd}) ${head}-${rest.slice(-4)}`;
  }
  return digits;
}

/** Detecta um pedido de contato. Retorna null quando não for o caso. */
export function parseContactIntent(prompt: string): ContactIntent | null {
  const flat = deburr(prompt);
  const wantsButton = /\b(bot(ao|oes)|link|cta|redirecion\w*|direcion\w*|leve para|levar para|clicar)\b/.test(flat);

  const email = /[\w.+-]+@[\w-]+\.[\w.]{2,}/.exec(prompt)?.[0] ?? null;
  const phoneRaw = /(?:\+?55[\s.-]*)?\(?\d{2}\)?[\s.-]*9?\d{4}[\s.-]?\d{4}/.exec(prompt)?.[0] ?? null;
  const insta = /@([a-z0-9._]{3,30})\b/i.exec(prompt)?.[1] ?? null;

  const mentionsWa = /\b(whatsapp|whats|wpp|zap|zapzap)\b/.test(flat);
  const mentionsPhone = /\b(telefone|fone|celular|ligar|liga)\b/.test(flat);
  const mentionsMail = /\b(e-?mail|email)\b/.test(flat);
  const mentionsAddr = /\b(endereco|localizacao|rua |avenida|av\.)\b/.test(flat);
  const mentionsContact = /\b(contato|informacoes de contato|fale conosco)\b/.test(flat);

  const action =
    /\bagend\w*|marcar hor\w*|reserv\w*/.test(flat)
      ? "agendar"
      : /\borcament\w*|cotac\w*/.test(flat)
        ? "orçamento"
        : /\bcompr\w*|pedid\w*|encomend\w*/.test(flat)
          ? "comprar"
          : /\bduvida|informac\w*|saber mais/.test(flat)
            ? "informações"
            : null;

  if (mentionsWa && phoneRaw) return { kind: "whatsapp", value: phoneRaw, wantsButton, action };
  if (mentionsMail && email) return { kind: "email", value: email, wantsButton, action };
  if ((mentionsPhone || (mentionsContact && !mentionsWa)) && phoneRaw && !mentionsWa)
    return { kind: "phone", value: phoneRaw, wantsButton, action };
  if (mentionsContact && phoneRaw) return { kind: "whatsapp", value: phoneRaw, wantsButton, action };
  if (mentionsContact && email) return { kind: "email", value: email, wantsButton, action };
  if (/\binstagram\b/.test(flat) && insta) return { kind: "instagram", value: insta, wantsButton, action };
  if (mentionsAddr && /\b(rua|avenida|av\.|numero|bairro)\b/.test(flat)) {
    const addr = prompt.replace(/^.*?\b(endereco|endereço|localiza[cç][aã]o)\b[:\s-]*/i, "").trim();
    if (addr.length > 6) return { kind: "address", value: addr, wantsButton, action };
  }
  return null;
}

/** Lê o site para descobrir o nome e a ação principal (agendar, comprar...). */
function siteContext(html: string): { name: string; action: string } {
  const flat = deburr(html.replace(/<[^>]+>/g, " ").slice(0, 20000));
  const name =
    /<title[^>]*>([\s\S]{2,80}?)<\/title>/i.exec(html)?.[1]?.split(/[|—–-]/)[0]?.trim() ??
    /<h1[^>]*>([\s\S]{2,80}?)<\/h1>/i.exec(html)?.[1]?.replace(/<[^>]+>/g, "").trim() ??
    "";
  const action = /\bagend\w*|hor[aá]rio|reserv\w*|consult\w*/.test(flat)
    ? "agendar"
    : /\bcompr\w*|carrinho|loja|produtos?\b/.test(flat)
      ? "comprar"
      : /\borcament\w*/.test(flat)
        ? "orçamento"
        : "falar";
  return { name: name.slice(0, 60), action };
}

function waMessage(action: string, name: string): string {
  const site = name ? ` da ${name}` : "";
  switch (action) {
    case "agendar":
      return `Olá! Vim pelo site${site} e quero agendar um horário.`;
    case "comprar":
      return `Olá! Vim pelo site${site} e quero fazer um pedido.`;
    case "orçamento":
      return `Olá! Vim pelo site${site} e quero um orçamento.`;
    case "informações":
      return `Olá! Vim pelo site${site} e quero mais informações.`;
    default:
      return `Olá! Vim pelo site${site} e quero falar com vocês.`;
  }
}

function buttonLabel(action: string): string {
  switch (action) {
    case "agendar":
      return "Agendar pelo WhatsApp";
    case "comprar":
      return "Pedir pelo WhatsApp";
    case "orçamento":
      return "Pedir orçamento no WhatsApp";
    default:
      return "Falar no WhatsApp";
  }
}

const WA_BTN_MARK = 'data-nx-wa="1"';

function waButtonHtml(href: string, label: string): string {
  return (
    `<a ${WA_BTN_MARK} href="${href}" target="_blank" rel="noopener noreferrer" ` +
    `style="display:inline-flex;align-items:center;gap:8px;background:#25D366;color:#fff;` +
    `padding:14px 22px;border-radius:999px;font-weight:700;text-decoration:none;margin:12px 8px 12px 0;">` +
    `${label}</a>`
  );
}

export type ContactApplyResult = { html: string; ok: boolean; detail: string; changes: number };

/** Aplica a informação de contato em todo o site. */
export function applyContact(html: string, intent: ContactIntent): ContactApplyResult {
  let out = html;
  let changes = 0;
  const ctx = siteContext(html);
  const action = intent.action ?? ctx.action;

  if (intent.kind === "whatsapp" || intent.kind === "phone") {
    const digits = normalizeBrPhone(intent.value);
    if (!digits) return { html, ok: false, detail: "Número de telefone inválido", changes: 0 };
    const pretty = prettyBrPhone(digits);
    const waHref = `https://wa.me/${digits}?text=${encodeURIComponent(waMessage(action, ctx.name))}`;
    const telHref = `tel:+${digits}`;
    const target = intent.kind === "whatsapp" ? waHref : telHref;

    // 1) Todos os links de WhatsApp / telefone existentes passam a apontar para o novo número.
    out = out.replace(
      /href\s*=\s*(["'])(?:https?:\/\/(?:api\.)?wa(?:\.me|tsapp)[^"']*|https?:\/\/api\.whatsapp\.com\/send[^"']*|whatsapp:[^"']*)\1/gi,
      (_m, q: string) => {
        changes += 1;
        return `href=${q}${waHref}${q}`;
      },
    );
    out = out.replace(/href\s*=\s*(["'])tel:[^"']*\1/gi, (_m, q: string) => {
      changes += 1;
      return `href=${q}${telHref}${q}`;
    });

    // 2) Números visíveis no texto (qualquer formatação) viram o novo número.
    const visible = /(>[^<]*?)((?:\+?55\s*)?\(?\d{2}\)?[\s.-]*9?\d{4}[\s.-]?\d{4})/g;
    out = out.replace(visible, (full, head: string, num: string) => {
      if (normalizeBrPhone(num) === digits) return full;
      changes += 1;
      return `${head}${pretty}`;
    });

    // 3) Garantir presença: botão de WhatsApp quando pedido ou quando não há link algum.
    const hasWaLink = /wa\.me\//i.test(out);
    if (intent.kind === "whatsapp" && (intent.wantsButton || !hasWaLink)) {
      const btn = waButtonHtml(waHref, buttonLabel(action));
      const contact =
        /<section\b[^>]*(?:id|class|data-nx-role)\s*=\s*["'][^"']*(contato|contact)[^"']*["'][^>]*>[\s\S]*?<\/section>/i.exec(out)?.[0] ??
        /<footer\b[\s\S]*?<\/footer>/i.exec(out)?.[0] ??
        null;
      if (contact) {
        const injected = contact.replace(/<\/(section|footer)>\s*$/i, (m) => `${btn}</${m.replace(/[</>]/g, "")}>`);
        out = out.replace(contact, injected);
      } else if (/<\/body>/i.test(out)) {
        out = out.replace(/<\/body>/i, `<div style="text-align:center;padding:24px;">${btn}</div></body>`);
      }
      changes += 1;
    }

    if (!changes) return { html: out, ok: false, detail: "O site já usa esse contato", changes: 0 };
    return {
      html: out,
      ok: true,
      detail:
        intent.kind === "whatsapp"
          ? `WhatsApp ${pretty} aplicado nos contatos e botões (${changes} pontos)`
          : `Telefone ${pretty} atualizado (${changes} pontos)`,
      changes,
    };
  }

  if (intent.kind === "email") {
    const mail = intent.value.trim();
    out = out.replace(/href\s*=\s*(["'])mailto:[^"']*\1/gi, (_m, q: string) => {
      changes += 1;
      return `href=${q}mailto:${mail}${q}`;
    });
    out = out.replace(/(>[^<]*?)([\w.+-]+@[\w-]+\.[\w.]{2,})/g, (full, head: string, cur: string) => {
      if (cur.toLowerCase() === mail.toLowerCase()) return full;
      changes += 1;
      return `${head}${mail}`;
    });
    if (!changes && /<\/body>/i.test(out)) {
      out = out.replace(
        /<\/body>/i,
        `<div style="text-align:center;padding:16px;"><a href="mailto:${mail}">${mail}</a></div></body>`,
      );
      changes = 1;
    }
    return changes
      ? { html: out, ok: true, detail: `E-mail atualizado para ${mail}`, changes }
      : { html: out, ok: false, detail: "O site já usa esse e-mail", changes: 0 };
  }

  if (intent.kind === "instagram") {
    const user = intent.value.replace(/^@/, "");
    const href = `https://instagram.com/${user}`;
    out = out.replace(/href\s*=\s*(["'])https?:\/\/(?:www\.)?instagram\.com\/[^"']*\1/gi, (_m, q: string) => {
      changes += 1;
      return `href=${q}${href}${q}`;
    });
    out = out.replace(/(>[^<]*?)@[a-z0-9._]{3,30}/gi, (full, head: string) => {
      changes += 1;
      return `${head}@${user}`;
    });
    return changes
      ? { html: out, ok: true, detail: `Instagram atualizado para @${user}`, changes }
      : { html: out, ok: false, detail: "Não encontrei onde colocar o Instagram", changes: 0 };
  }

  // Endereço
  const addr = intent.value.replace(/[<>]/g, "").trim();
  const addrRe = /(>[^<]{0,40}?)((?:Rua|Av\.?|Avenida|Travessa|Alameda)\s[^<]{6,120})/i;
  if (addrRe.test(out)) {
    out = out.replace(new RegExp(addrRe.source, "gi"), (_m, head: string) => {
      changes += 1;
      return `${head}${addr}`;
    });
  } else if (/<\/footer>/i.test(out)) {
    out = out.replace(/<\/footer>/i, `<p>${addr}</p></footer>`);
    changes = 1;
  }
  return changes
    ? { html: out, ok: true, detail: `Endereço atualizado`, changes }
    : { html: out, ok: false, detail: "Não encontrei onde colocar o endereço", changes: 0 };
}

export const __test = { esc };
