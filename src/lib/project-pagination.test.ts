import { describe, expect, it } from "vitest";
import { projectCursorFilter, projectPage, projectPageInput } from "./project-pagination";

describe("account project pagination", () => {
  const rows = Array.from({ length: 26 }, (_, i) => ({ id: `00000000-0000-4000-8000-${String(30 - i).padStart(12, "0")}`, updated_at: "2026-11-24T20:16:00.000Z" }));
  it("returns exactly five by five and a cursor for further projects", () => {
    const page = projectPage(rows);
    expect(page.items).toHaveLength(25);
    expect(page.nextCursor).toEqual({ updatedAt: rows[24]?.updated_at, id: rows[24]?.id });
  });
  it("does not repeat rows that share the same timestamp", () => {
    const cursor = projectPage(rows).nextCursor;
    if (!cursor) throw new Error("Missing cursor");
    expect(projectCursorFilter(cursor)).toBe(`updated_at.lt.${cursor.updatedAt},and(updated_at.eq.${cursor.updatedAt},id.lt.${cursor.id})`);
    expect(projectPage(rows.slice(25)).nextCursor).toBeNull();
  });
  it("rejects query injection and invalid project identifiers", () => {
    expect(() => projectCursorFilter({ updatedAt: "now),id.neq.x", id: "x" })).toThrow();
    expect(() => projectPageInput.parse({ projectId: "other-owner" })).toThrow();
  });
});