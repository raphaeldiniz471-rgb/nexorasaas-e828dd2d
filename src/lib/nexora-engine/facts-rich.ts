/** Extração determinística de estruturas ricas do prompt — sem IA externa. */
import type {
  ExplicitCtaFact,
  InteractionRule,
  MenuCategoryFact,
  NavLinkFact,
  PersonFact,
  PromptSectionFact,
  ReservationFact,
} from "./types";

const clean = (value: string) => value.replace(/^\s*[-•*]+\s*/, "").replace(/\s+/g, " ").trim();
const divider = (value: string) => /^[-—–_=*\s]+$/.test(value);
const priceRx = /^R\$\s?\d+(?:[.,]\d{1,2})?$/i;
const sectionAlias: Array<[string, RegExp]> = [
  ["hero", /^hero$/i], ["about", /^(nossa hist[oó]ria|sobre(?: a barbearia)?)$/i], ["menu", /^(card[áa]pio|servi[çc]os)$/i],
  ["benefits", /^(diferenciais|benef[ií]cios)$/i], ["process", /^(experi[eê]ncia|processo|etapas|como funciona)$/i], ["chef", /^(chef|equipe|barbeiros|profissionais)$/i],
  ["gallery", /^galeria$/i], ["reservations", /^(reservas?|agendamento)$/i], ["testimonials", /^(depoimentos|avalia[çc][õo]es)$/i],
  ["cta", /^cta(?: de convers[ãa]o| final)?$/i], ["contact", /^whats?app|contato$/i],
  ["location", /^localiza[çc][ãa]o/i], ["footer", /^(footer|rodap[eé])$/i], ["header", /^(header|cabe[çc]alho)$/i],
  ["mobile", /^mobile$/i], ["desktop", /^desktop$/i], ["ux", /^ux(?: e convers[ãa]o)?$/i],
];

function headingKey(line: string): string | null {
  const text = clean(line)
    .replace(/^\d{1,2}[.)-]?\s*/, "")
    .replace(/\s*\(\s*\d+\s+[^)]*\)\s*[:.]?$/, "")
    .replace(/[:.]$/, "");
  if (!text || text.length > 48 || /[.!?]$/.test(text)) return null;
  if (text !== text.toUpperCase()) return null;
  return sectionAlias.find(([, rx]) => rx.test(text))?.[0] ?? null;
}

export function parsePromptSections(prompt: string): PromptSectionFact[] {
  const lines = prompt.split(/\n/);
  const out: PromptSectionFact[] = [];
  let current: PromptSectionFact | null = null;
  for (const raw of lines) {
    const line = clean(raw);
    if (!line || divider(line)) continue;
    const key = headingKey(line);
    if (key) {
      current = { key, title: line.replace(/:$/, ""), lines: [], order: out.length };
      out.push(current);
      continue;
    }
    // Cabeçalho com conteúdo na MESMA linha: 'SOBRE: "Mais do que um corte."'
    const inline = line.match(/^([^:]{2,48}):\s*(.+)$/);
    const inlineKey = inline ? headingKey(`${inline[1]!}:`) : null;
    if (inline && inlineKey) {
      current = { key: inlineKey, title: clean(inline[1]!), lines: [inline[2]!], order: out.length };
      out.push(current);
      continue;
    }
    if (current) current.lines.push(line);
  }
  return out;
}

export function parseMenuCategories(prompt: string): MenuCategoryFact[] {
  const blocks = parsePromptSections(prompt).filter((s) => s.key === "menu");
  const block = blocks.find((item) => item.lines.some((line) => priceRx.test(line))) ?? blocks[0];
  if (!block) return [];
  const categories: MenuCategoryFact[] = [];
  let category: MenuCategoryFact | null = null;
  for (let i = 0; i < block.lines.length; i++) {
    const line = block.lines[i]!;
    const upper = line === line.toUpperCase() && /^[A-ZÀ-Ý][A-ZÀ-Ý\s/&-]{2,30}$/.test(line) && !priceRx.test(line);
    if (upper) {
      category = { name: line, items: [] };
      categories.push(category);
      continue;
    }
    if (!category || priceRx.test(line) || /^(criar|dividir|cada item|adicionar|fotografia|bot[aã]o)/i.test(line)) continue;
    const description = block.lines[i + 1];
    const price = block.lines[i + 2];
    if (description && price && priceRx.test(price) && !headingKey(description)) {
      category.items.push({ name: line, description, price, category: category.name, raw: `${line} | ${description} | ${price}` });
      i += 2;
    }
  }
  return categories.filter((item) => item.items.length > 0);
}

