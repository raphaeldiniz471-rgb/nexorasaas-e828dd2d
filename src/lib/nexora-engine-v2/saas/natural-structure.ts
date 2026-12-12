/** Conservative prose extraction: actions identify records; literal lists identify fields. No niche templates. */
import type { Entity, Field } from "../structure";
import { structurePrompt } from "./prompt-layers";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const singular = (s: string) => /^(?:férias|ônibus|lápis|pires|atlas)$/i.test(s) ? s : s.replace(/ões$/i, "ão").replace(/ais$/i, "al").replace(/eis$/i, "el").replace(/ens$/i, "em").replace(/([rz])es$/i, "$1").replace(/s$/i, "");
/** "Cada frete tem…" names one item; the menu shows the list. Only regular endings; anything else stays as written. */
const plural = (s: string) => { const at = s.search(/\s+(?:de|da|do)\s/i), head = at > 0 ? s.slice(0, at) : s, rest = at > 0 ? s.slice(at) : ""; return (/ão$/i.test(head) ? head.replace(/ão$/i, "ões") : /[rz]$/i.test(head) ? head + "es" : /al$/i.test(head) ? head.replace(/al$/i, "ais") : /el$/i.test(head) ? head.replace(/el$/i, "eis") : /m$/i.test(head) ? head.replace(/m$/i, "ns") : /[aeiouáéíóú]$/i.test(head) ? head + "s" : head) + rest; };
const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const NO_ENTITY = /^(?:sistema|saas|app|aplicativo|plataforma|tela|botão|menu|cor|layout|tema|fonte|dados|informações|conta|usuário)\b/i;

/** A command or requirement sentence cannot name a record, even before a literal list. */
export const isEntityName = (name: string) => !/\b(?:cada|deve|devem|possuir|precisa|precisam|permitir|permita|desenvolva|implemente|inclua|crie|criar|quero|queremos|será|serão|totalmente)\b/i.test(name)
  && !/^(?:cadastrar|cadastre|executar|execute|verificar|verifique|testar|validar|valide|simular|simule|diretrizes|requisitos|instruções|instrucoes|cenário|cenario|homologação|homologacao)\b|^teste$/i.test(name.trim());

/** Resolve explicit selections against the combined declared/prose records, never invent a parent. */
export function selectionFields(entities: Entity[], prompt: string, slug: (text: string) => string): void {
  for (const e of entities) {
    const re = new RegExp(`(?:${escaped(e.label)}|${escaped(e.singular)})\\b[^.;\\n]{0,60}?\\b(?:escolhendo|selecionando|vinculad[oa]s?\\s+(?:a|ao|à))\\s+(?:(?:o|a|um|uma)\\s+)?([^,.;\\n]+)`, "gi");
    for (const m of prompt.matchAll(re)) {
      if (/\b(?:não|sem)\b/i.test(m[0].slice(0, m[0].indexOf(m[1] ?? "")))) continue;
      const target = (m[1] ?? "").split(/\s+(?:com|e)\s+/i)[0]?.trim() ?? "";
      const hits = entities.filter((p) => p !== e && [p.label, p.singular].some((n) => slug(n) === slug(target)));
      const parent = hits.length === 1 ? hits[0] : undefined;
      if (parent && !e.fields.some((f) => slug(f.label) === slug(parent.singular) || slug(f.label) === slug(parent.label))) e.fields.push({ name: slug(parent.singular), label: parent.singular, type: "text", required: false });
    }
  }
}

const VERB = "(?:cadastr|registr|armazen|agend|marc|cri|ger|lanç|anot|control|guard|salv|acompanh)(?:o|a|ar|am)|faço|faz|fazem|tenho|temos";
const END = `(?=,?\\s+e\\s+(?:${VERB})\\b|[.;\\n]|$)`;
/** "Os clientes marcam visitas": the word right before an action is who acts, not a record. */
export const isActor = (text: string, end: number) => new RegExp(`^\\s+(?:${VERB})\\b`, "i").test(text.slice(end));

