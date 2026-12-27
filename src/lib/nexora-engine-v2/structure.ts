import { applyEntityInstructions, declaredScreens, entityContext, nativeRoutes, requestedDashboard, statusOptions } from "./saas/prompt-rules";
import { isActor, isEntityName, naturalEntities, selectionFields } from "./saas/natural-structure";
import { structurePrompt } from "./saas/prompt-layers";
/** Estrutura SaaS: (1) requisitos semânticos → (2) SQL+RLS por entidade → (3) rotas reais → (4) componentes (form/lista/KPI). Regras puras, determinísticas. */
export type FieldType = "text" | "email" | "phone" | "number" | "money" | "date" | "datetime" | "status" | "longtext" | "calc";
export type Field = { name: string; label: string; type: FieldType; required: boolean; options?: string[]; expr?: string };
export type EntityView = "table" | "kanban" | "cards" | "master_detail" | "timeline" | "calendar" | "pos";
export type Entity = { slug: string; label: string; singular: string; fields: Field[]; view?: EntityView };
export type DashWidget = { entity: string; kind: "by_status" | "sum_money" | "funnel"; title: string };
/** Capacity of one generated SaaS; anything beyond is reported (`overflow`), never silently dropped or a reason to fail. */
export const MAX_ENTITIES = 16, MAX_FIELDS = 20;
export type Overflow = { entities: string[]; fields: Array<{ entity: string; fields: string[] }> };
export type Requirements = { entities: Entity[]; overflow?: Overflow; dash?: DashWidget[]; tables?: Record<string, string>; routes: Array<{ path: string; view: string; label: string; auth: boolean }> };

const F = (label: string, type: FieldType = "text", required = false, options?: string[]): Field => ({ name: slugify(label), label, type, required, options });
const ST = (...o: string[]) => F("Status", "status", true, o);

