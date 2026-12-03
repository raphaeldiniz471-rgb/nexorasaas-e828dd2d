/** Conservative prose extraction: actions identify records; literal lists identify fields. No niche templates. */
import type { Entity, Field } from "../structure";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const singular = (s: string) => s.replace(/ões$/i, "ão").replace(/ais$/i, "al").replace(/eis$/i, "el").replace(/s$/i, "");
const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const NO_ENTITY = /^(?:sistema|saas|app|aplicativo|plataforma|tela|botão|menu|cor|layout|tema|fonte|dados|informações|conta|usuário)\b/i;

export function naturalEntities(prompt: string, read: (text: string) => Field[], slug: (text: string) => string): Entity[] {
  const out: Entity[] = [];
  const patterns = [
    /\b(?:agend(?:o|a|ar|am)|marc(?:o|a|ar|am)|registr(?:o|a|ar|am))\s+(?:(?:os?|as?|meus?|minhas?)\s+)?([a-zà-ú][a-zà-ú -]{1,55}?)\s+(?:escolhendo|selecionando)\s+([^.;\n]+)/gi,
    /\b(?:cadastr(?:o|a|ar|am)|registr(?:o|a|ar|am)|armazen(?:o|a|ar)|agend(?:o|a|ar|am)|marc(?:o|a|ar|am)|cri(?:o|a|ar|am))\s+(?:(?:os?|as?|meus?|minhas?)\s+)?([a-zà-ú][a-zà-ú -]{1,55}?)\s+(?:com|contendo|incluindo)\s+([^.;\n]+)/gi,
    /\b(?:cada|um|uma)\s+([a-zà-ú][a-zà-ú -]{1,55}?)\s+(?:tem|terá|deve ter|possui)\s+([^.;\n]+)/gi,
    /\b(?:cadastro|registro|gestão|controle)\s+de\s+([a-zà-ú][a-zà-ú -]{1,55}?)\s+com\s+([^.;\n]+)/gi,
  ];
  for (const re of patterns) for (const m of prompt.matchAll(re)) {
    const name = (m[1] ?? "").trim().replace(/^(?:de|do|da)\s+/i, "");
    if (!name || name.split(/\s+/).length > 5 || NO_ENTITY.test(name) || /\b(?:não|sem)\s+(?:quero\s+)?$/i.test(prompt.slice(Math.max(0, (m.index ?? 0) - 20), m.index))) continue;
    const fields = naturalFields(m[2] ?? "", read, slug);
    if (!fields.length) continue;
    const label = cap(name.toLowerCase()), one = singular(label);
    const existing = out.find((e) => slug(e.singular) === slug(one));
    if (existing) { for (const f of fields) if (!existing.fields.some((x) => x.name === f.name)) existing.fields.push(f); }
    else out.push({ slug: slug(label), label, singular: one, fields });
  }
  // A literal selection phrase creates only a link to a record already extracted; never invent a parent.
  for (const e of out) {
    const re = new RegExp(`(?:${escaped(e.label)}|${escaped(e.singular)})\\b[^.;\\n]{0,60}?\\b(?:escolhendo|selecionando|vinculad[oa]\\s+(?:a|ao|à))\\s+(?:(?:o|a|um|uma)\\s+)?([^,.;\\n]+)`, "gi");
    for (const m of prompt.matchAll(re)) {
      const target = (m[1] ?? "").trim();
      const hits = out.filter((p) => p !== e && [p.label, p.singular].some((n) => slug(n) === slug(target)));
      const parent = hits.length === 1 ? hits[0] : undefined;
      if (parent && !e.fields.some((f) => slug(f.label) === slug(parent.singular))) e.fields.push({ name: slug(parent.singular), label: parent.singular, type: "text", required: false });
    }
  }
  return out;
}

function naturalFields(text: string, read: (text: string) => Field[], slug: (text: string) => string): Field[] {
  // Keep comma-separated workflow alternatives together, rather than interpreting them as columns.
  const status = text.match(/\bse\s+(?:(?:já|ele|ela)\s+)*(?:está|esta|tá|ta|estão|é|e)\s+([^.;]+)$/i);
  const base = (status ? text.slice(0, status.index) : text).replace(/\s*(?:,|\be)\s*$/i, "");
  const normalized = base.replace(/\bdata\s+e\s+horário\b/gi, "Data e hora").replace(/\b(?:escolhendo|selecionando)\s+(?:o|a)\s+/gi, "").replace(/^(?:os\s+campos|campos)\s+/i, "").replace(/(^|,\s*|\s+e\s+)(?:com\s+)?(?:o|a|os|as)\s+/gi, "$1").replace(/,\s*com\s+/gi, ", ");
  const fields = read(normalized);
  if (status) {
    const options = [...new Set((status[1] ?? "").split(/\s+ou\s+|,|\s+e\s+/i).map((s) => cap(s.trim())).filter((s) => s && s.length <= 80))].slice(0, 8);
    if (options.length >= 2) fields.push({ name: slug("Status"), label: "Status", type: "status", required: false, options });
  }
  return fields;
}