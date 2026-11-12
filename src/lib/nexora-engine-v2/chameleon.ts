/**
 * Molde Camaleão (puro): app pessoal/utilitário sem molde dedicado vira coleção real —
 * busca, criar/editar/excluir em gaveta, categorias, favoritos e persistência no aparelho.
 * Sem rota, sem preço, sem foto comercial. Estado editável fica em `#nx-cham`.
 */
import { visualDna } from "./visual-dna";
import { entryGate } from "./prompt-tabs";
import { GIF_BASE, GYM_GIFS } from "./gym-gifs-data";
import { inferTools, type AppTool } from "./awareness";
import type { AppPlan } from "./blocks/catalog";
import { nativePlan } from "./blocks/plan-native";
import { composeApp } from "./blocks/compose";
import { BLOCKS_CSS, BLOCKS_JS } from "./blocks/runtime";
export type ChamField = { key: string; label: string; type: "text" | "long" | "date" | "number" | "select" | "check"; options?: string[] };
export type ChamSpec = { brand: string; noun: string; plural: string; icon: string; color: string; categories: string[]; fields: ChamField[]; tabs: string[]; samples: Array<Record<string, string>>; theme?: "light" | "dark"; bg?: string; hero?: string | null; lead?: string; img?: Record<string, string>; ux?: ChamUx; tools?: AppTool[]; plan?: AppPlan };
/** Vocabulário do produto (IA decide; núcleo só exibe). */
export type ChamUx = { badge?: string; addLabel?: string; centerLabel?: string; centerIcon?: string; ritualTitle?: string; saveLabel?: string; cardAction?: string; tabIcons?: string[] };

type Kind = { rx: RegExp; noun: string; plural: string; icon: string; color: string; cats: string[]; fields: ChamField[]; sample: Record<string, string> };
const T = (key: string, label: string, type: ChamField["type"] = "text"): ChamField => ({ key, label, type });
const KINDS: Kind[] = [
  { rx: /\b(anota[cç][oõ]es|anota[cç][aã]o|notas?|bloco de notas|ideias?|lembretes?)\b/i, noun: "Nota", plural: "Notas", icon: "note", color: "#f59e0b", cats: ["Pessoal", "Trabalho", "Ideias"], fields: [T("title", "Título"), T("body", "Conteúdo", "long")], sample: { title: "Minha primeira nota", body: "Toque para editar ou apagar.", cat: "Pessoal" } },
  { rx: /\b(h[aá]bitos?|rotina di[aá]ria|const[aâ]ncia|check-?in di[aá]rio)\b/i, noun: "Hábito", plural: "Hábitos", icon: "check", color: "#8b5cf6", cats: ["Saúde", "Mente", "Estudo"], fields: [T("title", "Hábito"), T("goal", "Meta diária"), T("done", "Feito hoje", "check")], sample: {} },
  { rx: /\b(tarefas?|to-?do|afazeres|pend[eê]ncias)\b/i, noun: "Tarefa", plural: "Tarefas", icon: "check", color: "#22c55e", cats: ["Hoje", "Semana", "Algum dia"], fields: [T("title", "Tarefa"), T("due", "Prazo", "date"), T("done", "Concluída", "check")], sample: { title: "Primeira tarefa", cat: "Hoje" } },
  { rx: /\b(gastos?|despesas?|finan[cç]as pessoais|or[cç]amento|contas a pagar)\b/i, noun: "Gasto", plural: "Gastos", icon: "money", color: "#0ea5e9", cats: ["Casa", "Comida", "Transporte", "Lazer"], fields: [T("title", "Descrição"), T("amount", "Valor (R$)", "number"), T("date", "Data", "date")], sample: {} },
  { rx: /\b(livros?|leituras?)\b/i, noun: "Livro", plural: "Livros", icon: "book", color: "#8b5cf6", cats: ["Quero ler", "Lendo", "Lidos"], fields: [T("title", "Título"), T("author", "Autor"), T("body", "Anotações", "long")], sample: {} },
  { rx: /\b(treinos?|muscula[cç][aã]o|academia|exerc[ií]cios?|hiit|crossfit)\b/i, noun: "Exercício", plural: "Exercícios", icon: "check", color: "#f97316", cats: ["Peito", "Costas", "Pernas", "Ombros"], fields: [T("title", "Exercício"), T("sets", "Séries", "number"), T("reps", "Repetições", "number"), T("load", "Carga (kg)", "number"), T("rest", "Descanso (s)", "number"), T("done", "Concluído", "check")], sample: {} },
  { rx: /\b(filmes?|netflix|streaming|temporadas?|epis[oó]dios?|assistir)\b/i, noun: "Título", plural: "Filmes e séries", icon: "star", color: "#ef4444", cats: ["Quero ver", "Assistindo", "Vistos"], fields: [T("title", "Nome"), T("body", "Opinião", "long")], sample: {} },
  { rx: /\b(receitas?)\b/i, noun: "Receita", plural: "Receitas", icon: "book", color: "#f97316", cats: ["Doces", "Salgados", "Bebidas"], fields: [T("title", "Nome"), T("time", "Tempo (min)", "number"), T("serves", "Porções"), T("body", "Ingredientes e passo a passo", "long")], sample: {} },
  { rx: /\b(contatos?|agenda telef)\b/i, noun: "Contato", plural: "Contatos", icon: "user", color: "#06b6d4", cats: ["Família", "Amigos", "Trabalho"], fields: [T("title", "Nome"), T("phone", "Telefone"), T("body", "Observações", "long")], sample: {} },
  { rx: /\b(compras|lista de mercado|supermercado)\b/i, noun: "Item", plural: "Lista de compras", icon: "check", color: "#16a34a", cats: ["Mercado", "Farmácia", "Casa"], fields: [T("title", "Item"), T("qty", "Quantidade", "number"), T("done", "Comprado", "check")], sample: {} },
  { rx: /\b(senhas?|cofres?)\b/i, noun: "Registro", plural: "Registros", icon: "lock", color: "#64748b", cats: ["Geral"], fields: [T("title", "Nome"), T("body", "Detalhes", "long")], sample: {} },
  { rx: /\b(viagens?|roteiros?)\b/i, noun: "Roteiro", plural: "Roteiros", icon: "pin", color: "#14b8a6", cats: ["Planejadas", "Realizadas"], fields: [T("title", "Destino"), T("date", "Data", "date"), T("body", "Planos", "long")], sample: {} },
];
const GENERIC: Kind = { rx: /./, noun: "Item", plural: "Itens", icon: "note", color: "#6366f1", cats: ["Geral"], fields: [T("title", "Título"), T("body", "Detalhes", "long")], sample: {} };

const COMMERCE = /R\$\s?\d|\b(loja|vend\w*|delivery|card[aá]pio|agend\w*|barbearia|sal[aã]o|cl[ií]nica|restaurante|pedidos?|clientes?)\b/i;
const PERSONAL = /\b(organizar|controlar|anotar|registrar|guardar|lista de|controle de|di[aá]rio de)\b/i;

/** Utilitário pessoal (sem comércio): anotações, tarefas, gastos, listas, coleções. */
export function isChameleonPrompt(prompt: string): boolean {
  const p = String(prompt ?? "");
  if (COMMERCE.test(p)) return false;
  return KINDS.some((k) => k.rx.test(p)) || PERSONAL.test(p);
}

/** Abas declaradas pelo usuário viram os rótulos das 4 telas funcionais (lista, categorias, favoritos, perfil). */
/** Campos e categorias lidos pela IA viram o formulário real (qualquer tipo de app). Nunca lança. */
export function withAiFields(spec: ChamSpec, fields: Array<{ label: string; type: string; options?: string[] }>, categories: string[] = []): ChamSpec {
  const seen = new Set<string>();
  const out: ChamField[] = [];
  fields.forEach((f, i) => {
    const money = f.type === "money";
    const type = (money ? "number" : ["text", "long", "date", "number", "select", "check"].includes(f.type) ? f.type : "text") as ChamField["type"];
    const label = money && !/R\$/.test(f.label) ? `${f.label} (R$)` : f.label;
    const key = i === 0 ? "title" : `f${i}`;
    if (!label || seen.has(label.toLowerCase())) return; seen.add(label.toLowerCase());
    out.push({ key, label, type: i === 0 ? "text" : type, ...(type === "select" && f.options?.length ? { options: f.options } : {}) });
  });
  return { ...spec, ...(out.length >= 2 ? { fields: out } : {}), ...(categories.length >= 2 ? { categories } : {}) };
}

export function withDeclaredTabs(spec: ChamSpec, tabs: Array<{ title: string; lines?: string[] }>): ChamSpec {
  // Abas soberanas: o título escrito pelo usuário é o rótulo literal; abas não declaradas somem da barra.
  const slots: Array<string | null> = [null, null, null, null];
  const want: Array<[number, RegExp]> = [[3, /perfil|conta|config|ajuste/i], [2, /compra|despensa|mercado|lista|favorit|destaque|salv|hist[oó]rico|evolu|progresso|conclu/i], [1, /categori|pasta|grupo|etiqueta|exerc[ií]cio|cat[aá]logo|biblioteca|cole[cç][aã]o/i], [0, /^in[ií]cio$|home|painel/i]];
  const rest: typeof tabs = [];
  // Mais de 4 abas: "Início" é absorvida pela primeira tela (só cabem 4 telas na barra).
  const pool = tabs.length > 4 ? tabs.filter((t) => !/^in[ií]cio$/i.test(t.title)) : tabs;
  for (const t of pool) { const hit = want.find(([i, r]) => !slots[i] && r.test(t.title)); if (hit) slots[hit[0]] = t.title; else rest.push(t); }
  for (const t of rest) { const i = [0, 1, 2, 3].find((k) => !slots[k]); if (i != null) slots[i] = t.title; }
  const declared = tabs.length >= 2;
  const out = slots.map((x, i) => x ?? (declared && i !== 0 ? "" : spec.tabs[i]));
  if (!out[0]) out[0] = spec.tabs[0];
  const main = tabs.filter((t) => !/perfil|conta|config|ajuste/i.test(t.title)).sort((a, b) => (b.lines?.length ?? 0) - (a.lines?.length ?? 0))[0];
  const hasTime = spec.fields.some((f) => f.key === "time");
  const lines = (main?.lines ?? []).map((l) => l.replace(/^[\s\-–•*>]+/, "").trim()).filter((l) => !/^o\s+(aplicativo|app)\b/i.test(l));
  const seeds = lines.map((l) => ({ l, title: l.split(/\s[-–:]\s/)[0].trim() })).filter((x) => x.title.length >= 2 && x.title.length <= 60).slice(0, 6);
  const samples = seeds.length ? seeds.map(({ l, title }) => {
    const g = title.match(/\(([^)]{2,24})\)/)?.[1]; const c = g && spec.categories.find((x) => x.toLowerCase() === g.trim().toLowerCase());
    const o: Record<string, string> = { title: title.replace(/\s*\([^)]*\)\s*/g, " ").trim() || title, cat: c || spec.categories[0] };
    if (hasTime) {
      const tm = l.match(/tempo\s*:?\s*(\d{1,3})\s*min/i)?.[1]; const sv = l.match(/serve\w*\s*:?\s*(\d{1,2}\s*por[cç][oõ]es?)/i)?.[1];
      const body = l.split(/\s[-–:]\s/).slice(1).join(" - ").replace(/tempo\s*:?\s*\d{1,3}\s*min\.?/i, "").replace(/serve\w*\s*:?\s*\d{1,2}\s*por[cç][oõ]es?\.?/i, "").trim();
      if (tm) o.time = tm; if (sv) o.serves = sv; if (body) o.body = body;
    }
    return o;
  }) : spec.samples;
  // Etapa 5 — treino: exercícios escritos em QUALQUER aba ("Supino reto (Peito) 4x10 40kg") viram fichas reais.
  if (spec.fields.some((f) => f.key === "sets")) {
    const ex = tabs.filter((t) => !/perfil|conta|config|ajuste/i.test(t.title)).flatMap((t) => (t.lines ?? []).map((l) => ({ l: l.replace(/^[\s\-–•*>\d.)]+/, "").trim(), t: t.title })))
      .map(gymSeed(spec.categories)).filter((x): x is NonNullable<ReturnType<ReturnType<typeof gymSeed>>> => !!x).slice(0, 12);
    if (ex.length) {
      const cats = [...spec.categories]; for (const x of ex) if (!cats.some((c) => c.toLowerCase() === x.cat.toLowerCase())) cats.push(x.cat);
      return { ...spec, tabs: out, samples: ex, categories: cats.slice(0, 8) };
    }
  }
  return { ...spec, tabs: out, samples };
}

