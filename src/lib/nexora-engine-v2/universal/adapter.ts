/**
 * Block 4: factual bridge prompt → public content of the universal compiler (pure).
 * Reuses the existing literal readers; a value that is not written in the prompt is never produced.
 * Content is emitted only for families the IR declares, so the compiler's consistency checks hold.
 */
import type { UniversalIR } from "../ir/schema";
import type { PublicContentInput } from "./content";
import { readFreeSite } from "../site/free";
import { fallbackBlueprint } from "../app-blueprint";
import { nativeBookingSpec } from "../booking";
import { extractFeatures } from "../app-modular";
import { pixKeyFromPrompt } from "../pix";
import { buildBriefing } from "../core/briefing";

const cut = (value: string, max = 8000): string => value.trim().slice(0, max);
/** "R$ 1.250,50" → 1250.5; "19.99" → 19.99; anything unreadable → undefined (never zero). */
export function readPrice(raw: string | number | null | undefined): number | undefined {
  if (typeof raw === "number") return Number.isFinite(raw) && raw >= 0 ? raw : undefined;
  const digits = String(raw ?? "").replace(/[^\d,.]/g, "");
  if (!/\d/.test(digits)) return undefined;
  const normal = digits.includes(",") ? digits.replace(/\./g, "").replace(",", ".") : /\.\d{1,2}$/.test(digits) ? digits : digits.replace(/\./g, "");
  const n = Number(normal);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}
/** Stable content keys accepted by the compiler; repeated names get a numeric suffix. */
function keyMaker(): (label: string) => string {
  const seen = new Map<string, number>();
  return (label) => {
    const base = label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    const safe = (/^[a-z]/.test(base) ? base : `i_${base}`).slice(0, 34).replace(/_+$/, "") || "item";
    const count = (seen.get(safe) ?? 0) + 1;
    seen.set(safe, count);
    return count === 1 ? safe : `${safe}_${count}`;
  };
}
type Item = NonNullable<PublicContentInput["catalog"]>[number];
function toItem(key: (label: string) => string, name: string, price: string | number | null, description?: string | null): Item | null {
  // Contact or payment text written after the last item is not part of its name.
  const title = cut(name, 200).replace(/[\s.,;–-]+(?:whats\s?app|pix|telefone|tel\.?|endere[cç]o|instagram|e-?mail)\b.*$/i, "").trim();
  if (title.length < 2) return null;
  const value = readPrice(price);
  const text = description ? cut(description, 600) : "";
  return { id: key(title), title, ...(text ? { description: text } : {}), ...(value !== undefined ? { price: value } : {}) };
}

export function adaptPromptContent(promptRaw: string, ir: UniversalIR, media?: { cover?: string; images?: readonly string[] }): PublicContentInput {
  const prompt = String(promptRaw ?? "");
  const families = new Set(ir.modules.map((m) => m.block));
  const has = (capability: string) => (ir.capabilities.resolved as readonly string[]).includes(capability);
  const out: PublicContentInput = {};
  const briefing = buildBriefing(prompt, {});
  const validImage = (url: string | undefined): url is string => !!url && /^https:\/\/[^\s"'<>]+$/i.test(url);
  const images = (media?.images ?? []).filter(validImage).slice(0, 20);
  if (validImage(media?.cover)) out.cover = media.cover;
  else if (images[0]) out.cover = images[0];
  if (images.length) out.images = images;
  const whatsapp = ir.facts.whatsapp ?? briefing.contacts.whatsapp;
  const contact = { ...(whatsapp ? { whatsapp } : {}), ...(briefing.contacts.phone ? { phone: briefing.contacts.phone } : {}), ...(briefing.contacts.email ? { email: briefing.contacts.email } : {}), ...(ir.facts.address ?? briefing.address ? { address: ir.facts.address ?? briefing.address! } : {}) };
  if (Object.keys(contact).length) out.contact = contact;

  if (families.has("presentation")) {
    const free = readFreeSite(prompt, true);
    if (free?.title) out.title = cut(free.title, 200);
    const lead = free?.lead ?? ir.meta.tagline;
    if (lead) out.description = cut(lead, 600);
    const key = keyMaker();
    const faqAllowed = has("presentation.faq");
    out.sections = (free?.sections ?? []).slice(0, 80).flatMap((s, index) => {
      const title = cut(s.title, 200);
      if (!title) return [];
      const asFaq = faqAllowed && s.kind === "faq";
      const faq = asFaq ? s.cards.filter((c) => c.text).slice(0, 40).map((c) => ({ question: cut(c.title, 400), answer: cut(c.text ?? "", 2000) })) : [];
      const lines = asFaq ? [] : s.cards.map((c) => [c.title, c.text, c.price].filter(Boolean).join(" — "));
      const paragraphs = [...s.paras, ...lines].map((p) => cut(p, 2000)).filter(Boolean).slice(0, 40);
      const image = images[index];
      return paragraphs.length || faq.length || image ? [{ id: key(title), title, paragraphs, faq, ...(image ? { image } : {}) }] : [];
    });
  }
  if (families.has("commerce")) {
    const key = keyMaker();
    const products = ir.commerce?.products ?? [];
    out.catalog = fallbackBlueprint(prompt).items.slice(0, 200).flatMap((i, index) => toItem((label) => products[index]?.id ?? key(label), i.name, i.price, i.description) ?? []);
    const pix = pixKeyFromPrompt(prompt);
    if (pix && has("commerce.payment") && /^[A-Za-z0-9@.+_-]{3,77}$/.test(pix)) out.pixKey = pix;
  }
  if (families.has("booking")) {
    const key = keyMaker();
    out.services = nativeBookingSpec(prompt).services.slice(0, 200).flatMap((s) => toItem(key, s.name, s.price) ?? []);
  }
  if (families.has("routine")) {
    const key = keyMaker();
    out.tasks = extractFeatures(prompt).slice(0, 200).flatMap((f) => { const title = cut(f.name, 200); return title.length >= 2 ? [{ id: key(title), title }] : []; });
  }
  return out;
}
