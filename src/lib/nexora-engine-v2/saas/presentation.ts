/** Public presentation is metadata-only: never reads records, infers integrations or invents results. */
import type { Requirements } from "../structure";
import type { SemanticContract } from "./semantic-contract";
import { inferAnatomy } from "./composition";
import { lightSeed } from "./light-grammar";

type Screen = SemanticContract["screens"][number];

export type PresentationDirection = "operational" | "analytical" | "catalogue";
/** Owner direction wins; advisory inference never creates metrics or execution. No niche templates. */
export function presentationComposition(prompt: string, req: Requirements, screens: Screen[], advisory?: PresentationDirection) {
  const model = presentationModel(req, screens);
  const metrics = (req.dash ?? []).filter((d) => model.modules.some((m) => m.entity.slug === d.entity));
  const flow = model.modules.some((m) => m.stages.length >= 2 && /status|etapa|situa[cç][aã]o|fase|andamento/i.test(m.flowLabel));
  const explicit = prompt.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/(?:apresentacao|vitrine|pagina publica)\s*(?:com foco em|focada em|:|deve destacar)\s*(indicadores|analise|analitica|catalogo|catalogue|operacional|rotina|fluxo)\b/)?.[1];
  const requested = explicit ? /indicadores|analis|analitica/.test(explicit) ? "analytical" : /catalog/.test(explicit) ? "catalogue" : "operational" : advisory;
  const direction: PresentationDirection = requested === "analytical" && !metrics.length ? (flow ? "operational" : "catalogue") : requested ?? (flow ? "operational" : metrics.length ? "analytical" : "catalogue");
  const sections = direction === "operational" ? ["how", "modules", "compare"] as const : direction === "analytical" ? ["metrics", "modules", "compare", "how"] as const : ["modules", "compare", "how"] as const;
  return { direction, sections, metrics };
}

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
    const description = anatomy.view === "calendar" ? `Veja ${entity.label.toLowerCase()} no calendário do mês e marque direto no dia.`
      : anatomy.view === "pos" ? `Registre ${entity.label.toLowerCase()} pelo balcão, tocando no item.`
      : anatomy.view === "timeline" ? `Consulte os registros de ${entity.label.toLowerCase()} em ordem cronológica.`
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

