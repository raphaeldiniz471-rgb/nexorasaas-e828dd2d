/** Onboarding adaptativo (puro): nome primeiro, perguntas ramificadas que usam o nome e plano determinístico por nicho. */
export type OnbNiche = "fitness" | "nutrition" | "study" | "finance" | "skincare" | "habits" | "language";
export type OnbOpt = { l: string; v: string; next?: string };
export type OnbStep = { id: string; q: string; t: "text" | "num" | "opt"; opts?: OnbOpt[]; next?: string; min?: number; max?: number };
export type OnbFlow = { niche: OnbNiche; title: string; steps: OnbStep[] };
export type OnbPlan = { title: string; items: string[]; note: string };

const RULES: Array<[RegExp, OnbNiche]> = [
  [/\b(academia|treinos?|muscula[cç][aã]o|personal|fitness|crossfit|hipertrofia)\b/i, "fitness"],
  [/\b(nutri[cç][aã]o|nutricionista|dieta|card[aá]pio\s+saud[aá]vel|emagrec\w*)\b/i, "nutrition"],
  [/\b(idiomas?|ingl[eê]s|espanhol|franc[eê]s)\b/i, "language"],
  [/\b(estudos?|vestibular|enem|concursos?|cronograma\s+de\s+estudo)\b/i, "study"],
  [/\b(finan[cç]as\s+pessoais|or[cç]amento\s+pessoal|controle\s+de\s+gastos|economizar|d[ií]vidas?)\b/i, "finance"],
  [/\b(skincare|cuidados\s+com\s+a\s+pele|rotina\s+de\s+pele)\b/i, "skincare"],
  [/\b(h[aá]bitos?|medita[cç][aã]o|bem[\s-]estar|produtividade)\b/i, "habits"],
];

/** Só nichos que precisam conhecer a rotina do usuário. Delivery/loja nunca recebem onboarding. */
export function onboardingNiche(prompt: string): OnbNiche | null {
  if (/\b(delivery|card[aá]pio|sacola|carrinho|loja|farm[aá]cia|hamburgueria|pizzaria)\b/i.test(prompt) && !/\b(academia|treinos?|dieta|nutri)/i.test(prompt)) return null;
  for (const [rx, n] of RULES) if (rx.test(prompt)) return n;
  return null;
}

const NAME: OnbStep = { id: "name", q: "Olá! Qual é o seu nome?", t: "text" };
const yn = (yes: string, no: string): OnbOpt[] => [{ l: "Sim", v: "sim", next: yes }, { l: "Não", v: "nao", next: no }];

