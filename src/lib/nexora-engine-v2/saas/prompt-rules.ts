/** Literal prompt rules shared by native reading and semantic validation; no provider or runtime. */
import type { Entity, EntityView, Requirements, DashWidget } from "../structure";

export const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Negative scope ends at sentence boundaries; unrelated negations cannot ban a feature. */
export function excludes(prompt: string, subject: "presentation" | "plans"): boolean {
  const names = subject === "presentation" ? /\b(?:landing(?: page)?|apresentacao|pagina comercial)\b/ : /\b(?:planos?|precos? de assinatura|pricing)\b/;
  return plain(prompt).split(/[.\n;!?]+/).some((line) => {
    const negative = line.match(/\b(?:sem|nao (?:crie|criar|inclua|incluir|gere|gerar|quero|deve (?:criar|ter))|remova|exclua)\b(.+)/);
    return !!negative && names.test(negative[1] ?? "");
  });
}

export function productPurpose(prompt: string): string | null {
  const explicit = prompt.match(/(?:objetivo|prop[oó]sito|posicionamento)\s*:\s*([^\n.!?]{3,500})/i)?.[1];
  if (explicit) return explicit.trim();
  return prompt.match(/\b(?:sistema|software|plataforma)\s+(?:operacional\s+)?(?:de\s+)?gest[aã]o\s+para\s+[^\n.!?]{3,300}/i)?.[0]?.trim() ?? null;
}

