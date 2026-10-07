import { describe, it, expect } from "vitest";
import { capsForIdea, advanceCaps, compileStatements, prefixFor } from "../orchestrator";

describe("orquestrador V2 (subsistemas 2–6)", () => {
  it("detecta serviços pela ideia, sem pagamentos", () => {
    const p = capsForIdea("quero um app tipo uber com motorista")!;
    expect(p.archetypes).toContain("RIDE_SHARING");
    expect(p.caps).toEqual(["maps", "realtime", "push"]);
    expect(capsForIdea("site de padaria")).toBeNull();
  });

  it("entrevista: provedor → chaves → próximo serviço", () => {
    let s = advanceCaps(["maps", "push"], {}, null);
    expect(s.done).toBe(false); if (s.done) return;
    expect(s.question).toMatch(/mapas/);
    s = advanceCaps(["maps", "push"], s.state, "OpenStreetMap") as typeof s;
    expect(s.done).toBe(false); expect((s as any).capability).toBe("push");
    s = advanceCaps(["maps", "push"], s.state, "Firebase") as typeof s;
    expect((s as any).question).toMatch(/serverKey/);
    const end = advanceCaps(["maps", "push"], s.state, "AAAAbbbbccccddddeeeeffffgggghhhh1234");
    expect(end.done).toBe(true);
    expect(end.state.push!.provider).toBe("fcm");
  });

  it("SQL passa nas regras do executor seguro", () => {
    const prefix = prefixFor("3f2a9c1e-77aa-4bcd-9e10-1234567890ab");
    const { statements, tables } = compileStatements(prefix, ["MARKETPLACE", "SOCIAL_FEED"]);
    expect(tables).toContain(`${prefix}_orders`);
    for (const st of statements) {
      const v = st.toLowerCase().replace(/\s+/g, " ").trim();
      expect(v).not.toMatch(/;/);
      expect(v).not.toMatch(/\b(drop|truncate|copy|alter database)\b/);
      const ok = v.startsWith(`create table if not exists public.${prefix}`) || (/^(alter table|create policy|grant (select|insert|update|delete|, )+ on public\.)/.test(v) && v.includes(prefix));
      expect(ok, st).toBe(true);
    }
    expect(statements.filter((s) => s.includes("enable row level security"))).toHaveLength(tables.length);
  });
});
