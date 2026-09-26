import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

function walk(dir: string, out: string[] = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) { if (!p.includes("integrations")) walk(p, out); }
    else if (/\.tsx?$/.test(f) && !p.includes("__tests__")) out.push(p);
  }
  return out;
}

describe("Google OAuth guard", () => {
  it("never calls supabase.auth.signInWithOAuth directly", () => {
    const bad = walk("src").filter((f) => /supabase\.auth\.signInWithOAuth/.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
});