export function parsePeople(prompt: string): PersonFact[] {
  const block = parsePromptSections(prompt).find((s) => s.key === "chef");
  if (!block) return [];
  const quote = block.lines.find((line) => /^[“"]/.test(line))?.replace(/^[“"]|[”"]$/g, "") ?? null;
  const name = block.lines.find((line) => /^(?:chef\s+)[A-ZÀ-Ý][a-zà-ÿ]+\s+[A-ZÀ-Ý][A-Za-zÀ-ÿ]+$/i.test(line))
    ?? block.lines.find((line) => /^[A-ZÀ-Ý][a-zà-ÿ]+\s+[A-ZÀ-Ý][A-Za-zÀ-ÿ]+$/.test(line));
  if (!name) return [];
  return [{ name: name.replace(/^chef\s+/i, ""), role: /chef/i.test(name) || block.key === "chef" ? "Chef" : block.title, quote, imageRequest: block.lines.find((line) => /fotografia|foto|imagem/i.test(line)) ?? null }];
}

export function parseReservations(prompt: string): ReservationFact[] {
  const lines = parsePromptSections(prompt).filter((s) => s.key === "reservations").flatMap((s) => s.lines);
  if (!lines.length) return [];
  const out: ReservationFact[] = [];
  for (let i = 0; i < lines.length - 1; i++) {
    const label = lines[i]!;
    const schedule = lines[i + 1]!;
    if (/\d{1,2}:\d{2}\s*[—–-]\s*\d{1,2}:\d{2}/.test(schedule) && !/texto|bot[aã]o|mensagem/i.test(label)) {
      out.push({ label, schedule, raw: `${label}: ${schedule}` });
      i++;
    }
  }
  return out;
}

export function parseExplicitCtas(prompt: string): ExplicitCtaFact[] {
  const labels: ExplicitCtaFact[] = [];
  const lines = prompt.split(/\n/).map(clean).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    if (!/^(cta|bot[aã]o|bot[õo]es)/i.test(lines[i]!)) continue;
    const label = lines.slice(i + 1).find((line) => line.length > 2 && line.length < 70 && !/^(texto|mensagem|adicionar|abrir)/i.test(line));
    if (label) labels.push({ label, message: null, target: /whats/i.test(prompt) ? "whatsapp" : "anchor", scope: null });
  }
  const message = prompt.match(/(?:mensagem|com a mensagem)\s*:\s*[“"]([^”"]+)[”"]/i)?.[1] ?? null;
  if (message) {
    const wa = [...labels].reverse().find((item) => /whats|reserv/i.test(item.label)) ?? labels.at(-1);
    if (wa) { wa.message = message; wa.target = "whatsapp"; }
    else labels.push({ label: "WhatsApp", message, target: "whatsapp", scope: "contact" });
  }
  return Array.from(new Map(labels.map((item) => [item.label.toLowerCase(), item])).values());
}

export function parseNavigation(prompt: string): NavLinkFact[] {
  const block = parsePromptSections(prompt).find((s) => s.key === "header");
  if (!block) return [];
  const menuAt = block.lines.findIndex((line) => /^menu:?$/i.test(line));
  if (menuAt < 0) return [];
  const tail = block.lines.slice(menuAt + 1);
  const stop = tail.findIndex((line) => /^(cta|bot[aã]o)/i.test(line));
  return tail.slice(0, stop < 0 ? undefined : stop).filter((line) => line.length < 50).map((label) => ({ label, href: `#${label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}` }));
}

export function parseGalleryRequests(prompt: string): string[] {
  return parsePromptSections(prompt).find((s) => s.key === "gallery")?.lines.filter((line) => !/^(criar|mostrar|n[aã]o utilizar)/i.test(line)) ?? [];
}

export function parseInteractionRules(prompt: string): InteractionRule[] {
  const rules: InteractionRule[] = [];
  const add = (viewport: InteractionRule["viewport"], trigger: string, behavior: string) => rules.push({ viewport, trigger, behavior });
  if (/menu compacto|menu hamb[uú]rguer/i.test(prompt)) add("mobile", "navigation", "compact-menu");
  if (/cta.+sempre.+(?:vis[ií]vel|f[aá]cil)/i.test(prompt)) add("mobile", "primary-cta", "persistent-access");
  if (/anima[çc][õo]es? de entrada.+scroll/i.test(prompt)) add("all", "scroll", "reveal-on-entry");
  if (/hover/i.test(prompt)) add("desktop", "interactive", "hover");
  if (/focus/i.test(prompt)) add("all", "interactive", "focus");
  if (/active/i.test(prompt)) add("all", "interactive", "active");
  return rules;
}