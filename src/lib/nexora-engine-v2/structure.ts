import { ICON_RUNTIME } from "./saas/art-direction";
/** Estrutura SaaS: (1) requisitos semânticos → (2) SQL+RLS por entidade → (3) rotas reais → (4) componentes (form/lista/KPI). Regras puras, determinísticas. */
export type FieldType = "text" | "email" | "phone" | "number" | "money" | "date" | "datetime" | "status" | "longtext" | "calc";
export type Field = { name: string; label: string; type: FieldType; required: boolean; options?: string[]; expr?: string };
export type EntityView = "table" | "kanban" | "cards";
export type Entity = { slug: string; label: string; singular: string; fields: Field[]; view?: EntityView };
export type DashWidget = { entity: string; kind: "by_status" | "sum_money" | "funnel"; title: string };
export type Requirements = { entities: Entity[]; dash?: DashWidget[]; tables?: Record<string, string>; routes: Array<{ path: string; view: string; label: string; auth: boolean }> };

const F = (label: string, type: FieldType = "text", required = false, options?: string[]): Field => ({ name: slugify(label), label, type, required, options });
const ST = (...o: string[]) => F("Status", "status", true, o);

/** Léxico: sinônimos → entidade canônica com campos padrão. */
const LEXICON: Array<{ re: RegExp; slug: string; label: string; singular: string; fields: Field[] }> = [
  { re: /\b(pacientes?)\b/i, slug: "pacientes", label: "Pacientes", singular: "Paciente", fields: [F("Nome", "text", true), F("E-mail", "email"), F("Telefone", "phone"), F("Nascimento", "date"), ST("Ativo", "Inativo")] },
  { re: /\b(clientes?|contatos?)\b/i, slug: "clientes", label: "Clientes", singular: "Cliente", fields: [F("Nome", "text", true), F("E-mail", "email"), F("Telefone", "phone"), ST("Ativo", "Inativo")] },
  { re: /\b(leads?|prospec\w*|oportunidades?)\b/i, slug: "leads", label: "Leads", singular: "Lead", fields: [F("Empresa", "text", true), F("Contato"), F("Telefone", "phone"), F("Valor estimado", "money"), ST("Novo", "Em contato", "Proposta", "Ganho", "Perdido")] },
  { re: /\b(agendamentos?|agenda|consultas?|sess[oõ]es|reservas?|hor[aá]rios marcados)\b/i, slug: "agendamentos", label: "Agendamentos", singular: "Agendamento", fields: [F("Título", "text", true), F("Data e hora", "datetime", true), F("Responsável"), ST("Agendado", "Confirmado", "Concluído", "Cancelado")] },
  { re: /\b(tarefas?|to-?dos?|atividades?|kanban)\b/i, slug: "tarefas", label: "Tarefas", singular: "Tarefa", fields: [F("Título", "text", true), F("Prazo", "date"), F("Descrição", "longtext"), ST("A fazer", "Fazendo", "Feito")] },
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
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "campo";
}

