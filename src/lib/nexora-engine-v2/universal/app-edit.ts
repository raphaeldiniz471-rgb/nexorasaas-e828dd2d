/** Chat edits over a composed app (pure): field visibility changes the saved tree; a new look is a new composition request. */
import { cardTemplates, readAppDoc, readAppSynthesis, reapplyAppSynthesis, stripAppSynthesis } from "./app-bridge";

import { asked, CARD, FIELDS, flat, HIDE, isAppDesignAsk, SHOW } from "./app-edit-ask";
export { isAppDesignAsk };
export type AppDesignEdit = { kind: "redraw" } | { kind: "local"; html: string | null; changes: string[]; missing: string[] };
export function editAppDesign(html: string, prompt: string): AppDesignEdit | null {
  const saved = readAppSynthesis(html); if (!saved || !isAppDesignAsk(prompt)) return null;
  const t = flat(prompt), keys = asked(t);
  if (!(CARD.test(t) && keys.length && (HIDE.test(t) || SHOW.test(t)))) return { kind: "redraw" };
  const doc = readAppDoc(stripAppSynthesis(html)); if (!doc) return null;
  const s = structuredClone(saved), hide = HIDE.test(t), changes: string[] = [], missing: string[] = [];
  for (const key of new Set(keys.map(k => FIELDS[k]!.label))) {
    const names = keys.filter(k => FIELDS[k]!.label === key); let done = false, locked = false;
    for (const tpl of cardTemplates(doc)) {
      const sc = s.screens.find(x => x.id === tpl.id), token = names.find(k => tpl.tokens.includes(k)); if (!sc || !token) continue;
      const text = `{{${token}}}`, has = sc.nodes.filter(n => n.text === text);
      if (hide) {
        if (tpl.required.includes(token) || tpl.title === token) { locked = true; continue; }
        if (!has.length) continue;
        const gone = new Set(has.map(n => n.id));
        sc.nodes = sc.nodes.filter(n => !gone.has(n.id)); for (const n of sc.nodes) n.children = n.children.filter(id => !gone.has(id));
        done = true;
      } else if (!has.length) {
        // The returned field copies a text piece of this same card, never a stock look.
        const donor = sc.nodes.find(n => n.text && !n.target && n.tag !== "h1") ?? sc.nodes.find(n => n.tag === "h1"), parent = donor && sc.nodes.find(n => n.children.includes(donor.id));
        if (!donor || !parent) continue;
        const id = `shown${token}`; sc.nodes.push({ ...structuredClone(donor), id, tag: donor.tag === "h1" ? "p" : donor.tag, text, children: [] });
        parent.children.splice(parent.children.indexOf(donor.id) + 1, 0, id); done = true;
      }
    }
    if (done) changes.push(hide ? `Campo ${key} retirado dos cartões.` : `Campo ${key} colocado nos cartões.`);
    else missing.push(locked ? `o campo ${key} é obrigatório no cartão e não pode ser retirado` : hide ? `o campo ${key} não aparece nos cartões deste aplicativo` : `o campo ${key} já aparece ou não existe nos cartões deste aplicativo`);
  }
  if (!changes.length) return { kind: "local", html: null, changes, missing };
  const out = reapplyAppSynthesis(html, s);
  return out ? { kind: "local", html: out, changes, missing } : { kind: "local", html: null, changes: [], missing: ["não consegui mudar os cartões sem quebrar uma função; nada foi alterado"] };
}