/** Entity-scoped instructions, including numbered headings and inline declarations. */
export function entityContext(prompt: string, label: string): string {
  const word = escaped(label);
  const heading = new RegExp(`^(?:\\s*(?:#{1,6}\\s*|\\d+[.)]\\s*|[-*]\\s*))?${word}\\s*(?=[:(—–-]|$)`, "im").exec(prompt);
  if (heading) {
    const rest = prompt.slice(heading.index);
    // Inline "Label (campos)" declaration: its own paragraph plus sentences elsewhere naming it,
    // never the following entities' declarations.
    if (rest[heading[0].length] === "(") {
      // Numbered/bulleted siblings ("3. Viagens (") end this entity too: their instructions never leak.
      const stop = /\n\s*\n|\n(?=\s*(?:#{1,6}\s*|\d{1,3}[.)]\s*|[-*•]\s*)?[A-Za-zÀ-ú][A-Za-zÀ-ú0-9 -]{2,60}\s*\()/.exec(rest);
      if (!stop) return rest;
      const mentions = `${prompt.slice(0, heading.index)}\n${rest.slice(stop.index)}`.split(/[\n.]+/).filter((line) => new RegExp(`\\b${word}\\b`, "i").test(line));
      return [rest.slice(0, stop.index), ...mentions].join("\n");
    }
    const next = /\n\s*(?:#{1,6}\s*|\d+[.)]\s*)[^\n]+/.exec(rest.slice(rest.indexOf("\n") + 1));
    if (next) return rest.slice(0, rest.indexOf("\n") + 1 + next.index);
    // Unnumbered headings terminate the current entity section too.
    const end = /\n\s*[A-Za-zÀ-ú][A-Za-zÀ-ú0-9 -]{2,60}:\s*(?:\n|campos\b)/i.exec(rest);
    return end ? rest.slice(0, end.index) : rest;
  }
  return prompt.split(/[\n.]+/).filter((s) => new RegExp(`\\b${word}\\b`, "i").test(s)).join("\n");
}

export function explicitView(context: string): EntityView | undefined {
  const p = plain(context).replace(/\b(?:sem|nao usar)\s+(?:timeline|kanban|master[-_ ]detail|cards|tabela|calendario|agenda|pdv)/g, "");
  const match = p.match(/\b(calendario|(?:em|como|formato de|visao de)\s+agenda|timeline|linha do tempo|master[-_ ]detail|lista\s*(?:\+|e|com)\s*ficha|kanban|quadro|cards|cartoes|tabela densa|table)\b/);
  if (!match) return undefined;
  const v = match[1] ?? "";
  return /calendario|agenda/.test(v) ? "calendar" : /timeline|linha do tempo/.test(v) ? "timeline" : /master|ficha/.test(v) ? "master_detail" : /kanban|quadro/.test(v) ? "kanban" : /cards|cartoes/.test(v) ? "cards" : "table";
}

export function statusOptions(text: string): string[] {
  const quoted = [...text.matchAll(/["“']([^"”']{1,80})["”']/g)].map((m) => m[1] ?? "");
  const options = quoted.length > 1 ? quoted : text.split(/\s*(?:\/|→|->|\||;|,)\s*|\s+e\s+/i);
  return [...new Set(options.map((v) => v.trim().replace(/[.]+$/, "")))].filter((v) => v && v.length <= 80).slice(0, 8);
}

export function applyEntityInstructions(prompt: string, entity: Entity): Entity {
  // A counter asked anywhere in the prompt belongs to the sale record; other records keep their own format.
  const context = entityContext(prompt, entity.label), view = explicitView(context) ?? (/\b(?:pdv|ponto de venda|frente de caixa)\b/.test(plain(prompt)) && /^(?:vendas?|pedidos?|comandas?)(?:\s+(?:de|e|do|da|no)\s+(?:produtos?|itens|balcao|caixa|loja|pdv)(?:\s+pdv)?)?$/.test(plain(entity.label)) ? "pos" as const : undefined);
  const optionsLine = context.match(/(?:colunas|etapas|op[cç][oõ]es(?: de status)?|status)\s*(?:exatas?|reais)?\s*:\s*([^\n.)]+)/i)?.[1];
  const options = optionsLine ? statusOptions(optionsLine) : [];
  const fields = entity.fields.map((f) => (/^(status|etapa|situa[cç][aã]o)$/i.test(f.label) || f.type === "status" && !f.options?.length) && options.length >= 2 ? { ...f, type: "status" as const, options } : f);
  return { ...entity, fields, ...(view ? { view } : {}) };
}

export function requestedDashboard(prompt: string, entities: Entity[]): DashWidget[] {
  const lines = prompt.split(/[\n.!?]+/).filter((s) => /painel|dashboard|faturamento|fatur(?:ei|ou|amos)|soma|total financeiro/i.test(s));
  const dash: DashWidget[] = [];
  for (const line of lines) {
    if (!/faturamento|fatur(?:ei|ou|amos)|soma|total (?:financeiro|dos? valores|de valores)/i.test(line) || /sem\s+(?:faturamento|soma)|n[aã]o\s+(?:calcule|somar)/i.test(line)) continue;
    const monetary = entities.filter((e) => e.fields.some((f) => f.type === "money"));
    const named = monetary.filter((e) => [e.label, e.singular].some((n) => n && plain(line).includes(plain(n))));
    const targets = named.length ? named : monetary.length === 1 ? monetary : [];
    for (const e of targets) if (!dash.some((d) => d.entity === e.slug)) dash.push({ entity: e.slug, kind: "sum_money", title: `Total · ${e.label}` });
  }
  return dash.slice(0, 4);
}

export function nativeRoutes(prompt: string, entities: Entity[]): Requirements["routes"] {
  return [
    ...(!excludes(prompt, "presentation") ? [{ path: "/", view: "sobre", label: "Apresentação", auth: false }] : []),
    { path: "/conta", view: "conta", label: "Conta", auth: false },
    { path: "/painel", view: "painel", label: "Painel", auth: true },
    ...entities.map((e) => ({ path: `/${e.slug}`, view: `ent_${e.slug}`, label: e.label, auth: true })),
    ...(!excludes(prompt, "plans") && /(?:p[aá]gina|tela|se[cç][aã]o)\s+(?:de\s+)?planos|planos\s*(?:de assinatura)?\s*:/i.test(prompt) ? [{ path: "/planos", view: "planos", label: "Planos", auth: false }] : []),
  ];
}
/** Screens the owner listed ("Telas: A, B e C" or a "Telas:" heading followed by items). Only start-of-line
 * declarations count, so prose that merely mentions "telas" never becomes a menu. */
export function declaredScreens(prompt: string): string[] {
  const HEAD = /^\s*(?:#{1,6}\s*|>\s*|[-*•]\s*|\d{1,2}[.)]\s*)?(?:\*\*)?\s*(?:as\s+)?(?:telas|p[aá]ginas|menu(?:\s+principal)?)(?:\s+do\s+(?:sistema|app|saas))?(?:\s*\([^)\n]{0,40}\))?\s*(?:s[aã]o)?\s*(?:\*\*)?\s*:\s*(?:\*\*)?\s*(.*)$/i;
  const tidy = (v: string) => v.replace(/\*\*/g, "").replace(/^[\s\-–•*>#\d.)]+/, "").split(/\s*(?:[:(]|\s[—–-]\s)/)[0]?.trim().replace(/[.;,]+$/, "") ?? "";
  const out: string[] = [];
  const add = (v: string) => { const t = tidy(v); if (t.length >= 2 && t.length <= 60 && /[a-zà-ú]/i.test(t) && !out.some((o) => plain(o) === plain(t))) out.push(t); };
  // "…status (a, b). Telas: X, Y." — a list that opens after a sentence on the same line still counts.
  const lines = prompt.split(/\r?\n|(?<=[.!?])\s+(?=(?:telas|p[aá]ginas|menu)\s*:)/i);
  for (let i = 0; i < lines.length; i++) {
    const m = HEAD.exec(lines[i] ?? "");
    if (!m) continue;
    const inline = ((m[1] ?? "").split(/\.\s+(?=\p{Lu})/u)[0] ?? "").trim(); // a following sentence is not a screen
    if (inline) { for (const name of inline.replace(/[.]\s*$/, "").split(/\s*(?:,|;|\s+e\s+)\s*/i)) add(name); continue; }
    for (const raw of lines.slice(i + 1)) {
      const t = raw.trim();
      if (!t) { if (out.length) break; continue; }
      if (!/^(?:[-*•]|\d{1,2}[.)])\s+/.test(t)) break; // prose ends the list
      add(t);
    }
  }
  return out.slice(0, 24);
}

/** A declared system screen is satisfied by the native one of that kind, whatever its label. */
export function systemScreenKind(name: string): "auth" | "plans" | "dashboard" | "presentation" | null {
  const p = plain(name).trim();
  if (/^(?:login|entrar|acesso|acessar|conta|minha conta|cadastro|cadastre-se|autenticacao)$/.test(p)) return "auth";
  if (/^(?:planos?|precos?|assinaturas?|planos e precos)$/.test(p)) return "plans";
  if (/^(?:painel|dashboard|visao geral|painel geral|painel inicial)$/.test(p)) return "dashboard";
  if (/^(?:inicio|home|apresentacao|landing(?: page)?|pagina inicial)$/.test(p)) return "presentation";
  return null;
}
