import { beforeEach, describe, expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({ requests: [] as Array<{ table: string; filters: Array<[string, unknown]>; limit: number | null; cursor: string | null }>, fail: false }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain = { middleware: () => chain, inputValidator: () => chain, handler: (handler: unknown) => handler };
  return chain;
} }));
vi.mock("@/lib/verified-auth.middleware", () => ({ requireVerifiedAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => { throw new Error("Project listing must not import privileged storage"); });
import { listMySites } from "./site-publish.functions";

function database() {
  return { from(table: string) {
    const request = { table, filters: [] as Array<[string, unknown]>, limit: null as number | null, cursor: null as string | null };
    fixture.requests.push(request);
    const query = {
      select() { return query; },
      eq(column: string, value: unknown) { request.filters.push([column, value]); return query; },
      is() { return query; }, order() { return query; }, abortSignal() { return query; },
      in(column: string, value: unknown) { request.filters.push([column, value]); return query; },
      limit(value: number) { request.limit = value; return query; },
      or(value: string) { request.cursor = value; return query; },
      then(resolve: (value: unknown) => unknown) {
        const rows = table === "ai_builder_projects" ? Array.from({ length: request.limit ?? 1132 }, (_, i) => ({
          id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, name: `Project ${i}`, updated_at: "2026-11-24T20:16:00Z", current_version_id: null, category: null, cover_image_url: null,
        })) : [];
        return Promise.resolve({ data: rows, count: 1132, error: fixture.fail ? { message: "temporary failure" } : null }).then(resolve);
      },
    };
    return query;
  } };
}

// The wrapper is mocked above to run its real handler with an isolated owner context.
const call = listMySites as unknown as (args: { data: { cursor?: { updatedAt: string; id: string } | null }; context: { supabase: ReturnType<typeof database>; userId: string } }) => Promise<{ items: Array<{ id: string }>; total: number; nextCursor: unknown }>;
beforeEach(() => { fixture.requests = []; fixture.fail = false; });

describe("project list burst regression", () => {
  it("uses three bounded database reads and zero storage calls for a 1132-project account", async () => {
    const result = await call({ data: {}, context: { supabase: database(), userId: "owner" } });
    expect(result.items).toHaveLength(25);
    expect(result.total).toBe(1132);
    expect(result.nextCursor).not.toBeNull();
    expect(fixture.requests.map((r) => r.table)).toEqual(["ai_builder_projects", "published_sites", "custom_domains"]);
    expect(fixture.requests[0]?.limit).toBe(26);
    for (const request of fixture.requests) expect(request.filters).toContainEqual(["user_id", "owner"]);
    expect(fixture.requests[1]?.filters).toContainEqual(["project_id", result.items.map((p) => p.id)]);
    expect(fixture.requests[2]?.filters).toContainEqual(["project_id", result.items.map((p) => p.id)]);
  });
  it("passes the stable cursor to the bounded next-page query", async () => {
    const cursor = { updatedAt: "2026-11-24T20:16:00Z", id: "00000000-0000-4000-8000-000000000025" };
    await call({ data: { cursor }, context: { supabase: database(), userId: "owner" } });
    expect(fixture.requests[0]?.cursor).toBe(`updated_at.lt.${cursor.updatedAt},and(updated_at.eq.${cursor.updatedAt},id.lt.${cursor.id})`);
  });
  it("stops secondary requests and returns a recoverable error when the first read fails", async () => {
    fixture.fail = true;
    await expect(call({ data: {}, context: { supabase: database(), userId: "owner" } })).rejects.toThrow("Tente novamente");
    expect(fixture.requests).toHaveLength(1);
  });
});