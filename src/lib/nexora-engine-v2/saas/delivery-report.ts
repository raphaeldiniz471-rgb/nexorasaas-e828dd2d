/**
 * Relatório de entrega do SaaS (puro). Confere a estrutura que o contrato e o SQL compilado declaram
 * e escreve o resumo que vai para o chat. Não grava registros de teste e não atesta o uso das telas.
 */
import type { Requirements } from "../structure";
import { guardSchemaSql } from "./contract-guard";
import { businessBindings } from "./business-execution";
import { planningWarnings, type BusinessContract } from "./business-contract";
import { inferAnatomy } from "./composition";
import { declaredScreens, plain } from "./prompt-rules";
import { semanticSchema } from "./semantic-contract";

type Screen = { label: string; access: string; entity: string | null };
export type DeliveryInput = {
  brand: string; prompt: string; requirements: Requirements; sql: string;
  semantic: { screens: Screen[]; business?: BusinessContract };
  planner?: string; aiIssues?: string[];
  /** Tabelas esperadas e as que o registro de migrações marca como criadas; null = sem projeto na nuvem. */
  tables?: { expected: string[]; applied: string[] } | null;
  /** Contrato salvo fora do formato: só as telas foram lidas; vínculos e automações ficam sem conferência. */
  partial?: boolean;
  /** Result of opening the built screens before delivery (inspect.ts); absent = not run. */
  inspection?: string[];
};

/** Contrato válido inteiro; fora do formato, só as telas legíveis — o relatório avisa em vez de sumir do chat. */
export function readDeliverySemantic(raw: unknown): { semantic: DeliveryInput["semantic"]; partial: boolean } {
  const parsed = semanticSchema.safeParse(raw);
  if (parsed.success) return { semantic: parsed.data, partial: false };
  const list = (raw as { screens?: unknown } | null)?.screens;
  const screens = (Array.isArray(list) ? list : []).flatMap((s) => {
    const x = (s ?? {}) as { label?: unknown; access?: unknown; entity?: unknown };
    return typeof x.label === "string" ? [{ label: x.label, access: typeof x.access === "string" ? x.access : "", entity: typeof x.entity === "string" ? x.entity : null }] : [];
  });
  return { semantic: { screens }, partial: true };
}
export type DeliveryCheck = { label: string; ok: boolean | null; detail?: string };

const VIEW: Record<string, string> = { table: "tabela", kanban: "quadro de etapas", cards: "fichas", master_detail: "ficha com detalhe", timeline: "linha do tempo", calendar: "calendário", pos: "balcão de venda" };
const same = (a: string, b: string) => plain(a).trim() === plain(b).trim();
const list = (v: string[], max = 6) => v.length > max ? `${v.slice(0, max).join(", ")} e mais ${v.length - max}` : v.join(", ");

export function deliveryChecks(d: DeliveryInput): DeliveryCheck[] {
  const { requirements: req, semantic } = d, out: DeliveryCheck[] = [];
  const g = guardSchemaSql(d.sql);
  out.push({ label: "Cada tabela tem dono e acesso restrito à própria conta", ok: g.ok, ...(g.ok ? {} : { detail: list([...new Set(g.issues.map((i) => `${i.where}: ${i.fix}`))]) }) });
  let bound: ReturnType<typeof businessBindings> | null = null;
  try { bound = businessBindings(semantic.business, req); } catch { bound = null; }
  const loops = (bound?.relations ?? []).filter((r) => r.from === r.to).map((r) => r.from);
  if (d.partial) out.push({ label: "Vínculos e automações", ok: null, detail: "não conferido (o contrato salvo não pôde ser lido por inteiro)" });
  else out.push({ label: "Vínculos apontam para cadastros e campos existentes", ok: !!bound && !loops.length, ...(!bound ? { detail: "um vínculo, anexo ou automação cita cadastro ou campo ausente" } : loops.length ? { detail: `vínculo do cadastro com ele mesmo: ${list(loops)}` } : {}) });
  const noScreen = req.entities.filter((e) => !semantic.screens.some((s) => s.entity && (same(s.entity, e.label) || s.entity === e.slug))).map((e) => e.label);
  out.push({ label: "Todo cadastro tem tela", ok: !noScreen.length, ...(noScreen.length ? { detail: `sem tela: ${list(noScreen)}` } : {}) });
  const asked = declaredScreens(d.prompt), missing = asked.filter((n) => !semantic.screens.some((s) => same(s.label, n)));
  if (asked.length) out.push({ label: "Telas listadas no pedido estão no menu", ok: !missing.length, ...(missing.length ? { detail: `com outro nome ou ausentes: ${list(missing)}` } : {}) });
  if (d.tables) {
    const absent = d.tables.expected.filter((t) => !d.tables?.applied.includes(t));
    out.push({ label: `Tabelas registradas como criadas no banco: ${d.tables.expected.length - absent.length} de ${d.tables.expected.length}`, ok: !absent.length, ...(absent.length ? { detail: "o registro de criação não confirma todas as tabelas" } : {}) });
  } else out.push({ label: "Tabelas no banco", ok: null, detail: "não conferido (criação sem projeto na nuvem)" });
  return out;
}

