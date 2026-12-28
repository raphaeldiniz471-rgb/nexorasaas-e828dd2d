/** Liga os subsistemas 2–6 ao criador: ideia → arquétipos → serviços a perguntar → tabelas. Regras puras. */
import { compileIdea, CATALOG, type Archetype } from "./compiler/schema";
import { findProvider, nextProviderStep, providersFor, type Capability } from "./providers";

export type CapState = Record<string, { provider: string | null; keys: Record<string, string> }>;

/** Serviços que o usuário precisa escolher (pagamentos têm fluxo próprio). */
export function capsForIdea(idea: string): { archetypes: Archetype[]; caps: Capability[] } | null {
  const r = compileIdea("x", idea);
  if (!r.ok) return null;
  return { archetypes: r.archetypes, caps: r.capabilities.filter((c) => c !== "payments" && providersFor(c).length > 0) };
}

/** Lê "nome: valor" ou "nome = valor" das chaves pedidas. */
export function parseKeys(text: string, names: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const n of names) {
    const m = text.match(new RegExp(`${n}\\s*[:=]\\s*(\\S+)`, "i"));
    if (m) out[n] = m[1]!;
  }
  if (names.length === 1 && !out[names[0]!]) { const one = text.trim(); if (/^\S{8,}$/.test(one)) out[names[0]!] = one; }
  return out;
}

/** Aplica a resposta do usuário ao serviço pendente e devolve a próxima pergunta (ou pronto). */
export function advanceCaps(caps: Capability[], state: CapState, reply: string | null) {
  const next: CapState = JSON.parse(JSON.stringify(state));
  for (const c of caps) {
    const s = (next[c] ??= { provider: null, keys: {} });
    let step = nextProviderStep(c, s.provider, s.keys);
    if (step.kind === "ready") continue;
    if (reply) {
      if (!s.provider) { const p = findProvider(c, reply); if (p) s.provider = p.id; }
      else if (step.kind === "ask_keys" || step.kind === "invalid_keys") {
        const p = providersFor(c).find((x) => x.id === s.provider)!;
        Object.assign(s.keys, parseKeys(reply, p.keys.map((k) => k.name)));
      }
      reply = null;
      step = nextProviderStep(c, s.provider, s.keys);
      if (step.kind === "ready") continue;
    }
    const opts = "options" in step ? `\n\nOpções: ${(step.options ?? []).join(", ")}.` : "";
    const fmt = step.kind === "ask_keys" && step.missing.length > 1 ? `\n\nEnvie no formato \`nome: valor\`, uma por linha.` : "";
    return { done: false as const, state: next, capability: c, question: step.question + opts + fmt };
  }
  return { done: true as const, state: next };
}

/** Comandos SQL individuais no formato aceito pelo executor seguro (tabelas public.sx_<projeto>_*). */
export function compileStatements(prefix: string, archs: Archetype[]): { statements: string[]; tables: string[] } {
  if (!/^sx_[a-z0-9_]{4,40}$/.test(prefix)) throw new Error("BAD_PREFIX");
  const st: string[] = []; const tables: string[] = []; const seen = new Set<string>();
  for (const a of archs) for (const t of CATALOG[a].tables) {
    if (seen.has(t.name)) continue; seen.add(t.name);
    const n = `public.${prefix}_${t.name}`; tables.push(`${prefix}_${t.name}`);
    const cols = [["id", "uuid primary key default gen_random_uuid()"], ...(t.owner ? [[t.owner, "uuid not null default auth.uid()"]] : []), ...t.cols, ["created_at", "timestamptz not null default now()"]];
    const who = t.owner ? `auth.uid() = ${t.owner}` : `auth.uid() in (${t.participants!.join(", ")})`;
    const pub = t.read === "public";
    st.push(
      `create table if not exists ${n} (${cols.map(([c, ty]) => `${c} ${ty}`).join(", ")})`,
      `grant select on ${n} to ${pub ? "anon, authenticated" : "authenticated"}`,
      `grant insert, update, delete on ${n} to authenticated`,
      `alter table ${n} enable row level security`,
      `create policy "${prefix}_${t.name}_read" on ${n} for select to ${pub ? "anon, authenticated using (true)" : `authenticated using (${who})`}`,
      `create policy "${prefix}_${t.name}_write" on ${n} for all to authenticated using (${who}) with check (${who})`,
    );
  }
  return { statements: st, tables };
}

export const prefixFor = (projectId: string) => "sx_v2" + projectId.replace(/[^a-f0-9]/gi, "").slice(0, 10).toLowerCase();
