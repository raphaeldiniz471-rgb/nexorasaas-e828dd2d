/** Sub 6 — Dynamic Schema & Permission Compiler: ideia → arquitetura → tabelas + RLS + provedores necessários. */
import type { Capability } from "../providers";
export type Archetype = "STREAMING" | "RIDE_SHARING" | "SOCIAL_FEED" | "FINTECH" | "MARKETPLACE";
type Col = [name: string, type: string];
interface Table { name: string; cols: Col[]; owner: string | null; read: "owner" | "public" | "participants"; participants?: string[] }
interface Arch { tables: Table[]; capabilities: Capability[]; functions: string[] }

const T = (name: string, cols: Col[], owner: string | null, read: Table["read"], participants?: string[]): Table => ({ name, cols, owner, read, participants });
export const CATALOG: Record<Archetype, Arch> = {
  STREAMING: { capabilities: ["media", "payments", "push"], functions: ["create_upload", "media_webhook", "save_progress"], tables: [
    T("media", [["title", "text not null"], ["provider_asset_id", "text"], ["status", "text not null default 'processing'"], ["kind", "text not null"]], "owner_id", "public"),
    T("watch_progress", [["media_id", "uuid not null"], ["position_sec", "integer not null default 0"]], "user_id", "owner")] },
  RIDE_SHARING: { capabilities: ["maps", "realtime", "payments", "push"], functions: ["request_trip", "accept_trip", "push_location"], tables: [
    T("trips", [["rider_id", "uuid not null"], ["driver_id", "uuid"], ["status", "text not null default 'requested'"], ["origin", "jsonb not null"], ["destination", "jsonb not null"], ["fare_cents", "integer"]], null, "participants", ["rider_id", "driver_id"]),
    T("driver_locations", [["lat", "double precision not null"], ["lng", "double precision not null"]], "driver_id", "owner")] },
  SOCIAL_FEED: { capabilities: ["push"], functions: ["feed_page", "toggle_like", "comment"], tables: [
    T("posts", [["text", "text not null"]], "author_id", "public"), T("follows", [["followee_id", "uuid not null"]], "follower_id", "public"),
    T("blocks", [["blocked_id", "uuid not null"]], "blocker_id", "owner"), T("post_likes", [["post_id", "uuid not null"]], "user_id", "public"),
    T("comments", [["post_id", "uuid not null"], ["parent_id", "uuid"], ["text", "text not null"]], "author_id", "public"),
    T("notifications", [["kind", "text not null"], ["from_id", "uuid"], ["ref", "text"]], "user_id", "owner")] },
  FINTECH: { capabilities: ["baas", "push"], functions: ["post_entry", "baas_webhook", "statement"], tables: [
    T("wallets", [["currency", "text not null default 'BRL'"]], "user_id", "owner"),
    T("ledger_entries", [["idem_key", "text not null unique"], ["postings", "jsonb not null"], ["prev_hash", "text not null"], ["hash", "text not null"]], "user_id", "owner")] },
  MARKETPLACE: { capabilities: ["payments", "push"], functions: ["checkout", "payment_webhook", "update_order_status"], tables: [
    T("listings", [["title", "text not null"], ["price_cents", "integer not null check (price_cents >= 0)"], ["stock", "integer not null default 0"]], "seller_id", "public"),
    T("orders", [["buyer_id", "uuid not null"], ["seller_id", "uuid not null"], ["total_cents", "integer not null"], ["status", "text not null default 'pending'"]], null, "participants", ["buyer_id", "seller_id"])] },
};

const RULES: Array<[Archetype, RegExp]> = [
  ["FINTECH", /carteira digital|fintech|banco digital|conta digital|saldo|transfer[eê]ncia|pix entre/i],
  ["RIDE_SHARING", /uber|corrida|motorista|delivery|entregador|rastre|99 ?taxi|ifood/i],
  ["STREAMING", /netflix|spotify|streaming|v[ií]deos?|m[uú]sicas?|podcast|player|filmes/i],
  ["SOCIAL_FEED", /rede social|feed|seguidores|curtid|coment[aá]rios|comunidade|instagram|twitter/i],
  ["MARKETPLACE", /marketplace|vendedores|lojistas|mercado livre|anúncios|anuncios/i],
];
export function detectArchetypes(idea: string): Archetype[] { return RULES.filter(([, r]) => r.test(idea)).map(([a]) => a); }

const ident = (s: string) => { if (!/^[a-z][a-z0-9_]{0,40}$/.test(s)) throw new Error("BAD_IDENT:" + s); return s; };

/** Gera SQL isolado por projeto (schema próprio), RLS sempre ligado, sem acesso anônimo de escrita. */
export function compileSchema(projectSlug: string, archs: Archetype[]) {
  if (!archs.length) throw new Error("NO_ARCHETYPE");
  const sc = ident("app_" + projectSlug.toLowerCase().replace(/[^a-z0-9]/g, "_").slice(0, 30));
  const out = [`create schema if not exists ${sc};`]; const seen = new Set<string>();
  for (const a of archs) for (const t of CATALOG[a].tables) {
    if (seen.has(t.name)) continue; seen.add(t.name); const n = `${sc}.${ident(t.name)}`;
    const cols = [["id", "uuid primary key default gen_random_uuid()"], ...(t.owner ? [[t.owner, "uuid not null default auth.uid()"]] : []), ...t.cols, ["created_at", "timestamptz not null default now()"]] as Col[];
    out.push(`create table if not exists ${n} (${cols.map(([c, ty]) => `${ident(c)} ${ty}`).join(", ")});`, `alter table ${n} enable row level security;`,
      `grant select on ${n} to ${t.read === "public" ? "anon, authenticated" : "authenticated"};`, `grant insert, update, delete on ${n} to authenticated;`);
    const who = t.owner ? `auth.uid() = ${t.owner}` : `auth.uid() in (${t.participants!.join(", ")})`;
    out.push(`create policy "${t.name}_read" on ${n} for select to ${t.read === "public" ? "anon, authenticated using (true)" : `authenticated using (${who})`};`,
      `create policy "${t.name}_write" on ${n} for all to authenticated using (${who}) with check (${who});`);
  }
  return out.join("\n");
}

export function compileIdea(projectSlug: string, idea: string) {
  const archs = detectArchetypes(idea);
  if (!archs.length) return { ok: false as const, question: "Que tipo de aplicativo é? (vídeo/música, transporte/entrega, rede social, carteira digital ou marketplace)" };
  const caps = [...new Set(archs.flatMap((a) => CATALOG[a].capabilities))];
  return { ok: true as const, archetypes: archs, sql: compileSchema(projectSlug, archs), capabilities: caps, functions: [...new Set(archs.flatMap((a) => CATALOG[a].functions))] };
}