/** Texto simples (o chat não interpreta marcação). Só afirma o que o contrato contém. */
export function deliveryReport(d: DeliveryInput): { text: string; checks: DeliveryCheck[]; failed: number } {
  const { requirements: req, semantic } = d, checks = deliveryChecks(d);
  const label = (slug: string) => req.entities.find((e) => e.slug === slug)?.label ?? slug;
  const fieldLabel = (slug: string, name: string) => req.entities.find((e) => e.slug === slug)?.fields.find((f) => f.name === name)?.label ?? name;
  let b: ReturnType<typeof businessBindings> | null = null;
  try { b = businessBindings(semantic.business, req); } catch { b = null; }
  const L: string[] = [`Relatório de entrega — ${d.brand}`];
  L.push(d.planner === "ai" ? "Leitura do pedido: feita pela IA e validada pelo motor." : `Leitura do pedido: feita pelo leitor nativo${d.aiIssues?.length ? " (a leitura da IA foi recusada)" : ""}.`);
  if (d.partial) L.push("Atenção: o contrato salvo não pôde ser lido por inteiro; vínculos, automações e avisos não entram neste relatório.");
  const section = (title: string, rows: string[]) => { if (rows.length) L.push("", title, ...rows.map((r) => `• ${r}`)); };
  section(`Cadastros criados (${req.entities.length})`, req.entities.map((e) => `${e.label} — ${e.fields.length} ${e.fields.length === 1 ? "campo" : "campos"} · ${VIEW[inferAnatomy(e).view] ?? "tabela"}`));
  section(`Vínculos entre cadastros (${b?.relations.length ?? 0})`, (b?.relations ?? []).map((r) => `${label(r.from)} → ${label(r.to)} (campo ${fieldLabel(r.from, r.field)})`));
  const menu = semantic.screens.filter((s) => s.access === "authenticated").map((s) => s.label);
  if (menu.length) L.push("", `Telas internas (${menu.length})`, `• ${list(menu, 24)}`);
  section("Automações entre cadastros", (b?.effects ?? []).map((x) => x.kind === "create" ? `${label(x.entity)} cria um registro em ${label(x.to)}` : `${label(x.entity)} ${x.sign < 0 ? "diminui" : "aumenta"} ${fieldLabel(x.to, x.target)} de ${label(x.to)}`));
  section("Regras que o banco recusa ao salvar", (b?.guards ?? []).map((g) => `${label(g.entity)}: ${g.message}`));
  section("Alertas ao salvar", (b?.rules ?? []).map((r) => `${label(r.entity)}: ${r.message}`));
  section("Listas de conferência", (b?.checklists ?? []).map((c) => `${label(c.entity)} dentro de ${label(c.parent)}`));
  section("Anexos", (b?.attachments ?? []).map((a) => `${label(a.entity)}: ${a.label}`));
  L.push("", "Conferência da estrutura", ...checks.map((c) => `${c.ok === null ? "–" : c.ok ? "✓" : "✗"} ${c.label}${c.detail ? ` — ${c.detail}` : ""}`));
  section("Teste automático antes da entrega", d.inspection ?? []);
  section("Pedido, mas não ativado", planningWarnings(semantic));
  const o = req.overflow;
  section("Acima da capacidade desta criação", [...(o?.entities.length ? [`Cadastros não criados: ${list(o.entities, 12)}`] : []), ...(o?.fields ?? []).map((f) => `${f.entity}: campos não criados — ${list(f.fields, 12)}`)]);
  L.push("", "Não conferido nesta entrega", "• Nenhum registro de teste foi gravado: salvar, editar e apagar em cada tela ainda precisam do seu primeiro uso.", "• Pagamento, nota fiscal e envio de mensagens dependem de serviço externo e não fazem parte desta conferência.");
  return { text: L.join("\n"), checks, failed: checks.filter((c) => c.ok === false).length };
}
