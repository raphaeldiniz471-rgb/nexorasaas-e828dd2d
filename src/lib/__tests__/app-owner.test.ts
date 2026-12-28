import { beforeEach, describe, expect, it, vi } from "vitest";
import { sessionHint, signToken, verifyToken } from "@/lib/app-auth";

type Row = Record<string, unknown>;
const db: Record<string, Row[]> = {};
const nexora: Record<string, { email: string; email_confirmed_at: string | null }> = {};
let seq = 0;

function query(table: string) {
  const filters: Array<[string, unknown]> = [];
  let inserted: Row | null = null;
  let error: { code: string } | null = null;
  const rows = () => (inserted ? [inserted] : (db[table] ?? []).filter((r) => filters.every(([k, v]) => r[k] === v)));
  const q = {
    select: () => q,
    order: () => q,
    limit: () => q,
    eq: (k: string, v: unknown) => { filters.push([k, v]); return q; },
    insert: (row: Row) => {
      const all = (db[table] ??= []);
      const clash = table === "app_end_users"
        ? all.some((r) => r["project_id"] === row["project_id"] && r["email"] === row["email"])
        : all.some((r) => r["project_id"] === row["project_id"] && r["role"] === "owner" && row["role"] === "owner");
      if (clash) error = { code: "23505" };
      else { inserted = { id: `id-${++seq}`, password_hash: null, ...row }; all.push(inserted); }
      return q;
    },
    maybeSingle: async () => ({ data: rows()[0] ?? null, error }),
    single: async () => ({ data: error ? null : (rows()[0] ?? null), error }),
    then: (ok: (v: { data: Row[]; error: { code: string } | null }) => unknown) => Promise.resolve({ data: error ? [] : rows(), error }).then(ok),
  };
  return q;
}

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (t: string) => query(t),
    auth: { admin: { getUserById: async (id: string) => ({ data: { user: nexora[id] ? { ...nexora[id], user_metadata: {} } : null } }) } },
  },
}));
vi.mock("@/lib/ads-oauth.server", () => ({ CALLBACK_URL: () => "", clientCreds: () => ({ clientId: "", clientSecret: "" }) }));

const P = "11111111-1111-4111-8111-111111111111";
const load = () => import("@/lib/app-auth.server");

beforeEach(() => {
  process.env["APP_AUTH_SECRET"] = "segredo-de-teste";
  for (const k of Object.keys(db)) delete db[k];
  db["ai_builder_projects"] = [{ id: P, user_id: "criador", deleted_at: null }];
  nexora["criador"] = { email: "dono@x.com", email_confirmed_at: "2026-01-01" };
  nexora["outro"] = { email: "outro@x.com", email_confirmed_at: "2026-01-01" };
});

describe("papéis das contas dos SaaS gerados", () => {
  it("cadastro público nasce sempre como cliente", async () => {
    const { appSignup, appMe } = await load();
    const out = await appSignup(P, "Visitante", "dono@x.com", "segredo123", "1.1.1.1");
    expect(out.r).toBe("client");
    expect((await appMe(out.s)).r).toBe("client");
    expect(db["app_end_user_roles"] ?? []).toHaveLength(0);
  });

  it("só o criador do projeto vira dono, e existe um único dono", async () => {
    const { appOwnerSession, appMe } = await load();
    await expect(appOwnerSession(P, "outro", null)).rejects.toThrow("App não encontrado");
    const a = await appOwnerSession(P, "criador", null);
    expect(a.session?.r).toBe("owner");
    expect((await appMe(a.session!.s)).r).toBe("owner");
    await appOwnerSession(P, "criador", null);
    expect(db["app_end_user_roles"]).toHaveLength(1);
    expect(db["app_end_users"]).toHaveLength(1);
  });

  it("conta com senha no e-mail do dono só é promovida com ela aberta pelo próprio dono", async () => {
    const { appSignup, appOwnerSession, appMe } = await load();
    const squatter = await appSignup(P, "Alguém", "dono@x.com", "segredo123", "1.1.1.1");
    const refused = await appOwnerSession(P, "criador", null);
    expect(refused).toMatchObject({ pending: true, session: null });
    expect((await appMe(squatter.s)).r).toBe("client");
    const ok = await appOwnerSession(P, "criador", squatter.s);
    expect(ok).toMatchObject({ pending: false, same: true });
    expect(ok.session?.r).toBe("owner");
  });

  it("dono sem e-mail confirmado na Nexora não recebe conta de dono", async () => {
    nexora["criador"] = { email: "dono@x.com", email_confirmed_at: null };
    const { appOwnerSession } = await load();
    await expect(appOwnerSession(P, "criador", null)).rejects.toThrow("Confirme o e-mail");
  });

  it("papel editado no navegador não vale: o servidor lê do banco", async () => {
    const { appSignup, appMe } = await load();
    const c = await appSignup(P, "Cliente", "c@x.com", "segredo123", "2.2.2.2");
    const forged = await signToken({ u: sessionHint(c.s)!.u, p: P, k: "s", r: "owner" }, "outro-segredo", 60);
    expect(await verifyToken(forged, "segredo-de-teste")).toBeNull();
    await expect(appMe(forged)).rejects.toThrow("Sessão expirada");
    expect(sessionHint(c.s)?.r).toBe("client");
    expect(sessionHint("lixo")).toBeNull();
  });
  it("só o dono lista as contas do app; cliente é recusado e senhas nunca saem", async () => {
    const { appSignup, appOwnerSession, appAccounts } = await load();
    const client = await appSignup(P, "Cliente", "cli@x.com", "segredo123", "1.1.1.1");
    await expect(appAccounts(client.s)).rejects.toMatchObject({ status: 403 });
    const owner = await appOwnerSession(P, "criador", null);
    if (!owner.session) throw new Error("Sessão do dono ausente");
    const out = await appAccounts(owner.session.s);
    expect(out.accounts.map((a) => [a.e, a.r]).sort()).toEqual([["cli@x.com", "client"], ["dono@x.com", "owner"]]);
    expect(JSON.stringify(out)).not.toMatch(/password|hash|segredo/);
    // papel forjado no token não abre a lista: o servidor lê do banco
    const clientRow = (db["app_end_users"] ?? []).find((r) => r["email"] === "cli@x.com");
    if (!clientRow) throw new Error("Cliente ausente");
    const forged = await signToken({ u: clientRow["id"], p: P, k: "s", r: "owner" }, "segredo-de-teste", 600);
    await expect(appAccounts(forged)).rejects.toMatchObject({ status: 403 });
  });
});
