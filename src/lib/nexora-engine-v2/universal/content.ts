/** Literal public content only. Never accepts records, executable code or provider keys. */
import { z } from "zod";
import type { BlockFamily } from "../capabilities/registry";

const text = z.string().max(8000);
const key = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/);
/** Public https picture supplied by the owner; never a data URL, script or relative path. */
const image = z.string().max(2000).regex(/^https:\/\/[^\s"'<>]+$/);
const item = z.object({ id: key, title: text, description: text.optional(), price: z.number().finite().nonnegative().optional(), image: image.optional() }).strict();
const section = z.object({ id: key, title: text, paragraphs: z.array(text).max(40).default([]), faq: z.array(z.object({ question: text, answer: text }).strict()).max(40).default([]), image: image.optional() }).strict();
export const publicContentSchema = z.object({
  title: text.optional(), description: text.optional(), whatsappMessage: text.optional(), cover: image.optional(),
  images: z.array(image).max(20).default([]),
  contact: z.object({ whatsapp: text.optional(), phone: text.optional(), email: z.string().email().optional(), address: text.optional() }).strict().optional(),
  /** Public receiving key shown to payers; never a provider secret. */
  pixKey: z.string().regex(/^[A-Za-z0-9@.+_-]{3,77}$/).optional(),
  sections: z.array(section).max(80).default([]),
  catalog: z.array(item).max(200).default([]), services: z.array(item).max(200).default([]),
  tasks: z.array(z.object({ id: key, title: text }).strict()).max(200).default([]),
}).strict();
export type PublicContent = z.infer<typeof publicContentSchema>;
export type PublicContentInput = z.input<typeof publicContentSchema>;

/** Caller-specified geometry, not niche presets. One leaf per declared screen block. */
export type CompositionNode = { block: BlockFamily } | { layout: "flow" | "grid" | "split"; children: CompositionNode[] };
const families = ["presentation", "commerce", "booking", "records", "routine", "dashboard", "finance", "auth", "media"] as const;
export const compositionSchema: z.ZodType<CompositionNode> = z.lazy(() => z.union([
  z.object({ block: z.enum(families) }).strict(),
  z.object({ layout: z.enum(["flow", "grid", "split"]), children: z.array(compositionSchema).min(1).max(12) }).strict(),
]));
export const escapeText = (value: string): string => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
export const safeJSON = (value: unknown): string => JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