/** Léxico: sinônimos → entidade canônica com campos padrão. */
const LEXICON: Array<{ re: RegExp; slug: string; label: string; singular: string; fields: Field[] }> = [
  { re: /\b(pacientes?)\b/i, slug: "pacientes", label: "Pacientes", singular: "Paciente", fields: [F("Nome", "text", true), F("E-mail", "email"), F("Telefone", "phone"), F("Nascimento", "date"), ST("Ativo", "Inativo")] },
  { re: /\b(clientes?|contatos?)\b/i, slug: "clientes", label: "Clientes", singular: "Cliente", fields: [F("Nome", "text", true), F("E-mail", "email"), F("Telefone", "phone"), ST("Ativo", "Inativo")] },
  { re: /\b(leads?|prospec\w*|oportunidades?)\b/i, slug: "leads", label: "Leads", singular: "Lead", fields: [F("Empresa", "text", true), F("Contato"), F("Telefone", "phone"), F("Valor estimado", "money"), ST("Novo", "Em contato", "Proposta", "Ganho", "Perdido")] },
  { re: /\b(agendamentos?|agenda|consultas?|sess[oõ]es|reservas?|hor[aá]rios marcados)\b/i, slug: "agendamentos", label: "Agendamentos", singular: "Agendamento", fields: [F("Título", "text", true), F("Data e hora", "datetime", true), F("Responsável"), ST("Agendado", "Confirmado", "Concluído", "Cancelado")] },
  { re: /\b(tarefas?|to-dos?|todo list|atividades?|kanban)\b/i, slug: "tarefas", label: "Tarefas", singular: "Tarefa", fields: [F("Título", "text", true), F("Prazo", "date"), F("Descrição", "longtext"), ST("A fazer", "Fazendo", "Feito")] },
  { re: /\b(projetos?)\b/i, slug: "projetos", label: "Projetos", singular: "Projeto", fields: [F("Nome", "text", true), F("Prazo", "date"), F("Orçamento", "money"), ST("Planejado", "Em andamento", "Concluído")] },
  { re: /\b(produtos?|estoque|invent[aá]rio)\b/i, slug: "produtos", label: "Produtos", singular: "Produto", fields: [F("Nome", "text", true), F("Preço", "money", true), F("Estoque", "number"), ST("Ativo", "Inativo")] },
  { re: /\b(pedidos?|vendas?|ordens? de servi[cç]o)\b/i, slug: "pedidos", label: "Pedidos", singular: "Pedido", fields: [F("Cliente", "text", true), F("Valor", "money", true), F("Data", "date"), ST("Aberto", "Pago", "Entregue", "Cancelado")] },
  { re: /\b(faturas?|cobran[cç]as?|recebimentos?|pagamentos? recebidos|financeiro|receitas?)\b/i, slug: "lancamentos", label: "Financeiro", singular: "Lançamento", fields: [F("Descrição", "text", true), F("Valor", "money", true), F("Vencimento", "date"), F("Tipo", "status", true, ["Receita", "Despesa"]), ST("Pendente", "Pago", "Atrasado")] },
  { re: /\b(alunos?|estudantes?)\b/i, slug: "alunos", label: "Alunos", singular: "Aluno", fields: [F("Nome", "text", true), F("E-mail", "email"), F("Turma"), ST("Matriculado", "Trancado", "Formado")] },
  { re: /\b(funcion[aá]rios?|colaboradores?|equipe|profissionais)\b/i, slug: "equipe", label: "Equipe", singular: "Membro", fields: [F("Nome", "text", true), F("Cargo"), F("E-mail", "email"), ST("Ativo", "Afastado")] },
  { re: /\b(fornecedores?)\b/i, slug: "fornecedores", label: "Fornecedores", singular: "Fornecedor", fields: [F("Nome", "text", true), F("CNPJ"), F("Telefone", "phone"), ST("Ativo", "Inativo")] },
  { re: /\b(contratos?)\b/i, slug: "contratos", label: "Contratos", singular: "Contrato", fields: [F("Título", "text", true), F("Valor", "money"), F("Início", "date"), F("Fim", "date"), ST("Rascunho", "Assinado", "Encerrado")] },
  { re: /\b(prontu[aá]rios?|anota[cç][oõ]es cl[ií]nicas|evolu[cç][aã]o)\b/i, slug: "prontuarios", label: "Prontuários", singular: "Registro", fields: [F("Paciente", "text", true), F("Data", "date", true), F("Anotação", "longtext", true)] },
  { re: /\b(chamados?|tickets?|suporte)\b/i, slug: "chamados", label: "Chamados", singular: "Chamado", fields: [F("Assunto", "text", true), F("Descrição", "longtext"), F("Prioridade", "status", true, ["Baixa", "Média", "Alta"]), ST("Aberto", "Em atendimento", "Resolvido")] },
  { re: /\b(im[oó]veis|im[oó]vel)\b/i, slug: "imoveis", label: "Imóveis", singular: "Imóvel", fields: [F("Endereço", "text", true), F("Valor", "money"), ST("Disponível", "Reservado", "Vendido")] },
];

export function slugify(s: string): string {
  const value = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "campo";
  return (/^\d/.test(value) ? `f_${value}` : value).slice(0, 40);
}