/** Copy comercial quando o dono não escreveu a sua: fala do resultado de cada função executável (cadastro, etapa, valor, painel) — nunca de função fora do contrato; frases sem artigo de gênero. */
export function contextualCopy(prompt: string, req: Requirements, screens: Screen[], fixedSeed?: number) {
  // Só um campo rotulado como andamento (status/etapa/situação/fase) conta como fluxo; opções como forma de pagamento não são etapas.
  const modules = presentationModel(req, screens).modules.map((m) => /\b(status|etapas?|situacao|fase|andamento)\b/.test(norm(m.flowLabel)) ? m : { ...m, stages: [] as string[] }), dash = req.dash ?? [], names = modules.slice(0, 3).map((m) => low(m.entity.label));
  if (!modules.length) return { eyebrow: "", headline: "", mark: "", lead: "", pillars: [], section: { title: "", mark: "" }, steps: [], close: "", closeText: "", compare: { before: [] as string[], after: [] as string[] }, seals: [] as string[], faq: [] as { q: string; a: string }[] };
  // Etapas de desfecho negativo (cancelado, perdido…) existem no app, mas nunca viram o destino prometido na copy.
  const path = (st: string[]) => st.filter((t) => !/cancel|perdid|recus|rejeit|falt|inativ|atras|desist|reprov|vencid|devolv/i.test(norm(t)));
  const flow = modules.find((m) => path(m.stages).length >= 2), ends = (m: typeof flow) => { const st = path(m?.stages ?? []); return [low(st[0] ?? ""), low(st[st.length - 1] ?? "")] as const; };
  const bare = (l: string) => low(l).replace(/\s*r\$\s*/gi, " ").trim(), seed = fixedSeed ?? lightSeed(prompt); // semente salva: a escolha da frase não muda quando o pedido cresce nas edições
  const cash = modules.find((m) => m !== flow && m.fields.some((f) => f.type === "money"));
  const shown = dash.filter((d) => modules.some((m) => m.entity.slug === d.entity)).map((d) => low(d.title)).slice(0, 2);
  const pillars = modules.slice(0, 6).map((m, i) => {
    const label = m.entity.label, one = low(m.entity.singular), money = m.fields.find((f) => f.type === "money"), dated = m.anatomy.view === "timeline", staged = path(m.stages).length >= 2;
    const mine = dash.filter((d) => d.entity === m.entity.slug), sum = !!money && mine.some((d) => d.kind === "sum_money"), counted = mine.some((d) => d.kind !== "sum_money");
    const fs3 = list(m.fields.slice(0, 3).map((f) => bare(f.label))), fs2 = list(m.fields.slice(0, 2).map((f) => bare(f.label))), alt = (seed + i) % 2;
    const person = PERSON.test(norm(label)), [a, b] = ends(m);
    if (staged) return { entity: m.entity.slug, tag: `${label} por etapa`, short: `De ${a} a ${b}, com cada etapa à vista.`, title: alt ? "Cada etapa à vista" : "Nada parado sem você ver",
      text: `Cada ${one} avança de ${a} até ${b}, e você vê na hora o que ainda está pendente${counted ? ", com a contagem por etapa no painel" : ""}.` };
    if (dated) return { entity: m.entity.slug, tag: `${label} por data`, short: "Tudo em ordem de data.", title: "Tudo em ordem de data", text: `Registre ${fs3} e consulte cada ${one} na ordem em que aconteceu.` };
    if (money) return { entity: m.entity.slug, tag: `${label} com valores`, short: `${cap(fs2)} em cada registro.`, title: sum ? `Total de ${bare(money.label)} sempre à vista` : `${cap(bare(money.label))} de cada ${one}, sem planilha`,
      text: `Registre ${fs3} em segundos${sum ? ` e veja o total de ${bare(money.label)} somado no painel` : ""}.` };
    return { entity: m.entity.slug, tag: `Cadastro de ${low(label)}`, short: `${cap(fs3)} na mesma ficha.`, title: person ? `Cada ${one} com a ficha completa` : `Cadastro de ${low(label)} sempre à mão`,
      text: person ? `${cap(fs3)} ficam guardados em um só lugar, sem caderno nem conversa antiga para procurar.` : `Registre ${fs3} de cada ${one} e encontre tudo na lista.` };
  });
  // Títulos: resultado primeiro; o trecho em destaque (mark) é o que a página pinta com a cor da marca.
  const frames: { headline: string; mark: string }[] = [
    ...(flow && cash ? [{ headline: `${cap(low(flow.entity.label))} em dia, ${low(cash.entity.label)} sem planilha`, mark: "sem planilha" }] : []),
    ...(flow ? [{ headline: `Acompanhe cada ${low(flow.entity.singular)} de ${ends(flow)[0]} a ${ends(flow)[1]}`, mark: `de ${ends(flow)[0]} a ${ends(flow)[1]}` }] : []),
    { headline: `${cap(list(names))} em um só lugar`, mark: "em um só lugar" },
    ...(flow ? [] : [{ headline: `${cap(list(names))} sob controle`, mark: "sob controle" }]),
  ];
  const frame = frames[seed % frames.length] ?? { headline: "", mark: "" }, panel = shown.length ? ` e acompanhe ${list(shown)} no painel` : "";
  // O subtítulo nunca repete o título: se o título fala do fluxo, o subtítulo fala dos cadastros, e o contrário.
  const lead = /^Acompanhe/.test(frame.headline) || !flow ? `Cadastre ${list(names)}${panel}. Tudo na mesma conta, sem planilha nem caderno.` : `Acompanhe cada ${low(flow.entity.singular)} de ${ends(flow)[0]} até ${ends(flow)[1]}${panel}. Tudo na mesma conta.`;
  const steps = [
    ...(screens.some((s) => s.kind === "auth") ? [{ title: "Crie sua conta", text: "Só e-mail e senha para entrar." }] : []),
    { title: `Cadastre ${list(names.slice(0, 2))}`, text: `Comece por ${list((modules[0]?.fields ?? []).slice(0, 3).map((f) => bare(f.label)))}.` },
    shown.length ? { title: "Acompanhe pelo painel", text: `${cap(list(shown))}, calculados dos seus registros.` }
      : flow ? { title: `Avance cada ${low(flow.entity.singular)}`, text: `${path(flow.stages).join(" → ")}.` }
      : { title: `Consulte ${list(names)}`, text: "Cada registro salvo aparece na lista da sua conta." },
  ];
  // Antes × depois: cada par nasce de uma função real do módulo; o "antes" descreve a rotina sem sistema, nunca um número ou promessa.
  const pairs: (readonly [string, string])[] = modules.slice(0, 3).map((m) => {
    const label = low(m.entity.label), one = low(m.entity.singular), money = m.fields.find((f) => f.type === "money"), [a, b] = ends(m);
    const fs2 = list(m.fields.slice(0, 2).map((f) => bare(f.label)));
    if (path(m.stages).length >= 2) return [`O andamento de cada ${one} fica na memória ou em conversa antiga`, `Cada ${one} avança de ${a} até ${b}, com a etapa à vista`] as const;
    if (money) return [`${cap(bare(money.label))} de ${label} anotado em planilha ou caderno`, dash.some((d) => d.entity === m.entity.slug && d.kind === "sum_money") ? `Total de ${bare(money.label)} somado no painel` : `${cap(bare(money.label))} registrado em cada ${one}`] as const;
    if (PERSON.test(norm(m.entity.label))) return [`Dados de ${label} espalhados em caderno e agenda`, `Cada ${one} com ${fs2} na mesma ficha`] as const;
    return [`${cap(label)} anotados em lugares diferentes`, `${cap(label)} em uma lista só, com ${fs2}`] as const;
  });
  const general = [["Cada informação depende de quem anotou", "Tudo na mesma conta, do mesmo jeito"], ["Difícil enxergar o todo de uma vez", shown.length ? `${cap(list(shown))} no painel` : "Cada registro salvo aparece na lista"]] as const;
  const compare3 = [...pairs, ...general].slice(0, 3), auth = screens.some((s) => s.kind === "auth");
  // Selos: só fatos do próprio app (conta, navegador, painel) — nunca segurança, certificação ou garantia.
  const seals = [auth ? "Acesso com e-mail e senha" : "Cadastros em um só lugar", "Direto no navegador", "Celular e computador", ...(shown.length ? ["Painel dos seus registros"] : [])];
  const first = modules[0], firstFields = list((first?.fields ?? []).slice(0, 3).map((f) => bare(f.label)));
  const faq = [
    { q: "Preciso instalar alguma coisa?", a: "Não. Tudo abre no navegador, no celular ou no computador." },
    ...(auth ? [{ q: "Como começo a usar?", a: `Crie sua conta com e-mail e senha e faça o primeiro cadastro de ${names[0] ?? ""}.` }] : []),
    { q: "O que consigo registrar?", a: `${cap(list(names))}. Em ${names[0] ?? ""}, por exemplo, você informa ${firstFields}.` },
    ...(flow ? [{ q: `Como acompanho cada ${low(flow.entity.singular)}?`, a: `Cada ${low(flow.entity.singular)} passa por ${path(flow.stages).map(low).join(", ")}, e você muda a etapa quando ela avança.` }] : []),
    ...(shown.length ? [{ q: "De onde vêm os números do painel?", a: `Dos registros que você salva: ${list(shown)}.` }] : []),
    { q: "Posso corrigir um cadastro depois?", a: "Sim. Abra o registro, edite e salve." },
    { q: "Onde encontro o que já cadastrei?", a: "Cada registro salvo aparece na lista da sua conta." },
  ].slice(0, 4);
  const count = ["", "Um módulo", "Dois módulos", "Três módulos", "Quatro módulos", "Cinco módulos", "Seis módulos"][modules.length] ?? `${modules.length} módulos`;
  return { eyebrow: `Gestão de ${list(names.slice(0, 2))}`, headline: frame.headline, mark: frame.mark, lead, pillars,
    section: modules.length > 1 ? { title: `${count}, uma só conta`, mark: "uma só conta" } : { title: `${cap(names[0] ?? "")} em uma só conta`, mark: "uma só conta" },
    steps, close: `Comece hoje a organizar ${list(names.slice(0, 2))}`, closeText: "Crie sua conta e faça o primeiro cadastro agora.",
    compare: { before: compare3.map((x) => x[0]), after: compare3.map((x) => x[1]) }, seals, faq };
}
