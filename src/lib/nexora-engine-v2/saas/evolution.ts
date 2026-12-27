/**
 * Motor de Evolução do SaaS compilado (puro, determinístico). O pedido no chat vira operações tipadas sobre o
 * contrato salvo em #nx-data: telas (criar, remover, renomear, ordenar, inicial), anatomia (tabela, kanban,
 * timeline, master-detail, cards), campos (criar, remover, renomear, obrigatoriedade, opções), etapas,
 * indicadores do painel e textos públicos. O banco recebe só SQL aditivo nas tabelas do próprio app:
 * tela/campo removido sai da interface e os dados continuam guardados.
 */
import { MAX_ENTITIES, MAX_FIELDS, compileEntitySchema, formulasFor, guessType, parseRequirements, slugify, type DashWidget, type Entity, type EntityView, type Field, type FieldType, type Requirements } from "../structure";
import { plain, statusOptions } from "./prompt-rules";
import type { SemanticContract } from "./semantic-contract";
import { nativeComposition } from "./native-business";

type Screen = SemanticContract["screens"][number];
type Block = Screen["blocks"][number];
export type EvolutionState = { ent: Entity[]; routes: Requirements["routes"]; dash: DashWidget[]; tables: Record<string, string> | null; semantic: SemanticContract; home: string | null };
export type SchemaEvolution = { prefix: string; statements: string[] };
export type Evolution = { state: EvolutionState; changes: string[]; missing: string[]; rest: string; structural: boolean; schema: SchemaEvolution | null };
type Ctx = { st: EvolutionState; changes: string[]; missing: string[]; sql: string[]; prefix: string | null };