const FLOWS: Record<OnbNiche, Omit<OnbFlow, "niche">> = {
  fitness: { title: "Seu treino", steps: [
    { ...NAME, next: "weight" },
    { id: "weight", q: "Vamos lá, {nome}, quantos quilos você pesa?", t: "num", min: 25, max: 300, next: "height" },
    { id: "height", q: "{nome}, qual a sua altura (cm)?", t: "num", min: 100, max: 230, next: "trains" },
    { id: "trains", q: "{nome}, você já tem uma rotina de treino?", t: "opt", opts: yn("freq", "gym") },
    { id: "freq", q: "Quantas vezes por semana você treina, {nome}?", t: "opt", opts: [{ l: "1–2x", v: "2", next: "goal" }, { l: "3–4x", v: "4", next: "goal" }, { l: "5x ou mais", v: "5", next: "goal" }] },
    { id: "gym", q: "{nome}, você consegue treinar na academia?", t: "opt", opts: yn("goal", "home") },
    { id: "home", q: "Prefere treinar em casa, {nome}?", t: "opt", opts: [{ l: "Sim, em casa", v: "casa", next: "goal" }, { l: "Ao ar livre", v: "rua", next: "goal" }] },
    { id: "goal", q: "Qual é o seu objetivo, {nome}?", t: "opt", opts: [{ l: "Emagrecer", v: "emagrecer" }, { l: "Ganhar massa", v: "massa" }, { l: "Saúde e disposição", v: "saude" }] },
  ] },
  nutrition: { title: "Seu plano alimentar", steps: [
    { ...NAME, next: "weight" },
    { id: "weight", q: "{nome}, quantos quilos você pesa?", t: "num", min: 25, max: 300, next: "meals" },
    { id: "meals", q: "Quantas refeições você faz por dia, {nome}?", t: "opt", opts: [{ l: "2 ou menos", v: "2", next: "restr" }, { l: "3–4", v: "4", next: "restr" }, { l: "5 ou mais", v: "5", next: "restr" }] },
    { id: "restr", q: "{nome}, você tem alguma restrição alimentar?", t: "opt", opts: [{ l: "Nenhuma", v: "nenhuma", next: "goal" }, { l: "Vegetariano", v: "veg", next: "goal" }, { l: "Sem lactose/glúten", v: "intol", next: "goal" }] },
    { id: "goal", q: "Qual é o seu objetivo, {nome}?", t: "opt", opts: [{ l: "Emagrecer", v: "emagrecer" }, { l: "Ganhar massa", v: "massa" }, { l: "Comer melhor", v: "saude" }] },
  ] },
  study: { title: "Seu cronograma", steps: [
    { ...NAME, next: "goal" },
    { id: "goal", q: "{nome}, para o que você está estudando?", t: "opt", opts: [{ l: "ENEM/Vestibular", v: "enem", next: "hours" }, { l: "Concurso", v: "concurso", next: "hours" }, { l: "Faculdade/curso", v: "curso", next: "hours" }] },
    { id: "hours", q: "Quantas horas por dia você consegue estudar, {nome}?", t: "opt", opts: [{ l: "Até 1h", v: "1", next: "period" }, { l: "2–3h", v: "3", next: "period" }, { l: "4h ou mais", v: "4", next: "period" }] },
    { id: "period", q: "{nome}, qual período rende mais para você?", t: "opt", opts: [{ l: "Manhã", v: "manha" }, { l: "Tarde", v: "tarde" }, { l: "Noite", v: "noite" }] },
  ] },
  finance: { title: "Seu plano financeiro", steps: [
    { ...NAME, next: "income" },
    { id: "income", q: "{nome}, qual sua renda mensal aproximada (R$)?", t: "num", min: 0, max: 10000000, next: "debt" },
    { id: "debt", q: "Você tem dívidas hoje, {nome}?", t: "opt", opts: yn("goal", "save") },
    { id: "save", q: "{nome}, você já guarda dinheiro todo mês?", t: "opt", opts: yn("goal", "goal") },
    { id: "goal", q: "Qual sua prioridade, {nome}?", t: "opt", opts: [{ l: "Sair das dívidas", v: "divida" }, { l: "Reserva de emergência", v: "reserva" }, { l: "Investir", v: "investir" }] },
  ] },
  skincare: { title: "Sua rotina de pele", steps: [
    { ...NAME, next: "skin" },
    { id: "skin", q: "{nome}, como é a sua pele?", t: "opt", opts: [{ l: "Oleosa", v: "oleosa", next: "goal" }, { l: "Seca", v: "seca", next: "goal" }, { l: "Mista", v: "mista", next: "goal" }, { l: "Sensível", v: "sensivel", next: "goal" }] },
    { id: "goal", q: "O que mais te incomoda, {nome}?", t: "opt", opts: [{ l: "Acne", v: "acne" }, { l: "Manchas", v: "manchas" }, { l: "Ressecamento", v: "hidratar" }] },
  ] },
  habits: { title: "Sua rotina de hábitos", steps: [
    { ...NAME, next: "sleep" },
    { id: "sleep", q: "{nome}, quantas horas você dorme por noite?", t: "opt", opts: [{ l: "Menos de 6h", v: "5", next: "time" }, { l: "6–7h", v: "7", next: "time" }, { l: "8h ou mais", v: "8", next: "time" }] },
    { id: "time", q: "Quanto tempo por dia você tem para você, {nome}?", t: "opt", opts: [{ l: "10 min", v: "10" }, { l: "30 min", v: "30" }, { l: "1h ou mais", v: "60" }] },
  ] },
  language: { title: "Seu plano de idioma", steps: [
    { ...NAME, next: "level" },
    { id: "level", q: "{nome}, qual seu nível hoje?", t: "opt", opts: [{ l: "Nunca estudei", v: "zero", next: "time" }, { l: "Básico", v: "basico", next: "time" }, { l: "Intermediário+", v: "inter", next: "time" }] },
    { id: "time", q: "Quantos minutos por dia você pode praticar, {nome}?", t: "opt", opts: [{ l: "15 min", v: "15" }, { l: "30 min", v: "30" }, { l: "1h", v: "60" }] },
  ] },
};

export function onboardingFlow(prompt: string): OnbFlow | null {
  const n = onboardingNiche(prompt);
  return n ? { niche: n, ...FLOWS[n] } : null;
}