/** `spans` receives the source ranges already read, so lexical fallbacks do not re-read words inside them. */
export function naturalEntities(prompt: string, read: (text: string) => Field[], slug: (text: string) => string, spans: Array<[number, number]> = []): Entity[] {
  prompt = structurePrompt(prompt);
  const out: Entity[] = [];
  const patterns = [
    new RegExp(`\\b(?:${VERB})\\s+(?:(?:os?|as?|meus?|minhas?)\\s+)?([a-zà-ú][a-zà-ú -]{1,55}?)\\s+(?:escolhendo|selecionando)\\s+([^.;\\n]+?)${END}`, "gi"),
    new RegExp(`\\b(?:${VERB})\\s+(?:(?:os?|as?|meus?|minhas?)\\s+)?([a-zà-ú][a-zà-ú -]{1,55}?)(?:\\s+(?:com|contendo|incluindo)|\\s*:)\\s+([^.;\\n]+?)${END}`, "gi"),
    new RegExp(`\\b(?:cada|um|uma)\\s+([a-zà-ú][a-zà-ú -]{1,55}?)\\s+(?:tem|terá|deve ter|possui)\\s+([^.;\\n]+?)${END}`, "gi"),
    new RegExp(`\\b(?:cadastro|registro|gestão|controle)\\s+de\\s+([a-zà-ú][a-zà-ú -]{1,55}?)\\s+com\\s+([^.;\\n]+?)${END}`, "gi"),
  ];
  // "Férias de cada colaborador com início e fim": the record, who it belongs to and its fields; "Colaboradores com nome e cargo" opens a sentence.
  const owned = new RegExp(`\\b([a-zà-ú]+(?:\\s+de\\s+[a-zà-ú]+)?)\\s+de\\s+cada\\s+([a-zà-ú]+)\\s+com\\s+([^.;\\n]+?)${END}`, "gi");
  const opening = new RegExp(`(?:^|[.\\n]\\s*)([a-zà-ú]+s(?:\\s+de\\s+[a-zà-ú]+)?)\\s+com\\s+([^.;\\n]+?)${END}`, "gi");
  const found: Array<{ at: number; len: number; name: string; list: string; parent?: string; one?: boolean }> = [];
  for (const m of prompt.matchAll(owned)) found.push({ at: m.index ?? 0, len: m[0].length, name: m[1] ?? "", list: m[3] ?? "", parent: m[2] ?? "" });
  patterns.forEach((re, i) => { for (const m of prompt.matchAll(re)) found.push({ at: m.index ?? 0, len: m[0].length, name: m[1] ?? "", list: m[2] ?? "", one: i === 2 }); });
  for (const m of prompt.matchAll(opening)) found.push({ at: m.index ?? 0, len: m[0].length, name: m[1] ?? "", list: m[2] ?? "" });
  for (const hit of found) {
    if (spans.some(([a, b]) => hit.at < b && hit.at + hit.len > a)) continue; // one reading per stretch of text
    const m = { index: hit.at, 0: " ".repeat(hit.len), 1: hit.name, 2: hit.list };
    // "agenda de consultas e financeiro" is a noun list, not an action over one record.
    const name = (m[1] ?? "").trim().replace(/\s+(?:pr[oa]s?|para\s+(?:os?|as?))\s+.*$/i, ""); // "orçamentos pros clientes": the recipient is not the record
    if (!name || !isEntityName(name) || name.split(/\s+/).length > 5 || /^(?:de|do|da)\s|\se\s/i.test(name) || NO_ENTITY.test(name) || /\b(?:não|sem)\s+(?:quero\s+)?$/i.test(prompt.slice(Math.max(0, (m.index ?? 0) - 20), m.index))) continue;
    const fields = naturalFields(m[2] ?? "", read, slug);
    if (!fields.length) continue;
    if (hit.parent && !fields.some((f) => slug(f.label) === slug(hit.parent ?? ""))) fields.unshift({ name: slug(hit.parent), label: cap(hit.parent.toLowerCase()), type: "text", required: false });
    spans.push([m.index ?? 0, (m.index ?? 0) + m[0].length]);
    const label = hit.one ? plural(cap(name.toLowerCase())) : cap(name.toLowerCase()), one = hit.one ? cap(name.toLowerCase()) : singular(label);
    const existing = out.find((e) => slug(e.singular) === slug(one));
    if (existing) { for (const f of fields) if (!existing.fields.some((x) => x.name === f.name)) existing.fields.push(f); }
    else out.push({ slug: slug(label), label, singular: one, fields });
  }
  selectionFields(out, prompt, slug);
  return out;
}

function naturalFields(text: string, read: (text: string) => Field[], slug: (text: string) => string): Field[] {
  // Keep comma-separated workflow alternatives together, rather than interpreting them as columns.
  // "status (solicitada, aprovada)" and "o que pediu" are literal: options stay with their field, the phrase stays a column.
  text = text.replace(/\b([a-zà-ú]{3,20})\s*\(([^()]{3,200})\)/gi, "$1: $2").replace(/\bo que\s+(?=[a-zà-ú])/gi, "\u0001");
  const status = text.match(/\bse\s+(?:(?:já|ele|ela)\s+)*(?:está|esta|tá|ta|estão|é|foi|foram|fica|ficou)\s+([^.;]+)$/i);
  const base = (status ? text.slice(0, status.index) : text).replace(/\s*(?:,|\be)\s*$/i, "");
  const normalized = base.replace(/\bdata\s+e\s+horário\b/gi, "Data e hora").replace(/\b(?:escolhendo|selecionando)\s+(?:o|a)\s+/gi, "").replace(/^(?:os\s+campos|campos)\s+/i, "").replace(/(^|,\s*|\s+e\s+)(?:com\s+)?(?:o|a|os|as)\s+/gi, "$1").replace(/,\s*com\s+/gi, ", ");
  const fields = read(normalized).filter((f) => !/^(?:ver|quero|queria|poder|para|pra|que|quando|onde)\b|\s(?:se|que|vai|vão|pode|podem|deve|devem)\s/i.test(f.label)); // an intention or an action ("alunos se matriculam") is not a column
  for (const f of fields) if (f.label.includes("\u0001")) f.label = f.label.replace("\u0001", "O que ");
  if (status) {
    const options = [...new Set((status[1] ?? "").split(/\s+ou\s+|,|\s+e\s+/i).map((s) => cap(s.trim())).filter((s) => s && s.length <= 80))].slice(0, 8);
    if (options.length >= 2) fields.push({ name: slug("Status"), label: "Status", type: "status", required: false, options });
  }
  return fields;
}