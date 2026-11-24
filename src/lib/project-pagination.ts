import { z } from "zod";
import { PROJECT_GALLERY_PAGE_SIZE } from "./project-gallery";

export const projectPageInput = z.object({
  cursor: z.object({ updatedAt: z.string().datetime({ offset: true }), id: z.string().uuid() }).nullable().optional(),
  projectId: z.string().uuid().optional(),
}).default({});

/** Timestamp + UUID gives stable pagination even when several projects share a date. */
export function projectCursorFilter(cursor: { updatedAt: string; id: string }): string {
  const safe = projectPageInput.parse({ cursor }).cursor;
  if (!safe) throw new Error("Cursor inválido.");
  return `updated_at.lt.${safe.updatedAt},and(updated_at.eq.${safe.updatedAt},id.lt.${safe.id})`;
}

export function projectPage<T extends { id: string; updated_at: string }>(rows: readonly T[]) {
  const items = rows.slice(0, PROJECT_GALLERY_PAGE_SIZE);
  const last = items.at(-1);
  return { items, nextCursor: rows.length > PROJECT_GALLERY_PAGE_SIZE && last ? { updatedAt: last.updated_at, id: last.id } : null };
}