/** Interpola o nome digitado (escapado depois pelo runtime). */
/** Valida resposta numérica dentro da faixa realista; retorna mensagem de erro ou null. */
export function checkNum(s: OnbStep, v: string): string | null {
  if (s.t !== "num") return null;
  const n = Number(String(v).replace(",", "."));
  if (!isFinite(n)) return "Digite apenas números.";
  if (s.min != null && n < s.min || s.max != null && n > s.max) return "Digite um valor entre " + s.min + " e " + s.max + ".";
  return null;
}
export function askText(step: OnbStep, ans: Record<string, string>): string {
  const nome = String(ans.name ?? "").trim().split(/\s+/)[0] || "você";
  return step.q.replace(/\{nome\}/g, nome);
}

/** Próxima etapa conforme a resposta; null = terminou. */
export function nextStep(flow: OnbFlow, curId: string, value: string): string | null {
  const s = flow.steps.find((x) => x.id === curId);
  if (!s) return null;
  if (s.t === "opt") return s.opts?.find((o) => o.v === value)?.next ?? null;
  return s.next ?? null;
}

/** Plano determinístico a partir das respostas — nada sorteado, nada clínico. */
export function buildPlan(niche: OnbNiche, a: Record<string, string>): OnbPlan {
  const nome = String(a.name ?? "").trim().split(/\s+/)[0] || "você";
  const note = "Orientação geral. Procure um profissional para acompanhamento individual.";
  if (niche === "fitness") {
    const beginner = a.trains === "nao";
    const place = a.home === "casa" ? "em casa" : a.home === "rua" ? "ao ar livre" : "na academia";
    const days = beginner ? 3 : Math.min(5, Number(a.freq) + 1 || 3);
    const focus = a.goal === "massa" ? "força (3×10, carga progressiva)" : a.goal === "emagrecer" ? "circuito + 20 min de cardio" : "mobilidade + caminhada 30 min";
    const kg = Number(a.weight), cm = Number(a.height);
    const imc = kg > 0 && cm > 0 ? ` · IMC ${(kg / (cm / 100) ** 2).toFixed(1)}` : "";
    return { title: `${nome}, seu treino ${place}: ${days}x por semana${imc}`, items: Array.from({ length: days }, (_, i) => `Dia ${i + 1}: ${["Pernas", "Peito e tríceps", "Costas e bíceps", "Ombros e core", "Corpo inteiro"][i]} — ${beginner ? "adaptação leve, 2×12" : focus}`), note };
  }
  if (niche === "nutrition") {
    const r = a.restr === "veg" ? "proteína vegetal (grão-de-bico, tofu, ovos)" : a.restr === "intol" ? "opções sem lactose/glúten" : "proteína magra";
    const water = Number(a.weight) > 0 ? `${((Number(a.weight) * 35) / 1000).toFixed(1)} L de água por dia` : "2 L de água por dia";
    return { title: `${nome}, seu plano: ${a.goal === "massa" ? "ganho de massa" : a.goal === "emagrecer" ? "emagrecimento" : "alimentação equilibrada"}`, items: ["Café da manhã: fruta + " + r, "Almoço: metade do prato com vegetais + " + r, "Lanche: iogurte ou castanhas", "Jantar: leve, com " + r, water], note };
  }
  if (niche === "study") {
    const h = Number(a.hours) || 1;
    return { title: `${nome}, seu cronograma (${h}h/dia, ${a.period === "manha" ? "manhã" : a.period ?? "noite"})`, items: [`${Math.round(h * 0.6 * 60)} min de conteúdo novo`, `${Math.round(h * 0.3 * 60)} min de questões${a.goal === "concurso" ? " da banca" : ""}`, `${Math.round(h * 0.1 * 60)} min de revisão`, "Simulado aos domingos"], note: "Ajuste conforme seu desempenho." };
  }
  if (niche === "finance") {
    const inc = Number(a.income) || 0;
    const p = (x: number) => inc ? ` (R$ ${(inc * x).toFixed(2).replace(".", ",")})` : "";
    return { title: `${nome}, seu plano 50/30/20`, items: [`Essenciais: 50%${p(0.5)}`, `Estilo de vida: 30%${p(0.3)}`, `${a.debt === "sim" || a.goal === "divida" ? "Quitar dívidas" : a.goal === "investir" ? "Investir" : "Reserva de emergência"}: 20%${p(0.2)}`], note: "Não é recomendação de investimento." };
  }
  if (niche === "skincare") {
    const c = a.skin === "oleosa" ? "gel de limpeza" : a.skin === "seca" ? "limpeza cremosa" : "sabonete suave";
    return { title: `${nome}, sua rotina para pele ${a.skin ?? ""}`.trim(), items: [`Manhã: ${c} + hidratante + protetor solar`, `Noite: ${c} + ${a.goal === "acne" ? "tratamento para acne" : a.goal === "manchas" ? "clareador suave" : "hidratação intensa"}`], note };
  }
  if (niche === "habits") return { title: `${nome}, sua rotina de ${a.time ?? 10} min`, items: [Number(a.sleep) < 6 ? "Dormir 30 min mais cedo" : "Manter horário de sono", "Respiração: 3 min", "Planejar o dia: 5 min"], note };
  return { title: `${nome}, ${a.time ?? 15} min por dia`, items: [a.level === "zero" ? "Vocabulário básico" : "Leitura curta", "Áudio/escuta", "Fala em voz alta"], note: "Ajuste conforme seu progresso." };
}

