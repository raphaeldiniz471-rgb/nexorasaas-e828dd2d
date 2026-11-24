import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ calls: [] as Array<{ table: string; select: string; orders: string[] }>, active: 0, peak: 0 }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from(table: string) {
    const call = { table, select: "", orders: [] as string[] };
    state.calls.push(call);
    const builder = {
      select(value: string) { call.select = value; return builder; },
      eq() { return builder; }, neq() { return builder; }, in() { return builder; }, lte() { return builder; }, gte() { return builder; }, limit() { return builder; },
      order(column: string) { call.orders.push(column); return builder; },
      then(resolve: (value: { data: unknown[]; error: null }) => unknown, reject: (error: unknown) => unknown) {
        state.active++; state.peak = Math.max(state.peak, state.active);
        return new Promise<{ data: unknown[]; error: null }>((done) => setTimeout(() => { state.active--; done({ data: [], error: null }); }, 2)).then(resolve, reject);
      },
    };
    return builder;
  },
} }));
import { overview } from "./aulas.server";

beforeEach(() => { state.calls = []; state.active = 0; state.peak = 0; });
describe("education read regressions", () => {
  it("queries actual lesson and attempt columns, preserving the existing response field", async () => {
    await overview("owner");
    const lesson = state.calls.find((c) => c.table === "edu_lessons");
    expect(lesson?.select).toContain("updated_at:last_seen_at");
    expect(lesson?.orders).toEqual(["last_seen_at", "created_at"]);
    expect(state.calls.find((c) => c.table === "edu_attempts")?.orders).toEqual(["started_at"]);
  });
  it("starts no more than six of the eight overview reads at a time", async () => {
    await overview("owner");
    expect(state.calls).toHaveLength(8);
    expect(state.peak).toBe(6);
    expect(state.active).toBe(0);
  });
});