const MAX_DASH = 6, MAX_SCREEN_FIELDS = MAX_FIELDS;
const RESERVED = new Set(["id", "user_id", "created_at", "select", "from", "where", "table", "user", "order", "group"]);
const SQLT: Record<FieldType, string> = { text: "text", email: "text", phone: "text", longtext: "text", status: "text", number: "integer", money: "numeric(14,2)", date: "date", datetime: "timestamptz", calc: "numeric(18,4)" };
const TYPE_NAME: Record<FieldType, string> = { text: "texto", email: "e-mail", phone: "telefone", number: "número", money: "valor em R$", date: "data", datetime: "data e hora", status: "opções", longtext: "texto longo", calc: "cálculo" };
const VIEW_NAME: Record<EntityView, string> = { table: "tabela", kanban: "Kanban", timeline: "linha do tempo", master_detail: "lista + ficha (master-detail)", cards: "cartões", calendar: "calendário", pos: "balcão de venda (PDV)" };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const words = (s: string) => plain(s).replace(/[^a-z0-9$]+/g, " ").trim();
const unquote = (s: string) => s.trim().replace(/[.!?;,]+$/, "").replace(/^["“'«]+|["”'»]+$/g, "").trim();
const article = (s: string) => s.trim().replace(/^(?:o|a|os|as|um|uma|uns|umas)\s+/i, "");
const SCREEN_WORD = /^(?:(?:a|o)\s+)?(?:tela|aba|m[oó]dulo|cadastro|menu|se[cç][aã]o|p[aá]gina|lista|ficha|formul[aá]rio|kanban|funil|quadro|[aá]rea)\s+(?:de\s+|do\s+|da\s+|dos\s+|das\s+)?/i;
const colOf = (f: Field) => (/^[a-z]/.test(f.name) ? f.name : "f_" + f.name);
const lit = (s: string) => "'" + s.replace(/'/g, "''") + "'";
const singularOf = (label: string) => label.replace(/(?:ões)$/i, "ão").replace(/(?:is)$/i, "l").replace(/s$/i, "");
const safeText = (s: string, max: number) => (s.length >= 2 && s.length <= max && !/<\/?[a-z][^>]*>|javascript:|[{}`<>]|\b(?:function\s*\(|document\.|window\.)/i.test(s) ? s : null);
const listLabels = (xs: string[]) => xs.map((x) => `"${x}"`).join(", ");

/** Mesmo nome que o Postgres dá à regra CHECK de uma coluna (makeObjectName: tabela_coluna_check em 63 bytes). */
export function pgCheckName(table: string, column: string): string {
  let a = table.length, b = column.length;
  while (a + b > 63 - 7) { if (a > b) a--; else b--; }
  return `${table.slice(0, a)}_${column.slice(0, b)}_check`;
}

/** Prefixo das tabelas do app (sx_v2<projeto>) a partir do mapa salvo; sem mapa o app não tem banco. */
export function tablePrefix(tables: Record<string, string> | null): string | null {
  for (const [slug, t] of Object.entries(tables ?? {})) {
    if (!t.endsWith("_" + slug)) continue;
    const p = t.slice(0, -(slug.length + 1));
    if (/^sx_[a-z0-9_]{4,40}$/.test(p)) return p;
  }
  return null;
}

/** Lista branca do SQL de evolução: só tabelas do prefixo, sem apagar tabela/coluna/dado. */
export function isSafeEvolutionStatement(prefix: string, stmt: string): boolean {
  if (!/^sx_[a-z0-9_]{4,40}$/.test(prefix)) return false;
  const s = stmt.trim().replace(/\s+/g, " ");
  if (/--|\/\*|;(?!$)/.test(s.replace(/'(?:[^']|'')*'/g, "''"))) return false;
  const T = `public\\.${prefix}_[a-z0-9_]{1,40}`, C = "[a-z][a-z0-9_]{0,62}", L = "'(?:[^']|'')*'", N = `${prefix}_[a-z0-9_]*_check`;
  const check = `check \\((${C})(?: is null or \\1)? in \\(${L}(?:, ${L})*\\)\\)|check \\(${C} >= 0\\)`;
  const types = "text|integer|numeric\\(14,2\\)|numeric\\(18,4\\)|date|timestamptz";
  return [
    new RegExp(`^create table if not exists ${T} \\(id uuid primary key default gen_random_uuid\\(\\), user_id uuid not null default auth\\.uid\\(\\), .+, created_at timestamptz not null default now\\(\\)\\);$`),
    new RegExp(`^grant select, insert, update, delete on ${T} to (?:authenticated|service_role);$`),
    new RegExp(`^alter table ${T} enable row level security;$`),
    new RegExp(`^create policy "[a-z0-9_]{1,40}_own" on ${T} for all to authenticated using \\(auth\\.uid\\(\\) = user_id\\) with check \\(auth\\.uid\\(\\) = user_id\\);$`),
    new RegExp(`^create index if not exists ${prefix}_[a-z0-9_]{1,40}_uidx on ${T} \\(user_id, created_at desc\\);$`),
    new RegExp(`^alter table ${T} add column if not exists ${C} (?:${types})(?: (?:${check}))?;$`),
    new RegExp(`^alter table ${T} add constraint ${N} (?:${check}) not valid;/**
 * Motor de Evolução do SaaS compilado (puro, determinístico). O pedido no chat vira operações tipadas sobre o
 * contrato salvo em #nx-data: telas (criar, remover, renomear, ordenar, inicial), anatomia (tabela, kanban,
 * timeline, master-detail, cards), campos (criar, remover, renomear, obrigatoriedade, opções), etapas,
 * indicadores do painel e textos públicos. O banco recebe só SQL aditivo nas tabelas do próprio app:
 * tela/campo removido sai da interface e os dados continuam guardados.
 */
import { MAX_ENTITIES, MAX_FIELDS, compileEntitySchema, formulasFor, guessType, parseRequirements, slugify, type DashWidget, type Entity, type EntityView, type Field, type FieldType, type Requirements } from "../structure";
import { plain, statusOptions } from "./prompt-rules";
import type { SemanticContract } from "./semantic-contract";
import { nativeComposition } from "./native-business";

type Screen = SemanticContract["screens"][number];
type Block = Screen["blocks"][number];
export type EvolutionState = { ent: Entity[]; routes: Requirements["routes"]; dash: DashWidget[]; tables: Record<string, string> | null; semantic: SemanticContract; home: string | null };
export type SchemaEvolution = { prefix: string; statements: string[] };
export type Evolution = { state: EvolutionState; changes: string[]; missing: string[]; rest: string; structural: boolean; schema: SchemaEvolution | null };
type Ctx = { st: EvolutionState; changes: string[]; missing: string[]; sql: string[]; prefix: string | null };

const MAX_DASH = 6, MAX_SCREEN_FIELDS = MAX_FIELDS;
const RESERVED = new Set(["id", "user_id", "created_at", "select", "from", "where", "table", "user", "order", "group"]);
const SQLT: Record<FieldType, string> = { text: "text", email: "text", phone: "text", longtext: "text", status: "text", number: "integer", money: "numeric(14,2)", date: "date", datetime: "timestamptz", calc: "numeric(18,4)" };
const TYPE_NAME: Record<FieldType, string> = { text: "texto", email: "e-mail", phone: "telefone", number: "número", money: "valor em R$", date: "data", datetime: "data e hora", status: "opções", longtext: "texto longo", calc: "cálculo" };
const VIEW_NAME: Record<EntityView, string> = { table: "tabela", kanban: "Kanban", timeline: "linha do tempo", master_detail: "lista + ficha (master-detail)", cards: "cartões", calendar: "calendário", pos: "balcão de venda (PDV)" };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const words = (s: string) => plain(s).replace(/[^a-z0-9$]+/g, " ").trim();
const unquote = (s: string) => s.trim().replace(/[.!?;,]+$/, "").replace(/^["“'«]+|["”'»]+$/g, "").trim();
const article = (s: string) => s.trim().replace(/^(?:o|a|os|as|um|uma|uns|umas)\s+/i, "");
const SCREEN_WORD = /^(?:(?:a|o)\s+)?(?:tela|aba|m[oó]dulo|cadastro|menu|se[cç][aã]o|p[aá]gina|lista|ficha|formul[aá]rio|kanban|funil|quadro|[aá]rea)\s+(?:de\s+|do\s+|da\s+|dos\s+|das\s+)?/i;
const colOf = (f: Field) => (/^[a-z]/.test(f.name) ? f.name : "f_" + f.name);
const lit = (s: string) => "'" + s.replace(/'/g, "''") + "'";
const singularOf = (label: string) => label.replace(/(?:ões)$/i, "ão").replace(/(?:is)$/i, "l").replace(/s$/i, "");
const safeText = (s: string, max: number) => (s.length >= 2 && s.length <= max && !/<\/?[a-z][^>]*>|javascript:|[{}`<>]|\b(?:function\s*\(|document\.|window\.)/i.test(s) ? s : null);
const listLabels = (xs: string[]) => xs.map((x) => `"${x}"`).join(", ");

/** Mesmo nome que o Postgres dá à regra CHECK de uma coluna (makeObjectName: tabela_coluna_check em 63 bytes). */
export function pgCheckName(table: string, column: string): string {
  let a = table.length, b = column.length;
  while (a + b > 63 - 7) { if (a > b) a--; else b--; }
  return `${table.slice(0, a)}_${column.slice(0, b)}_check`;
}

/** Prefixo das tabelas do app (sx_v2<projeto>) a partir do mapa salvo; sem mapa o app não tem banco. */
export function tablePrefix(tables: Record<string, string> | null): string | null {
  for (const [slug, t] of Object.entries(tables ?? {})) {
    if (!t.endsWith("_" + slug)) continue;
    const p = t.slice(0, -(slug.length + 1));
    if (/^sx_[a-z0-9_]{4,40}$/.test(p)) return p;
  }
  return null;
}

/** Lista branca do SQL de evolução: só tabelas do prefixo, sem apagar tabela/coluna/dado. */
export function isSafeEvolutionStatement(prefix: string, stmt: string): boolean {
  if (!/^sx_[a-z0-9_]{4,40}$/.test(prefix)) return false;
  const s = stmt.trim().replace(/\s+/g, " ");
  if (/--|\/\*|;(?!$)/.test(s.replace(/'(?:[^']|'')*'/g, "''"))) return false;
  const T = `public\\.${prefix}_[a-z0-9_]{1,40}`, C = "[a-z][a-z0-9_]{0,62}", L = "'(?:[^']|'')*'", N = `${prefix}_[a-z0-9_]*_check`;
  const check = `check \\((${C})(?: is null or \\1)? in \\(${L}(?:, ${L})*\\)\\)|check \\(${C} >= 0\\)`;
  const types = "text|integer|numeric\\(14,2\\)|numeric\\(18,4\\)|date|timestamptz";
  return [
    new RegExp(`^create table if not exists ${T} \\(id uuid primary key default gen_random_uuid\\(\\), user_id uuid not null default auth\\.uid\\(\\), .+, created_at timestamptz not null default now\\(\\)\\);$`),
    new RegExp(`^grant select, insert, update, delete on ${T} to (?:authenticated|service_role);$`),
    new RegExp(`^alter table ${T} enable row level security;$`),
    new RegExp(`^create policy "[a-z0-9_]{1,40}_own" on ${T} for all to authenticated using \\(auth\\.uid\\(\\) = user_id\\) with check \\(auth\\.uid\\(\\) = user_id\\);$`),
    new RegExp(`^create index if not exists ${prefix}_[a-z0-9_]{1,40}_uidx on ${T} \\(user_id, created_at desc\\);$`),
    new RegExp(`^alter table ${T} add column if not exists ${C} (?:${types})(?: (?:${check}))?;$`),
),
  ].some((re) => re.test(s));
}

/* ---------- leitura de alvos ---------- */
function entityNamed(text: string, ents: Entity[]): Entity | undefined {
  const w = words(article(unquote(text)).replace(SCREEN_WORD, "").replace(/\s+(?:tamb[eé]m|por favor)$/i, ""));
  return w ? ents.find((e) => [e.label, e.singular, e.slug.replace(/_/g, " ")].some((n) => words(n) === w)) : undefined;
}
function entityIn(text: string, ents: Entity[]): Entity | undefined {
  const t = ` ${words(text)} `;
  let best: Entity | undefined, len = 0;
  for (const e of ents) for (const n of [e.label, e.singular, e.slug.replace(/_/g, " ")]) {
    const w = words(n);
    if (w && t.includes(` ${w} `) && w.length > len) { best = e; len = w.length; }
  }
  return best;
}
const listScreen = (st: EvolutionState, e: Entity) => st.semantic.screens.find((s) => (s.entity === e.slug || s.entity === e.label) && s.kind === "list");
const ALIAS: Array<[RegExp, (s: Screen) => boolean]> = [
  [/^(?:apresentacao|landing(?: page)?|pagina inicial|pagina de apresentacao|vitrine|home|inicio|site)$/, (s) => s.kind === "presentation" && s.id !== "planos"],
  [/^(?:painel|dashboard|visao geral)$/, (s) => s.kind === "dashboard"],
  [/^(?:planos?|precos?|assinaturas?)$/, (s) => s.id === "planos" || s.path === "/planos"],
  [/^(?:conta|login|acesso|entrada|entrar)$/, (s) => s.kind === "auth"],
];
function screenNamed(text: string, st: EvolutionState): Screen | undefined {
  const e = entityNamed(text, st.ent);
  if (e) return listScreen(st, e);
  const w = words(article(unquote(text)).replace(SCREEN_WORD, ""));
  if (!w) return undefined;
  return st.semantic.screens.find((s) => s.kind !== "form" && s.kind !== "detail" && words(s.label) === w) ?? st.semantic.screens.find((s) => ALIAS.find(([re]) => re.test(w))?.[1](s) ?? false);
}
function fieldNamed(text: string, e: Entity): Field | undefined {
  const w = words(article(unquote(text)).replace(/^campos?\s+/i, ""));
  return w ? e.fields.find((f) => words(f.label) === w || f.name === slugify(w)) : undefined;
}
/** "X em Pacientes", "X na tela de Pacientes", "X de Pacientes": separa o alvo do resto (tenta da direita p/ a esquerda). */
function splitTarget(s: string, ents: Entity[]): { body: string; entity: Entity | undefined } {
  const hits = [...s.matchAll(/\s+(?:em|na|no|nas|nos|ao|aos|à|às|para|pra|dentro\s+d[eoa]s?|de|da|do|dos|das)\s+/gi)];
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i]!, at = h.index ?? 0;
    const e = entityNamed(s.slice(at + h[0].length), ents);
    if (e) return { body: s.slice(0, at).replace(/\s+(?:em|na|no|nas|nos|ao|à|para|dentro\s+d[eoa])\s+(?:a\s+|o\s+)?(?:tela|aba|cadastro|m[oó]dulo|ficha|formul[aá]rio|lista|se[cç][aã]o)$/i, "").trim(), entity: e };
  }
  return { body: s.trim(), entity: undefined };
}
export function viewOf(text: string): EntityView | null {
  const p = plain(text);
  if (/\b(calendario|agenda mensal|em agenda|como agenda)\b/.test(p)) return "calendar";
  if (/\b(pdv|ponto de venda|frente de caixa)\b/.test(p)) return "pos";
  if (/\b(timeline|linha do tempo|cronologi\w*)\b/.test(p)) return "timeline";
  if (/\b(master[- _]?detail|lista\s*(?:\+|e|com)\s*ficha|ficha lateral|lista e detalhe)\b/.test(p)) return "master_detail";
  if (/\b(kanban|quadro|funil)\b/.test(p)) return "kanban";
  if (/\b(cards?|cartoes|grade|galeria|mosaico)\b/.test(p)) return "cards";
  if (/\b(tabela|planilha|lista simples|lista)\b/.test(p)) return "table";
  return null;
}

/* ---------- campos ---------- */
const TYPE_HINT: Array<[RegExp, FieldType]> = [
  [/texto\s+longo|par[aá]grafo|\blongo\b/i, "longtext"], [/data\s+e\s+hora|hor[aá]rio|datetime/i, "datetime"], [/\bdata\b|\bdate\b/i, "date"],
  [/moeda|dinheiro|r\$|reais|monet[aá]rio/i, "money"], [/n[uú]mero|num[eé]rico|inteiro|quantidade/i, "number"],
  [/e-?mail/i, "email"], [/telefone|celular|whats/i, "phone"], [/^texto$|texto\s+curto/i, "text"],
];
const typeHint = (s: string): FieldType | null => TYPE_HINT.find(([re]) => re.test(s.trim()))?.[1] ?? null;
const OPTS_RE = /\s*,?\s*\(?\s*(?:com\s+(?:as\s+)?)?(?:op[cç][oõ]es|valores|alternativas|escolhas)\s*(?:de\s+)?:?\s*([^)]+?)\s*\)?\s*$/i;

/** Um campo: "Convênio (opções: A, B)", "Valor da sessão (R$)", "Retorno do tipo data", "Telefone obrigatório". */
export function oneField(raw: string): Field | null {
  let s = unquote(article(raw));
  const required = /\bobrigat[oó]ri[oa]s?\b|\*$/i.test(s);
  s = s.replace(/[\s,(]*\b(?:n[aã]o\s+obrigat[oó]ri[oa]s?|obrigat[oó]ri[oa]s?|opcion(?:al|ais))\b\)?/gi, "").replace(/\*$/, "").trim();
  let options: string[] = [], type: FieldType | null = null;
  const om = OPTS_RE.exec(s);
  if (om) { options = statusOptions((om[1] ?? "").replace(/\s+ou\s+/gi, ", ")); s = s.slice(0, om.index).trim(); }
  const pm = /\s*\(([^)]*)\)\s*$/.exec(s);
  if (pm) {
    const inner = pm[1] ?? "", th = typeHint(inner);
    if (th && !/[,/|]/.test(inner)) type = th;
    else if (/[,/|]|\s(?:ou|e)\s/.test(inner)) options = statusOptions(inner.replace(/\s+ou\s+/gi, ", "));
    s = s.slice(0, pm.index).trim();
  }
  if (!options.length) {
    const cm = /^([^:]{2,40}):\s*(.+)$/.exec(s), o = cm ? statusOptions(cm[2] ?? "") : [];
    if (cm && o.length >= 2) { options = o; s = (cm[1] ?? "").trim(); }
  }
  const tm = /\s+(?:do\s+tipo|tipo|como|em\s+formato\s+(?:de\s+)?|no\s+formato\s+(?:de\s+)?)\s+([a-zà-ú$ -]{2,20})$/i.exec(s);
  if (tm && typeHint(tm[1] ?? "")) { type = typeHint(tm[1] ?? ""); s = s.slice(0, tm.index).trim(); }
  const label = safeText(cap(unquote(s)), 40);
  if (!label || label.includes("=")) return null;
  const guessed = guessType(label);
  const t: FieldType = options.length >= 2 ? "status" : type ?? (guessed === "status" ? "text" : guessed);
  let name = slugify(label);
  if (!/^[a-z]/.test(name) || RESERVED.has(name)) name = "c_" + name;
  return { name, label, type: t, required, ...(t === "status" ? { options } : {}) };
}
/** Divide "Nome, CPF e Status (A, B)" só no nível de fora dos parênteses; "Data e hora" fica inteiro. */
export function splitTop(s: string): string[] {
  const out: string[] = [];
  let depth = 0, cur = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i] ?? "";
    if (c === "(") depth++;
    if (c === ")") depth = Math.max(0, depth - 1);
    if (depth === 0 && c === ",") { out.push(cur); cur = ""; continue; }
    const and = depth === 0 && /\s/.test(c) ? /^\s+e\s+(?!hora\b)/i.exec(s.slice(i)) : null;
    if (and) { out.push(cur); cur = ""; i += and[0].length - 1; continue; }
    cur += c;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}
function parseFieldList(spec: string, existing: Field[] = []): Field[] {
  // "Categoria com opções A, B e C" sem parênteses: as vírgulas depois da palavra-chave pertencem ao último campo.
  const kw = /\s(?:com\s+(?:as\s+)?)?(?:op[cç][oõ]es|valores|alternativas|escolhas)\b/i.exec(spec);
  const open = kw ? (spec.slice(0, kw.index).match(/\(/g)?.length ?? 0) - (spec.slice(0, kw.index).match(/\)/g)?.length ?? 0) : 0;
  let parts = splitTop(spec);
  if (kw && open <= 0) { const head = splitTop(spec.slice(0, kw.index)), last = head.pop() ?? ""; parts = [...head, last + spec.slice(kw.index)]; }
  const fields: Field[] = [];
  for (const p of parts) {
    if (p.includes("=")) continue;
    const f = oneField(p);
    if (f && ![...existing, ...fields].some((x) => x.name === f.name)) fields.push(f);
  }
  return [...fields, ...formulasFor(spec, [...existing, ...fields])];
}

/* ---------- SQL aditivo ---------- */
const tableOf = (ctx: Ctx, e: Entity) => { const t = ctx.st.tables?.[e.slug]; return ctx.prefix && t?.startsWith(ctx.prefix + "_") ? t : null; };
const checkOf = (f: Field) => {
  const c = colOf(f);
  return f.type === "status" && f.options?.length ? `check (${c} is null or ${c} in (${f.options.map(lit).join(", ")}))` : f.type === "money" || f.type === "number" ? `check (${c} >= 0)` : "";
};
function sqlAddColumn(ctx: Ctx, e: Entity, f: Field) {
  const t = tableOf(ctx, e);
  if (t) ctx.sql.push(`alter table public.${t} add column if not exists ${colOf(f)} ${SQLT[f.type]}${checkOf(f) ? " " + checkOf(f) : ""};`);
}
/** Existing constraints are immutable in an additive-only migration. */

/* ---------- operações ---------- */
function pruneNavigation(st: EvolutionState) {
  const ids = new Set(st.semantic.screens.map((s) => s.id));
  for (const s of st.semantic.screens) s.actions = s.actions.filter((a) => a.kind !== "navigate" || (a.target && ids.has(a.target)));
  if (st.home && !ids.has(st.home)) st.home = null;
}
function insertAfterLast<T>(xs: T[], item: T, pred: (x: T) => boolean) {
  let at = -1;
  xs.forEach((x, i) => { if (pred(x)) at = i; });
  xs.splice(at >= 0 ? at + 1 : xs.length, 0, item);
}

function addScreen(c: string, ctx: Ctx): boolean {
  const m = /^(?:adicion|inclu|cri|acrescent|colo[cq]|insir|ger|mont|fa[cç]|quer)\w*\s+(?:tamb[eé]m\s+)?(?:uma?\s+|o\s+|a\s+|mais\s+uma?\s+)?(?:nov[oa]\s+)?(?:tela|m[oó]dulo|cadastro|aba|[aá]rea|se[cç][aã]o|p[aá]gina)\s+(?:nov[oa]\s+)?(?:de\s+|do\s+|da\s+|dos\s+|das\s+|para\s+(?:os?\s+|as?\s+)?|chamad[oa]\s+|com\s+o\s+nome\s+(?:de\s+)?)?(.+)$/i.exec(c);
  if (!m) return false;
  const { st } = ctx;
  let rest = (m[1] ?? "").trim();
  const view = viewOf(rest.replace(/\(.*\)/g, ""));
  rest = rest.replace(/\s+(?:em|como|no\s+formato(?:\s+de)?|no\s+modo|usando|com\s+vis[aã]o(?:\s+de)?)\s+(?:um\s+|uma\s+)?(?:kanban|quadro|funil|timeline|linha\s+do\s+tempo|master[- ]?detail|lista\s+e\s+ficha|cards|cart[oõ]es|grade|tabela)\b/i, "");
  const fm = /^(.+?)(?:\s*\((.+)\)\s*$|\s*:\s*(.+)$|\s+(?:com|contendo|tendo)\s+(?:(?:os|as)\s+)?(?:campos?|informa[cç][oõ]es|dados|colunas)?\s*:?\s*(.+)$)/i.exec(rest);
  const rawName = unquote(article(fm?.[1] ?? rest));
  const spec = fm ? (fm[2] ?? fm[3] ?? fm[4] ?? "") : "";
  const name = safeText(cap(rawName), 40);
  if (!name || name.split(/\s+/).length > 4) { ctx.missing.push("não entendi o nome da nova tela — escreva, por exemplo: \"adicione a tela Fornecedores com Nome, CNPJ e Telefone\""); return true; }
  if (entityNamed(name, st.ent) || screenNamed(name, st)) { ctx.missing.push(`a tela "${name}" já existe`); return true; }
  if (st.ent.length >= MAX_ENTITIES) { ctx.missing.push(`este sistema já tem ${MAX_ENTITIES} cadastros, o máximo por app`); return true; }
  const lx = parseRequirements(name).entities.find((e) => words(e.label) === words(name) || words(e.singular) === words(name));
  const requested = spec ? parseFieldList(spec) : lx?.fields.map((f) => ({ ...f, options: f.options?.slice() })) ?? [];
  const fields = requested.slice(0, MAX_FIELDS);
  if (requested.length > MAX_FIELDS) ctx.missing.push(`a tela "${name}" comporta ${MAX_FIELDS} campos; não incluídos: ${requested.slice(MAX_FIELDS).map((f) => f.label).join(", ")}`);
  if (fields.filter((f) => f.type !== "calc").length < 2) { ctx.missing.push(`para criar a tela "${name}" diga os campos, por exemplo: "adicione a tela ${name} com Nome, Telefone e Status (Ativo, Inativo)"`); return true; }
  if (!fields.some((f) => f.required)) fields[0]!.required = true;
  const label = lx && words(lx.label) === words(name) ? lx.label : name;
  const slug = (lx && label === lx.label ? lx.slug : slugify(label)).slice(0, 30).replace(/_+$/, "");
  if (!/^[a-z][a-z0-9_]*$/.test(slug) || st.ent.some((e) => e.slug === slug) || st.routes.some((r) => r.path === "/" + slug)) { ctx.missing.push(`já existe uma tela com o endereço de "${label}"`); return true; }
  const entity: Entity = { slug, label, singular: lx && label === lx.label ? lx.singular : singularOf(label), fields };
  const status = fields.find((f) => f.type === "status" && (f.options?.length ?? 0) > 1), date = fields.find((f) => f.type === "date" || f.type === "datetime");
  const v = view ?? (status && (status.options?.length ?? 0) >= 3 && /^(status|etapas?|fases?|situa[cç][aã]o|andamento|est[aá]gio)$/i.test(status.label) ? "kanban" : null);
  if (v === "kanban" && !status) ctx.missing.push(`a tela "${label}" abriu como tabela: Kanban precisa de um campo com etapas`);
  else if ((v === "timeline" || v === "calendar") && !date) ctx.missing.push(`a tela "${label}" abriu como tabela: linha do tempo ou calendário precisa de um campo de data`);
  else if (v) entity.view = v;
  st.ent.push(entity);
  insertAfterLast(st.routes, { path: `/${slug}`, view: `ent_${slug}`, label, auth: true }, (r) => r.view.startsWith("ent_") || r.view === "painel");
  insertAfterLast(st.semantic.screens, { id: `ent_${slug}`.slice(0, 40), path: `/${slug}`, label, purpose: label, kind: "list", access: "authenticated", entity: slug, fields: [], blocks: [], actions: [], ...(st.semantic.business ? { composition: nativeComposition(entity) } : {}) }, (s) => s.kind === "list" || s.kind === "dashboard");
  if (ctx.prefix && st.tables) {
    const table = `${ctx.prefix}_${slug}`, existed = !!st.tables[slug];
    st.tables[slug] = table;
    if (existed) for (const f of fields) sqlAddColumn(ctx, entity, f);
    else {
      const sql = compileEntitySchema(ctx.prefix.slice(3), [entity]).split("\n").filter(Boolean);
      if (!sql[0]?.includes(`public.${table} (`)) { ctx.missing.push(`não consegui preparar a tabela de "${label}"`); return true; }
      ctx.sql.push(...sql);
    }
  }
  ctx.changes.push(`Tela "${label}" criada com ${fields.length} campos (${fields.map((f) => f.label).join(", ")})${entity.view ? `, em ${VIEW_NAME[entity.view]}` : ""}.`);
  return true;
}

function removeScreen(c: string, ctx: Ctx): boolean {
  const m = /^(?:remov|tir|exclu|apag|ocult|delet|retir|escond|elimin)\w*\s+(?:tamb[eé]m\s+)?(?:a\s+|o\s+)?(tela|aba|m[oó]dulo|cadastro|[aá]rea|se[cç][aã]o|p[aá]gina|menu|item\s+do\s+menu)?\s*(?:de\s+|do\s+|da\s+|dos\s+|das\s+)?(.+?)(?:\s+do\s+(?:menu|sistema|app|aplicativo))?$/i.exec(c);
  if (!m || /\bcampos?\b|\b(?:indicador|kpi|m[eé]trica|etapa|coluna|fase)\b/i.test(c)) return false;
  const { st } = ctx, target = screenNamed(m[2] ?? "", st);
  if (!target) { if (m[1]) { ctx.missing.push(`não encontrei a tela "${unquote(m[2] ?? "")}"`); return true; } return false; }
  if (target.kind === "auth") { ctx.missing.push("a tela de acesso protege as contas dos seus clientes e não pode ser removida"); return true; }
  const e = st.ent.find((x) => target.entity === x.slug || target.entity === x.label);
  if (e) {
    if (st.ent.length <= 1) { ctx.missing.push(`"${e.label}" é o único cadastro do sistema e não pode ser removido`); return true; }
    st.ent = st.ent.filter((x) => x !== e);
    st.routes = st.routes.filter((r) => r.view !== `ent_${e.slug}`);
    st.dash = st.dash.filter((d) => d.entity !== e.slug);
    st.semantic.screens = st.semantic.screens.filter((s) => s.entity !== e.slug && s.entity !== e.label);
    ctx.changes.push(`Tela "${e.label}" removida do menu; os registros já salvos continuam guardados no banco.`);
  } else {
    st.semantic.screens = st.semantic.screens.filter((s) => s !== target);
    st.routes = st.routes.filter((r) => r.view !== target.id && r.path !== target.path);
    ctx.changes.push(`Tela "${target.label}" removida.`);
  }
  if (!st.semantic.screens.length) { ctx.missing.push("o sistema precisa de pelo menos uma tela"); return true; }
  pruneNavigation(st);
  return true;
}

function relabelEntity(st: EvolutionState, e: Entity, next: string) {
  const old = e.label;
  const b = st.semantic.business;
  if (b) {
    const rename = (value: string) => value === old ? e.slug : value;
    for (const r of b.requirements) for (const f of r.fields) f.entity = rename(f.entity);
    for (const r of b.relations) { r.from.entity = rename(r.from.entity); r.to = rename(r.to); }
    for (const c of [...b.checklists, ...b.attachments, ...b.rules, ...(b.effects ?? []), ...(b.guards ?? [])]) c.entity = rename(c.entity);
    for (const x of b.effects ?? []) if (x.kind === "create") x.target = rename(x.target);
  }
  e.label = next; e.singular = singularOf(next);
  for (const s of st.semantic.screens) if (s.entity === e.slug || s.entity === old) { s.entity = e.slug; if (s.kind === "list") { if (s.purpose === s.label || s.purpose === old) s.purpose = next; s.label = next; } }
  for (const r of st.routes) if (r.view === `ent_${e.slug}`) r.label = next;
  for (const d of st.dash) if (d.entity === e.slug) d.title = d.title.split(old).join(next);
  for (const s of st.semantic.screens) for (const m of s.composition?.metrics ?? []) if (m.entity === old) m.entity = e.slug;
}
/** Labels may change; executable references keep the original column identity. */
function preserveFieldReferences(st: EvolutionState, e: Entity, f: Field) {
  const b = st.semantic.business;
  const owns = (entity: string) => entity === e.slug || entity === e.label;
  const rename = (field: string) => field === f.label ? f.name : field;
  for (const r of b?.requirements ?? []) for (const ref of r.fields) if (owns(ref.entity)) ref.field = rename(ref.field);
  for (const r of b?.relations ?? []) if (owns(r.from.entity)) r.from.field = rename(r.from.field);
  for (const c of b?.checklists ?? []) if (owns(c.entity)) { c.itemField = rename(c.itemField); c.checkedField = rename(c.checkedField); }
  for (const r of b?.rules ?? []) if (owns(r.entity)) { r.left = rename(r.left); if (r.right.field) r.right.field = rename(r.right.field); }
  for (const g of b?.guards ?? []) if (owns(g.entity)) {
    if (g.kind === "lock") g.when.field = rename(g.when.field);
    else if (g.kind === "forward") g.field = rename(g.field);
    else { g.left = rename(g.left); if (g.right.field) g.right.field = rename(g.right.field); }
  }
  for (const x of b?.effects ?? []) {
    if (owns(x.entity) && x.when) x.when.field = rename(x.when.field);
    if (x.kind === "adjust") {
      if (owns(x.entity)) x.quantity = rename(x.quantity);
      const parent = b?.relations.find((r) => r.id === x.relation)?.to;
      if (parent && owns(parent)) x.target = rename(x.target);
    } else for (const m of x.set) {
      if (owns(x.target)) m.field = rename(m.field);
      if (owns(x.entity) && m.from === "field" && m.value) m.value = rename(m.value);
    }
  }
  for (const s of st.semantic.screens) {
    if (s.entity && owns(s.entity)) {
      s.fields = s.fields.map(rename);
      for (const facet of s.composition?.facets ?? []) facet.field = rename(facet.field);
      if (s.composition?.inspector) s.composition.inspector.fields = s.composition.inspector.fields.map(rename);
    }
    for (const m of s.composition?.metrics ?? []) if (owns(m.entity)) for (const operand of [m.numerator, ...(m.denominator ? [m.denominator] : [])]) {
      if (operand.field) operand.field = rename(operand.field);
      if (operand.where) operand.where.field = rename(operand.where.field);
    }
  }
}
function renameScreen(c: string, ctx: Ctx): boolean {
  const m = /^(?:renomei|renomear|mud|tro[cq]|alter)\w*\s+(?:o\s+nome\s+d[aoe]\s+|o\s+t[ií]tulo\s+d[aoe]\s+)?(?:a\s+|o\s+)?(tela|aba|m[oó]dulo|menu|cadastro|se[cç][aã]o|p[aá]gina)?\s*(?:de\s+|do\s+|da\s+|dos\s+|das\s+)?(.+?)\s+(?:para|pra|por)\s+(.+)$/i.exec(c)
    ?? /^(?:chame|chama)\s+(?:a\s+|o\s+)?(tela|aba|m[oó]dulo|cadastro)?\s*(?:de\s+)?(.+?)\s+de\s+(.+)$/i.exec(c)
    ?? /^(?:a\s+|o\s+)?(tela|aba|m[oó]dulo|cadastro)?\s*(?:de\s+)?(.+?)\s+(?:agora\s+)?(?:passa\s+a\s+se\s+chamar|vai\s+se\s+chamar|se\s+chama(?:r[aá])?)\s+(.+)$/i.exec(c);
  if (!m) return false;
  const { st } = ctx, target = screenNamed(m[2] ?? "", st);
  if (!target) { if (m[1]) { ctx.missing.push(`não encontrei a tela "${unquote(m[2] ?? "")}"`); return true; } return false; }
  const next = safeText(cap(unquote(article(m[3] ?? ""))), 40);
  if (!next) { ctx.missing.push("o novo nome da tela precisa ter de 2 a 40 letras"); return true; }
  const clash = screenNamed(next, st);
  if (clash && clash !== target) { ctx.missing.push(`já existe uma tela chamada "${next}"`); return true; }
  const e = st.ent.find((x) => target.entity === x.slug || target.entity === x.label), old = target.label;
  if (e) relabelEntity(st, e, next);
  else { target.label = next; if (target.purpose === old) target.purpose = next; for (const r of st.routes) if (r.view === target.id || r.path === target.path) r.label = next; }
  ctx.changes.push(`Tela "${old}" agora se chama "${next}".`);
  return true;
}

function moveScreen(c: string, ctx: Ctx): boolean {
  const abs = /^(?:coloq|mov|pass|deix|ponh|p[oõ]e|jog|lev|orden)\w*\s+(?:a\s+|o\s+)?(?:tela|aba|m[oó]dulo|menu|item|cadastro|op[cç][aã]o)?\s*(?:de\s+|do\s+|da\s+)?(.+?)\s+(?:como\s+(?:a\s+|o\s+)?|em\s+|no\s+|na\s+|para\s+(?:o\s+|a\s+)?|ao\s+)(primeir[oa]|[uú]ltim[oa]|topo|come[cç]o|in[ií]cio|final|fim)\b.*$/i.exec(c);
  const rel = abs ? null : /^(?:coloq|mov|pass|deix|ponh|p[oõ]e|lev)\w*\s+(?:a\s+|o\s+)?(?:tela|aba|m[oó]dulo|menu|item|cadastro)?\s*(?:de\s+|do\s+|da\s+)?(.+?)\s+(?:para\s+|pra\s+|logo\s+)?(antes|depois|abaixo|acima)\s+d[eoa]s?\s+(.+)$/i.exec(c);
  if (!abs && !rel) return false;
  const { st } = ctx, target = screenNamed((abs ?? rel)?.[1] ?? "", st);
  if (!target) return false;
  const ref = rel ? screenNamed(rel[3] ?? "", st) : undefined;
  if (rel && (!ref || ref === target)) { ctx.missing.push(`não encontrei a tela "${unquote(rel[3] ?? "")}" para usar como referência`); return true; }
  const first = abs ? /primeir|topo|come|inic/i.test(plain(abs[2] ?? "")) : false;
  const before = rel ? /antes|acima/i.test(plain(rel[2] ?? "")) : first;
  const ws = (s: Screen) => s.access === "authenticated" && !["auth", "form", "detail"].includes(s.kind);
  const pool = st.semantic.screens.filter((s) => s !== target);
  const anchor = ref ?? (first ? pool.find(ws) : [...pool].reverse().find(ws));
  const at = anchor ? pool.indexOf(anchor) + (before ? 0 : 1) : pool.length;
  pool.splice(at, 0, target);
  st.semantic.screens = pool;
  const e = st.ent.find((x) => target.entity === x.slug || target.entity === x.label);
  if (e) { const order = pool.map((s) => s.entity); st.ent.sort((a, b) => order.indexOf(a.slug) - order.indexOf(b.slug)); }
  const routeOrder = pool.map((s) => s.path);
  st.routes.sort((a, b) => (routeOrder.indexOf(a.path) + 1 || 999) - (routeOrder.indexOf(b.path) + 1 || 999));
  ctx.changes.push(`Tela "${target.label}" movida ${rel ? `${before ? "para antes" : "para depois"} de "${ref?.label}"` : first ? "para o início do menu" : "para o fim do menu"}.`);
  return true;
}

function homeScreen(c: string, ctx: Ctx): boolean {
  if (!/(?:tela\s+inicial|abr\w*\s+(?:o\s+(?:sistema|app|aplicativo)\s+)?direto|come[cç]\w*\s+(?:pela|pelo|na|no)|ao\s+entrar|quando\s+entrar|ap[oó]s\s+(?:o\s+)?login|depois\s+do\s+login|ap[oó]s\s+entrar|depois\s+de\s+entrar)/i.test(c)) return false;
  const { st } = ctx;
  const stripped = c.replace(/(?:tela\s+inicial|ao\s+entrar|quando\s+(?:o\s+cliente\s+|o\s+usu[aá]rio\s+)?entrar|ap[oó]s\s+(?:o\s+)?login|depois\s+do\s+login|ap[oó]s\s+entrar|depois\s+de\s+entrar)/gi, " ");
  const e = entityIn(stripped, st.ent);
  const target = e ? listScreen(st, e) : st.semantic.screens.find((s) => s.kind === "dashboard" && /\b(painel|dashboard)\b/.test(plain(stripped)));
  if (!target || target.access !== "authenticated") { ctx.missing.push("diga qual tela deve abrir depois de entrar, por exemplo: \"abra direto em Atendimentos\""); return true; }
  st.home = target.id;
  ctx.changes.push(`Depois de entrar, o sistema abre direto em "${target.label}".`);
  return true;
}

function statusOf(e: Entity): Field | undefined { return e.fields.find((f) => f.type === "status" && (f.options?.length ?? 0) > 1); }
function setStages(ctx: Ctx, e: Entity, field: Field | undefined, options: string[], kanban: boolean, said: string) {
  const opts = options.map((o) => safeText(cap(o), 60)).filter((o): o is string => !!o);
  if (opts.length < 2) { ctx.missing.push(`informe pelo menos duas etapas para "${e.label}", separadas por vírgula`); return; }
  let f = field ?? statusOf(e) ?? e.fields.find((x) => /^(status|etapa|fase|situa[cç][aã]o)$/i.test(x.label) && x.type === "text");
  const old = f?.options ?? [];
  if (!f) {
    if (e.fields.length >= MAX_FIELDS) { ctx.missing.push(`"${e.label}" já tem ${MAX_FIELDS} campos`); return; }
    const label = /etapa|fase/i.test(said) ? "Etapa" : "Status";
    f = { name: slugify(label), label, type: "status", required: false, options: opts };
    if (e.fields.some((x) => x.name === f!.name)) f.name = "c_" + f.name;
    e.fields.push(f);
    sqlAddColumn(ctx, e, f);
  } else {
    if (tableOf(ctx, e) && (f.type !== "status" || JSON.stringify(old) !== JSON.stringify(opts))) {
      ctx.missing.push(`não alterei as opções de "${f.label}" em "${e.label}" porque isso exigiria substituir uma restrição existente; o banco e os dados foram preservados`);
      return;
    }
    f.type = "status"; f.options = opts;
  }
  if (kanban) e.view = "kanban";
  const dropped = old.filter((o) => !opts.includes(o));
  ctx.changes.push(`${f.label} de "${e.label}": ${opts.join(" → ")}${kanban ? " (Kanban)" : ""}.${dropped.length ? ` Registros que estavam em ${listLabels(dropped)} continuam salvos.` : ""}`);
}
function stages(c: string, ctx: Ctx): boolean {
  const { st } = ctx;
  const pickEntity = (txt: string) => entityIn(txt, st.ent) ?? (st.ent.filter((e) => e.view === "kanban" || statusOf(e)).length === 1 ? st.ent.find((e) => e.view === "kanban" || statusOf(e)) : undefined);
  const add = /^(?:adicion|inclu|cri|acrescent|colo[cq]|insir)\w*\s+(?:tamb[eé]m\s+)?(?:a\s+|uma\s+|mais\s+uma\s+)?(?:nova\s+)?(etapa|coluna|fase|op[cç][aã]o)\s+["“]?(.+?)["”]?\s+(?:no|na|ao|à|em|para)\s+(.+)$/i.exec(c);
  const del = add ? null : /^(?:remov|tir|exclu|apag|retir)\w*\s+(?:a\s+)?(etapa|coluna|fase|op[cç][aã]o)\s+["“]?(.+?)["”]?\s+(?:do|da|de|no|na|em)\s+(.+)$/i.exec(c);
  if (add || del) {
    const m = (add ?? del)!, where = m[3] ?? "";
    if (/^coluna$/i.test(m[1] ?? "") && !/\b(kanban|funil|quadro)\b/i.test(plain(where))) return false;
    const e = pickEntity(where);
    if (!e) { ctx.missing.push("diga em qual tela fica essa etapa"); return true; }
    const fm = /\bcampo\s+(.+?)(?:\s+(?:de|da|do|em|na|no)\s+.*)?$/i.exec(where);
    const f = (fm ? fieldNamed(fm[1] ?? "", e) : undefined) ?? statusOf(e);
    if (!f) { ctx.missing.push(`"${e.label}" ainda não tem etapas — diga todas, por exemplo: "etapas de ${e.label}: A, B, C"`); return true; }
    const opts = [...(f.options ?? [])];
    if (add) {
      const pos = /^(.+?)\s+(antes|depois)\s+d[eoa]\s+["“]?(.+?)["”]?$/i.exec(m[2] ?? "");
      const name = cap(unquote(pos?.[1] ?? m[2] ?? ""));
      if (opts.some((o) => words(o) === words(name))) { ctx.missing.push(`a etapa "${name}" já existe em "${e.label}"`); return true; }
      if (opts.length >= 8) { ctx.missing.push("o máximo é 8 etapas por quadro"); return true; }
      const ref = pos ? opts.findIndex((o) => words(o) === words(pos[3] ?? "")) : -1;
      opts.splice(ref < 0 ? opts.length : ref + (/depois/i.test(pos?.[2] ?? "") ? 1 : 0), 0, name);
    } else {
      const ix = opts.findIndex((o) => words(o) === words(unquote(m[2] ?? "")));
      if (ix < 0) { ctx.missing.push(`não encontrei a etapa "${unquote(m[2] ?? "")}" em "${e.label}"`); return true; }
      opts.splice(ix, 1);
    }
    setStages(ctx, e, f, opts, false, m[1] ?? "");
    return true;
  }
  const m = /\b(etapas|colunas|fases|est[aá]gios|status|situa[cç][oõ]es|op[cç][oõ]es)\b(.*?)\s*(?:devem\s+ser|deve\s+ser|ser[aã]o|s[aã]o|passam\s+a\s+ser|ficam|ficar[aã]o|para|pra|por|=|:)\s*:?\s*(.+)$/i.exec(c);
  if (!m) return false;
  if (/^colunas$/i.test(m[1] ?? "") && !/\b(kanban|funil|quadro)\b/i.test(plain(c))) return false;
  const middle = m[2] ?? "";
  const e = pickEntity(middle) ?? pickEntity(c);
  if (!e) { ctx.missing.push("diga de qual tela são essas etapas, por exemplo: \"etapas de Atendimentos: Agendado, Em atendimento, Concluído\""); return true; }
  const fm = /\bcampo\s+(.+?)(?:\s+(?:de|da|do|em|na|no)\s+.*)?$/i.exec(middle);
  const field = fm ? fieldNamed(fm[1] ?? "", e) : undefined;
  if (fm && !field) { ctx.missing.push(`não encontrei o campo "${unquote(fm[1] ?? "")}" em "${e.label}"`); return true; }
  setStages(ctx, e, field, statusOptions(m[3] ?? ""), viewOf(c) === "kanban" || e.view === "kanban", m[1] ?? "");
  return true;
}

function setView(c: string, ctx: Ctx): boolean {
  if (/^(?:renomei|renomear|chame)/i.test(c) || /\bnome\b|\bcampos?\b/i.test(plain(c))) return false;
  const v = viewOf(c), e = v ? entityIn(c, ctx.st.ent) : undefined;
  if (!v || !e) return false;
  const status = statusOf(e), date = e.fields.find((f) => f.type === "date" || f.type === "datetime");
  if (v === "kanban" && !status) {
    const inline = /(?:etapas|colunas|fases)\s*:?\s*(.+)$/i.exec(c);
    if (inline) { setStages(ctx, e, undefined, statusOptions(inline[1] ?? ""), true, "etapas"); return true; }
    ctx.missing.push(`para mostrar "${e.label}" em Kanban diga as etapas, por exemplo: "etapas de ${e.label}: A, B, C"`); return true;
  }
  if ((v === "timeline" || v === "calendar") && !date) { ctx.missing.push(`para a linha do tempo ou o calendário, "${e.label}" precisa de um campo de data — por exemplo: "adicione o campo Data (data) em ${e.label}"`); return true; }
  if (e.view === v) { ctx.missing.push(`"${e.label}" já aparece em ${VIEW_NAME[v]}`); return true; }
  e.view = v;
  ctx.changes.push(`"${e.label}" agora aparece em ${VIEW_NAME[v]}.`);
  return true;
}

function fieldOps(c: string, ctx: Ctx): boolean {
  if (!/\bcampos?\b/i.test(c)) return false;
  const { st } = ctx;
  const resolve = (s: string) => { const r = splitTarget(s, st.ent); return { body: r.body, entity: r.entity ?? (st.ent.length === 1 ? st.ent[0] : undefined) }; };
  const findAnywhere = (name: string) => { const hits = st.ent.map((e) => [e, fieldNamed(name, e)] as const).filter(([, f]) => f); return hits.length === 1 ? hits[0] : undefined; };
  // Obrigatoriedade.
  const req = /^(?:deix|torn|colo[cq]|marq|defin|fa[cç]|mud)\w*\s+(?:o\s+|os\s+)?campos?\s+(.+?)\s+(?:como\s+|para\s+)?(obrigat[oó]ri[oa]s?|opcion(?:al|ais)|n[aã]o\s+obrigat[oó]ri[oa]s?)(?:\s+(?:em|na|no|de|da|do)\s+(.+))?$/i.exec(c)
    ?? /^(?:o\s+|os\s+)?campos?\s+(.+?)\s+(?:deve\s+ser|devem\s+ser|ser[aá]|fica|passa\s+a\s+ser|[eé])\s+(obrigat[oó]ri[oa]s?|opcion(?:al|ais)|n[aã]o\s+obrigat[oó]ri[oa]s?)(?:\s+(?:em|na|no|de|da|do)\s+(.+))?$/i.exec(c);
  if (req) {
    const r = req[3] ? { body: req[1] ?? "", entity: entityNamed(req[3], st.ent) } : resolve(req[1] ?? "");
    const want = /^obrigat/i.test(plain(req[2] ?? ""));
    for (const name of splitTop(r.body)) {
      const hit = r.entity ? [r.entity, fieldNamed(name, r.entity)] as const : findAnywhere(name);
      const [e, f] = hit ?? [];
      if (!e || !f) { ctx.missing.push(`não encontrei o campo "${unquote(name)}"`); continue; }
      if (f.required === want) { ctx.missing.push(`o campo "${f.label}" já é ${want ? "obrigatório" : "opcional"}`); continue; }
      if (!want && e.fields.filter((x) => x.required).length <= 1) { ctx.missing.push(`"${f.label}" é o único campo obrigatório de "${e.label}"; torne outro obrigatório antes`); continue; }
      if (!want && tableOf(ctx, e)) { ctx.missing.push(`não alterei "${f.label}" para opcional porque a coluna existente é NOT NULL e removê-lo exigiria DDL destrutivo; os dados foram preservados`); continue; }
      f.required = want;
      ctx.changes.push(`Campo "${f.label}" de "${e.label}" agora é ${want ? "obrigatório" : "opcional"}.`);
    }
    return true;
  }
  // Renomear campo.
  const ren = /^(?:renomei|renomear|mud|tro[cq]|alter)\w*\s+(?:o\s+)?(?:nome\s+do\s+)?campo\s+(.+?)\s+(?:para|pra|por)\s+(.+)$/i.exec(c);
  if (ren) {
    const after = splitTarget(ren[2] ?? "", st.ent), before = splitTarget(ren[1] ?? "", st.ent);
    const e = after.entity ?? before.entity ?? (st.ent.length === 1 ? st.ent[0] : undefined);
    const hit = e ? [e, fieldNamed(before.body, e)] as const : findAnywhere(before.body);
    const [en, f] = hit ?? [];
    if (!en || !f) { ctx.missing.push(`não encontrei o campo "${unquote(before.body)}"`); return true; }
    const nextRaw = unquote(article(after.body));
    if (/\btipo\b/i.test(c) || /^(?:moeda|dinheiro|r\$|n[uú]mero|num[eé]rico|inteiro|texto(?:\s+longo)?|data\s+e\s+hora)$/i.test(nextRaw)) { ctx.missing.push(`não tro[cq]o o tipo do campo "${f.label}" porque ele já guarda dados; crie um campo novo e remova o antigo`); return true; }
    const next = safeText(cap(nextRaw), 40);
    if (!next) { ctx.missing.push("o novo nome do campo precisa ter de 2 a 40 letras"); return true; }
    if (en.fields.some((x) => x !== f && words(x.label) === words(next))) { ctx.missing.push(`"${en.label}" já tem um campo "${next}"`); return true; }
    const old = f.label;
    preserveFieldReferences(st, en, f);
    f.label = next;
    ctx.changes.push(`Campo "${old}" de "${en.label}" agora se chama "${next}" (os dados continuam ligados).`);
    return true;
  }
  // Remover campo.
  const del = /^(?:remov|tir|exclu|apag|ocult|delet|retir|escond|elimin)\w*\s+(?:tamb[eé]m\s+)?(?:o\s+|os\s+)?campos?\s+(.+)$/i.exec(c);
  if (del) {
    const r = resolve(del[1] ?? "");
    for (const name of splitTop(r.body)) {
      const hit = r.entity ? [r.entity, fieldNamed(name, r.entity)] as const : findAnywhere(name);
      const [e, f] = hit ?? [];
      if (!e || !f) { ctx.missing.push(`não encontrei o campo "${unquote(name)}"${r.entity ? ` em "${r.entity.label}"` : ""}`); continue; }
      const col = colOf(f);
      if (e.fields.some((x) => x !== f && x.expr?.includes(`o.${col})`))) { ctx.missing.push(`o campo "${f.label}" é usado num cálculo de "${e.label}" e não pode sair`); continue; }
      if (e.fields.filter((x) => x !== f && x.type !== "calc").length < 2) { ctx.missing.push(`"${e.label}" precisa manter pelo menos dois campos`); continue; }
      if (f.required && e.fields.filter((x) => x.required).length <= 1) { ctx.missing.push(`"${f.label}" é o único campo obrigatório de "${e.label}"; torne outro obrigatório antes de removê-lo`); continue; }
      if (f.required && tableOf(ctx, e)) { ctx.missing.push(`não removi o campo obrigatório "${f.label}" porque a coluna existente é NOT NULL; nenhum dado ou estrutura física foi alterado`); continue; }
      e.fields = e.fields.filter((x) => x !== f);
      for (const s of st.semantic.screens) if (s.entity === e.slug || s.entity === e.label) s.fields = s.fields.filter((n) => n !== f.name && n !== f.label);
      if (e.view === "kanban" && !statusOf(e)) delete e.view;
      ctx.changes.push(`Campo "${f.label}" removido de "${e.label}"; o que já foi preenchido continua guardado.`);
    }
    return true;
  }
  // Adicionar campo(s).
  const add = /^(?:adicion|inclu|cri|acrescent|colo[cq]|insir|bot|ponh|p[oõ]e)\w*\s+(?:tamb[eé]m\s+)?(?:o\s+|os\s+|um\s+|uns\s+|mais\s+(?:um\s+|uns\s+)?)?(?:nov[oa]s?\s+)?campos?\s+(?:de\s+|chamados?\s+|novos?\s+)?(.+)$/i.exec(c);
  if (!add) return false;
  const r = resolve(add[1] ?? "");
  if (!r.entity) { ctx.missing.push("diga em qual tela fica o novo campo, por exemplo: \"adicione o campo Convênio em Pacientes\""); return true; }
  const e = r.entity, fields = parseFieldList(r.body, e.fields);
  if (!fields.length) { ctx.missing.push(`não entendi o nome do campo — escreva, por exemplo: "adicione o campo Convênio (opções: Unimed, Particular) em ${e.label}"`); return true; }
  for (const [index, f] of fields.entries()) {
    if (e.fields.some((x) => words(x.label) === words(f.label))) { ctx.missing.push(`"${e.label}" já tem o campo "${f.label}"`); continue; }
    if (e.fields.length >= MAX_FIELDS) { ctx.missing.push(`"${e.label}" já tem ${MAX_FIELDS} campos; não incluídos: ${fields.slice(index).map((x) => x.label).join(", ")}`); break; }
    e.fields.push(f);
    for (const s of st.semantic.screens) if ((s.entity === e.slug || s.entity === e.label) && s.fields.length && s.fields.length < MAX_SCREEN_FIELDS) s.fields.push(f.name);
    sqlAddColumn(ctx, e, f);
    ctx.changes.push(`Campo "${f.label}" (${TYPE_NAME[f.type]}${f.options?.length ? `: ${f.options.join(", ")}` : ""}${f.required ? ", obrigatório" : ""}) adicionado em "${e.label}".`);
  }
  return true;
}

const METRIC = /\b(indicador(?:es)?|kpis?|m[eé]tricas?|contador(?:es)?|gr[aá]ficos?|cards?|cart[aã]o|cart[oõ]es)\b/i;
function metrics(c: string, ctx: Ctx): boolean {
  const p = plain(c), { st } = ctx;
  const metricWord = METRIC.test(c) && (/\b(indicador|kpi|metrica|contador|grafico)/.test(p) || /\b(painel|dashboard)\b/.test(p));
  const onDash = /\b(painel|dashboard)\b/.test(p);
  if (!metricWord && !(onDash && /\b(faturamento|receita|soma|total|valor)\b/.test(p))) return false;
  const ren = /^(?:mud|tro[cq]|alter|renomei)\w*\s+(?:o\s+)?(?:t[ií]tulo|nome)\s+do\s+(?:indicador|kpi|card|cart[aã]o|m[eé]trica|contador)\s+(?:de\s+|do\s+|da\s+)?["“]?(.+?)["”]?\s+(?:para|pra|por)\s+["“]?(.+?)["”]?$/i.exec(c);
  const findDash = (txt: string) => { const w = words(article(unquote(txt))); return st.dash.find((d) => words(d.title) === w) ?? st.dash.find((d) => w && words(d.title).includes(w)); };
  if (ren) {
    const d = findDash(ren[1] ?? ""), next = safeText(cap(unquote(ren[2] ?? "")), 60);
    if (!d) { const e = entityNamed(ren[1] ?? "", st.ent); ctx.missing.push(e ? `o contador de "${e.label}" usa o nome da tela — renomeie a tela "${e.label}"` : `não encontrei o indicador "${unquote(ren[1] ?? "")}"`); return true; }
    if (!next) { ctx.missing.push("o novo título do indicador precisa ter de 2 a 60 letras"); return true; }
    const old = d.title; d.title = next;
    ctx.changes.push(`Indicador "${old}" agora se chama "${next}".`);
    return true;
  }
  const del = /^(?:remov|tir|exclu|apag|ocult|retir|escond)\w*\s+(?:o\s+|os\s+)?(?:indicador(?:es)?|kpis?|cards?|cart[aã]o|m[eé]trica|gr[aá]fico|contador)\s+(?:de\s+|do\s+|da\s+)?["“]?(.+?)["”]?(?:\s+do\s+(?:painel|dashboard))?$/i.exec(c);
  if (del) {
    const d = findDash(del[1] ?? "");
    if (!d) { const e = entityIn(del[1] ?? "", st.ent); ctx.missing.push(e ? `o total de "${e.label}" acompanha a tela "${e.label}" e só sai junto com ela` : `não encontrei o indicador "${unquote(del[1] ?? "")}"`); return true; }
    st.dash = st.dash.filter((x) => x !== d);
    ctx.changes.push(`Indicador "${d.title}" removido do painel.`);
    return true;
  }
  if (!/^(?:adicion|cri|inclu|colo[cq]|mostr|exib|quer|ponh|p[oõ]e|bot|acrescent|insir|tenha|ter|mostrar)/i.test(c)) return false;
  const kind: DashWidget["kind"] | "count" = /\bfunil\b/.test(p) ? "funnel" : /por\s+(?:status|etapa|situacao|fase)|distribuicao/.test(p) ? "by_status"
    : /faturamento|receita|soma|valor|r\$|financeir|vendas|ticket|recebid|total\s+(?:em|de)\s+(?:reais|dinheiro|valores?)/.test(p) ? "sum_money" : "count";
  const named = entityIn(c, st.ent);
  if (kind === "count") {
    if (/\b(ativos?|ativas?|pendentes?|abertos?|concluid\w*|cancelad\w*|hoje|do mes|da semana)\b/.test(p)) { ctx.missing.push(`indicador com filtro ainda não existe; o painel mostra o total${named ? ` de "${named.label}"` : " de cada cadastro"} e a distribuição por etapa (peça "adicione um indicador de ${named?.label ?? "X"} por status")`); return true; }
    ctx.missing.push(named ? `o painel já mostra o total de "${named.label}"` : "o painel já mostra o total de cada cadastro; para valores diga \"indicador de faturamento\""); return true;
  }
  const fits = (e: Entity) => kind === "sum_money" ? e.fields.some((f) => f.type === "money" || f.type === "calc") : !!statusOf(e);
  const candidates = st.ent.filter(fits);
  const e = named && fits(named) ? named : !named && candidates.length === 1 ? candidates[0] : undefined;
  if (!e) {
    ctx.missing.push(named ? `"${named.label}" não tem ${kind === "sum_money" ? "campo de valor em R$" : "campo de etapas"} — adicione um antes (ex.: "adicione o campo Valor (R$) em ${named.label}")` : candidates.length ? `diga de qual tela é o indicador: ${candidates.map((x) => x.label).join(", ")}` : kind === "sum_money" ? "nenhuma tela tem campo de valor em R$ para somar — adicione um, por exemplo \"adicione o campo Valor (R$) em Atendimentos\"" : "nenhuma tela tem etapas para distribuir");
    return true;
  }
  const tm = /(?:indicador(?:es)?|kpis?|m[eé]tricas?|cards?|cart[aã]o|contador|gr[aá]fico)\s+(?:de\s+|do\s+|da\s+|com\s+(?:o\s+|a\s+)?|chamad[oa]\s+)?["“]?(.+?)["”]?\s*(?:\(R\$\))?\s*(?:(?:no|na|ao|para\s+o|em)\s+(?:painel|dashboard|in[ií]cio).*)?$/i.exec(c)
    ?? /^\S+\s+(?:o\s+|a\s+|um\s+|uma\s+)?(.+?)\s+(?:no|na|ao|em)\s+(?:painel|dashboard)/i.exec(c);
  const def = kind === "sum_money" ? `Total · ${e.label}` : kind === "funnel" ? `Funil · ${e.label}` : `${e.label} por etapa`;
  const title = safeText(cap(unquote((tm?.[1] ?? "").replace(/\s*\(R\$\)\s*/g, " ").trim())), 60) ?? def;
  const same = st.dash.find((d) => d.entity === e.slug && d.kind === kind);
  if (same) { if (same.title === title) { ctx.missing.push(`o indicador "${title}" já está no painel`); return true; } same.title = title; ctx.changes.push(`Indicador do painel agora se chama "${title}".`); return true; }
  if (st.dash.length >= MAX_DASH) { ctx.missing.push(`o painel já tem ${MAX_DASH} indicadores; remova um antes`); return true; }
  st.dash.push({ entity: e.slug, kind, title });
  ctx.changes.push(`Indicador "${title}" adicionado ao painel (${kind === "sum_money" ? `soma real dos valores de ${e.label}` : kind === "funnel" ? `funil por etapa de ${e.label}` : `${e.label} por etapa`}).`);
  return true;
}

function texts(c: string, ctx: Ctx): boolean {
  const { st } = ctx;
  const pub = () => st.semantic.screens.find((s) => s.kind === "presentation" && s.id !== "planos");
  const auth = () => {
    let a = st.semantic.screens.find((s) => s.kind === "auth");
    if (!a) {
      let id = "nx-access";
      while (st.semantic.screens.some((s) => s.id === id || s.path === "/" + id)) id += "-a";
      a = { id, path: "/" + id, label: "Entrar", purpose: "Entrar", kind: "auth", access: "public", entity: null, fields: [], blocks: [], actions: [] };
      st.semantic.screens.push(a);
    }
    return a;
  };
  const put = (s: Screen, kind: Block["kind"], text: string) => {
    const b: Block = { kind, text, source: "user_prompt", evidence: text };
    const ix = s.blocks.findIndex((x) => x.kind === kind && x.source === "user_prompt");
    if (ix >= 0) s.blocks[ix] = b; else s.blocks.unshift(b);
  };
  const list = /^(?:(?:mud|tro[cq]|alter|defin|colo[cq]|atualiz)\w*\s+(?:os\s+|as\s+)?)?(benef[ií]cios|vantagens|destaques|diferenciais|t[oó]picos)\s*(?:d[aoe]\s+(?:apresenta[cç][aã]o|p[aá]gina\s+inicial|vitrine|home|site))?\s*(?:devem\s+ser|ser[aã]o|s[aã]o|para|pra|:)\s*:?\s*(.+)$/i.exec(c);
  if (list) {
    const s = pub();
    if (!s) { ctx.missing.push("este sistema não tem página de apresentação"); return true; }
    const items = splitTop(list[2] ?? "").map((x) => safeText(cap(unquote(x)), 120)).filter((x): x is string => !!x).slice(0, 8);
    if (items.length < 2) { ctx.missing.push("liste pelo menos dois itens separados por vírgula"); return true; }
    s.blocks = [...s.blocks.filter((b) => b.kind !== "list_item" || b.source !== "user_prompt"), ...items.map((t) => ({ kind: "list_item" as const, text: t, source: "user_prompt" as const, evidence: t }))].slice(0, 16);
    ctx.changes.push(`Apresentação agora lista: ${items.join(", ")}.`);
    return true;
  }
  const m = /^(?:mud|tro[cq]|alter|colo[cq]|deix|defin|escrev|atualiz|ponh|use)\w*\s+(?:o\s+|a\s+)?(t[ií]tulo|chamada|headline|slogan|frase|subt[ií]tulo|descri[cç][aã]o|texto|lema)\s+(?:principal\s+)?(.*?)\s*(?:para|pra|por|como|:)\s*["“]?(.+?)["”]?$/i.exec(c);
  if (!m) return false;
  const where = plain(m[2] ?? ""), kind: Block["kind"] = /^t[ií]tulo|chamada|headline/i.test(m[1] ?? "") ? "heading" : "paragraph";
  const toLogin = /\b(login|acesso|entrada|entrar|cadastro de conta)\b/.test(where);
  const toPub = /\b(apresentacao|pagina inicial|inicial|vitrine|home|landing|inicio|site)\b/.test(where) || (!where && kind === "paragraph");
  if (!toLogin && !toPub) return false;
  const text = safeText(unquote(m[3] ?? ""), kind === "heading" ? 140 : 400);
  if (!text) { ctx.missing.push("o texto precisa ter de 2 a 400 letras, sem código"); return true; }
  const s = toLogin ? auth() : pub();
  if (!s) { ctx.missing.push("este sistema não tem página de apresentação; o texto pode ir para a tela de acesso (\"mude o slogan da tela de login para ...\")"); return true; }
  put(s, kind, text);
  ctx.changes.push(`${kind === "heading" ? "Título" : "Texto"} da ${toLogin ? "tela de acesso" : "apresentação"}: "${text}".`);
  return true;
}

const IMP = "adicione|adiciona|acrescente|inclua|crie|cria|coloque|colo[cq]a|insira|bote|ponha|remova|remove|tire|tira|exclua|apague|oculte|retire|esconda|renomeie|mude|muda|troque|tro[cq]a|altere|altera|transforme|mostre|exiba|deixe|deixa|torne|mova|passe|defina|abra|organize|use|faça|faca";
export function splitClauses(prompt: string): string[] {
  return prompt.split(/\n+|;|(?<=[.!?])\s+/)
    .flatMap((s) => s.split(new RegExp(`\\s*(?:,|\\be\\b)\\s+(?:tamb[eé]m\\s+|depois\\s+|ent[aã]o\\s+)?(?=(?:${IMP})\\b)`, "i")))
    .map((s) => s.trim().replace(/^(?:e\s+|tamb[eé]m\s+|depois\s+|ent[aã]o\s+|agora\s+|por\s+favor,?\s+|pode\s+|voc[eê]\s+pode\s+|quero\s+que\s+(?:voc[eê]\s+)?|preciso\s+que\s+(?:voc[eê]\s+)?)+/i, "").replace(/[.!?]+$/, "").trim())
    .filter(Boolean);
}

const HANDLERS = [addScreen, metrics, fieldOps, stages, texts, setView, removeScreen, renameScreen, moveScreen, homeScreen];

/** Aplica o pedido ao contrato salvo. Cláusulas sem operação estrutural voltam em `rest` (nome, cor, tema, densidade). */
export function evolveContract(state: EvolutionState, prompt: string): Evolution {
  const st = JSON.parse(JSON.stringify(state)) as EvolutionState;
  st.dash ??= []; st.home ??= null;
  const ctx: Ctx = { st, changes: [], missing: [], sql: [], prefix: tablePrefix(st.tables) };
  const rest: string[] = [];
  let structural = false;
  for (const c of splitClauses(prompt)) {
    const before = ctx.changes.length;
    if (HANDLERS.some((h) => h(c, ctx))) { if (ctx.changes.length > before) structural = true; }
    else rest.push(c);
  }
  pruneNavigation(st);
  return { state: st, changes: ctx.changes, missing: ctx.missing, rest: rest.join(". "), structural, schema: ctx.prefix && ctx.sql.length ? { prefix: ctx.prefix, statements: ctx.sql } : null };
}
