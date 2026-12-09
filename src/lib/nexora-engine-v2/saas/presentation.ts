/** Public presentation is metadata-only: never reads records, infers integrations or invents results. */
import type { Requirements } from "../structure";
import type { SemanticContract } from "./semantic-contract";
import { inferAnatomy } from "./composition";
import { lightSeed } from "./light-grammar";

type Screen = SemanticContract["screens"][number];

/** Explicit commercial copy is preserved as literal evidence in the existing contract, including chat edits. */
export function presentationCopy(prompt: string): Screen["blocks"] {
  const blocks: Screen["blocks"] = [];
  for (const line of prompt.split("\n")) {
    const m = line.match(/^\s*(?:[-*]\s*)?(headline|proposta de valor|descri[cç][aã]o da apresenta[cç][aã]o|benef[ií]cio(?: da apresenta[cç][aã]o)?|diferencial)\s*:\s*(.{1,600})\s*$/i);
    if (!m?.[1] || !m[2]) continue;
    const text = m[2].trim();
    if (/<\/?[a-z][^>]*>|javascript:|\b(?:function\s*\(|document\.|window\.|@import)|\{[^}]*:[^}]*\}/i.test(text)) continue;
    if (blocks.some((b) => b.text === text)) continue;
    blocks.push({ kind: /^headline$/i.test(m[1]) ? "heading" : /^(?:benef|diferencial)/i.test(m[1]) ? "list_item" : "paragraph", text, source: "user_prompt", evidence: line.trim() });
  }
  return blocks.slice(0, 12);
}

/** Only entities with an actual list screen are advertised. Labels/steps come from executable metadata. */
export function presentationModel(req: Requirements, screens: Screen[]) {
  const modules = req.entities.flatMap((entity) => {
    const screen = screens.find((s) => s.kind === "list" && s.access === "authenticated" && !s.audience && (s.entity === entity.slug || s.entity === entity.label));
    if (!screen) return [];
    const anatomy = inferAnatomy(entity);
    const fields = entity.fields.filter((f) => f.type !== "calc" && (!screen.fields.length || screen.fields.includes(f.name) || screen.fields.includes(f.label)));
    const status = fields.find((f) => f.name === anatomy.status);
    const details = fields.slice(0, 3).map((f) => f.label).join(", ");
    const description = anatomy.view === "timeline" ? `Consulte os registros de ${entity.label.toLowerCase()} em ordem cronológica.`
      : anatomy.view === "kanban" && status ? `Acompanhe ${entity.label.toLowerCase()} pelas etapas ${status.options?.join(" → ")}.`
      : anatomy.view === "master_detail" ? `Encontre ${entity.label.toLowerCase()} na lista e consulte a ficha de cada registro.`
      : `Organize ${entity.label.toLowerCase()} com ${details}.`;
    const zones = screen.composition?.zones ?? [];
    const view = zones.some((z) => z.content === "stage") ? "studio" : zones.some((z) => z.content === "queue") ? "kanban" : zones.some((z) => z.content === "gallery") ? "cards" : anatomy.view;
    return [{ entity, screen, anatomy, view, fields, stages: status?.options ?? [], flowLabel: status?.label ?? "", description }];
  });
  const metrics = (req.dash ?? []).filter((d) => modules.some((m) => m.entity.slug === d.entity)).map((d) => d.title);
  return { modules, metrics: metrics.length ? metrics.slice(0, 3) : modules.slice(0, 3).map((m) => m.entity.label), flowFirst: modules.some((m) => m.anatomy.view === "kanban" || m.anatomy.view === "timeline") };
}