/** Lê uma linha de exercício: séries×reps, carga, descanso e grupo (parênteses ou "Treino A — Peito"). */
export function gymSeed(cats: string[]) {
  return ({ l, t }: { l: string; t: string }): Record<string, string> & { title: string; cat: string } | null => {
    const sr = l.match(/(\d{1,2})\s*[x×]\s*(\d{1,3}(?:\s*-\s*\d{1,3})?)/i) ?? l.match(/(\d{1,2})\s*s[eé]ries?\D{0,12}?(\d{1,3})\s*(?:reps?|repeti)/i);
    if (!sr) return null;
    const title = l.split(/\(|\s[-–:]\s|\d{1,2}\s*[x×]|\d{1,2}\s*s[eé]ries?/i)[0].trim();
    if (title.length < 3 || title.length > 50) return null;
    const g = l.match(/\(([A-Za-zÀ-ú ]{3,24})\)/)?.[1]?.trim();
    const tg = t.match(/[-–:]\s*([A-Za-zÀ-ú ]{3,24})$/)?.[1]?.trim();
    const raw = g || tg || cats[0] || "Geral";
    const cat = cats.find((c) => c.toLowerCase() === raw.toLowerCase()) ?? cap(raw);
    const load = l.match(/(\d+(?:[.,]\d+)?)\s*kg/i)?.[1]?.replace(",", ".") ?? "";
    const rest = l.match(/(\d{2,3})\s*s(?:eg|\b)/i)?.[1] ?? "";
    return { title, cat, sets: sr[1], reps: sr[2].replace(/\s/g, ""), ...(load ? { load } : {}), ...(rest ? { rest } : {}) };
  };
}

// Identidade visual NÃO é do Camaleão: cor e tema vêm do prompt/DNA visual (a IA ainda reescreve via Casca Universal).
const PCOL: Array<[RegExp, string]> = [[/\bvermelh/i, "#e5484d"], [/\blaranja/i, "#f76b15"], [/\bamarel|dourad|ouro/i, "#e2a336"], [/\bverde/i, "#30a46c"], [/\bazul/i, "#3e63dd"], [/\broxo|violeta|lil[aá]s/i, "#8e4ec6"], [/\brosa|ros[eé]/i, "#d6409f"], [/\bturquesa|ciano/i, "#12a594"], [/\bmarrom|caf[eé]/i, "#a07553"]];
export function chameleonLook(prompt: string, brand: string): { color: string; theme: "light" | "dark"; bg?: string } {
  // Cor de fundo citada ("fundo ... #0b0b0d") nunca vira cor de destaque.
  const hexes = [...prompt.matchAll(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi)].map((m) => ({ v: m[0], ctx: prompt.slice(Math.max(0, (m.index ?? 0) - 40), m.index ?? 0) }));
  const isBg = (c: string) => /\b(fundo|background|plano de fundo)\b[^,.;\n]*$/i.test(c);
  // Tons quase pretos/brancos são superfície, não destaque: "preto #0d0e12 e laranja #ff5722" → destaque laranja.
  const lum = (v: string) => { const h = v.length === 4 ? v.slice(1).split("").map((c) => c + c).join("") : v.slice(1); const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
  const neutral = (v: string) => { const l = lum(v); return l < 0.12 || l > 0.93; };
  const hex = (hexes.find((h) => /\b(detalhes?|destaques?|acento|bot[oõ]es|prim[aá]ria|principal)\b[^,.;\n]*$/i.test(h.ctx)) ?? hexes.find((h) => !isBg(h.ctx) && !neutral(h.v)) ?? hexes.find((h) => !isBg(h.ctx)))?.v;
  const noBg = prompt.replace(/\bfundo\s+[^,.;\n]*/gi, "");
  const named = PCOL.find(([r]) => r.test(noBg))?.[1];
  const color = hex ?? named ?? `oklch(0.62 0.15 ${visualDna(brand, prompt).hue})`;
  const theme = /\b(tema\s+escuro|modo\s+escuro|dark|fundo\s+(preto|escuro|grafite)|preto|grafite)\b/i.test(prompt) ? "dark" : "light";
  const bg = hexes.find((h) => isBg(h.ctx))?.v ?? hexes.find((h) => h.v !== hex && neutral(h.v))?.v;
  return bg ? { color, theme, bg } : { color, theme };
}
/** Leitura de ponta a ponta: ignora linhas de abas; usa "Categorias:" real e grupos entre parênteses dos itens. */
export function readCategories(prompt: string): string[] {
  const out: string[] = [];
  const add = (c: string) => { const v = cap(c.trim().replace(/[.:;]+$/, "")); if (v.length >= 2 && v.length <= 24 && !out.some((x) => x.toLowerCase() === v.toLowerCase())) out.push(v); };
  for (const line of prompt.split(/\n/)) {
    if (/^\s*[-•*]?\s*(abas?|menu|navega[cç][aã]o|telas?)\b/i.test(line)) continue;
    const m = line.match(/\bcategorias?\s*:\s*([^\n.]{3,200})/i);
    if (m) m[1].split(/,|;|\be\b/).forEach(add);
  }
  for (const m of prompt.matchAll(/\(([a-zà-úç ]{3,24})\)/gi)) if (!/^(em|meta|ex|por|at[eé])\b/i.test(m[1].trim())) add(m[1]);
  return out.slice(0, 8);
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export function buildChameleonSpec(prompt: string, brand: string): ChamSpec {
  const k = KINDS.find((x) => x.rx.test(prompt)) ?? GENERIC;
  const cats = readCategories(prompt);
  const fields = [...k.fields];
  if (fields.some((f) => f.type === "number" && /R\$/.test(f.label))) fields.splice(1, 0, { ...T("kind", "Tipo", "select"), options: ["Despesa", "Receita"] } as ChamField);
  if (/\bprioridade/i.test(prompt)) fields.push(T("prio", "Prioridade", "select"));
  return { brand, noun: k.noun, plural: k.plural, icon: k.icon, ...chameleonLook(prompt, brand), categories: cats.length ? cats : k.cats, fields, tabs: [k.plural, "Categorias", "Favoritos", "Perfil"], samples: k.sample.title ? [k.sample] : [], tools: inferTools(prompt) };
}

const ICONS: Record<string, string> = {
  note: '<path d="M5 3h10l4 4v14H5z"/><path d="M9 12h6M9 16h4"/>',
  check: '<path d="M4 12l5 5L20 6"/>', money: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9.5c0-1 1.3-1.5 3-1.5s3 .7 3 2-1.3 1.7-3 2-3 .8-3 2 1.3 2 3 2 3-.5 3-1.5"/>',
  book: '<path d="M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-4a2 2 0 0 0-2 2"/>', star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  pin: '<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>', folder: '<path d="M3 6h6l2 2h10v11H3z"/>',
};
const svg = (n: string) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] ?? ICONS.note}</svg>`;
const esc = (s: string) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Nome do app escrito sem "chamado": "Aplicativo QuickNotes", "App: X", "Nome: X". */
export function pickChameleonBrand(prompt: string): string | null {
  const m = prompt.match(/\b(?:nome(?:\s+do\s+app)?|marca)\s*:\s*["“]?([A-Za-zÀ-ú0-9][\wÀ-ú&-]*(?:[ \t]+[A-ZÀ-Ú0-9][\wÀ-ú&-]*){0,2})/i)
    ?? prompt.match(/\b(?:[Aa]plicativo|[Aa]pp)\s*:?[ \t]*["“]?([A-ZÀ-Ú0-9][\wÀ-ú&-]*[A-Za-zÀ-ú0-9](?:[ \t]+[A-ZÀ-Ú0-9][\wÀ-ú&-]*){0,2})/);
  // Nome nunca atravessa linha nem engole palavras de instrução ("Tema", "Aplicativo", "Cores").
  const STOP = /^(tema|aplicativo|app|cores?|abas?|paleta|estilo|visual|modo|fundo|com|para|que|de)$/i;
  const ws = m?.[1]?.split(/[ \t]+/) ?? []; const cut = ws.findIndex((w, k) => k > 0 && STOP.test(w));
  const n = (cut > 0 ? ws.slice(0, cut) : ws).join(" ").trim();
  if (!n || /^(de|do|da|para|com|que|aba|in[ií]cio)$/i.test(n)) return null;
  return n;
}
/** Ferramentas da Consciência de Produto: cada id tem mecânica nativa própria, salva no aparelho. */
function toolsBlock(tools: AppTool[] | undefined): string {
  if (!tools?.length) return "";
  const body = (t: AppTool, i: number) => {
    const m = Math.round((t.min ?? 25) * 60);
    if (t.id === "timer" || t.id === "pomodoro") return `<b class="tv" data-s="${m}">${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}</b><div class="tr"><button class="pr" data-x="go"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg><span>Iniciar</span></button><button class="gh" data-x="rs" aria-label="Reiniciar"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg></button></div>`;
    if (t.id === "counter") return `<b class="tv" data-k="c${i}">0</b><div class="tr"><button class="gh" data-x="dn" aria-label="Diminuir"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12h14"/></svg></button><button class="pr" data-x="up" aria-label="Aumentar"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button></div>`;
    if (t.id === "scaler") return `<b class="tv" data-k="s${i}">1×</b><div class="tr"><button class="gh" data-x="sd" aria-label="Diminuir"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12h14"/></svg></button><button class="pr" data-x="su" aria-label="Aumentar"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button></div>`;
    if (t.id === "streak") return `<b class="tv" data-k="k${i}">0 dias</b><div class="tr"><button class="pr" data-x="ck"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span>Feito hoje</span></button></div>`;
    if (t.id === "budget") return `<input type="number" inputmode="decimal" placeholder="R$ 0" data-k="b${i}" aria-label="${esc(t.label)}">`;
    if (t.id === "checklist") return `<div class="tl" data-k="l${i}"></div><input placeholder="Adicionar…" data-x="li" aria-label="${esc(t.label)}">`;
    return `<textarea rows="2" placeholder="Escreva…" data-k="n${i}" aria-label="${esc(t.label)}"></textarea>`;
  };
  return `<style>.nxt{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;margin:16px 0}.nxt>div{position:relative;overflow:hidden;background:linear-gradient(160deg,color-mix(in srgb,var(--a) 10%,var(--sf,rgba(127,127,127,.08))),var(--sf,rgba(127,127,127,.06)) 60%);border:1px solid color-mix(in srgb,var(--a) 22%,var(--ln,rgba(127,127,127,.18)));border-radius:20px;padding:14px;display:flex;flex-direction:column;gap:10px;min-width:0;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 10px 24px -14px color-mix(in srgb,var(--a) 55%,transparent)}.nxt>div[data-tool=checklist],.nxt>div[data-tool=quicknote]{grid-column:1/-1}.nxt small{display:flex;align-items:center;gap:7px;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--mu,inherit);opacity:.9}.nxt small i{width:7px;height:7px;border-radius:50%;background:var(--a);box-shadow:0 0 0 4px color-mix(in srgb,var(--a) 20%,transparent)}.nxt .tv{font-size:30px;line-height:1;font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:var(--tx,inherit);text-shadow:0 0 18px color-mix(in srgb,var(--a) 35%,transparent)}.nxt .tr{display:flex;gap:8px}.nxt button{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;border-radius:14px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;transition:transform .12s,filter .12s}.nxt button:active{transform:scale(.95)}.nxt .pr{flex:1;border:0;color:#fff;background:linear-gradient(180deg,color-mix(in srgb,var(--a) 85%,#fff),var(--a));box-shadow:0 6px 16px -6px var(--a),inset 0 1px 0 rgba(255,255,255,.35)}.nxt .gh{width:44px;flex:none;border:1px solid var(--ln,rgba(127,127,127,.25));background:color-mix(in srgb,var(--tx,#888) 6%,transparent);color:var(--tx,inherit);backdrop-filter:blur(8px)}.nxt input,.nxt textarea{width:100%;min-height:44px;border-radius:14px;border:1px solid var(--ln,rgba(127,127,127,.3));background:color-mix(in srgb,var(--tx,#888) 5%,transparent);color:inherit;padding:10px 12px;font:inherit;outline:none}.nxt input:focus,.nxt textarea:focus{border-color:var(--a);box-shadow:0 0 0 3px color-mix(in srgb,var(--a) 25%,transparent)}.nxt .tl{display:grid;gap:6px}.nxt .tl label{display:flex;gap:10px;font-size:14px;align-items:center;padding:8px 10px;border-radius:12px;background:color-mix(in srgb,var(--tx,#888) 5%,transparent)}.nxt .tl input{width:20px;min-height:20px;height:20px;accent-color:var(--a);flex:none}</style><div class="nxt" id="nxt">${tools.map((t, i) => `<div data-tool="${t.id}"><small><i></i>${esc(t.label)}</small>${body(t, i)}</div>`).join("")}</div>
<script>(function(){var R=document.getElementById('nxt');if(!R)return;var PL='<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg><span>Iniciar</span>',PA='<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg><span>Pausar</span>';var P='nxt:'+location.pathname+':',g=function(k,d){try{return JSON.parse(localStorage.getItem(P+k))??d}catch(e){return d}},w=function(k,v){localStorage.setItem(P+k,JSON.stringify(v))};
R.querySelectorAll('[data-k]').forEach(function(el){var k=el.dataset.k;if(el.tagName==='INPUT'||el.tagName==='TEXTAREA'){el.value=g(k,'');el.oninput=function(){w(k,el.value)}}else if(k[0]==='c')el.textContent=g(k,0);else if(k[0]==='s')el.textContent=g(k,1)+'×';else if(k[0]==='k')el.textContent=g(k,[]).length+' dias';else if(k[0]==='l')dl(el)});
function dl(el){var a=g(el.dataset.k,[]);el.innerHTML=a.map(function(x,i){return '<label><input type="checkbox" data-i="'+i+'"'+(x.d?' checked':'')+'> '+String(x.t).replace(/[<&]/g,'')+'</label>'}).join('');el.querySelectorAll('input').forEach(function(c){c.onchange=function(){a[+c.dataset.i].d=c.checked;w(el.dataset.k,a)}})}
R.addEventListener('keydown',function(ev){var t=ev.target;if(t.dataset.x==='li'&&ev.key==='Enter'&&t.value.trim()){ev.preventDefault();var l=t.parentNode.querySelector('.tl'),a=g(l.dataset.k,[]);a.push({t:t.value.trim(),d:false});w(l.dataset.k,a);t.value='';dl(l)}});
R.addEventListener('click',function(ev){var b=ev.target.closest('button[data-x]');if(!b)return;var c=b.closest('[data-tool]'),v=c.querySelector('.tv'),x=b.dataset.x,k=v&&v.dataset.k;
if(x==='up'||x==='dn'){var n=Math.max(0,g(k,0)+(x==='up'?1:-1));w(k,n);v.textContent=n}
if(x==='su'||x==='sd'){var q=Math.min(20,Math.max(1,g(k,1)+(x==='su'?1:-1)));w(k,q);v.textContent=q+'×'}
if(x==='ck'){var d=g(k,[]),td=new Date().toISOString().slice(0,10);if(d.indexOf(td)<0)d.push(td);w(k,d);v.textContent=d.length+' dias'}
if(x==='rs'){clearInterval(c._t);c._t=0;c._l=+v.dataset.s;b.previousSibling.innerHTML=PL;sh(v,c._l)}
if(x==='go'){if(c._t){clearInterval(c._t);c._t=0;b.innerHTML=PL;return}if(c._l==null)c._l=+v.dataset.s;b.innerHTML=PA;c._t=setInterval(function(){c._l--;sh(v,c._l);if(c._l<=0){clearInterval(c._t);c._t=0;b.innerHTML=PL;c._l=+v.dataset.s;navigator.vibrate&&navigator.vibrate([200,100,200])}},1000)}});
function sh(v,s){v.textContent=String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}})();</script>`;
}
export function renderChameleonApp(spec: ChamSpec): string {
  const json = JSON.stringify(spec).replace(/</g, "\\u003c");
  const navIcons = [spec.icon, "folder", "star", "user"];
  // DNA visual (só aparência): topologia, superfície e cantos variam por marca+categorias; funções iguais.
  const dna = visualDna(spec.brand, spec.categories.join(" ") + " " + spec.plural);
  const ux = spec.ux ?? {};
  const dock = !!ux.centerLabel;
  const navBtns = spec.tabs.map((t, i) => !t ? "" : `<button data-t="${i}"${i ? "" : ' class="on"'}>${ux.tabIcons?.[i] ? `<em class="ei">${esc(ux.tabIcons[i])}</em>` : svg(navIcons[i])}<span>${esc(t)}</span></button>`);
  if (dock) navBtns.splice(Math.min(2, navBtns.length), 0, `<button class="ctr" id="fab" data-dock="1" aria-label="${esc(ux.centerLabel!)}"><i>${esc(ux.centerIcon || "+")}</i><span>${esc(ux.centerLabel!)}</span></button>`);
  const nav = navBtns.filter(Boolean).join("");
  // Etapa 2 — anatomia por nicho (só aparência): extrato, rotina ou coleção, deduzida dos campos reais.
  const lay = spec.fields.some((f) => f.key === "sets") ? "gym" : spec.fields.some((f) => f.type === "number" && /R\$/.test(f.label)) ? "fin" : spec.fields.some((f) => f.type === "check") ? "task" : spec.tools?.some((t) => t.id === "scaler") ? "cook" : "col";
  // Montador: a planta (IA ou reserva por intenção) decide as peças e formas de cada tela.
  const plan = spec.plan ?? nativePlan({ tabs: spec.tabs, fields: spec.fields, tools: spec.tools, plural: spec.plural });
  const comp = composeApp(plan);
  const at = (i: number) => comp.screens[i] ?? "";
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="nx-app" content="chameleon"><title>${esc(spec.brand)}</title>
<style>
:root{--a:${spec.color};--p:${spec.color};${spec.theme === "dark" ? "--bg:#0b0b0d;--sf:#17171a;--tx:#f4f4f5;--mu:#a1a1aa;--ln:#27272a" : "--bg:#f7f7f8;--sf:#fff;--tx:#18181b;--mu:#71717a;--ln:#e4e4e7"}${spec.bg && /^#[0-9a-f]{3,6}$/i.test(spec.bg) ? `;--bg:${spec.bg}` : ""};--bd:var(--ln)}
.hero{position:relative;margin:4px 0 14px;border-radius:22px;overflow:hidden;min-height:170px;background:linear-gradient(135deg,color-mix(in srgb,var(--a) 45%,var(--sf)),var(--sf));display:flex;align-items:flex-end}.hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.hero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 30%,rgba(0,0,0,.72))}.hero div{position:relative;z-index:1;padding:16px;color:#fff}.hero small{opacity:.85;font-size:12px}.hero b{display:block;font-size:20px;margin:2px 0}.hero p{font-size:13px;opacity:.9}
.toast{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);background:var(--sf);color:var(--tx);border:1px solid var(--ln);padding:8px 14px;border-radius:999px;font-size:13px;opacity:0;transition:.3s;z-index:20;pointer-events:none}.toast.on{opacity:1}
*{box-sizing:border-box;margin:0}body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:var(--bg);color:var(--tx);padding-bottom:84px}
header{position:sticky;top:0;z-index:5;background:var(--bg);padding:18px 18px 10px}header h1{font-size:24px;font-weight:700}header p{color:var(--mu);font-size:13px;margin-top:2px}
.sr{margin:10px 0 0;display:flex;gap:8px}.sr input{flex:1;border:1px solid var(--ln);border-radius:14px;padding:12px 14px;font-size:15px;background:var(--sf)}
.chips{display:flex;gap:8px;overflow-x:auto;padding:10px 18px 4px}.chips button{border:1px solid var(--ln);background:var(--sf);border-radius:999px;padding:7px 14px;font-size:13px;white-space:nowrap;color:var(--tx)}.chips button.on{background:var(--a);border-color:var(--a);color:#fff}
.s{display:none;padding:8px 18px}.s.on{display:block}.list{display:grid;gap:10px}
.c{background:var(--sf);border:1px solid var(--ln);border-radius:16px;padding:14px;display:flex;gap:12px;align-items:flex-start}.c .b{flex:1;min-width:0}.c b{display:block;font-size:15px}.c p{color:var(--mu);font-size:13px;margin-top:4px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.c small{display:inline-block;margin-top:8px;font-size:11px;color:var(--a);background:color-mix(in srgb,var(--a) 12%,transparent);padding:3px 8px;border-radius:999px}.c.dn b{text-decoration:line-through;color:var(--mu)}
.ib{border:0;background:none;color:var(--mu);padding:4px;font-size:18px}.ib.fv{color:var(--a)}.tk{width:22px;height:22px;border-radius:7px;border:2px solid var(--a);background:none;flex:none;margin-top:1px}.dn .tk{background:var(--a)}
.kpi{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 14px}.kpi:empty{display:none}.kpi div{position:relative;overflow:hidden;background:linear-gradient(165deg,color-mix(in srgb,var(--a) 9%,var(--sf)),var(--sf) 70%);border:1px solid var(--ln);border-radius:16px;padding:12px 12px 12px 14px}.kpi>div::before{content:"";position:absolute;left:0;top:12px;bottom:12px;width:3px;border-radius:3px;background:var(--a)}.kpi small{display:block;font-size:10.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--mu)}.kpi b{display:block;font-size:20px;font-weight:800;letter-spacing:-.02em;margin-top:6px;font-variant-numeric:tabular-nums}.kpi .w{grid-column:1/-1}.kpi .up{color:var(--a)}.kpi .dw{color:color-mix(in srgb,var(--tx) 80%,var(--a))}.pb{height:6px;border-radius:6px;background:var(--ln);overflow:hidden;margin-top:8px}.pb i{display:block;height:100%;background:var(--a)}.th{width:44px;height:44px;border-radius:12px;object-fit:cover;flex:none}.c .v{font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}.wl{background:var(--sf);border:1px solid var(--ln);border-radius:20px;padding:24px 18px;text-align:center}.wl h4{font-size:17px;margin:10px 0 6px}.wl p{color:var(--mu);font-size:13px}.wl .go{margin-top:14px;width:100%;border:0;border-radius:14px;padding:13px;background:var(--a);color:#fff;font-size:15px;font-weight:600}.sg{display:flex;gap:3px;height:10px;margin:8px 0 6px}.sg i{display:block;border-radius:5px;min-width:6px}.mb{display:flex;align-items:flex-end;gap:6px;height:64px;margin-top:8px}.mb span{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;font-size:10px;color:var(--mu);gap:4px;background:none!important;border:0!important;padding:0!important}.mb span i{display:block;width:100%;border-radius:6px 6px 3px 3px;background:color-mix(in srgb,var(--a) 35%,var(--ln))}.qk{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:12px}.qk button{border:1px solid var(--ln);background:var(--bg);color:var(--tx);border-radius:999px;padding:6px 12px;font-size:12px}
.empty{text-align:center;color:var(--mu);padding:48px 12px;font-size:14px}.empty div{width:56px;height:56px;margin:0 auto 12px;border-radius:18px;display:grid;place-items:center;color:var(--a);background:color-mix(in srgb,var(--a) 12%,transparent)}
.fab{position:fixed;right:18px;bottom:92px;width:58px;height:58px;border-radius:20px;border:0;background:var(--a);color:#fff;font-size:30px;box-shadow:0 10px 24px color-mix(in srgb,var(--a) 40%,transparent);z-index:6}
.m-nav{position:fixed;left:0;right:0;bottom:0;display:flex;background:var(--sf);border-top:1px solid var(--ln);padding:6px 4px calc(6px + env(safe-area-inset-bottom));z-index:7}.m-nav button{flex:1;border:0;background:none;color:var(--mu);display:flex;flex-direction:column;align-items:center;gap:2px;font-size:11px;min-height:48px}.m-nav button.on{color:var(--a)}
.sh{position:fixed;inset:0;background:rgba(0,0,0,.35);display:none;z-index:9;align-items:flex-end}.sh.on{display:flex}.sh form{background:var(--sf);width:100%;border-radius:22px 22px 0 0;padding:20px 18px calc(20px + env(safe-area-inset-bottom));display:grid;gap:12px;max-height:88vh;overflow:auto}
.sh h3{font-size:18px}.sh label{font-size:12px;color:var(--mu);display:grid;gap:4px}.sh input,.sh textarea,.sh select{border:1px solid var(--ln);border-radius:12px;padding:11px 12px;font:inherit;font-size:15px;background:var(--bg);color:var(--tx)}.sh textarea{min-height:120px}
.row{display:flex;gap:8px}.row button{flex:1;border:0;border-radius:14px;padding:13px;font-size:15px;font-weight:600}.pr{background:var(--a);color:#fff}.se{background:var(--bg);color:var(--tx)}.dl{background:color-mix(in srgb,var(--tx) 8%,var(--sf));color:var(--tx)}
.cg{display:grid;grid-template-columns:1fr 1fr;gap:10px}.cg button{background:var(--sf);border:1px solid var(--ln);border-radius:16px;padding:16px;text-align:left;color:var(--tx)}.cg b{display:block;margin-top:8px}.cg span{color:var(--mu);font-size:12px}
.pf{background:var(--sf);border:1px solid var(--ln);border-radius:16px;padding:16px;display:grid;gap:10px}.pf input{border:1px solid var(--ln);border-radius:12px;padding:11px 12px;font-size:15px}
body{--r:${dna.radius + 4}px}.c,.kpi div,.cg button,.pf,.wl{border-radius:var(--r)}.hero{border-radius:calc(var(--r) + 6px)}
.s-elevated .c,.s-elevated .kpi div,.s-elevated .cg button{border-color:transparent;box-shadow:0 6px 18px rgba(0,0,0,.08)}.s-glass .c,.s-glass .kpi div,.s-glass .cg button{background:color-mix(in srgb,var(--sf) 72%,transparent);backdrop-filter:blur(12px)}
.cg button{position:relative;overflow:hidden;min-height:104px}.cg button.ph{color:#fff;border:0;display:flex;flex-direction:column;justify-content:flex-end}.cg .ci{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.cg button.ph::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 25%,rgba(0,0,0,.7))}.cg button.ph b,.cg button.ph span{position:relative;z-index:1;color:#fff}.cg button.ph svg{display:none}
.t-bento #l0{grid-template-columns:1fr 1fr}.t-bento #l0 .c{flex-direction:column}.t-bento #l0 .c:first-child{grid-column:1/-1}.t-bento #l0 .th{width:100%;height:110px}.t-bento #l0 .c:first-child .th{height:150px}
.t-hero-first #l0 .th{width:72px;height:72px}.t-hero-first .hero{min-height:230px}
.t-timeline #l0{border-left:2px solid color-mix(in srgb,var(--a) 35%,transparent);padding-left:12px}.t-timeline #l0 .c{position:relative}.t-timeline #l0 .c::before{content:"";position:absolute;left:-19px;top:18px;width:10px;height:10px;border-radius:50%;background:var(--a)}
.t-focus-runner .cg{display:flex;overflow-x:auto;scroll-snap-type:x mandatory}.t-focus-runner .cg button{flex:0 0 72%;scroll-snap-align:start;min-height:150px}
.ei{font-style:normal;font-size:20px;line-height:24px;filter:grayscale(.6)}.m-nav button.on .ei{filter:none}.m-nav .ctr{position:relative;top:-18px;color:var(--a)}.m-nav .ctr i{font-style:normal;width:58px;height:58px;border-radius:50%;display:grid;place-items:center;font-size:26px;background:var(--a);box-shadow:0 10px 24px color-mix(in srgb,var(--a) 45%,transparent),0 0 0 5px var(--bg)}.m-nav .ctr span{font-weight:700}
.bdg{display:inline-block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--a);border:1px solid color-mix(in srgb,var(--a) 45%,transparent);border-radius:999px;padding:3px 10px;margin-bottom:6px}.hrow{display:flex;justify-content:space-between;align-items:center;gap:8px}.hact{border:0;border-radius:999px;padding:9px 14px;font-size:13px;font-weight:700;background:color-mix(in srgb,var(--a) 16%,var(--sf));color:var(--a);white-space:nowrap}.ca{margin-top:10px;border:0;border-radius:999px;padding:7px 14px;font-size:12px;font-weight:700;background:var(--a);color:#fff}
.c,.kpi div,.cg button{box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 7%,transparent)}
.kpi .gz .gl,.kpi .gz .lg2{background:none;border:0;padding:0;box-shadow:none;flex:1}.kpi .gz .pb{padding:0;border:0;border-radius:6px}.gz{display:flex;align-items:center;gap:14px}.gz svg{flex:none}.gz .gl b{font-size:22px}.dn2{width:84px;height:84px;border-radius:50%;flex:none;position:relative}.dn2::after{content:"";position:absolute;inset:14px;border-radius:50%;background:var(--sf)}.lg2{display:grid;gap:4px;font-size:12px;color:var(--mu)}.lg2 i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px}
.l-fin #l0{gap:0;background:var(--sf);border:1px solid var(--ln);border-radius:var(--r);overflow:hidden;grid-template-columns:1fr!important}.l-fin #l0 .c{border:0;border-radius:0;border-bottom:1px solid var(--ln);background:none;box-shadow:none;align-items:center;flex-direction:row!important;padding:12px 14px}.l-fin #l0 .c:last-child{border-bottom:0}.l-fin #l0 .th{width:40px!important;height:40px!important;border-radius:50%}.l-fin #l0 .c p{-webkit-line-clamp:1}.l-fin #l0 .c small{margin-top:4px}
.l-col #l0 .c:not(:has(.th)) small,.l-cook #l0 .c:not(:has(.th)) small{position:static!important;margin:0 0 6px!important}.list{padding-bottom:90px}.fab{display:none!important}.l-fin #srw,.l-task #srw{display:none}
.l-cook #srw{display:none}.l-cook #l0{grid-template-columns:1fr!important;gap:16px}.l-cook #l0 .c{flex-direction:column!important;padding:0;overflow:hidden;position:relative;gap:0}.l-cook #l0 .th{width:100%!important;height:200px!important;border-radius:0}.l-cook #l0 .b{padding:14px 16px 16px}.l-cook #l0 .c b{font-size:18px;letter-spacing:-.01em}.l-cook #l0 .c:has(.th) small{position:absolute;top:12px;left:12px;margin:0;background:color-mix(in srgb,var(--a) 88%,#000);color:#fff}.l-cook #l0 .ib{position:absolute;top:10px;right:10px;background:color-mix(in srgb,var(--bg) 75%,transparent);border-radius:50%;width:36px;height:36px}.l-cook .nxt>div:first-child{grid-column:1/-1;flex-direction:row;align-items:center;justify-content:space-between}.l-cook .nxt>div:first-child .tv{font-size:30px}
.l-cook .fab{display:none}.l-cook #chips button{padding:9px 16px;font-weight:700}.l-cook .hero{min-height:260px}.l-cook .hero b{font-size:24px;line-height:1.15}.cm{position:absolute;left:12px;top:158px;display:flex;gap:6px;z-index:1;pointer-events:none}.cm span{background:rgba(0,0,0,.62);backdrop-filter:blur(8px);color:#fff;font-size:12px;font-weight:700;padding:5px 10px;border-radius:999px}.l-cook .c .ckb{margin-top:12px;width:100%;border:0;border-radius:14px;padding:12px;font-weight:800;background:var(--a);color:#fff;font-size:14px}
.cz{position:fixed;inset:0;z-index:30;background:var(--bg);overflow:auto;padding-bottom:40px}.cz img{width:100%;height:260px;object-fit:cover;display:block}.cz .zb{padding:18px}.cz h2{font-size:24px;margin:4px 0 10px}.cz .zx{position:fixed;top:14px;right:14px;width:42px;height:42px;border-radius:50%;border:0;background:rgba(0,0,0,.6);color:#fff;font-size:18px;z-index:2}.cz .zr{display:flex;gap:8px;margin:12px 0}.cz .zr button{flex:1;min-height:46px;border:0;border-radius:14px;font-weight:800;background:color-mix(in srgb,var(--a) 16%,var(--sf));color:var(--tx)}.cz .zr .zt{background:var(--a);color:#fff;font-variant-numeric:tabular-nums}.cz .zi{color:var(--mu);font-size:14px;line-height:1.5;margin:6px 0}.cz label{display:flex;gap:10px;align-items:flex-start;background:var(--sf);border:1px solid var(--ln);border-radius:14px;padding:12px;margin-top:8px;font-size:15px;line-height:1.4}.cz label input{width:22px;height:22px;flex:none;accent-color:var(--a)}.cz label:has(input:checked){opacity:.55;text-decoration:line-through}
.shl{display:grid;gap:8px}.shl form{display:flex;gap:8px}.shl form input{flex:1;border:1px solid var(--ln);border-radius:14px;padding:12px 14px;font:inherit;background:var(--sf);color:var(--tx)}.shl form button{border:0;border-radius:14px;padding:0 18px;font-weight:800;background:var(--a);color:#fff}.shl label{display:flex;gap:10px;align-items:center;background:var(--sf);border:1px solid var(--ln);border-radius:14px;padding:12px 14px}.shl label input{width:22px;height:22px;accent-color:var(--a)}.shl label:has(input:checked) span{text-decoration:line-through;opacity:.55}.shl label button{margin-left:auto;border:0;background:none;color:var(--mu);font-size:18px}
.l-task #l0 .c{align-items:center}.l-task #l0 .tk{width:28px;height:28px;border-radius:50%}.l-task #l0 .dn{opacity:.6}
.l-col #l0{grid-template-columns:1fr 1fr!important}.l-col #l0 .c{flex-direction:column;position:relative;padding:0;overflow:hidden}.l-col #l0 .c:first-child{grid-column:auto}.l-col #l0 .th{width:100%!important;height:170px!important;border-radius:0}.l-col #l0 .b{padding:10px 12px 12px}.l-col #l0 .c small{position:absolute;top:10px;left:10px;margin:0;background:color-mix(in srgb,var(--a) 85%,#000);color:#fff}.l-col #l0 .ib{position:absolute;top:6px;right:6px;background:color-mix(in srgb,var(--bg) 70%,transparent);border-radius:50%;width:32px;height:32px}
.l-gym #srw,.l-gym #chips,.l-fin #srw{display:none}.gst{margin-top:10px;border:0;border-radius:999px;padding:10px 18px;font-weight:800;font-size:14px;background:var(--a);color:#fff}.stk{font-size:12px;font-weight:700;color:var(--a);background:color-mix(in srgb,var(--a) 14%,transparent);border-radius:999px;padding:4px 10px;margin-left:auto}
.l-gym #l0,.l-gym #l2{grid-template-columns:1fr!important}.gx{background:var(--sf);border:1px solid var(--ln);border-radius:var(--r);overflow:hidden}.gx.dn{opacity:.7}.gx .gv{display:block;width:100%;height:190px;object-fit:contain;background:#fff}.gx .gb{padding:12px 14px 14px}.gx h5{font-size:16px;margin:0}.gx .gm{color:var(--mu);font-size:13px;margin-top:3px}.gx .gc{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:13px}.gx .gc input{width:76px;border:1px solid var(--ln);border-radius:10px;padding:7px 8px;background:var(--bg);color:var(--tx);font:inherit}.sr2{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.sr2 button{min-width:44px;min-height:40px;border-radius:12px;border:1px solid var(--ln);background:var(--bg);color:var(--tx);font-weight:700}.sr2 button.on{background:var(--a);border-color:var(--a);color:#fff}.rst{margin-left:auto;border:0;background:color-mix(in srgb,var(--a) 14%,transparent);color:var(--a);border-radius:999px;padding:8px 12px;font-weight:700}.gx .ed{border:0;background:none;color:var(--mu);font-size:12px;margin-top:8px;padding:0}
.bk{border:0;background:none;color:var(--a);font-weight:700;font-size:15px;padding:6px 0}.fdh{font-size:20px;margin:4px 0 12px}.hc{background:var(--sf);border:1px solid var(--ln);border-radius:var(--r);overflow:hidden;display:flex;align-items:stretch;padding:0}.hc img{width:104px;min-height:96px;object-fit:cover;flex:none}.hc .b{padding:12px 14px}.hc .gm{color:var(--mu);font-size:13px;margin-top:4px}.hc .ok{color:var(--a);font-size:12px;font-weight:700;margin-top:6px;display:block}
.fc{background:var(--sf);border:1px solid var(--ln);border-radius:var(--r);padding:16px;text-align:left;color:var(--tx);display:flex;gap:12px;align-items:center;width:100%}.fc .fl{width:46px;height:46px;border-radius:14px;display:grid;place-items:center;font-weight:800;font-size:18px;background:var(--a);color:#fff;flex:none}.fc b{display:block}.fc span{color:var(--mu);font-size:12px}.l-gym .cg{grid-template-columns:1fr!important;display:grid}.l-gym .cg .fc{min-height:auto}.l-gym .c.hc{flex-direction:row!important;gap:0}.l-gym .c.gx{display:block!important;padding:0}.l-gym .c:first-child{grid-column:auto}
.wk{grid-column:1/-1;display:flex;justify-content:space-between;gap:4px}.wk span{flex:1;text-align:center;font-size:11px;color:var(--mu);background:none!important;border:0!important;padding:0!important}.wk i{display:grid;place-items:center;width:34px;height:34px;margin:4px auto 0;border-radius:50%;border:2px solid var(--ln);font-style:normal;font-weight:700;color:var(--tx)}.wk .on i{background:var(--a);border-color:var(--a);color:#fff}.wk .td i{border-color:var(--a)}.qa{grid-column:1/-1;display:flex;gap:8px}.qa button{flex:1;border:0;border-radius:14px;padding:12px;font-weight:700;background:color-mix(in srgb,var(--a) 14%,var(--sf));color:var(--tx)}.eye{border:0;background:none;color:var(--mu);font-size:14px;margin-left:6px}.hid .gl b,.hid .kpi b.up,.hid .kpi b.dw{filter:blur(7px)}.bg2{grid-column:1/-1;display:grid;gap:10px;margin-top:12px}.bg2 div{background:var(--sf);border:1px solid var(--ln);border-radius:var(--r);padding:12px 14px}.bg2 .pb i.ov{background:var(--tx)}.bg2 small{color:var(--mu);font-size:12px}

${BLOCKS_CSS}
.p0-hero-text .hero{min-height:auto;background:none;margin:8px 0 20px}.p0-hero-text .hero img,.p0-hero-text .hero::after{display:none}.p0-hero-text .hero{overflow:visible}.p0-hero-text .hero div{color:var(--tx);padding:4px 2px}.p0-hero-text .hero b{font-size:32px;line-height:1.05;letter-spacing:-.02em}.p0-hero-split .hero{min-height:150px;align-items:stretch}.p0-hero-split .hero img{left:auto;width:46%}.p0-hero-split .hero::after{background:linear-gradient(90deg,var(--sf) 50%,transparent)}.p0-hero-split .hero div{color:var(--tx);max-width:58%;align-self:center}.p0-cards-compact #l0 .th{display:none}.p0-cards-big #l0{grid-template-columns:1fr!important}.p0-cards-big #l0 .c{flex-direction:column;padding:0;overflow:hidden}.p0-cards-big #l0 .th{width:100%!important;height:190px!important;border-radius:0}.p0-cards-big #l0 .b{padding:12px 16px 16px}.p0-checklist-square .tk{border-radius:7px!important}
</style><style id="nx-edit-v2"></style></head><body data-app="chameleon" class="t-${dna.topology} s-${dna.surface} l-${lay} ${comp.classes.join(" ")}" data-intent="${esc(plan.intent)}">
<script type="application/json" id="nx-cham">${json}</script>${lay === "gym" ? `<script type="application/json" id="nx-gif">${JSON.stringify({ b: GIF_BASE, m: Object.fromEntries(Object.entries(GYM_GIFS).filter(([n]) => !/^\S{15,}\s/.test(n))) }).replace(/</g, "\\u003c")}</script><datalist id="nx-exl">${Object.keys(GYM_GIFS).filter((n) => !/^\S{15,}\s/.test(n)).map((n) => `<option value="${esc(n)}">`).join("")}</datalist>` : ""}
<header>${ux.badge ? `<span class="bdg">${esc(ux.badge)}</span>` : ""}<div class="hrow"><h1 id="hd"></h1>${lay === "gym" ? '<span class="stk" id="stk"></span>' : ""}${ux.addLabel ? `<button class="hact" data-a="new">${esc(ux.addLabel)}</button>` : `<button class="hact" data-a="new">+ ${esc(spec.noun)}</button>`}</div><p id="hs"></p><div class="sr" id="srw"><input id="q" type="search" placeholder="Buscar" aria-label="Buscar"></div></header>
<div class="chips" id="chips"></div>
<section class="s on" id="t0"><div class="hero" id="hero">${spec.hero ? `<img src="${esc(spec.hero)}" alt="" loading="eager" onerror="this.remove()">` : ""}<div><small id="gr">Olá</small><b>${lay === "gym" ? "Treino de hoje" : esc(spec.brand)}</b>${lay === "gym" ? `<p id="gsum"></p><button class="gst" data-a="start">▶ Iniciar sessão</button>` : lay === "cook" ? `<p id="ckm"></p><button class="gst" data-a="ckh">▶ Iniciar modo cozinha</button>` : spec.lead ? `<p>${esc(spec.lead)}</p>` : ""}</div></div><div class="kpi" id="kpi"></div>${at(0)}${toolsBlock(lay === "cook" ? spec.tools?.filter((t) => !["scaler", "checklist"].includes(t.id)) : spec.tools)}<div class="list" id="l0"></div></section>
<section class="s" id="t1">${at(1)}<div class="cg" id="cg"></div><div id="fd" style="display:none"><button class="bk" data-a="bk">‹ Voltar</button><h3 class="fdh" id="fdh"></h3><div class="list" id="l1"></div></div></section>
<section class="s" id="t2">${at(2)}<div class="list" id="l2"></div></section>
<section class="s" id="t3"><div class="pf"><b>Seu perfil</b><input id="pn" placeholder="Seu nome"><span style="color:var(--mu);font-size:13px">Seus dados ficam salvos neste aparelho e na sua conta quando você entra.</span><div id="ins" style="font-size:14px;line-height:1.5"></div><button class="ib" id="lg" style="text-align:left;color:var(--a)">Entrar ou criar conta</button><button class="ib" id="ex" style="text-align:left;color:var(--a)">Exportar meus dados</button></div>${at(3)}</section>
${entryGate(spec.brand)}<div class="toast" id="nx-toast"></div>${dock ? "" : '<button class="fab" id="fab" aria-label="Adicionar">+</button>'}
<nav class="m-nav">${nav}</nav>
<div class="sh" id="sh"><form id="fm"><h3 id="ft"></h3><div id="ff"></div><div class="row"><button type="button" class="dl" id="del">Apagar</button><button type="button" class="se" id="cx">Cancelar</button><button class="pr">${esc(ux.saveLabel || "Salvar")}</button></div></form></div>
<script>${BLOCKS_JS}</script><script>
(function(){var S=JSON.parse(document.getElementById('nx-cham').textContent),K='entry:cham:'+String(S.brand||'app').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g,'-'),I=[],cat='',tab=0,cur=null,fk=null;
try{I=JSON.parse(localStorage.getItem(K)||'null')}catch(e){}window.addEventListener('nx-state-ready',function(){try{var z=JSON.parse(localStorage.getItem(K)||'null');if(z){I=z;draw()}}catch(e){}});if(!I){I=S.samples.map(function(x,i){return Object.assign({id:'s'+i,at:Date.now()},x)})}
function sv(){try{localStorage.setItem(K,JSON.stringify(I))}catch(e){}}
function e(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
var $=function(i){return document.getElementById(i)};$('hd').textContent=S.brand;var hh=new Date().getHours();$('gr').textContent=hh<12?'Bom dia':hh<18?'Boa tarde':'Boa noite';$('lg').onclick=function(){window.nxLogin&&window.nxLogin()};
var hasCheck=S.fields.some(function(f){return f.type==='check'}),AM=S.fields.find(function(f){return f.type==='number'&&/R\\$/.test(f.label)}),IMG=S.img||{},INC=/receit|entrad|sal[aá]rio|renda|ganho/i;
var CK=document.body.classList.contains('l-cook'),TF=S.fields.find(function(f){return f.type!=='long'&&/tempo|min\\b/i.test(f.label)}),PF=S.fields.find(function(f){return /por[cç]|rend|serve/i.test(f.label)}),LF=S.fields.filter(function(f){return f.type==='long'||/ingred|modo|passo|preparo/i.test(f.label)&&f!==TF});
function ckMeta(x){return (TF&&x[TF.key]?'<span>⏱ '+e(x[TF.key])+(/^\\d+$/.test(String(x[TF.key]))?' min':'')+'</span>':'')+(PF&&x[PF.key]?'<span>🍽 '+e(x[PF.key])+'</span>':'')}
function cook(x){var z=document.createElement('div'),ph=IMG[x.cat]||IMG[x.title]||S.hero,m=parseInt(TF&&x[TF.key])||10,lf=0,tm=0,mul=1,steps=[];LF.forEach(function(f){String(x[f.key]||'').split(/\\n|;|\\.\\s+/).map(function(s){return s.trim()}).filter(function(s){return s.length>2}).forEach(function(s){steps.push(s)})});
z.className='cz';z.innerHTML='<button class="zx" aria-label="Fechar">✕</button>'+(ph?'<img src="'+e(ph)+'" alt="">':'')+'<div class="zb"><small style="color:var(--a);font-weight:700">'+e(x.cat||'')+'</small><h2>'+e(x.title||'')+'</h2><div class="cm" style="position:static">'+ckMeta(x)+'</div><div class="zr"><button data-z="tm" class="zt">▶ '+m+':00</button><button data-z="sd">−</button><button data-z="pm">1×</button><button data-z="su">+</button></div>'+(steps.length?'<b>Passo a passo</b>'+steps.map(function(s){return '<label><input type="checkbox"><span>'+e(s)+'</span></label>'}).join(''):'<p class="zi">Edite a receita para adicionar ingredientes e modo de preparo.</p>')+'</div>';
document.body.appendChild(z);var tb=z.querySelector('[data-z="tm"]'),pb=z.querySelector('[data-z="pm"]');lf=m*60;
z.onclick=function(ev){var b=ev.target.closest('button');if(!b)return;if(b.className==='zx'){clearInterval(tm);z.remove();return}var k=b.dataset.z;
if(k==='su'||k==='sd'){mul=Math.max(1,Math.min(10,mul+(k==='su'?1:-1)));pb.textContent=mul+'×';z.querySelectorAll('label span').forEach(function(sp){if(!sp.dataset.o)sp.dataset.o=sp.textContent;sp.textContent=sp.dataset.o.replace(/\\d+(?:[.,]\\d+)?(?!\\s*(?:min|h\\b|°|graus|s\\b))/g,function(n){var v=parseFloat(n.replace(',','.'))*mul;return String(Math.round(v*100)/100).replace('.',',')})})}
if(k==='tm'){if(tm){clearInterval(tm);tm=0;return}tm=setInterval(function(){lf--;tb.textContent='❚❚ '+Math.floor(lf/60)+':'+String(lf%60).padStart(2,'0');if(lf<=0){clearInterval(tm);tm=0;lf=m*60;tb.textContent='✔ Pronto!';navigator.vibrate&&navigator.vibrate([300,100,300])}},1000)}}}
var SHT=/compra|despensa|ingrediente|mercado|lista/i;function shop(){var a=JSON.parse(localStorage.getItem(K+':sh')||'[]');return '<div class="shl"><form data-sh="1"><input placeholder="Adicionar item…" aria-label="Novo item"><button>+</button></form>'+(a.length?a.map(function(x,i){return '<label><input type="checkbox" data-shi="'+i+'"'+(x.d?' checked':'')+'><span>'+e(x.t)+'</span><button type="button" data-shr="'+i+'" aria-label="Remover">✕</button></label>'}).join(''):'<div class="empty">Sua lista está vazia.</div>')+'</div>'}
var GY=document.body.classList.contains('l-gym'),GF=GY?JSON.parse(document.getElementById('nx-gif').textContent):null;
function nz(s){return String(s||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\\s+/).filter(function(w){return w.length>1&&!/^(com|de|da|do|na|no|em|e|series|reps|kg|\\d+)$/.test(w)})}
var GI=GF?Object.keys(GF.m).map(function(n){return[nz(n),GF.m[n]]}):[];
function gif(t){var q=nz(t),b=null;if(!q.length)return null;GI.forEach(function(g){var h=q.filter(function(w){return g[0].indexOf(w)>=0}).length;if(!h)return;if(g[0].indexOf(q[0])<0)return;var s=h/q.length-g[0].length*.01;if(!b||s>b.s)b={s:s,p:g[1],n:h}});return b&&b.s>=.3?GF.b+b.p:null}
function ns(x){return Math.max(1,Math.min(10,parseInt(x.sets)||3))}
function gcard(x){var g=gif(x.title)||IMG[x.title]||IMG[x.cat],n=ns(x),d=+x.sd||0,b='';for(var i=0;i<n;i++)b+='<button data-a="sd" data-i="'+(i+1)+'" class="'+(i<d?'on':'')+'">'+(i<d?'✔ ':'')+'S'+(i+1)+'</button>';
return '<article class="c gx'+(d>=n?' dn':'')+'" data-id="'+e(x.id)+'">'+(g?'<img class="gv" src="'+e(g)+'" alt="'+e(x.title)+'" loading="lazy" onerror="this.remove()">':'')+'<div class="gb"><h5>'+e(x.title||'Exercício')+'</h5><p class="gm">'+e(x.cat||'')+' · '+n+' séries × '+e(x.reps||'10')+' reps</p><div class="gc">Carga <input data-a="ld" inputmode="decimal" value="'+e(x.load||'')+'" placeholder="kg"> kg'+(x.rest?'<button class="rst" data-a="rs">⏱ '+e(x.rest)+'s</button>':'<button class="rst" data-a="rs">⏱ 60s</button>')+'</div><div class="sr2">'+b+'</div><button class="ed" data-a="op">Editar exercício</button></div></article>'}
function gkpi(){var t=0,s=0,S2=0,c=0;I.forEach(function(x){var n=ns(x),d=Math.min(+x.sd||0,n);S2+=n;s+=d;t+=d*(parseFloat(x.reps)||10)*(parseFloat(x.load)||0);if(d>=n)c++});return week()+'<div><small>Carga total</small><b>'+Math.round(t).toLocaleString('pt-BR')+' kg</b></div><div><small>Séries feitas</small><b>'+s+' de '+S2+'</b></div><div><small>Concluídos</small><b>'+c+' de '+I.length+'</b></div><div class="w"><small>Sequência</small><b>🔥 '+stk()+' dias seguidos</b></div>'}
function rec(){var td=new Date().toISOString().slice(0,10),dd=JSON.parse(localStorage.getItem(K+':d')||'[]');if(dd.indexOf(td)<0){dd.push(td);localStorage.setItem(K+':d',JSON.stringify(dd))}}
function stk(){var dd=JSON.parse(localStorage.getItem(K+':d')||'[]'),n=0,d=new Date();for(;;){if(dd.indexOf(d.toISOString().slice(0,10))<0)break;n++;d.setDate(d.getDate()-1)}return n}
function week(){var dd=JSON.parse(localStorage.getItem(K+':d')||'[]'),L=['D','S','T','Q','Q','S','S'],o='',t=new Date();for(var i=6;i>=0;i--){var d=new Date(t);d.setDate(t.getDate()-i);o+='<span class="'+(dd.indexOf(d.toISOString().slice(0,10))>=0?'on':'')+(i?'':' td')+'">'+L[d.getDay()]+'<i>'+d.getDate()+'</i></span>'}return '<div class="wk">'+o+'</div>'}
function brl(n){return 'R$ '+Number(n||0).toFixed(2).replace('.',',').replace(/\\B(?=(\\d{3})+(?!\\d))/g,'.')}
function kpi(){if(!I.length)return '';if(GY)return gkpi();if(AM){var inn=0,out=0;I.forEach(function(x){var v=Number(x[AM.key])||0;if(x.kind==='Receita'||INC.test(x.cat||''))inn+=v;else out+=v});var by={};I.forEach(function(x){if(!(x.kind==='Receita'||INC.test(x.cat||''))){var c=x.cat||'Geral';by[c]=(by[c]||0)+(Number(x[AM.key])||0)}});var ks=Object.keys(by).sort(function(a,b){return by[b]-by[a]}).slice(0,4),acc=0,cs=['var(--a)','#f59e0b','#3b82f6','#ec4899'],st=ks.map(function(k,i){var a=acc;acc+=out?by[k]*100/out:0;return cs[i]+' '+a+'% '+acc+'%'});
return '<div class="w gz"><div class="dn2" style="background:conic-gradient('+(st.length?st.join(',')+',var(--ln) '+acc+'% 100%':'var(--ln) 0 100%')+')"></div><div class="gl"><small>Saldo<button class="eye" data-a="eye" aria-label="Ocultar saldo">👁</button></small><b class="'+(inn-out<0?'dw':'up')+'">'+brl(inn-out)+'</b><div class="lg2">'+ks.map(function(k,i){return '<span><i style="background:'+cs[i]+'"></i>'+e(k)+'</span>'}).join('')+'</div></div></div><div><small>Entradas</small><b class="up">'+brl(inn)+'</b></div><div><small>Saídas</small><b class="dw">'+brl(out)+'</b></div><div><small>Registros</small><b>'+I.length+'</b></div><div class="qa"><button data-a="new" data-kd="Receita">+ Receita</button><button data-a="new" data-kd="Despesa">− Despesa</button></div>'}
if(hasCheck){var d=I.filter(function(x){return x.done}).length,pc=Math.round(d*100/I.length);return week()+'<div class="w gz"><svg width="84" height="84" viewBox="0 0 84 84"><circle cx="42" cy="42" r="34" fill="none" stroke="var(--ln)" stroke-width="10"/><circle cx="42" cy="42" r="34" fill="none" stroke="var(--a)" stroke-width="10" stroke-linecap="round" stroke-dasharray="'+(2.136*pc).toFixed(1)+' 214" transform="rotate(-90 42 42)"/><text x="42" y="47" text-anchor="middle" font-size="16" font-weight="700" fill="currentColor">'+pc+'%</text></svg><div class="gl"><small>Progresso de hoje</small><b>'+d+' de '+I.length+'</b><div class="pb"><i style="width:'+pc+'%"></i></div></div></div><div><small>Feitas</small><b>'+d+'</b></div><div><small>Pendentes</small><b>'+(I.length-d)+'</b></div><div><small>Sequência</small><b>🔥 '+stk()+'</b></div>'}
if(CK){var tt=I.map(function(x){return parseInt(TF&&x[TF.key])||0}).filter(Boolean),av=tt.length?Math.round(tt.reduce(function(a,b){return a+b},0)/tt.length):0,sh=JSON.parse(localStorage.getItem(K+':sh')||'[]');return '<div><small>Receitas</small><b>'+I.length+'</b></div><div><small>Tempo médio</small><b>'+(av?av+' min':'-')+'</b></div><div><small>Na lista</small><b>'+sh.filter(function(x){return !x.d}).length+' itens</b></div>'}
return ukpi()}
/* Gramática universal de comportamentos: proporção (anel), distribuição (barra segmentada), ritmo temporal (microbarras) e quantidade (soma) — derivados dos dados, nunca do nicho. */
function ukpi(){var n=I.length,cs=['var(--a)','#f59e0b','#3b82f6','#ec4899'],by={};I.forEach(function(x){var c=x.cat||'Geral';by[c]=(by[c]||0)+1});var ks=Object.keys(by).sort(function(a,b){return by[b]-by[a]}).slice(0,4),fv=I.filter(function(x){return x.fav}).length,pc=Math.round(fv*100/n),NF=S.fields.find(function(f){return f.type==='number'}),sum=NF?I.reduce(function(a,x){return a+(parseFloat(x[NF.key])||0)},0):0,t=Date.now(),dy=[0,0,0,0,0,0,0];I.forEach(function(x){var ts=parseInt(String(x.id).split('.')[0],36);if(ts>1e12){var k=Math.floor((t-ts)/864e5);if(k>=0&&k<7)dy[6-k]++}});var mx=Math.max.apply(null,dy)||1,L=['D','S','T','Q','Q','S','S'],wd=new Date().getDay();
return '<div class="w gz"><svg width="84" height="84" viewBox="0 0 84 84"><circle cx="42" cy="42" r="34" fill="none" stroke="var(--ln)" stroke-width="10"/><circle cx="42" cy="42" r="34" fill="none" stroke="var(--a)" stroke-width="10" stroke-linecap="round" stroke-dasharray="'+(2.136*pc).toFixed(1)+' 214" transform="rotate(-90 42 42)"/><text x="42" y="40" text-anchor="middle" font-size="18" font-weight="800" fill="currentColor">'+n+'</text><text x="42" y="55" text-anchor="middle" font-size="9" fill="var(--mu)">'+pc+'% fav</text></svg><div class="gl"><small>Distribuição</small><div class="sg">'+ks.map(function(k,i){return '<i style="flex:'+by[k]+';background:'+cs[i]+'"></i>'}).join('')+'</div><div class="lg2">'+ks.map(function(k,i){return '<span><i style="background:'+cs[i]+'"></i>'+e(k)+' · '+by[k]+'</span>'}).join('')+'</div></div></div><div class="w"><small>Ritmo dos últimos 7 dias</small><div class="mb">'+dy.map(function(v,i){return '<span><i style="height:'+Math.max(6,Math.round(v*100/mx))+'%'+(i===6?';background:var(--a)':'')+'"></i>'+L[(wd-6+i+7)%7]+'</span>'}).join('')+'</div></div>'+(NF?'<div class="w"><small>'+e(NF.label)+' · soma</small><b>'+Math.round(sum).toLocaleString('pt-BR')+'</b></div>':'')}
function welcome(){return '<div class="wl"><div class="empty" style="padding:0"><div>+</div></div><h4>Tudo pronto para começar</h4><p>Adicione seu primeiro(a) '+e(S.noun.toLowerCase())+' para ver tudo organizado aqui.</p><button class="go" data-a="new">'+e(S.ux&&S.ux.addLabel||'+ Criar primeiro registro')+'</button><div class="qk">'+S.categories.slice(0,4).map(function(c){return '<button data-a="new" data-k="'+e(c)+'">+ '+e(c)+'</button>'}).join('')+'</div></div>'}
function noFound(q){return '<div class="wl"><h4>Nada encontrado'+(q?' para “'+e(q)+'”':cat?' em '+e(cat):'')+'</h4><p>Limpe o filtro ou crie um novo registro.</p><button class="go" data-a="clear">Ver tudo</button>'+(q?'<div class="qk"><button data-a="new" data-q="'+e(q)+'">+ Criar “'+e(q)+'”</button></div>':'')+'</div>'}
function hcard(x){var ph=IMG[x.cat]||IMG[x.title]||S.hero,n=ns(x),d=Math.min(+x.sd||0,n);return '<article class="c hc'+(d>=n?' dn':'')+'" data-id="'+e(x.id)+'" data-a="fi" data-k="'+e(x.cat||'')+'">'+(ph?'<img src="'+e(ph)+'" alt="" loading="lazy" onerror="this.remove()">':'')+'<div class="b"><b>'+e(x.title||'Exercício')+'</b><p class="gm">'+e(x.cat||'')+' · '+n+' × '+e(x.reps||'10')+(x.load?' · '+e(x.load)+' kg':'')+'</p><span class="ok">'+(d>=n?'✔ Concluído':d+' de '+n+' séries · Abrir treino ›')+'</span></div></article>'}
function card(x){if(GY)return tab===1?gcard(x):hcard(x);var sub=S.fields.filter(function(f){return f.key!=='title'&&f.type!=='check'&&f!==AM&&!(CK&&(f===TF||f===PF))&&x[f.key]}).map(function(f){return f.type==='number'&&/R\\$/.test(f.label)?'R$ '+Number(x[f.key]).toFixed(2).replace('.',','):f.type==='number'?f.label+': '+x[f.key]:x[f.key]}).join(' · ');
var th=IMG[x.cat]||IMG[x.title]||(CK?S.hero:''),cm=CK?ckMeta(x):'';return '<article class="c'+(x.done?' dn':'')+'" data-id="'+e(x.id)+'">'+(th?'<img class="th" src="'+e(th)+'" alt="" loading="lazy" onerror="this.remove()">'+(cm?'<div class="cm">'+cm+'</div>':''):'')+(hasCheck?'<button class="tk" data-a="tk" aria-label="Concluir"></button>':'')+'<div class="b" data-a="op"><b>'+e(x.title||'Sem título')+'</b>'+(sub?'<p>'+e(sub)+'</p>':'')+(x.cat?'<small>'+e(x.cat)+'</small>':'')+(x.prio?' <small>'+e(x.prio)+'</small>':'')+(S.ux&&S.ux.cardAction&&hasCheck&&!x.done?'<br><button class="ca" data-a="tk">'+e(S.ux.cardAction)+'</button>':'')+'</div>'+(CK?'<button class="ckb" data-a="ck">▶ Cozinhar agora</button>':'')+(AM&&x[AM.key]?'<span class="v '+(INC.test(x.cat||'')?'up':'dw')+'">'+(INC.test(x.cat||'')?'+ ':'- ')+brl(x[AM.key])+'</span>':'')+'<button class="ib'+(x.fav?' fv':'')+'" data-a="fv" aria-label="Favoritar">'+(x.fav?'★':'☆')+'</button></article>'}
function insight(){if(!I.length)return '<b>Sua análise</b><p style="color:var(--mu)">Cadastre registros para receber uma análise automática.</p>';var by={};I.forEach(function(x){var c=x.cat||'Geral';by[c]=(by[c]||0)+(AM?(INC.test(c)?0:Number(x[AM.key])||0):1)});var top=Object.keys(by).sort(function(a,b){return by[b]-by[a]})[0],tot=Object.keys(by).reduce(function(a,k){return a+by[k]},0),pc=tot?Math.round(by[top]*100/tot):0;
if(AM){var inn=0,out=0;I.forEach(function(x){var v=Number(x[AM.key])||0;if(x.kind==='Receita'||INC.test(x.cat||''))inn+=v;else out+=v});var r=inn?out/inn:1,perf=r<.6?'Conservador':r<.9?'Equilibrado':'Gastador';return '<b>Sua análise: '+perf+'</b><p>Você usou '+Math.round(r*100)+'% do que entrou. '+(top&&out?'Maior gasto: '+e(top)+' ('+pc+'% das saídas). ':'')+(r>=.9?'Dica: corte 10% em '+e(top||'gastos variáveis')+' e guarde a diferença.':r>=.6?'Dica: tente separar 20% da renda assim que ela entrar.':'Ótimo controle. Considere investir o que sobra.')+'</p>'}
if(hasCheck){var d=I.filter(function(x){return x.done}).length;return '<b>Sua análise</b><p>'+d+' de '+I.length+' concluídos. '+(d<I.length/2?'Dica: comece pelos itens mais rápidos.':'Bom ritmo, continue assim.')+'</p>'}
return '<b>Sua análise</b><p>'+I.length+' registros. Mais usado: '+e(top)+' ('+pc+'%).</p>'}
function empty(m){return '<div class="empty"><div>+</div>'+m+'</div>'}
function draw(){var q=($('q').value||'').toLowerCase();var f=I.filter(function(x){return(!cat||x.cat===cat)&&(!q||JSON.stringify(x).toLowerCase().indexOf(q)>=0)}).sort(function(a,b){return b.at-a.at});
$('l0').innerHTML=f.length?f.map(card).join(''):(I.length?noFound(q):welcome());$('kpi').innerHTML=kpi();
var HI=/hist[oó]rico|evolu|progresso|conclu/i.test(S.tabs[2]||''),fv=I.filter(function(x){return HI?x.done:x.fav});$('l2').innerHTML=SHT.test(S.tabs[2]||'')?shop():fv.length?fv.map(card).join(''):empty(HI?'Conclua um registro para ver sua evolução aqui.':'Toque na estrela para guardar aqui.');
$('cg').innerHTML=GY?S.categories.map(function(c,i){var n=I.filter(function(x){return x.cat===c}).length;return '<button class="fc" data-c="'+e(c)+'"><i class="fl">'+String.fromCharCode(65+i)+'</i><div><b>Treino '+String.fromCharCode(65+i)+' — '+e(c)+'</b><span>'+n+(n===1?' exercício':' exercícios')+'</span></div></button>'}).join(''):S.categories.map(function(c){var ph=IMG[c];return '<button data-c="'+e(c)+'"'+(ph?' class="ph"':'')+'>'+(ph?'<img class="ci" src="'+e(ph)+'" alt="" loading="lazy" onerror="this.parentNode.classList.remove(\\'ph\\');this.remove()">':'')+${JSON.stringify(svg("folder"))}+'<b>'+e(c)+'</b><span>'+I.filter(function(x){return x.cat===c}).length+' itens</span></button>'}).join('');
var dv=tab===1&&fk!=null;$('cg').style.display=dv?'none':'';$('fd').style.display=dv?'':'none';if(dv){var fl=I.filter(function(x){return x.cat===fk}),ix=S.categories.indexOf(fk);$('fdh').textContent=GY?'Treino '+String.fromCharCode(65+Math.max(0,ix))+' — '+fk:fk;$('l1').innerHTML=fl.length?fl.map(card).join(''):empty('Nada aqui ainda. Toque em + para adicionar.')}
if(AM&&!GY){var ob={},tot=0;I.forEach(function(x){if(!(x.kind==='Receita'||INC.test(x.cat||''))){var v=Number(x[AM.key])||0;ob[x.cat||'Geral']=(ob[x.cat||'Geral']||0)+v;tot+=v}});$('cg').innerHTML+='<div class="bg2"><b>Orçamento por categoria</b>'+S.categories.filter(function(c){return !INC.test(c)}).map(function(c){var v=ob[c]||0,lim=Number(localStorage.getItem(K+':b:'+c))||0,pc=lim?Math.round(v*100/lim):(tot?Math.round(v*100/tot):0);return '<div data-a="lim" data-k="'+e(c)+'"><b>'+e(c)+'</b><small> '+brl(v)+(lim?' de '+brl(lim)+(v>lim?' · ⚠ estourou':''):' · toque para definir limite')+'</small><div class="pb"><i class="'+(pc>100?'ov':'')+'" style="width:'+Math.min(100,pc)+'%"></i></div></div>'}).join('')+'</div>'}
$('chips').innerHTML=tab===0?['Todas'].concat(S.categories).map(function(c,i){var v=i?c:'';return '<button data-c="'+e(v)+'" class="'+(cat===v?'on':'')+'">'+e(c)+'</button>'}).join(''):'';
$('ins').innerHTML=insight();if(CK&&$('ckm')){var h0=f[0];$('ckm').innerHTML=h0?e(h0.title)+(TF&&h0[TF.key]?' · ⏱ '+e(h0[TF.key])+(/^\\d+$/.test(String(h0[TF.key]))?' min':''):'')+(PF&&h0[PF.key]?' · 🍽 '+e(h0[PF.key]):''):e(S.lead||'')}if(GY){var dn=I.filter(function(x){return (+x.sd||0)>=ns(x)}).length;$('gsum').textContent=(cat?cat+' · ':'')+f.length+' exercícios · ~'+Math.max(10,f.length*9)+' min';var dd=JSON.parse(localStorage.getItem(K+':d')||'[]');$('stk').textContent='🔥 '+dd.length+(dd.length===1?' dia':' dias')}$('hs').textContent=I.length+' '+(I.length===1?S.noun.toLowerCase():S.plural.toLowerCase());try{window.dispatchEvent(new CustomEvent('nx-drawn',{detail:{items:I,spec:S,days:JSON.parse(localStorage.getItem(K+':d')||'[]')}}))}catch(_){}}
function open(x,pre){cur=x;$('ft').textContent=x?'Editar':(S.ux&&S.ux.ritualTitle)||'Novo(a) '+S.noun.toLowerCase();$('del').style.display=x?'':'none';x=x||Object.assign({cat:cat||S.categories[0]},pre||{});
$('ff').innerHTML=S.fields.map(function(f){var v=e(x[f.key]);if(f.type==='long')return '<label>'+e(f.label)+'<textarea name="'+f.key+'">'+v+'</textarea></label>';if(f.type==='check')return '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="'+f.key+'"'+(x[f.key]?' checked':'')+'>'+e(f.label)+'</label>';if(f.type==='select')return '<label>'+e(f.label)+'<select name="'+f.key+'">'+(f.options&&f.options.length?f.options:['Baixa','Média','Alta']).map(function(o){return '<option'+(x[f.key]===o?' selected':'')+'>'+o+'</option>'}).join('')+'</select></label>';return '<label>'+e(f.label)+'<input name="'+f.key+'" type="'+(f.type==='number'?'number" step="any':f.type)+'" value="'+v+'"'+(f.key==='title'?' required'+(GY?' list="nx-exl"':''):'')+'></label>'}).join('')+'<label>Categoria<select name="cat">'+S.categories.map(function(c){return '<option'+(x.cat===c?' selected':'')+'>'+e(c)+'</option>'}).join('')+'</select></label>';
$('sh').classList.add('on');setTimeout(function(){var i=$('ff').querySelector('input,textarea');i&&i.focus()},50)}
function close(){$('sh').classList.remove('on');cur=null}
$('fm').onsubmit=function(ev){ev.preventDefault();var fd=new FormData($('fm')),o=cur||{id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),at:Date.now()};S.fields.concat([{key:'cat'}]).forEach(function(f){o[f.key]=f.type==='check'?fd.has(f.key):String(fd.get(f.key)||'').trim()});if(!cur)I.push(o);sv();close();draw()};
$('cx').onclick=close;$('sh').onclick=function(ev){if(ev.target===$('sh'))close()};$('del').onclick=function(){if(cur&&confirm('Apagar?')){I=I.filter(function(x){return x!==cur});sv();close();draw()}};
$('fab').onclick=function(){open(null)};document.body.addEventListener('change',function(ev){var t=ev.target;if(t.dataset&&t.dataset.a==='ld'){var c=t.closest('.c'),x=c&&I.find(function(y){return y.id===c.dataset.id});if(x){x.load=t.value.trim();sv();$('kpi').innerHTML=kpi()}}});$('q').oninput=draw;
document.body.addEventListener('click',function(ev){var t=ev.target.closest('[data-a],[data-c],[data-t]');if(!t)return;
if(t.dataset.t!=null){tab=+t.dataset.t;if(tab!==1)fk=null;document.querySelectorAll('.m-nav button').forEach(function(b){b.classList.toggle('on',b===t)});document.querySelectorAll('.s').forEach(function(s,i){s.classList.toggle('on',i===tab)});$('srw').style.display=tab===0?'':'none';if(!$('fab').dataset.dock)$('fab').style.display=tab<3?'':'none';draw();return}
if(t.dataset.c!=null&&!t.dataset.a){if(tab===1){fk=t.dataset.c;draw();window.scrollTo(0,0);return}cat=t.dataset.c;draw();return}
if(t.dataset.a==='bk'){fk=null;draw();return}
function gof(k){var n=document.querySelector('[data-t="1"]');n&&n.click();fk=k;draw();window.scrollTo(0,0)}
if(t.dataset.a==='fi'&&!ev.target.closest('button,input')){gof(t.dataset.k||S.categories[0]);return}
if(t.dataset.a==='eye'){document.body.classList.toggle('hid');return}if(t.dataset.a==='lim'){var lv=prompt('Limite mensal para '+t.dataset.k+' (R$)');if(lv!=null){localStorage.setItem(K+':b:'+t.dataset.k,String(parseFloat(lv.replace(',','.'))||0));draw()}return}
if(t.dataset.a==='new'){open(null,Object.assign({},t.dataset.kd?{kind:t.dataset.kd}:{},t.dataset.k?{cat:t.dataset.k}:{},t.dataset.q?{title:t.dataset.q}:{}));return}
if(t.dataset.a==='start'){if(GY){var p=I.find(function(x){return (+x.sd||0)<ns(x)})||I[0];gof(p?p.cat:S.categories[0]);return}var f0=document.querySelector('#l0 .c');f0&&f0.scrollIntoView({behavior:'smooth'});return}
if(t.dataset.a==='ckh'){var h1=I[0];h1?cook(h1):open(null);return}
if(t.dataset.a==='clear'){$('q').value='';cat='';draw();return}
var c=t.closest('.c'),x=c&&I.find(function(y){return y.id===c.dataset.id});if(!x)return;
if(t.dataset.a==='op')open(x);if(t.dataset.a==='ck'){cook(x);return}if(t.dataset.a==='sd'){var i=+t.dataset.i;x.sd=(+x.sd||0)>=i?i-1:i;x.done=x.sd>=ns(x);var td=new Date().toISOString().slice(0,10),dd=JSON.parse(localStorage.getItem(K+':d')||'[]');if(dd.indexOf(td)<0){dd.push(td);localStorage.setItem(K+':d',JSON.stringify(dd))}sv();draw();return}if(t.dataset.a==='rs'){var r=parseInt(x.rest)||60,tt=$('nx-toast');clearInterval(window.__rt);tt.classList.add('on');window.__rt=setInterval(function(){tt.textContent='Descanso: '+r+'s';if(r--<=0){clearInterval(window.__rt);tt.textContent='Bora, próxima série!';setTimeout(function(){tt.classList.remove('on')},1500)}},1000);return}if(t.dataset.a==='fv'){x.fav=!x.fav;sv();draw()}if(t.dataset.a==='tk'){x.done=!x.done;if(x.done)rec();sv();draw()}});
document.body.addEventListener('submit',function(ev){var f=ev.target;if(!f.dataset.sh)return;ev.preventDefault();var i=f.querySelector('input'),v=i.value.trim();if(!v)return;var a=JSON.parse(localStorage.getItem(K+':sh')||'[]');a.push({t:v,d:false});localStorage.setItem(K+':sh',JSON.stringify(a));draw()},true);
document.body.addEventListener('change',function(ev){var c=ev.target.dataset&&ev.target.dataset.shi;if(c==null)return;var a=JSON.parse(localStorage.getItem(K+':sh')||'[]');a[+c].d=ev.target.checked;localStorage.setItem(K+':sh',JSON.stringify(a))});
document.body.addEventListener('click',function(ev){var r=ev.target.closest('[data-shr]');if(!r)return;var a=JSON.parse(localStorage.getItem(K+':sh')||'[]');a.splice(+r.dataset.shr,1);localStorage.setItem(K+':sh',JSON.stringify(a));draw()});
var pn=$('pn');pn.value=localStorage.getItem(K+':n')||'';pn.oninput=function(){localStorage.setItem(K+':n',pn.value)};
$('ex').onclick=function(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(I,null,2)],{type:'application/json'}));a.download=S.brand+'.json';a.click()};
draw()})();
</script></body></html>`;
}

const DATA = /(<script type="application\/json" id="nx-cham">)([\s\S]*?)(<\/script>)/;
const flat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const unq = (s: string) => s.trim().replace(/^["“']+|["”'.!]+$/g, "").trim();

/** Editor universal do Camaleão: categorias, campos, rótulos, nome e cor — sem apagar dados salvos. */
export function editChameleon(html: string, prompt: string): { html: string; changes: string[] } | null {
  const m = html.match(DATA);
  if (!m) return null;
  let s: ChamSpec;
  try { s = JSON.parse(m[2]); } catch { return null; }
  const ch: string[] = [];
  const t = flat(prompt);
  let r: RegExpMatchArray | null;
  if ((r = prompt.match(/(?:mud\w*|troc\w*|renomei\w*|alter\w*)\s+(?:a\s+)?categoria\s+["“]?(.+?)["”]?\s+(?:para|pra|por)\s+["“]?(.+?)["”]?$/i))) {
    const i = s.categories.findIndex((c) => flat(c) === flat(unq(r![1])));
    if (i >= 0) { const nv = cap(unq(r[2])); ch.push(`Categoria "${s.categories[i]}" agora é "${nv}".`); s.categories[i] = nv; }
  } else if ((r = prompt.match(/(?:adicion\w*|cri\w*|inclu\w*|coloc\w*)\s+(?:a\s+|as\s+|uma\s+)?(?:nova\s+)?categorias?\s+(?:chamadas?\s+)?:?\s*(.+)$/i))) {
    for (const c of r[1].split(/,|;|\be\b/).map((x) => cap(unq(x))).filter((x) => x.length >= 2 && x.length <= 24)) if (!s.categories.some((y) => flat(y) === flat(c))) { s.categories.push(c); ch.push(`Categoria "${c}" adicionada.`); }
  } else if ((r = prompt.match(/(?:remov\w*|exclu\w*|apag\w*|tir\w*)\s+(?:a\s+)?categoria\s+["“]?(.+?)["”]?$/i))) {
    const n = s.categories.length; s.categories = s.categories.filter((c) => flat(c) !== flat(unq(r![1])));
    if (s.categories.length < n) ch.push(`Categoria "${unq(r[1])}" removida.`);
    if (!s.categories.length) s.categories = ["Geral"];
  }
  if ((r = prompt.match(/(?:adicion\w*|cri\w*|inclu\w*|coloc\w*)\s+(?:um\s+)?campo\s+(?:de\s+|chamado\s+)?["“]?([^"”\n,.]{2,30}?)["”]?(?:\s+(?:nas?|nos?|em)\b.*)?$/i))) {
    const label = cap(unq(r[1])); const key = "f_" + flat(label).replace(/[^a-z0-9]+/g, "_");
    const type: ChamField["type"] = /prioridade/i.test(label) ? "select" : /data|prazo|dia/i.test(label) ? "date" : /valor|pre[cç]o|quantidade|n[uú]mero/i.test(label) ? "number" : /conclu|feito|pronto/i.test(label) ? "check" : "text";
    if (!s.fields.some((f) => flat(f.label) === flat(label))) { s.fields.push({ key: type === "select" ? "prio" : key, label, type }); ch.push(`Campo "${label}" adicionado ao formulário.`); }
  }
  if ((r = prompt.match(/(?:mud\w*|troc\w*|renomei\w*|alter\w*)\s+(?:o\s+)?nome\s+(?:do\s+)?(?:app|aplicativo)\s+(?:para|pra)\s+["“]?(.+?)["”]?$/i))) { s.brand = unq(r[1]); ch.push(`Nome do app agora é "${s.brand}".`); }
  const col = [[/azul/, "#3b82f6"], [/verde/, "#22c55e"], [/vermelh/, "#ef4444"], [/laranja/, "#f97316"], [/amarel/, "#eab308"], [/rosa/, "#ec4899"], [/roxo|violeta|lilas/, "#8b5cf6"], [/preto/, "#18181b"], [/cinza/, "#6b7280"]] as Array<[RegExp, string]>;
  if (/\bcor\b/.test(t)) { const c = col.find(([rx]) => rx.test(t)); if (c) { s.color = c[1]; ch.push("Cor principal atualizada."); } }
  if (/\b(modo|tema)\s+escuro\b/.test(t)) ch.push("Tema escuro aplicado.");
  if (!ch.length) return null;
  let out = html.replace(DATA, (_a, o: string, _b: string, c: string) => o + JSON.stringify(s).replace(/</g, "\\u003c") + c)
    .replace(/--a:#[0-9a-f]{3,8}/i, `--a:${s.color}`).replace(/<title>[^<]*<\/title>/, `<title>${esc(s.brand)}</title>`);
  if (/\b(modo|tema)\s+escuro\b/.test(t)) out = out.replace(/<style id="nx-edit-v2">[\s\S]*?<\/style>/, `<style id="nx-edit-v2">:root{--bg:#0b0b0d;--sf:#18181b;--tx:#f4f4f5;--mu:#a1a1aa;--ln:#27272a}</style>`);
  return { html: out, changes: ch };
}
