import { z } from "zod";

export const ATTACHMENT_LIMIT = 5 * 1024 * 1024;
export const attachmentRequest = z.object({
  p: z.string().uuid(), e: z.string().regex(/^[a-z0-9_]{1,40}$/), record: z.string().uuid(),
  a: z.enum(["list", "upload", "download", "remove"]), id: z.string().uuid().optional(),
  capability: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/).optional(),
  name: z.string().min(1).max(160).optional(), content: z.string().max(7_000_000).optional(),
}).strict();

/** Inspect bytes, not the untrusted filename or browser MIME. No executable SVG/HTML. */
export function attachmentMime(bytes: Uint8Array): string | null {
  if (!bytes.length || bytes.length > ATTACHMENT_LIMIT) return null;
  const ascii = (a: number, b: number) => String.fromCharCode(...bytes.slice(a, b));
  if (ascii(0, 5) === "%PDF-") return "application/pdf";
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  if ([137,80,78,71,13,10,26,10].every((b, i) => bytes[i] === b)) return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}