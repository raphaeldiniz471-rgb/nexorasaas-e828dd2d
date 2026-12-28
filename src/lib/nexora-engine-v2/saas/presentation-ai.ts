/** Plain commercial text only; no generated code, records or design authority. */
import { z } from "zod";
import type { Requirements } from "../structure";
import type { SemanticContract } from "./semantic-contract";
import { contextualCopy, presentationModel } from "./presentation";
import { ownerOnlyScreens } from "./audience";

export type CommercialCopy = ReturnType<typeof contextualCopy> & { direction?: "operational" | "analytical" | "catalogue" };
type Screen = SemanticContract["screens"][number];
const clip = (value: string, max: number) => value.length <= max ? value : value.slice(0, max).replace(/\s+\S*$/, "").trimEnd();
const makeSchema = (repair: boolean) => {
  const text = (max: number) => z.string().trim().min(1).max(2000).transform((v) => repair ? clip(v, max) : v);
  const section = z.object({ title: text(100), mark: z.string().trim().max(2000) }).strict();
  return z.object({
    eyebrow: text(80), headline: text(130), mark: z.string().trim().max(2000), lead: text(350),
    pillars: z.array(z.object({ entity: text(80), tag: text(80), short: text(130), title: text(100), text: text(350) }).strict()).min(1).max(6),
    section, steps: z.array(z.object({ title: text(100), text: text(250) }).strict()).length(3),
    close: text(130), closeText: text(250),
    compare: z.object({ before: z.array(text(120)).length(3), after: z.array(text(120)).length(3) }).strict(),
    seals: z.array(text(40)).min(3).max(4), faq: z.array(z.object({ q: text(120), a: text(300) }).strict()).length(4),
    direction: z.enum(["operational", "analytical", "catalogue"]).optional(),
  }).strict();
};
const schema = makeSchema(false), repairedSchema = makeSchema(true);

/** Use the compiler's actual audience rules, not the AI's interpretation. */
export function commercialContext(prompt: string, req: Requirements, screens: Screen[]) {
  const reserved = ownerOnlyScreens(screens, prompt);
  const visible = screens.filter((s) => !reserved.has(s.id));
  const model = presentationModel(req, visible);
  return {
    modules: model.modules.map((m) => ({ id: m.entity.slug, name: m.entity.label, fields: m.fields.map((f) => ({ label: f.label, type: f.type, options: f.options ?? [] })), view: m.view, stages: m.stages })),
    metrics: (req.dash ?? []).filter((d) => model.modules.some((m) => m.entity.slug === d.entity)).map((d) => d.title),
    account: visible.some((s) => s.kind === "auth") || visible.some((s) => s.access === "authenticated"),
  };
}

/** Bounded structural checks plus conservative known-false-claim rejection; not a proof of every sentence's truth. */
export function validateCommercialCopy(value: unknown, prompt: string, req: Requirements, screens: Screen[]): CommercialCopy | null {
  const r = checkCommercialCopy(value, prompt, req, screens);
  return typeof r === "string" ? null : r;
}
/** Same checks; a rejection returns its fixed category (never the text), so the job can record why the page stayed native. */
export function checkCommercialCopy(value: unknown, prompt: string, req: Requirements, screens: Screen[]): CommercialCopy | string {
  try { if ((JSON.stringify(value)?.length ?? 0) > 60_000) return "size"; } catch { return "size"; }
  const parsed = schema.safeParse(value);
  if (!parsed.success) return "shape";
  const copy = parsed.data, context = commercialContext(prompt, req, screens);
  const ids = new Set(context.modules.slice(0, 6).map((m) => m.id));
  if (new Set(copy.pillars.map((p) => p.entity)).size !== copy.pillars.length || copy.pillars.some((p) => !ids.has(p.entity))) return "modules";
  const strings = [copy.mark, copy.section.mark, copy.eyebrow, copy.headline, copy.lead, copy.close, copy.closeText, copy.section.title,
    ...copy.pillars.flatMap((p) => [p.tag, p.short, p.title, p.text]), ...copy.steps.flatMap((s) => [s.title, s.text]),
    ...copy.compare.before, ...copy.compare.after, ...copy.seals, ...copy.faq.flatMap((f) => [f.q, f.a])];
  const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), asked = plain(prompt);
  // An acronym the owner wrote (B2B, B2C, P2P) is a name, not a statistic: its digit is not a number claim.
  const content = plain(strings.map((s) => s.replace(/\b(?:em\s+)?3\s+passos\b/gi, "três passos")).join(" ")).replace(/\b[a-z]{1,4}\d[a-z]{1,4}\b/g, (w) => asked.includes(w) ? w.replace(/\d/g, "") : w);
  if (strings.some((s) => /[<>]|https?:|javascript:|document\.|window\.|\{\s*[\w"']+\s*:/.test(s))) return "markup";
  // No invented statistics/prices, integrations, automatic execution, testimonials or guaranteed outcomes.
  if (/\d|%|r\$|\b(gratis|gratuito|garantid[oa]s?|garantimos|elimine|elimina|acabe com|nunca mais|sem faltas|sem erros|automatic\w*|automatiz\w*|whatsapp|pix|stripe|mercado pago|nota fiscal|lgpd|criptograf\w*|depoimento\w*|premiad\w*|inteligencia artificial)\b/.test(content)) return "claims";
  if (!context.metrics.length && /\b(faturamento|relatorios?|receita total|comissoes calculadas)\b/.test(content)) return "metrics";
  // A field name is never evidence of certification, protection, support or a commercial offer.
  if (/\b(segur\w*|protegid\w*|certificad\w*|sigilo\w*|privacidade|suporte|backup|mensalidade\w*|offline|treinamento\w*)\b/.test(content)) return "trust";
  // "Plano"/"pagamento" são assunto de preço só quando não são um cadastro ou campo do próprio produto.
  const own = plain(context.modules.flatMap((m) => [m.name, ...m.fields.map((f) => f.label)]).join(" "));
  if (copy.faq.some((f) => { const q = plain(f.q); return /\b(precos?|custa|custos?|pagar)\b/.test(q) || (/\b(pagamentos?|planos?)\b/.test(q) && !/\b(pagamentos?|planos?)\b/.test(own)); })) return "pricing_faq";
  if (!context.account && /\b(crie|criar|acesse|acessar) (sua |a )?conta\b/.test(content)) return "account";
  const repaired = repairedSchema.parse(copy);
  // A cosmetic mismatch loses only emphasis, never the headline.
  repaired.mark = repaired.headline.includes(repaired.mark) && repaired.mark.length <= 80 ? repaired.mark : "";
  repaired.section.mark = repaired.section.title.includes(repaired.section.mark) && repaired.section.mark.length <= 60 ? repaired.section.mark : "";
  const { direction, ...textCopy } = repaired;
  return direction ? { ...textCopy, direction } : textCopy;
}
