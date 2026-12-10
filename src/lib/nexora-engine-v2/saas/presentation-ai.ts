/** Plain commercial text only; no generated code, records or design authority. */
import { z } from "zod";
import type { Requirements } from "../structure";
import type { SemanticContract } from "./semantic-contract";
import { contextualCopy, presentationModel } from "./presentation";
import { ownerOnlyScreens } from "./audience";

export type CommercialCopy = ReturnType<typeof contextualCopy>;
type Screen = SemanticContract["screens"][number];
const text = (max: number) => z.string().trim().min(1).max(max);
const section = z.object({ title: text(100), mark: z.string().max(60) }).strict();
const schema = z.object({
  eyebrow: text(80), headline: text(130), mark: z.string().max(80), lead: text(350),
  pillars: z.array(z.object({ entity: text(80), tag: text(80), short: text(130), title: text(100), text: text(350) }).strict()).min(1).max(6),
  section, steps: z.array(z.object({ title: text(100), text: text(250) }).strict()).length(3),
  close: text(130), closeText: text(250),
  compare: z.object({ before: z.array(text(120)).length(3), after: z.array(text(120)).length(3) }).strict(),
  seals: z.array(text(40)).min(3).max(4), faq: z.array(z.object({ q: text(120), a: text(300) }).strict()).length(4),
}).strict();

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
  const parsed = schema.safeParse(value);
  if (!parsed.success) return null;
  const copy = parsed.data, context = commercialContext(prompt, req, screens);
  const ids = new Set(context.modules.slice(0, 6).map((m) => m.id));
  if (copy.pillars.length !== ids.size || new Set(copy.pillars.map((p) => p.entity)).size !== ids.size || copy.pillars.some((p) => !ids.has(p.entity))) return null;
  if ((copy.mark && !copy.headline.includes(copy.mark)) || (copy.section.mark && !copy.section.title.includes(copy.section.mark))) return null;
  const strings = [copy.eyebrow, copy.headline, copy.lead, copy.close, copy.closeText, copy.section.title,
    ...copy.pillars.flatMap((p) => [p.tag, p.short, p.title, p.text]), ...copy.steps.flatMap((s) => [s.title, s.text]),
    ...copy.compare.before, ...copy.compare.after, ...copy.seals, ...copy.faq.flatMap((f) => [f.q, f.a])];
  const content = strings.join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (strings.some((s) => /[<>]|https?:|javascript:|document\.|window\.|\{\s*[\w"']+\s*:/.test(s))) return null;
  // No invented statistics/prices, integrations, automatic execution, testimonials or guaranteed outcomes.
  if (/\d|%|r\$|\b(gratis|gratuito|garantid[oa]s?|garantimos|elimine|elimina|acabe com|nunca mais|sem faltas|sem erros|automatic\w*|automatiz\w*|whatsapp|pix|stripe|mercado pago|nota fiscal|lgpd|criptograf\w*|depoimento\w*|premiad\w*|inteligencia artificial)\b/.test(content)) return null;
  if (!context.metrics.length && /\b(faturamento|relatorios?|receita total|comissoes calculadas)\b/.test(content)) return null;
  // Selos e respostas não podem afirmar segurança, suporte, preço ou instalação que o app não comprova; só passa a palavra que já é nome real de módulo ou campo.
  const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), own = plain(JSON.stringify(context.modules));
  const claims = plain([...copy.seals, ...copy.faq.flatMap((f) => [f.q, f.a])].join(" ")).match(/\b(segur\w*|protegid\w*|certificad\w*|sigilo\w*|privacidade|suporte|backup|mensalidade\w*|precos?|offline|treinamento\w*)\b/g) ?? [];
  if (claims.some((w) => !own.includes(w))) return null;
  return copy;
}