function guessType(label: string): FieldType {
  const l = label.toLowerCase();
  if (/e-?mail/.test(l)) return "email";
  if (/telefone|celular|whats/.test(l)) return "phone";
  if (/valor|pre[cç]o|or[cç]amento|sal[aá]rio|total|custo|di[aá]ria|honor[aá]rio|saldo|mensalidade/.test(l)) return "money";
  if (/data e hora|hor[aá]rio/.test(l)) return "datetime";
  if (/data|nascimento|prazo|vencimento|in[ií]cio|fim|emiss[aã]o/.test(l)) return "date";
  if (/quantidade|estoque|\bidade\b|^n[uú]mero$|\bdias\b|\bhoras\b|\bkm\b|quartos|s[eé]ries|repeti|parcelas|meses|percentual|^ano$|^nota$|progresso|carga/.test(l)) return "number";
  if (/status|situa[cç][aã]o/.test(l)) return "status";
  if (/descri|observa|anota|notas?/.test(l)) return "longtext";
  return "text";
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Campos explícitos: "Clientes (nome, e-mail, telefone)" ou "cadastro de clientes com nome, e-mail e telefone". */
function explicitFields(prompt: string, word: string): Field[] | null {
  const w = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = prompt.match(new RegExp(`${w}\\s*\\(([^)]{2,200})\\)`, "i")) ?? prompt.match(new RegExp(`${w}\\s+com\\s+(?:os\\s+campos\\s+)?([^.;\\n]{2,200})`, "i"));
  if (!m) return null;
  const parts = m[1].split(/,|\s+e\s+/).map((p) => p.trim().replace(/^(o|a|os|as|seu|sua)\s+/i, "")).filter((p) => p && p.length <= 40);
  if (parts.length < 2) return null;
  return parts.map((p, i) => ({ name: slugify(p), label: cap(p), type: guessType(p), required: i === 0 }));
}

/** (1) Parser semântico: entende sinônimos e campos explícitos; nada fora do prompt é inventado como entidade. */
/** Entidades declaradas: "Leitos (número, ala, status)" — o prompt é a autoridade. */
function declaredEntities(prompt: string): Entity[] {
  const out: Entity[] = [];
  for (const m of prompt.matchAll(/([A-Za-zÀ-ú][A-Za-zÀ-ú -]{2,60}?)\s*\(([^()]{2,300})\)/g)) {
    const words = m[1].split(/[:,;.]/).pop()!.trim().replace(/^(e|de|da|do|os|as|com|módulos?|cadastros?)\s+/i, "").trim();
    if (!words || words.split(/\s+/).length > 3) continue;
    // Requisito técnico/visual não é cadastro: "Totalmente responsivo (desktop, mobile)" nunca vira tela.
    if (/responsiv|mobile|desktop|dark|tema|layout|visual|interface|navega|design|cores?\b|fonte|tipografia|suporte|performance|seguran|identidade/i.test(words)) continue;
    const parts = m[2].split(",").map((p) => p.trim()).filter((p) => p && !p.includes("=") && p.length <= 40);
    if (parts.length < 2) continue;
    const lx = LEXICON.find((l) => l.re.test(words));
    const label = lx && lx.re.exec(words)?.[0].length === words.length ? lx.label : cap(words.toLowerCase());
    const slug = lx && label === lx.label ? lx.slug : slugify(words);
    if (out.some((e) => e.slug === slug)) continue;
    const fields = parts.map((p, i) => ({ name: slugify(p), label: cap(p), type: /^status$/i.test(p) ? "status" as FieldType : guessType(p), required: i === 0, options: /^status$/i.test(p) ? ["Ativo", "Em andamento", "Concluído"] : undefined }));
    out.push({ slug, label, singular: lx && label === lx.label ? lx.singular : label.replace(/(?:ões)$/i, "ão").replace(/(?:is)$/i, "l").replace(/s$/i, ""), fields: dedupeFields(fields) });
  }
  return out;
}

/** (1) Parser semântico: entende sinônimos e campos explícitos; nada fora do prompt é inventado como entidade. */
export function parseRequirements(prompt: string): Requirements {
  // "SaaS chamado X" é nome, não entidade "Chamados".
  const text = prompt.replace(/\b(chamad[oa]s?|denominad[oa])\s+(?=[A-ZÀ-Ú"“])/g, "nome ");
  const declared = declaredEntities(text);
  const entities: Entity[] = declared.length >= 2 ? declared : [];
  if (!entities.length) for (const lx of LEXICON) {
    const m = text.match(lx.re);
    if (!m || entities.some((e) => e.slug === lx.slug)) continue;
    const fields = explicitFields(text, m[1]) ?? lx.fields.map((f) => ({ ...f, options: f.options?.slice() }));
    entities.push({ slug: lx.slug, label: lx.label, singular: lx.singular, fields: dedupeFields(fields) });
  }
  // Entidades arbitrárias: "cadastro/gestão/controle de X" — qualquer nome que o usuário citar.
  if (declared.length < 2) for (const m of text.matchAll(/\b(?:cadastros?|gest[aã]o|controle|m[oó]dulo|lista|registro)\s+de\s+([a-zà-ú]{3,30}s)\b/gi)) {
    const slug = slugify(m[1]);
    if (entities.some((e) => e.slug === slug) || LEXICON.some((lx) => lx.re.test(m[1])) || /^(dados|informa|usu[aá]rios$)/.test(slug)) continue;
    const label = cap(m[1].toLowerCase());
    const fields = explicitFields(text, m[1]) ?? [F("Nome", "text", true), F("Descrição", "longtext"), ST("Ativo", "Inativo")];
    entities.push({ slug, label, singular: label.replace(/(?:ões)$/i, "ão").replace(/s$/i, ""), fields: dedupeFields(fields) });
  }
  for (const e of entities) e.fields.push(...formulasFor(text, e.fields));
  const routes = [
    { path: "/", view: "sobre", label: "Apresentação", auth: false },
    { path: "/painel", view: "painel", label: "Painel", auth: true },
    ...entities.map((e) => ({ path: `/${e.slug}`, view: `ent_${e.slug}`, label: e.label, auth: true })),
    { path: "/planos", view: "planos", label: "Planos", auth: false },
    { path: "/conta", view: "conta", label: "Conta", auth: false },
  ];
  return { entities: entities.slice(0, 8), routes };
}

/** Fórmulas do prompt: "Total = Valor * Quantidade". Só nomes de campos existentes, números e + - * / ( ) — compila para expressão segura. */
export function formulasFor(prompt: string, fields: Field[]): Field[] {
  const out: Field[] = [];
  const byName = new Map(fields.map((f) => [slugify(f.label), f]));
  for (const m of prompt.matchAll(/([A-Za-zÀ-ú][A-Za-zÀ-ú ]{1,30}?)\s*=\s*([A-Za-zÀ-ú0-9 .+\-*/()]{3,120})/g)) {
    const name = slugify(m[1]);
    if (byName.has(name) || out.some((f) => f.name === name)) continue;
    let rhs = m[2].trim();
    while ((rhs.match(/\)/g)?.length ?? 0) > (rhs.match(/\(/g)?.length ?? 0)) rhs = rhs.replace(/\)[^)]*$/, "").trim();
    const toks = rhs.match(/[A-Za-zÀ-ú][A-Za-zÀ-ú ]*[A-Za-zÀ-ú]|[A-Za-zÀ-ú]|\d+(?:[.,]\d+)?|[-+*/()]/g) ?? [];
    let ok = toks.length >= 3, used = 0;
    const js = toks.map((t) => {
      if (/^[-+*/()]$/.test(t)) return t;
      if (/^\d/.test(t)) return t.replace(",", ".");
      const f = byName.get(slugify(t));
      if (!f || !["money", "number", "calc"].includes(f.type)) { ok = false; return ""; }
      used++; return `(+o.${/^[a-z]/.test(f.name) ? f.name : "f_" + f.name}||0)`;
    }).join("");
    if (!ok || !used) continue;
    try { new Function("o", "return " + js); } catch { continue; }
    out.push({ name, label: cap(m[1].trim()), type: "calc", required: false, expr: js });
  }
  return out;
}

function dedupeFields(fs: Field[]): Field[] {
  const seen = new Set<string>(["id", "user_id", "created_at"]);
  return fs.filter((f) => !seen.has(f.name) && (seen.add(f.name), true));
}

const SQLT: Record<FieldType, string> = { text: "text", email: "text", phone: "text", longtext: "text", status: "text", number: "integer", money: "numeric(14,2)", date: "date", datetime: "timestamptz", calc: "numeric(18,4)" };
const ident = (s: string) => { if (!/^[a-z][a-z0-9_]{0,40}$/.test(s)) throw new Error("BAD_IDENT:" + s); return s; };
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

/** (3)+(4) Runtime injetado no app: rotas por URL (?p=), histórico do navegador, formulários validados, lista com busca/filtro/paginação e KPIs. */
export const ENTITY_RUNTIME = `${ICON_RUNTIME}var EN=D.ent||[],PG=10,TP=D.shell||{};function nxE(h){for(var i=0;i<3;i++)h=h.replace(/<(span|b|small|i|em|strong|div|p)( [^>]*)?>\\s*<\\/\\1>/g,"");return h}function tf(t,m){return String(t).replace(/\\{\\{(\\w+)\\}\\}/g,function(_,n){return m[n]==null?"":m[n]})}S.ent=S.ent||{};S.ep=S.ep||{};EN.forEach(function(en){en.fields.forEach(function(f){if(f.type==="status"&&!(f.options&&f.options.length))f.type="text"})});
function eq(s){return S.ep[s]||(S.ep[s]={q:"",f:"",p:0,edit:-1})}
function fv(f,v){if(v==null||v==="")return"—";if(f.type==="money")return brl(+v);if(f.type==="date")return new Date(v+"T00:00").toLocaleDateString("pt-BR");if(f.type==="datetime")return new Date(v).toLocaleString("pt-BR");return v}
function fvh(f,v){if(f.type!=="status"||v==null||v==="")return e(fv(f,v));var t=String(v).toLowerCase(),k=/ganh|pago|ativo|conclu|aprov|fechado.g|entreg/.test(t)?"ok":/perd|cancel|atras|churn|recus|vencid/.test(t)?"bad":/lead|prospec|pend|qualif|aguard|novo/.test(t)?"warn":"info";return'<span class="nx-st nx-st-'+k+'">'+e(v)+"</span>"}
function cols(en){var c=en.fields.filter(function(f){return f.type==="calc"});return en.fields.filter(function(f){return f.type!=="calc"}).slice(0,Math.max(2,5-c.length)).concat(c)}
function calc(en,o){en.fields.forEach(function(f){if(f.type==="calc"){var v=Function("o","return "+f.expr)(o);o[f.name]=isFinite(v)?Math.round(v*100)/100:""}});return o}
function TB(en){return C&&C.u&&D.tables&&D.tables[en.slug]}
function entLoad(){EN.forEach(function(en){var t=TB(en);if(!t)return;C.sb.from(t).select("*").order("created_at",{ascending:false}).limit(1000).then(function(x){if(!x.error){S.ent[en.slug]=x.data||[];r()}})})}
var _cl=cloudLoad;cloudLoad=function(){_cl();entLoad()};
function inp(f,v){if(f.type==="calc")return'<input readonly aria-label="'+e(f.label)+'" value="'+e(v==null?"":v)+'" placeholder="Calculado">';var a=' name="'+f.name+'" aria-label="'+e(f.label)+'"'+(f.required?" required":"");v=v==null?"":v;if(f.type==="status")return'<select'+a+">"+f.options.map(function(o){return"<option"+(o===v?" selected":"")+">"+e(o)+"</option>"}).join("")+"</select>";if(f.type==="longtext")return'<textarea'+a+' placeholder="'+e(f.label)+'">'+e(v)+"</textarea>";var t={email:"email",phone:"tel",number:"number",money:"number",date:"date",datetime:"datetime-local"}[f.type]||"text";return'<input type="'+t+'"'+a+(f.type==="money"?' step="0.01" min="0"':f.type==="number"?' min="0"':"")+(f.type==="phone"?' pattern="[0-9()+ -]{8,20}"':"")+' placeholder="'+e(f.label)+'" value="'+e(v)+'">'}
function entView(en){return function(){if(!S.user)return V.conta();var rows=S.ent[en.slug]||[],st=eq(en.slug),sf=en.fields.filter(function(f){return f.type==="status"})[0],q=st.q.toLowerCase();var l=rows.map(function(x,i){return{x:x,i:i}}).filter(function(o){return(!q||JSON.stringify(o.x).toLowerCase().indexOf(q)>-1)&&(!st.f||!sf||o.x[sf.name]===st.f)});var pages=Math.max(1,Math.ceil(l.length/PG));if(st.p>=pages)st.p=pages-1;var cur=st.edit>-1?rows[st.edit]:{};
var fo=st.edit>-1||st.nw,cnt=rows.length+" "+(rows.length===1?e(en.singular.toLowerCase()):e(en.label.toLowerCase())),fh=en.fields.map(function(f){return'<label><span class="muted">'+e(f.label)+(f.required?" *":"")+"</span>"+inp(f,cur[f.name])+"</label>"}).join(""),ft=st.edit>-1?"Editar "+e(en.singular.toLowerCase()):"Novo "+e(en.singular.toLowerCase()),ee='<p id="ent-err" role="alert" class="muted"></p>',et=rows.length?"Nenhum resultado para o filtro.":"Nenhum registro ainda. Adicione o primeiro acima.";var H=TP.ehead?'<div class="nx-eh x-eheadw">'+nxE(tf(TP.ehead,{icon:icn(en.label),title:e(en.label),count:cnt})).replace(/<button data-act="new">[\\s\\S]*?<\\/button>/g,fo?"":function(b){return b.replace('data-act="new"','data-enew="'+en.slug+'"')})+"</div>":null,F=fo&&TP.eform?'<form id="ent" data-ent="'+en.slug+'" class="x-formw ef" novalidate>'+(function(h){return h.indexOf('id="ent-err"')<0?h+ee:h})(tf(TP.eform,{title:ft,fields:fh,error:ee}).replace(/data-act="save"/g,'type="submit"').replace(/data-act="cancel"/g,'type="button" data-ecancel="'+en.slug+'"'))+"</form>":null,EM=TP.empty?'<div class="x-emptyw">'+tf(TP.empty,{text:et})+"</div>":'<p class="empty">'+et+"</p>";var DW=function(h){return h?'<button type="button" class="nx-sovo" data-ecancel="'+en.slug+'" aria-label="Fechar"></button><aside class="nx-sov" role="dialog" aria-modal="true" aria-label="'+ft+'"><button type="button" class="ghost nx-sovx" data-ecancel="'+en.slug+'" aria-label="Fechar">✕</button>'+h+"</aside>":""};return(H||'<div class="nx-eh"><div><h1><span class="nx-hic">'+icn(en.label)+'</span>'+e(en.label)+'</h1><span class="muted">'+rows.length+" "+(rows.length===1?e(en.singular.toLowerCase()):e(en.label.toLowerCase()))+'</span></div>'+(fo?"":'<button data-enew="'+en.slug+'">+ '+e(en.singular)+"</button>")+'</div>')+DW(F||(fo?'<form id="ent" data-ent="'+en.slug+'" class="card ef" novalidate>'+en.fields.map(function(f){return'<label><span class="muted">'+e(f.label)+(f.required?" *":"")+"</span>"+inp(f,cur[f.name])+"</label>"}).join("")+'<p id="ent-err" role="alert" class="muted"></p><div class="bar"><button>'+(st.edit>-1?"Salvar alterações":"Adicionar "+e(en.singular.toLowerCase()))+"</button>"+'<button type="button" class="ghost" data-ecancel="'+en.slug+'">Cancelar</button></div></form>':""))+'<div class="bar"><input class="eq" data-ent="'+en.slug+'" placeholder="Buscar em '+e(en.label.toLowerCase())+'" aria-label="Buscar" value="'+e(st.q)+'">'+(sf?'<select class="efil" data-ent="'+en.slug+'" aria-label="Filtrar"><option value="">Todos</option>'+sf.options.map(function(o){return"<option"+(o===st.f?" selected":"")+">"+e(o)+"</option>"}).join("")+"</select>":"")+"</div>"+(l.length&&en.view==="kanban"&&sf?kbn(en,sf,l):l.length?recs(en,l,st,pages):l.length?'<div style="overflow-x:auto"><div class=nxl><div class=nxc>'+cols(en).map(function(f){return"<span class=nxh>"+e(f.label)+"</span>"}).join("")+"<span class=nxh></span></div>"+l.slice(st.p*PG,st.p*PG+PG).map(function(o){return"<div class=nxc>"+cols(en).map(function(f){return"<span class=nxd>"+fvh(f,o.x[f.name])+"</span>"}).join("")+'<span class=nxd><button class="ghost" data-eedit="'+en.slug+":"+o.i+'">Editar</button> <button class="ghost" data-edel="'+en.slug+":"+o.i+'">Excluir</button></span></div>'}).join("")+"</div></div>"+(pages>1?'<div class="bar"><button class="ghost" data-epg="'+en.slug+":-1"+'"'+(st.p?"":" disabled")+'>Anterior</button><span class="muted" style="align-self:center">Página '+(st.p+1)+" de "+pages+'</span><button class="ghost" data-epg="'+en.slug+":1"+'"'+(st.p<pages-1?"":" disabled")+">Próxima</button></div>":""):EM)}}
function ttl(en,x){var f=en.fields.filter(function(f){return f.type!=="status"&&f.type!=="calc"})[0];return f?fv(f,x[f.name]):"—"}
function emeta(en,x){return en.fields.filter(function(f){return f.type!=="status"}).slice(1,4).map(function(f){return'<span class="muted">'+e(f.label)+": "+e(fv(f,x[f.name]))+"</span>"}).join("")}
function eacts(en,i){return'<div class="bar"><button class="ghost" data-eedit="'+en.slug+":"+i+'">Editar</button><button class="ghost" data-edel="'+en.slug+":"+i+'">Excluir</button></div>'}
function kbn(en,sf,l){return'<div class="nx-kb" role="list">'+sf.options.map(function(op,k){var it=l.filter(function(o){return(o.x[sf.name]||sf.options[0])===op});return'<section class="nx-kc" data-kdrop="'+en.slug+'|'+k+'" aria-label="'+e(op)+'"><header><b>'+e(op)+'</b><span class="nx-tag">'+it.length+"</span></header>"+it.map(function(o){if(TP.kcard)return'<article class="nx-kcard card x-kcard" draggable="true" data-kdrag="'+o.i+'">'+tf(TP.kcard,{title:e(ttl(en,o.x)),meta:emeta(en,o.x)}).replace(/data-act="prev"/g,k?'aria-label="Voltar etapa" data-kmv="'+en.slug+":"+o.i+":"+(k-1)+'"':'hidden').replace(/data-act="next"/g,k<sf.options.length-1?'aria-label="Avançar etapa" data-kmv="'+en.slug+":"+o.i+":"+(k+1)+'"':'hidden').replace(/data-act="edit"/g,'data-eedit="'+en.slug+":"+o.i+'"')+"</article>";return'<article class="nx-kcard card" draggable="true" data-kdrag="'+o.i+'"><strong>'+e(ttl(en,o.x))+"</strong>"+emeta(en,o.x)+'<div class="bar">'+(k?'<button class="ghost" aria-label="Voltar etapa" data-kmv="'+en.slug+":"+o.i+":"+(k-1)+'">←</button>':"")+(k<sf.options.length-1?'<button class="ghost" aria-label="Avançar etapa" data-kmv="'+en.slug+":"+o.i+":"+(k+1)+'">→</button>':"")+'<button class="ghost" data-eedit="'+en.slug+":"+o.i+'">Editar</button></div></article>'}).join("")+"</section>"}).join("")+"</div>"}
function ini(t){var w=String(t||"").replace(/^Exemplo \\d+ — /,"").split(/\\s+/).filter(Boolean);return e(((w[0]||"?").charAt(0)+(w[1]||"").charAt(0)).toUpperCase())}
function esub(en,x){var f=en.fields.filter(function(f){return f.type!=="status"&&f.type!=="calc"})[1];return f?e(fv(f,x[f.name])):""}
function rmeta(en,x){var r=en.fields.filter(function(f){return f.type!=="status"}).slice(2),k=function(f){return f.type==="calc"||f.type==="money"?0:1};return r.slice().sort(function(a,b){return k(a)-k(b)}).slice(0,3).map(function(f){return'<span class="nx-rm"><small>'+e(f.label)+"</small>"+e(fv(f,x[f.name]))+"</span>"}).join("")}
function recs(en,l,st,pages){var sf=en.fields.filter(function(f){return f.type==="status"})[0],cs=cols(en).filter(function(f){return f!==sf}).slice(1,4),a=st.p*PG,b=Math.min(l.length,a+PG);return'<div class="nx-dtw"><div class="nx-recs nx-dt" role="table"><div class="nx-th" role="row"><span>'+e(en.singular)+'</span>'+cs.map(function(f){return"<span>"+e(f.label)+"</span>"}).join("")+(sf?"<span>"+e(sf.label)+"</span>":"")+'<span></span></div>'+l.slice(a,b).map(function(o){var x=o.x,su=esub(en,x);return'<div class="nx-rec nx-tr" role="row"><span class="nx-tc1"><span class="nx-av">'+ini(ttl(en,x))+'</span><span><strong>'+e(ttl(en,x))+"</strong>"+(su?'<small class="muted">'+su+"</small>":"")+"</span></span>"+cs.map(function(f){return'<span class="nx-td" data-l="'+e(f.label)+'">'+fvh(f,x[f.name])+"</span>"}).join("")+(sf?'<span class="nx-td">'+fvh(sf,x[sf.name])+"</span>":"")+'<details class="nx-mn"><summary aria-label="Ações">•••</summary><div><button class="ghost" data-eedit="'+en.slug+":"+o.i+'">Editar</button><button class="ghost" data-edel="'+en.slug+":"+o.i+'">Excluir</button></div></details></div>'}).join("")+'</div><div class="nx-dtf"><span class="muted">Exibindo '+(a+1)+"–"+b+" de "+l.length+"</span>"+(pages>1?'<span><span class="muted">Página '+(st.p+1)+" de "+pages+' </span><button class="ghost" data-epg="'+en.slug+':-1"'+(st.p?"":" disabled")+'>‹</button><button class="ghost" data-epg="'+en.slug+':1"'+(st.p<pages-1?"":" disabled")+">›</button></span>":"")+"</div></div>"}
function ecards(en,l){return'<div class="grid">'+l.map(function(o){return'<article class="card"><strong>'+e(ttl(en,o.x))+"</strong>"+emeta(en,o.x)+eacts(en,o.i)+"</article>"}).join("")+"</div>"}
function kmove(slug,i,k){var en=EN.filter(function(x){return x.slug===slug})[0];if(!en)return;var sf=en.fields.filter(function(f){return f.type==="status"})[0],rw=(S.ent[slug]||[])[i];if(!sf||!rw||!sf.options[k])return;rw[sf.name]=sf.options[k];var t=TB(en);if(t&&rw.id){var u={};u[sf.name]=sf.options[k];C.sb.from(t).update(u).eq("id",rw.id).then(function(x){if(x.error)alert("Não foi possível mover: "+x.error.message);entLoad()})}r()}
var _kd=null;document.addEventListener("dragstart",function(ev){var c=ev.target.closest&&ev.target.closest("[data-kdrag]");if(c)_kd=+c.dataset.kdrag});document.addEventListener("dragover",function(ev){if(_kd!=null&&ev.target.closest&&ev.target.closest("[data-kdrop]"))ev.preventDefault()});document.addEventListener("drop",function(ev){var z=ev.target.closest&&ev.target.closest("[data-kdrop]");if(!z||_kd==null)return;ev.preventDefault();var p=z.dataset.kdrop.split("|");kmove(p[0],_kd,+p[1]);_kd=null});
function dashW(w){var en=EN.filter(function(x){return x.slug===w.entity})[0];if(!en)return"";var rows=S.ent[en.slug]||[],sf=en.fields.filter(function(f){return f.type==="status"})[0],m=en.fields.filter(function(f){return f.type==="money"})[0];if(w.kind==="sum_money"&&m){var tot=rows.reduce(function(s,x){return s+(+x[m.name]||0)},0);return'<section class="card nx-dw"><span class="muted">'+e(w.title)+'</span><span class="kpi">'+brl(tot)+'</span><span class="muted">'+rows.length+" "+e(en.label.toLowerCase())+"</span></section>"}if(!sf)return"";var c=sf.options.map(function(o){var g=rows.filter(function(x){return(x[sf.name]||sf.options[0])===o});return{o:o,n:g.length,v:m?g.reduce(function(s,x){return s+(+x[m.name]||0)},0):0}}),mx=Math.max(1,Math.max.apply(null,c.map(function(x){return x.n})));return'<section class="card nx-dw"><strong>'+e(w.title)+"</strong>"+(rows.length?c.map(function(x,k){var pc=Math.round(x.n/mx*100);return'<div class="nx-br'+(w.kind==="funnel"?" nx-fn":"")+'"><span>'+e(x.o)+'</span><i style="--w:'+(w.kind==="funnel"?Math.max(18,100-k*Math.round(70/Math.max(1,c.length-1))):pc)+'%"><b style="--f:'+pc+'%"></b></i><span>'+x.n+(m?" · "+brl(x.v):"")+"</span></div>"}).join(""):'<p class="empty">Aparece com o primeiro registro.</p>')+"</section>"}
if(D.dash&&D.dash.length){var _pd=null;setTimeout(function(){_pd=V.painel;V.painel=function(){if(!S.user)return V.conta();return _pd()+'<h2>Análises</h2><div class="nx-dg">'+D.dash.map(dashW).join("")+"</div>"};r()},0)}
if(!document.getElementById("nx-kb-css")){var _st=document.createElement("style");_st.id="nx-kb-css";_st.textContent=".nx-dl{display:block;font-size:.8rem;font-weight:700;margin-top:.3rem}.nx-dl.up{color:#34d399}.nx-dl.dn{color:#f87171}.nx-dl small{font-weight:500;opacity:.6}.nx-spk{display:block;width:100%;height:28px;margin-top:.5rem;opacity:.85}.nx-feed{list-style:none;margin:0;padding:.4rem 1rem!important;display:grid}.nx-feed li{display:grid;grid-template-columns:10px 1fr auto;gap:.7rem;align-items:center;padding:.6rem 0;border-bottom:1px solid rgba(127,127,127,.14)}.nx-feed li:last-child{border:0}.nx-fdot{width:8px;height:8px;border-radius:50%;background:currentColor;opacity:.5}.nx-sovo{all:unset;position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.5);backdrop-filter:blur(4px);animation:nxsf .2s}.nx-sov{position:fixed;z-index:71;top:0;right:0;bottom:0;width:min(480px,100vw);overflow:auto;background:var(--surface,#14161b);color:inherit;padding:1.25rem;box-shadow:-30px 0 70px rgba(0,0,0,.45);animation:nxsi .3s cubic-bezier(.2,.8,.2,1)}.nx-sov form{border:0!important;box-shadow:none!important;background:transparent!important}.nx-sovx{float:right;min-height:36px}@keyframes nxsi{from{transform:translateX(100%)}}@keyframes nxsf{from{opacity:0}}@media(prefers-reduced-motion:reduce){.nx-sov,.nx-sovo{animation:none}}.nx-dtw{border:1px solid rgba(127,127,127,.18);border-radius:14px;overflow:visible}.nx-dt{display:grid}.nx-th,.nx-tr{display:grid;grid-template-columns:minmax(200px,2fr) repeat(auto-fit,minmax(90px,1fr)) 48px;grid-auto-flow:column;gap:12px;align-items:center;padding:10px 16px;border-bottom:1px solid rgba(127,127,127,.12)}.nx-th{font-size:.72rem;text-transform:uppercase;letter-spacing:.06em;opacity:.6}.nx-tr:hover{background:rgba(127,127,127,.06)}.nx-tc1{display:flex;gap:10px;align-items:center;min-width:0}.nx-tc1 small{display:block}.nx-td{font-variant-numeric:tabular-nums;font-size:.9rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.nx-mn{position:relative;justify-self:end}.nx-mn summary{list-style:none;cursor:pointer;padding:6px 10px;border-radius:8px;min-height:32px}.nx-mn summary::-webkit-details-marker{display:none}.nx-mn>div{position:absolute;right:0;top:100%;z-index:20;display:grid;min-width:140px;padding:6px;border-radius:10px;background:var(--surface,#1b1e24);box-shadow:0 12px 32px rgba(0,0,0,.3)}.nx-dtf{display:flex;justify-content:space-between;align-items:center;padding:10px 16px}@media(max-width:720px){.nx-th{display:none}.nx-tr{grid-auto-flow:row;grid-template-columns:1fr auto}.nx-td{grid-column:1}}.nx-kb{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(240px,1fr);gap:.75rem;overflow-x:auto;padding-bottom:.5rem;scroll-snap-type:x mandatory}.nx-kc{background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:.6rem;display:grid;gap:.5rem;align-content:start;min-height:160px;scroll-snap-align:start}.nx-kc header{display:flex;justify-content:space-between;align-items:center}.nx-kcard{display:grid;gap:.25rem;cursor:grab}.nx-kcard .bar button{min-height:36px;padding:.3rem .6rem}.nx-dg{display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))}.nx-dw{display:grid;gap:.5rem}.nx-br{display:grid;grid-template-columns:minmax(70px,1fr) 2fr auto;gap:.5rem;align-items:center;font-size:.85rem}.nx-br i{display:block;height:10px;border-radius:99px;background:rgba(255,255,255,.07);width:var(--w)}.nx-br b{display:block;height:100%;width:var(--f);border-radius:99px;background:currentColor;opacity:.85}.nx-fn i{margin:auto;height:22px}.nx-fn b{width:100%}.nx-st{display:inline-flex;align-items:center;gap:6px;padding:2px 10px;border-radius:99px;font-size:12px;font-weight:700;white-space:nowrap;border:1px solid transparent}.nx-st:before{content:'';width:6px;height:6px;border-radius:99px;background:currentColor}.nx-st-ok{color:#34d399;background:rgba(16,185,129,.12);border-color:rgba(16,185,129,.25)}.nx-st-bad{color:#f87171;background:rgba(239,68,68,.12);border-color:rgba(239,68,68,.25)}.nx-st-warn{color:#fbbf24;background:rgba(245,158,11,.12);border-color:rgba(245,158,11,.25)}.nx-st-info{color:#60a5fa;background:rgba(59,130,246,.12);border-color:rgba(59,130,246,.25)}.nx-eh{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin-bottom:16px;flex-wrap:wrap}.nx-eh h1{margin:0}.nx-kg{grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))!important}.nx-recs{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr))}.nx-rec{display:grid!important;grid-template-columns:44px 1fr auto;gap:4px 12px;align-items:start;padding:16px!important}.nx-av{width:44px;height:44px;border-radius:99px;display:grid;place-items:center;font-weight:800;font-size:14px;letter-spacing:.02em;background:linear-gradient(135deg,rgba(74,222,128,.28),rgba(74,222,128,.08));color:#4ade80;border:1px solid rgba(74,222,128,.3)}.nx-rb{display:grid;gap:2px;min-width:0}.nx-rb strong{font-size:15px;letter-spacing:-.01em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.nx-rmw{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:6px}.nx-rm{display:grid;font-size:13px;font-variant-numeric:tabular-nums}.nx-rm small{font-size:10px;text-transform:uppercase;letter-spacing:.08em;opacity:.55}.nx-ra{grid-column:1/-1;display:flex;gap:8px;justify-content:flex-end;margin-top:8px;border-top:1px solid rgba(255,255,255,.06);padding-top:8px}.nx-ra button{min-height:36px;padding:0 12px}.nx-nv{display:flex;align-items:center;gap:10px;text-align:left}.nx-nv span{flex:1}.nx-ic{flex:none;opacity:.85}.nx-nb{flex:none!important;font-size:11px;font-weight:700;padding:1px 8px;border-radius:99px;background:rgba(255,255,255,.08)}.nx-nv[aria-current=true]{background:rgba(74,222,128,.12)!important;color:#4ade80!important;box-shadow:inset 0 0 0 1px rgba(74,222,128,.25)}.side.open>.nx-nv{display:flex}.nx-hic{display:inline-grid;place-items:center;width:36px;height:36px;border-radius:10px;margin-right:10px;vertical-align:middle;background:rgba(74,222,128,.12);color:#4ade80}";document.head.insertBefore(_st,document.head.querySelector("style"))}
document.addEventListener("click",function(ev){var t=ev.target.closest&&ev.target.closest("[data-demo]");if(!t||!EN.length)return;EN.forEach(function(en){if((S.ent[en.slug]||[]).length)return;var sf=en.fields.filter(function(f){return f.type==="status"})[0],n=sf?Math.max(4,Math.min(sf.options.length,6)):4,L=[];for(var i=0;i<n;i++){var o={};en.fields.forEach(function(f,j){var v;if(f.type==="status")v=f.options[i%f.options.length];else if(f.type==="money")v=[1200,4800,9500,2300,15000,650][i%6];else if(f.type==="number")v=[20,45,60,80,35,90][i%6];else if(f.type==="date"){var d=new Date();d.setDate(d.getDate()+i*5);v=d.toISOString().slice(0,10)}else if(f.type==="datetime"){var d2=new Date();d2.setDate(d2.getDate()+i);v=d2.toISOString().slice(0,16)}else if(f.type==="email")v="exemplo"+(i+1)+"@exemplo.com";else if(f.type==="phone")v="(11) 90000-000"+(i+1);else if(f.type==="calc")return;else v=j===0?"Exemplo "+(i+1)+" — "+en.singular:"Exemplo";o[f.name]=v});calc(en,o);L.push(o)}S.ent[en.slug]=L})});
EN.forEach(function(en){V["ent_"+en.slug]=entView(en)});
if(EN.length){var _pn=V.painel;V.painel=function(){if(!S.user)return V.conta();return (D.kind==="saas"?"":_pn())+'<h2>Visão geral</h2><div class="grid nx-kg">'+EN.map(function(en){var rows=S.ent[en.slug]||[],m=en.fields.filter(function(f){return f.type==="money"})[0],t=m?rows.reduce(function(s,x){return s+(+x[m.name]||0)},0):null;var sp=nxSpark(rows),dl=sp.d===null?"":'<span class="nx-dl '+(sp.d>=0?"up":"dn")+'">'+(sp.d>=0?"▲ +":"▼ ")+sp.d.toFixed(1).replace(".",",")+'% <small>vs 7 dias anteriores</small></span>';if(TP.kpi)return'<div class="x-kpiw">'+tf(TP.kpi,{title:e(en.label),value:rows.length,meta:(m?e(m.label)+": "+brl(t):"")+dl+sp.s}).replace(/data-act="open"/g,'data-view="ent_'+en.slug+'"')+"</div>";return'<button class="card" style="text-align:left;background:#161a23;color:inherit;min-height:auto" data-view="ent_'+en.slug+'"><span class="muted">'+e(en.label)+'</span><span class="kpi">'+rows.length+"</span>"+(m?'<span class="muted">'+e(m.label)+": "+brl(t)+"</span>":"")+dl+sp.s+"</button>"}).join("")+"</div>"+nxFeed()}}
function nxSpark(rows){var D7=864e5,now=Date.now(),b=[0,0,0,0,0,0,0,0,0,0,0,0,0,0];rows.forEach(function(x){var t=Date.parse(x.created_at);if(!t)return;var k=Math.floor((now-t)/D7);if(k>=0&&k<14)b[13-k]++});var c=b.slice(7).reduce(function(a,v){return a+v},0),p=b.slice(0,7).reduce(function(a,v){return a+v},0),w=b.slice(7),mx=Math.max.apply(null,w.concat([1])),pt=w.map(function(v,i){return(i*20)+","+(26-v/mx*22).toFixed(1)}).join(" ");return{d:p?(c-p)/p*100:null,s:c||p?'<svg class="nx-spk" viewBox="0 0 120 28" aria-hidden="true"><polyline points="'+pt+'" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>':""}}
document.addEventListener("keydown",function(k){if(k.key==="Escape"){var x=document.querySelector(".nx-sovx");if(x)x.click()}});
function nxAgo(t){var m=Math.max(0,Math.round((Date.now()-t)/6e4));return m<1?"agora":m<60?"há "+m+" min":m<1440?"há "+Math.round(m/60)+" h":"há "+Math.round(m/1440)+" d"}
function nxFeed(){var A=[];EN.forEach(function(en){(S.ent[en.slug]||[]).forEach(function(x){var t=Date.parse(x.created_at);if(t)A.push({t:t,l:en.singular,n:ttl(en,x)})})});A.sort(function(a,b){return b.t-a.t});A=A.slice(0,6);if(!A.length)return"";return'<h2>Atividade recente</h2><ul class="nx-feed card">'+A.map(function(a){return"<li><span class=nx-fdot></span><span><b>"+e(a.l)+"</b> · "+e(a.n)+'</span><small class="muted">'+nxAgo(a.t)+"</small></li>"}).join("")+"</ul>"}
function evalid(en,o){for(var i=0;i<en.fields.length;i++){var f=en.fields[i],v=o[f.name];if(f.required&&(v==null||v===""))return f.label+" é obrigatório.";if(v&&f.type==="email"&&!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(v))return"E-mail inválido em "+f.label+".";if(v!==""&&(f.type==="money"||f.type==="number")&&(isNaN(+v)||+v<0))return f.label+" deve ser um número positivo.";if(v&&f.type==="phone"&&String(v).replace(/\\D/g,"").length<8)return"Telefone inválido.";if(f.type==="calc")continue;if(f.type==="status"&&v&&f.options.indexOf(v)<0)return f.label+" inválido."}return""}
document.addEventListener("submit",function(ev){var f=ev.target;if(f.id!=="ent")return;ev.stopImmediatePropagation();ev.preventDefault();var en=EN.filter(function(x){return x.slug===f.dataset.ent})[0];if(!en)return;var o={};en.fields.forEach(function(x){if(x.type==="calc")return;var v=f.elements[x.name].value.trim();o[x.name]=(x.type==="money"||x.type==="number")&&v!==""?+v:v});calc(en,o);var er=evalid(en,o);if(er){document.getElementById("ent-err").textContent=er;return}var rows=S.ent[en.slug]=S.ent[en.slug]||[],st=eq(en.slug);var t=TB(en);if(t){var old=st.edit>-1?rows[st.edit]:null;(old&&old.id?C.sb.from(t).update(o).eq("id",old.id):C.sb.from(t).insert(o)).then(function(x){if(x.error){document.getElementById("ent-err").textContent="Não foi possível salvar: "+x.error.message;return}st.edit=-1;st.nw=false;entLoad()});return}if(st.edit>-1)rows[st.edit]=o;else rows.unshift(o);st.edit=-1;st.nw=false;r()},true);
document.addEventListener("click",function(ev){var t=ev.target.closest("button");if(!t)return;var d=t.dataset,k;if(d.eedit){k=d.eedit.split(":");eq(k[0]).edit=+k[1]}else if(d.ecancel){eq(d.ecancel).edit=-1;eq(d.ecancel).nw=false}else if(d.enew){eq(d.enew).nw=true}else if(d.edel){k=d.edel.split(":");if(!confirm("Excluir este registro?"))return;var en2=EN.filter(function(x){return x.slug===k[0]})[0],rw=S.ent[k[0]][+k[1]],t2=en2&&TB(en2);if(t2&&rw&&rw.id){C.sb.from(t2).delete().eq("id",rw.id).then(function(){entLoad()})}S.ent[k[0]].splice(+k[1],1);eq(k[0]).edit=-1}else if(d.kmv){k=d.kmv.split(":");kmove(k[0],+k[1],+k[2]);ev.stopImmediatePropagation();return}else if(d.epg){k=d.epg.split(":");eq(k[0]).p=Math.max(0,eq(k[0]).p+ +k[1])}else return;ev.stopImmediatePropagation();r()},true);
document.addEventListener("input",function(ev){var x=ev.target;if(!x.classList)return;if(x.classList.contains("eq")){var st=eq(x.dataset.ent);st.q=x.value;st.p=0;var p=x.selectionStart;r();var n=document.querySelector('.eq[data-ent="'+x.dataset.ent+'"]');if(n){n.focus();n.setSelectionRange(p,p)}}},true);
document.addEventListener("change",function(ev){var x=ev.target;if(x.classList&&x.classList.contains("efil")){var st=eq(x.dataset.ent);st.f=x.value;st.p=0;r()}});
var RT=D.routes||[],_rr=r,pv=null;function vp(v){for(var i=0;i<RT.length;i++)if(RT[i].view===v)return RT[i].path;return null}function pvw(p){for(var i=0;i<RT.length;i++)if(RT[i].path===p)return RT[i].view;return null}
if(RT.length){var p0=new URLSearchParams(location.search).get("p");if(p0!=null){var v0=pvw(p0);if(v0&&V[v0])S.view=v0}window.addEventListener("popstate",function(){var v=pvw(new URLSearchParams(location.search).get("p")||"/");if(v&&V[v]){S.view=v;pv=v;_rr()}});
r=function(){_rr();if(S.view===pv)return;var path=vp(S.view);if(path){var u=new URL(location.href);u.searchParams.set("p",path);if(pv===null)history.replaceState(null,"",u);else history.pushState(null,"",u);document.title=(RT.filter(function(x){return x.view===S.view})[0]||{label:""}).label+" — "+D.brand}pv=S.view}}
document.addEventListener("input",function(ev){var f=ev.target&&ev.target.form;if(!f||f.id!=="ent")return;var en=EN.filter(function(x){return x.slug===f.dataset.ent})[0];if(!en)return;var o={};en.fields.forEach(function(x){if(x.type!=="calc"&&f.elements[x.name])o[x.name]=+f.elements[x.name].value||0});calc(en,o);en.fields.forEach(function(x){if(x.type!=="calc")return;var i=f.querySelector('input[readonly][aria-label="'+x.label.replace(/"/g,"")+'"]');if(i)i.value=o[x.name]})});
`;