type Entity = Requirements["entities"][number];
type Field = Entity["fields"][number];
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const low = (s: string) => s.toLocaleLowerCase("pt-BR").replace(/r\$/g, "R$");
const cap = (s: string) => s.charAt(0).toLocaleUpperCase("pt-BR") + s.slice(1);
const list = (xs: string[]) => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}`;
const PERSON = /\b(clientes?|pacientes?|alunos?|barbeiros?|profissiona(?:l|is)|funcionari[oa]s?|colaborador(?:es|as?)?|medic[oa]s?|professor(?:es|as?)?|motoristas?|vendedor(?:es|as?)?|responsave(?:l|is)|contatos?|leads?|membros?|hospedes?|tutor(?:es)?|tecnicos?|instrutor(?:es)?|atendentes?|pessoas?|usuarios?|dentistas?|corretor(?:es)?|inquilinos?|socios?|veterinari[oa]s?|advogad[oa]s?|entregador(?:es|as?)?|treinador(?:es|as?)?|gerentes?|sindicos?|proprietari[oa]s?|moradores?|morador|condominos?)\b/;
const NAMES = ["Marina Costa", "Rafael Lima", "Beatriz Rocha", "Tiago Almeida", "Camila Nunes", "Diego Farias"];

/** Valor ilustrativo de um campo real: sai do tipo, das opções e do rótulo declarados; texto sem pista vira "Rótulo N", nunca um fato inventado. */
function sampleCell(req: Requirements, e: Entity, f: Field, i: number, seed: number, nested = false): string {
  const pick = <T,>(xs: readonly T[]) => xs[(seed + i) % xs.length] as T, l = norm(f.label);
  if (f.options?.length) return f.options[i % f.options.length] ?? "";
  if (f.type === "money" || /\b(valor|preco|custo)\b/.test(l)) return `R$ ${pick(["85,00", "120,00", "45,00", "210,00", "60,00", "150,00"])}`;
  if (f.type === "email" || /\be ?mail\b/.test(l)) return `${norm(pick(NAMES)).split(" ")[0]}@exemplo.com`;
  if (f.type === "phone" || /\b(telefone|celular|whatsapp)\b/.test(l)) return `(11) 90000-00${10 + i}`;
  if (/\b(horario|hora)\b/.test(l)) return pick(["14:30", "09:00", "16:15"]);
  if (/\bnascimento\b/.test(l)) return pick(["12/03/2019", "05/08/2021", "23/11/2017"]);
  if (/\b(ultim[oa]|entrada|realizad[oa])\b/.test(l)) return pick(["Ontem", "Há 3 dias", "Semana passada"]);
  if (/\b(vencimento|validade|prazo)\b/.test(l)) return pick(["Dia 10", "Dia 15", "Dia 28"]);
  if (/\bduracao\b/.test(l)) return pick(["30 min", "45 min", "1 h"]);
  if (f.type === "datetime") return pick(["Hoje · 14:30", "Amanhã · 09:00", "Sexta · 16:15"]);
  if (f.type === "date" || /\bdata\b/.test(l)) return pick(["Hoje", "Amanhã", "Sexta"]);
  if (f.type === "number") return /\b(km|quilometragem)\b/.test(l) ? pick(["48.200", "12.750", "86.400"]) : String(pick([12, 3, 8, 24, 5, 16]));
  if (/\bplaca\b/.test(l)) return pick(["BRA2E19", "RIO4F56", "SPA7G08"]);
  // Campo que nomeia outro cadastro do app mostra o exemplo desse cadastro (as linhas combinam entre si).
  const parent = nested ? undefined : req.entities.find((x) => x !== e && (norm(x.label) === l || norm(x.singular) === l)), key = parent?.fields.find((x) => x.type !== "calc");
  if (parent && key) return sampleCell(req, parent, key, i, lightSeed(parent.slug), true);
  if (PERSON.test(l) || (/^nome( completo)?$/.test(l) && PERSON.test(norm(e.label)))) return pick(NAMES);
  if (f.type === "longtext" && !/^(nome|titulo|descricao)$/.test(l)) return "—";
  return `${/^(nome|titulo|descricao)$/.test(l) ? cap(e.singular) : f.label} ${i + 1}`;
}

/** Linhas de exemplo só para a vitrine pública: geradas em memória na compilação, nunca gravadas nem lidas de registros. */
export function sampleRows(req: Requirements, entity: Entity, fields: Field[] = entity.fields.filter((f) => f.type !== "calc"), n = 3): string[][] {
  const seed = lightSeed(entity.slug);
  return Array.from({ length: n }, (_, i) => fields.map((f) => sampleCell(req, entity, f, i, seed)));
}

/** Copy de reserva quando o dono não escreveu a sua: composta só de cadastros, campos, etapas e indicadores executáveis — sem promessa fora do contrato. */
export function contextualCopy(prompt: string, req: Requirements, screens: Screen[]) {
  // Só um campo rotulado como andamento (status/etapa/situação/fase) conta como fluxo; opções como forma de pagamento não são etapas.
  const modules = presentationModel(req, screens).modules.map((m) => /\b(status|etapas?|situacao|fase|andamento)\b/.test(norm(m.flowLabel)) ? m : { ...m, stages: [] as string[] }), dash = req.dash ?? [], names = modules.slice(0, 3).map((m) => low(m.entity.label));
  if (!modules.length) return { headline: "", lead: "", pillars: [], steps: [], close: "" };
  // Etapas de desfecho negativo (cancelado, perdido…) existem no app, mas nunca viram o destino prometido na copy.
  const path = (st: string[]) => st.filter((t) => !/cancel|perdid|recus|rejeit|falt|inativ|atras|desist|reprov|vencid|devolv/i.test(norm(t)));
  const flow = modules.find((m) => path(m.stages).length >= 2), ends = (m: typeof flow) => { const st = path(m?.stages ?? []); return [low(st[0] ?? ""), low(st[st.length - 1] ?? "")] as const; };
  const frames = [`${cap(list(names))} em um só lugar`, `${cap(list(names))} sob controle`, ...(flow ? [`Acompanhe cada ${low(flow.entity.singular)} de ${ends(flow)[0]} a ${ends(flow)[1]}`] : [])];
  const shown = dash.filter((d) => modules.some((m) => m.entity.slug === d.entity)).map((d) => low(d.title)).slice(0, 2);
  const pillars = modules.slice(0, 6).map((m) => {
    const label = m.entity.label, money = m.fields.find((f) => f.type === "money"), dated = m.anatomy.view === "timeline", staged = path(m.stages).length >= 2;
    const mine = dash.filter((d) => d.entity === m.entity.slug);
    const panel = money && mine.some((d) => d.kind === "sum_money") ? ` e veja o total de ${low(money.label)} no painel` : mine.some((d) => d.kind !== "sum_money") ? " e veja a contagem por etapa no painel" : "";
    return { entity: m.entity.slug, title: staged ? `${label} por etapa` : dated ? `${label} por data` : money ? `${label} com valores` : `Cadastro de ${low(label)}`,
      text: `Registre ${list(m.fields.slice(0, 3).map((f) => low(f.label)))}${staged ? `, avance cada ${low(m.entity.singular)} de ${ends(m)[0]} até ${ends(m)[1]}` : ""}${panel}.` };
  });
  const steps = [
    ...(screens.some((s) => s.kind === "auth") ? [{ title: "Crie sua conta", text: "Acesso com e-mail e senha." }] : []),
    { title: `Cadastre ${list(names.slice(0, 2))}`, text: `Preencha ${list((modules[0]?.fields ?? []).slice(0, 3).map((f) => low(f.label)))}.` },
    shown.length ? { title: "Acompanhe pelo painel", text: `${cap(list(shown))}, calculados dos seus registros.` }
      : flow ? { title: `Avance cada ${low(flow.entity.singular)}`, text: `${flow.stages.join(" → ")}.` }
      : { title: `Consulte ${list(names)}`, text: "Cada registro salvo aparece na lista da sua conta." },
  ];
  const pick = lightSeed(prompt) % frames.length, panel = shown.length ? ` e acompanhe ${list(shown)} no painel` : "";
  // O subtítulo nunca repete o título: lista ↔ fluxo se alternam; sem fluxo, descreve o primeiro cadastro.
  const lead = pick === 2 ? `Cadastre ${list(names)}${panel}.` : flow ? `Avance cada ${low(flow.entity.singular)} de ${ends(flow)[0]} até ${ends(flow)[1]}${panel}.` : `${(pillars[0]?.text ?? "").replace(/\.$/, "")}${panel && !/no painel/.test(pillars[0]?.text ?? "") ? panel : ""}.`;
  return { headline: frames[pick] ?? "", lead, pillars, steps, close: `Comece cadastrando ${list(names.slice(0, 2))}` };
}