export function guessType(label: string): FieldType {
  const l = label.toLowerCase();
  if (/e-?mail/.test(l)) return "email";
  if (/telefone|celular|whats/.test(l)) return "phone";
  if (/valor|pre[cç]o|or[cç]amento|sal[aá]rio|total|custo|di[aá]ria|honor[aá]rio|saldo|mensalidade/.test(l)) return "money";
  if (/data e hora|hor[aá]rio/.test(l)) return "datetime";
  if (/data|nascimento|prazo|vencimento|in[ií]cio|fim|emiss[aã]o|^dia d[aeo]\b|^retirada$|^devolu[cç][aã]o$/.test(l)) return "date";
  if (/quantidade|estoque|\bidade\b|\bdias\b|\bhoras\b|\bkm\b|quartos|s[eé]ries|repeti|parcelas|meses|percentual|^ano$|^nota$|progresso|carga/.test(l)) return "number";
  if (/status|situa[cç][aã]o/.test(l)) return "status";
  if (/descri|observa|anota|notas?|queixa|conduta|laudo|evolu[cç][aã]o|diagn[oó]stico/.test(l)) return "longtext";
  return "text";
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const samePlain = (a: string, b: string) => slugify(a) === slugify(b);
/** Owner names stay whole; only a product introduction before the first list connector is removed. */
function declaredName(source: string): string {
  return source.trim()
    .replace(/^.*?\b(?:saas|sistema|plataforma|software|aplicativo|app|crie|criar)\b.*?\b(?:com|e|incluindo|contendo)\s+/i, "")
    .replace(/^.*?\b(?:cadastrar|guardar|registrar|anotar|controlar|gerenciar|salvar|acompanhar)\s+(?:(?:todos\s+|todas\s+)?(?:os|as|o|a|meus|minhas|meu|minha|nossos|nossas)\s+)?/i, "")
    .replace(/^(?:(?:e|com|os|as)\s+)?(?:(?:cadastros?|gest[aã]o|controle|m[oó]dulos?)\s+(?:de\s+)?)?/i, "").trim();
}

/** Prose examples/operational explanations are not literal column declarations. */
function parentheticalDeclaration(prefix: string, body: string): boolean {
  const context = prefix.split(/\b(?:para|por)\b/i);
  if (context.length > 1 && !/\b(?:com|cadastros?|gest[aã]o|controle|m[oó]dulos?|campos)\b/i.test(context.at(-1) ?? "")) return false;
  return !/(?:^|[,;])[^,;]*\/[^,;]*\b(?:com|sem)\s+/i.test(body);
}

/** Campos explícitos: "Clientes (nome, e-mail, telefone)" ou "cadastro de clientes com nome, e-mail e telefone". */
function explicitFields(prompt: string, word: string): Field[] | null {
  const w = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parenthetical = prompt.match(new RegExp(`${w}\\s*\\(([^)]{2,200})\\)`, "i"));
  const m = parenthetical && parentheticalDeclaration(prompt.slice(0, parenthetical.index).split(/[.;\n]/).at(-1) ?? "", parenthetical[1] ?? "")
    ? parenthetical : prompt.match(new RegExp(`${w}\\s+com\\s+(?:os\\s+campos\\s+)?([^.;\\n]{2,200})`, "i"));
  if (!m) return null;
  const parts = m[1].split(/,|\s+e\s+/).map((p) => p.trim().replace(/^(o|a|os|as|seu|sua)\s+/i, "")).filter((p) => p && p.length <= 40);
  if (parts.length < 2) return null;
  return readFields(parts.join(", "));
}

/** Compound names singularize their head word: "Projetos de vídeo" → "Projeto de vídeo". */
function singularOf(label: string): string {
  const one = (w: string) => w.replace(/(?:ões)$/i, "ão").replace(/(?:ens)$/i, "em").replace(/(?:is)$/i, "l").replace(/([rz])es$/i, "$1").replace(/s$/i, "");
  const at = label.search(/\s+(?:de|da|do|das|dos|para|por|em)\s/i);
  return at > 0 ? one(label.slice(0, at)) + label.slice(at) : one(label);
}
/** Explicit fields only; options are literals, never invented stages. */
function readFields(source: string): Field[] {
  const split = source.split(/,|\s+e\s+(?!hora\b)/i).map((s) => s.trim()).filter(Boolean);
  // "Status: A, B, C": comma-separated options stay with their field until the next "Label:" part.
  const parts: string[] = [];
  let open = false, strict = false;
  const fieldish = (v: string) => guessType(v) !== "text" || /^(?:nome|t[ií]tulo|descri[cç][aã]o|observa[cç]|endere[cç]o|cpf|cnpj|cliente|respons[aá]vel|c[oó]digo|fotos?|anexos?)\b/i.test(v);
  for (const part of split) {
    const last = parts.length - 1;
    // "Formato: 16:9, 9:16": a bare ratio after a ratio option is another option, never a field named "9:16".
    if (last >= 0 && /^\d{1,2}:\d{1,2}$/.test(part) && /(?::\s*|\/\s*)\d{1,2}:\d{1,2}$/.test(parts[last] ?? "")) { parts[last] = `${parts[last]} / ${part}`; continue; }
    if (open && last >= 0 && !part.includes(":") && !part.includes("=") && (strict || !fieldish(part))) { parts[last] = `${parts[last]} / ${part}`; continue; }
    const opt = part.match(/^([^:]{2,40}):\s*(.+)$/);
    // Workflow labels keep every following item; other text labels ("Tipo: Casa, Apartamento") stop at the next field-looking word.
    strict = !!opt && /^(?:status|etapas?|situa[cç][aã]o|fase|est[aá]gio|prioridade)\b/i.test(opt[1]?.trim() ?? "");
    open = !!opt && statusOptions(opt[2] ?? "").length < 2 && (strict || guessType(opt[1]?.trim() ?? "") === "text");
    parts.push(part);
  }
  return parts.flatMap((part, i) => {
    if (part.includes("=")) return [];
    const opt = part.match(/^([^:]{2,40}):\s*(.+)$/);
    const label = cap((opt?.[1] ?? part).replace(/\s*\(R\$\)\s*/g, "").replace(/\s*\*$/, "").replace(/_+/g, " ").trim());
    if (label.length > 40) return [];
    const options = opt ? statusOptions(opt[2] ?? "") : [];
    const guessed = guessType(label), type: FieldType = options.length >= 2 ? "status" : guessed === "status" ? "text" : guessed;
    return [{ name: slugify(label), label, type, required: i === 0 || /\*|obrigat[oó]rio/i.test(part), ...(options.length >= 2 ? { options } : {}) }];
  });
}

/** (1) Parser semântico: entende sinônimos e campos explícitos; nada fora do prompt é inventado como entidade. */
/** Entidades declaradas: "Leitos (número, ala, status)" — o prompt é a autoridade. */
export function declaredEntities(prompt: string): Entity[] {
  prompt = structurePrompt(prompt);
  const out: Entity[] = [];
  for (const m of prompt.matchAll(/([A-Za-zÀ-ú][A-Za-zÀ-ú0-9 -]{2,60}?)\s*\(([^()]{2,2000})\)/g)) {
    if (!parentheticalDeclaration(m[1] ?? "", m[2] ?? "")) continue;
    const words = declaredName(m[1]?.split(/[:,;.]/).pop() ?? "");
    if (!words || !isEntityName(words) || words.split(/\s+/).length > 6 || /(?:^|\s)(?:status|situa[cç][aã]o|etapas?|fase|tipo|prioridade|est[aá]gio)$/i.test(words)) continue;
    // Requisito técnico/visual não é cadastro: "Totalmente responsivo (desktop, mobile)" nunca vira tela.
    if (/responsiv|mobile|desktop|dark|tema|layout|visual|interface|navega|design|cores?\b|fonte|tipografia|suporte|performance|seguran|identidade/i.test(words)) continue;
    const fields = readFields(m[2] ?? "");
    if (fields.length < 2) continue;
    const lx = LEXICON.find((l) => samePlain(l.label, words));
    const label = lx ? lx.label : cap(words.toLowerCase());
    const slug = lx && label === lx.label ? lx.slug : slugify(words);
    if (out.some((e) => e.slug === slug)) continue;
    const flow = fields.find((f) => f.type === "status" && (f.options?.length ?? 0) >= 3 && /etapa|fase|est[aá]gio|pipeline|andamento|fluxo/i.test(f.label)); // categoria (plano, tipo) não é fluxo
    out.push({ slug, label, singular: lx && label === lx.label ? lx.singular : singularOf(label), fields: dedupeFields(fields), ...(flow ? { view: "kanban" as const } : {}) });
  }
  // Numbered or plain entity headings with literal field lists; prose is not a field.
  for (const m of prompt.matchAll(/^(?:\s*(?:#{1,6}\s*|\d+[.)]\s*))?([A-Za-zÀ-ú][A-Za-zÀ-ú0-9 -]{2,50})\s*:\s*(?:\n|campos\s*:)/gim)) {
    const rawLabel = m[1]?.trim();
    if (!rawLabel || !isEntityName(rawLabel) || /objetivo|identidade|regras|estrutura|telas|campos|dashboard|painel|colunas|etapas|recursos|apresenta|^(?:cadastros?|m[oó]dulos?|entidades?|tabelas?|funcionalidades?)$/i.test(rawLabel.trim())) continue;
    const context = entityContext(prompt, rawLabel);
    const inline = context.match(/campos\s*:\s*([^\n.]+)/i)?.[1];
    const bullet = [...context.matchAll(/^\s*[-*]\s+([^\n:]{2,40})\s*$/gm)].map((x) => x[1] ?? "").join(", ");
    const fields = readFields(inline ?? bullet);
    if (fields.length < 2) continue;
    const lx = LEXICON.find((l) => samePlain(l.label, rawLabel));
    const label = lx ? lx.label : cap(rawLabel.toLowerCase());
    const slug = lx && label === lx.label ? lx.slug : slugify(rawLabel);
    if (!out.some((e) => e.slug === slug)) out.push({ slug, label, singular: lx?.singular ?? singularOf(label), fields: dedupeFields(fields) });
  }
  return out.map((e) => applyEntityInstructions(prompt, e));
}

/** (1) Parser semântico: entende sinônimos e campos explícitos; nada fora do prompt é inventado como entidade. */
export function parseRequirements(prompt: string): Requirements {
  // "SaaS chamado X" é nome, não entidade "Chamados".
  const text = structurePrompt(prompt).replace(/\b(chamad[oa]s?|denominad[oa])\s+(?=[A-ZÀ-Ú"“])/g, "nome ");
  const declared = declaredEntities(text);
  const spans: Array<[number, number]> = [];
  const prose = naturalEntities(text, readFields, slugify, spans).filter((e) => !declared.some((d) => slugify(d.singular) === slugify(e.singular)));
  // A word already read as part of a prose record, or naming who acts, is never a second cadastro.
  const free = (re: RegExp) => !prose.length || [...text.matchAll(new RegExp(re.source, "gi"))].some((m) => { const at = m.index ?? 0; return !spans.some(([a, b]) => at >= a && at < b) && !isActor(text, at + m[0].length); });
  const entities: Entity[] = [...declared, ...prose];
  // A lexicon word that only appears inside a declared record's own name ("Projetos" in "Projetos de Vídeo") or a listed screen is not a second cadastro.
  const named = [...declared.flatMap((d) => [d.label, d.singular]), ...declaredScreens(text)].filter((n) => n.length > 2).flatMap((n) => { const out: Array<[number, number]> = []; const low = text.toLowerCase(), k = n.toLowerCase(); for (let at = low.indexOf(k); at >= 0; at = low.indexOf(k, at + 1)) { const open = /^\s*\(/.exec(low.slice(at + k.length)), close = open ? low.indexOf(")", at + k.length) : -1; out.push([at, close > 0 ? close + 1 : at + k.length]); } return out; });
  // Bulleted fields under a declared heading ("- Cliente") are that record's columns, not another cadastro.
  for (const m of text.matchAll(/^[ \t]*[-*•][ \t]+([^\n:]{2,40})[ \t]*$/gm)) if (declared.some((d) => d.fields.some((f) => samePlain(f.label, (m[1] ?? "").trim())))) named.push([m.index ?? 0, (m.index ?? 0) + m[0].length]);
  const outside = (re: RegExp) => !named.length || [...text.matchAll(new RegExp(re.source, "gi"))].some((m) => { const at = m.index ?? 0; return !named.some(([a, b]) => at >= a && at < b); });
  if (declared.length < 2) for (const lx of LEXICON) {
    const m = text.match(lx.re);
    if (!m || entities.some((e) => e.slug === lx.slug || slugify(e.singular) === slugify(lx.singular) || samePlain(e.label, m[1] ?? "") || samePlain(e.singular, m[1] ?? "")) || !free(lx.re) || !outside(lx.re)) continue;
    const fields = explicitFields(text, m[1]) ?? lx.fields.map((f) => ({ ...f, options: f.options?.slice() }));
    // The owner's own plural word is the visible name; the lexicon only lends default fields.
    const own = /s$/i.test(m[1] ?? "") && !samePlain(m[1] ?? "", lx.label) ? cap((m[1] ?? "").toLowerCase()) : null;
    entities.push({ slug: lx.slug, label: own ?? lx.label, singular: own ? singularOf(own) : lx.singular, fields: dedupeFields(fields) });
  }
  // Entidades arbitrárias: "cadastro/gestão/controle de X" — qualquer nome que o usuário citar.
  // "gestão de motoristas, veículos e entregas": every plural noun of the list is a cadastro the owner named.
  const listed: Array<{ 1: string; index: number }> = [];
  for (const m of text.matchAll(/\b(?:cadastros?|gest[aã]o|controle|m[oó]dulo|lista|registro)\s+de\s+([a-zà-ú]{3,30}s(?:\s*,\s*[a-zà-ú]{3,30}s)*(?:\s+e\s+[a-zà-ú]{3,30}s)?)\b/gi)) for (const w of (m[1] ?? "").split(/\s*,\s*|\s+e\s+/)) if (w) listed.push({ 1: w, index: m.index ?? 0 });
  if (declared.length < 2) for (const m of listed) {
    const slug = slugify(m[1]);
    if (entities.some((e) => e.slug === slug) || spans.some(([a, b]) => (m.index ?? 0) >= a && (m.index ?? 0) < b) || LEXICON.some((lx) => lx.re.test(m[1])) || /^(dados|informa|usu[aá]rios$)/.test(slug)) continue;
    const label = cap(m[1].toLowerCase());
    const fields = explicitFields(text, m[1]) ?? [F("Nome", "text", true), F("Descrição", "longtext"), ST("Ativo", "Inativo")];
    entities.push({ slug, label, singular: label.replace(/(?:ões)$/i, "ão").replace(/s$/i, ""), fields: dedupeFields(fields) });
  }
  // Cadastro único declarado "X (campo, campo)" sem nada no léxico: usa o que o usuário escreveu.
  if (!entities.length && declared[0]) entities.push(declared[0]);
  const selected = entities.slice(0, MAX_ENTITIES).map((e) => applyEntityInstructions(text, e));
  const overflow: Overflow = { entities: entities.slice(MAX_ENTITIES).map((e) => e.label), fields: [] };
  for (const e of selected) if (e.fields.length > MAX_FIELDS) { overflow.fields.push({ entity: e.label, fields: e.fields.slice(MAX_FIELDS).map((f) => f.label) }); e.fields = e.fields.slice(0, MAX_FIELDS); }
  selectionFields(selected, text, slugify);
  for (const e of selected) e.fields.push(...formulasFor(text, e.fields).slice(0, MAX_FIELDS - e.fields.length));
  return { entities: selected, routes: nativeRoutes(text, selected), dash: requestedDashboard(text, selected), ...(overflow.entities.length || overflow.fields.length ? { overflow } : {}) };
}

/** Compila apenas aritmética e referências explícitas a campos numéricos. Retorna null para qualquer sintaxe inválida. */
export function compileFormula(rhs: string, fields: Field[]): string | null {
  const byName = new Map(fields.map((f) => [slugify(f.label), f]));
  for (const f of fields) byName.set(slugify(f.name), f);
  // Também aceita apenas a representação canônica emitida por esta função, para auditoria posterior.
  const source = rhs.replace(/\(\+o\.([a-z][a-z0-9_]*)\|\|0\)/g, "$1");
  const tokens: string[] = [];
  let at = 0;
  const tokenRe = /^(?:\d+(?:[.,]\d+)?|[A-Za-zÀ-ú][A-Za-zÀ-ú ]*[A-Za-zÀ-ú]|[A-Za-zÀ-ú]|[()+*/-])/;
  while (at < source.length) {
    if (/\s/.test(source[at] ?? "")) { at++; continue; }
    const m = source.slice(at).match(tokenRe);
    if (!m) return null;
    tokens.push(m[0].trim());
    at += m[0].length;
  }
  if (!tokens.length) return null;
  let i = 0;
  const primary = (): string | null => {
    const t = tokens[i];
    if (t === "+" || t === "-") { i++; const v = primary(); return v === null ? null : t + "(" + v + ")"; }
    if (t === "(") { i++; const v = expression(); if (v === null || tokens[i] !== ")") return null; i++; return "(" + v + ")"; }
    if (!t) return null;
    i++;
    if (/^\d/.test(t)) return String(Number(t.replace(",", ".")));
    const field = byName.get(slugify(t));
    if (!field || !["number", "money", "calc"].includes(field.type)) return null;
    return "(+o." + field.name + "||0)";
  };
  const product = (): string | null => {
    let left = primary();
    if (left === null) return null;
    while (tokens[i] === "*" || tokens[i] === "/") {
      const op = tokens[i++]!, right = primary();
      if (right === null) return null;
      left = "(" + left + op + right + ")";
    }
    return left;
  };
  const expression = (): string | null => {
    let left = product();
    if (left === null) return null;
    while (tokens[i] === "+" || tokens[i] === "-") {
      const op = tokens[i++]!, right = product();
      if (right === null) return null;
      left = "(" + left + op + right + ")";
    }
    return left;
  };
  const compiled = expression();
  if (compiled === null || i !== tokens.length) return null;
  return compiled;
}

/** Fórmulas do prompt: "Total = Valor * Quantidade". */
export function formulasFor(prompt: string, fields: Field[]): Field[] {
  const out: Field[] = [];
  const byName = new Set(fields.map((f) => slugify(f.label)));
  for (const m of prompt.matchAll(/([A-Za-zÀ-ú][A-Za-zÀ-ú ]{1,30}?)\s*=\s*([A-Za-zÀ-ú0-9 .,+\-*/()]{3,120})/g)) {
    const name = slugify(m[1]);
    if (byName.has(name) || out.some((f) => f.name === name)) continue;
    let rhs = m[2].trim().replace(/[.,;:]+$/, "");
    while ((rhs.match(/\\)/g)?.length ?? 0) > (rhs.match(/\\(/g)?.length ?? 0)) rhs = rhs.replace(/\\)[^)]*$/, "").trim();
    const expr = compileFormula(rhs, [...fields, ...out]);
    if (!expr) continue;
    out.push({ name, label: cap(m[1].trim()), type: "calc", required: false, expr });
  }
  return out;
}

function dedupeFields(fs: Field[]): Field[] {
  const seen = new Set<string>(["id", "user_id", "created_at"]);
  return fs.filter((f) => !seen.has(f.name) && (seen.add(f.name), true));
}

const SQLT: Record<FieldType, string> = { text: "text", email: "text", phone: "text", longtext: "text", status: "text", number: "integer", money: "numeric(14,2)", date: "date", datetime: "timestamptz", calc: "numeric(18,4)" };
const ident = (s: string) => { if (!/^[a-z][a-z0-9_]{0,62}$/.test(s)) throw new Error("BAD_IDENT:" + s); return s; };
const lit = (s: string) => "'" + s.replace(/'/g, "''") + "'";

/** (2) SQL tipado por entidade, RLS por dono, sem acesso anônimo. Prefixo isolado por projeto. */
export function compileEntitySchema(projectSlug: string, entities: Entity[]): string {
  if (!entities.length) return "";
  const p = ident("sx_" + slugify(projectSlug).slice(0, 24));
  const out: string[] = [];
  for (const e of entities) {
    const n = `public.${ident(p + "_" + e.slug)}`;
    const cols = e.fields.map((f) => {
      const col = /^[a-z]/.test(f.name) ? f.name : "f_" + f.name;
      let d = `${ident(col)} ${SQLT[f.type]}${f.required ? " not null" : ""}`;
      if (f.type === "status" && f.options?.length) d += ` check (${col} in (${f.options.map(lit).join(", ")}))`;
      if (f.type === "money" || f.type === "number") d += ` check (${col} >= 0)`;
      return d;
    });
    out.push(
      `create table if not exists ${n} (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid(), ${cols.join(", ")}, created_at timestamptz not null default now());`,
      `grant select, insert, update, delete on ${n} to authenticated;`, `grant select, insert, update, delete on ${n} to service_role;`,
      `alter table ${n} enable row level security;`,
      `create policy "${e.slug}_own" on ${n} for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);`,
      `create index if not exists ${ident(p + "_" + e.slug + "_uidx")} on ${n} (user_id, created_at desc);`,
    );
  }
  return out.join("\n");
}