/** Script injetado no app: cobre tela, salva no aparelho e mostra o plano. */
export function onboardingScript(prompt: string): string {
  const flow = onboardingFlow(prompt);
  if (!flow) return "";
  const data = JSON.stringify(flow).replace(/</g, "\\u003c");
  return `<script>(function(){var F=${data};var askText=${askText.toString()};var nextStep=${nextStep.toString()};var checkNum=${checkNum.toString()};var buildPlan=${buildPlan.toString()};var K='nx-onb-'+F.niche+'-'+location.pathname;var A=JSON.parse(localStorage.getItem(K)||'{}');var e=function(s){return String(s).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';'})};var o=document.createElement('div');o.id='nx-onb';o.setAttribute('style','position:fixed;inset:0;z-index:9999;background:rgba(10,12,16,.96);color:#fff;display:flex;align-items:center;justify-content:center;padding:20px;font-family:inherit');document.body.appendChild(o);function done(){var p=buildPlan(F.niche,A);o.innerHTML='<div style="max-width:420px;width:100%"><h2 style="margin:0 0 12px">'+e(p.title)+'</h2><ul style="padding-left:18px;line-height:1.6">'+p.items.map(function(i){return '<li>'+e(i)+'</li>'}).join('')+'</ul><p style="opacity:.7;font-size:13px">'+e(p.note)+'</p><button id="onbGo" style="width:100%;padding:12px;border:0;border-radius:10px;font-weight:700;margin-top:8px">Começar</button><button id="onbRe" style="width:100%;padding:10px;border:0;background:none;color:#fff;opacity:.7;margin-top:4px">Refazer perguntas</button></div>';o.querySelector('#onbGo').onclick=function(){o.style.display='none'};o.querySelector('#onbRe').onclick=function(){A={};localStorage.removeItem(K);show('name')}}function show(id){var s=F.steps.filter(function(x){return x.id===id})[0];if(!s){A.__done=1;localStorage.setItem(K,JSON.stringify(A));return done()}A.__cur=id;localStorage.setItem(K,JSON.stringify(A));var h='<div style="max-width:420px;width:100%"><p style="opacity:.6;margin:0 0 6px">'+e(F.title)+'</p><h2 style="margin:0 0 16px">'+e(askText(s,A))+'</h2>';if(s.t==='opt'){h+=s.opts.map(function(x){return '<button data-v="'+e(x.v)+'" style="display:block;width:100%;padding:12px;margin:6px 0;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:transparent;color:#fff;text-align:left">'+e(x.l)+'</button>'}).join('')}else{h+='<input id="onbIn" '+(s.t==='num'?'inputmode="decimal"':'')+' style="width:100%;padding:12px;border-radius:10px;border:0;box-sizing:border-box"><button id="onbOk" style="width:100%;padding:12px;margin-top:8px;border:0;border-radius:10px;font-weight:700">Continuar</button>'}o.innerHTML=h+'</div>';function go(v){A[s.id]=v;var n=nextStep(F,s.id,v);n?show(n):show('__end')}o.querySelectorAll('[data-v]').forEach(function(b){b.onclick=function(){go(b.getAttribute('data-v'))}});var ok=o.querySelector('#onbOk');if(ok)ok.onclick=function(){var v=o.querySelector('#onbIn').value.trim();if(!v)return;var er=checkNum(s,v);if(er){alert(er);return}go(s.t==='num'?String(Number(v.replace(',','.'))):v)}}A.__done?done():show(A.__cur||'name')})()</script>`;
}
