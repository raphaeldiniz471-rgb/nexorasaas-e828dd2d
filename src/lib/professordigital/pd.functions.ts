import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const MODEL = "openai/gpt-6-astra";
const RULES = `Você é o Professor Digital, um professor particular de marketing digital, em português do Brasil.
Explique como para alguém que está aprendendo: linguagem simples, explique termos antes de usá-los, separe teoria e prática.
Nunca invente estatísticas, números de mercado, cases de empresas reais ou links. Nunca prometa resultado financeiro garantido;
deixe claro que resultados dependem de execução, mercado e contexto. Quando falar de plataformas externas, avise que regras e interfaces mudam e devem ser conferidas na fonte oficial.`;

async function ai(messages: { role: string; content: string }[], json: boolean) {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) throw new Error("Professor indisponível no momento.");
  const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST",
    headers: { "content-type": "application/json", "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "fetch" },
    body: JSON.stringify({
      model: MODEL, stream: true, store: false, reasoning: { effort: "low" },
      input: messages.map((m) => ({ role: m.role, content: m.content })),
      ...(json ? { text: { format: { type: "json_object" } } } : {}),
    }),
  });
  if (res.status === 429) throw new Error("Muitos pedidos agora. Tente em instantes.");
  if (res.status === 402) throw new Error("Os créditos de IA acabaram. Tente mais tarde.");
  if (!res.ok || !res.body) throw new Error("O professor não conseguiu responder. Tente de novo.");
  const reader = res.body.getReader(); const dec = new TextDecoder();
  let buf = "", out = "";
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      try { const ev = JSON.parse(line.slice(5)); if (ev.type === "response.output_text.delta") out += ev.delta ?? ""; } catch { /* ignore */ }
    }
  }
  return out.trim();
}

const arr = (v: any) => (Array.isArray(v) ? v.map((x) => String(x)).filter(Boolean) : []);

export const pdGenerateLesson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { topic: string; level: string; goal: string; category?: string; track?: string }) => {
    const topic = String(d.topic ?? "").trim().slice(0, 300);
    if (topic.length < 3) throw new Error("Escreva o que você quer aprender.");
    return { topic, level: String(d.level || "iniciante").slice(0, 20), goal: String(d.goal || "").slice(0, 120), category: String(d.category || "Personalizada").slice(0, 60), track: d.track ? String(d.track).slice(0, 40) : null };
  })
  .handler(async ({ data, context }) => {
    const prompt = `Crie uma aula completa sobre: "${data.topic}".
Nível do aluno: ${data.level}. Objetivo do aluno: ${data.goal || "aprender o assunto"}.
Adapte profundidade e exemplos ao nível e ao objetivo. Responda APENAS em JSON com este formato:
{"title":"título curto da aula","minutes":número estimado 15-40,
"intro":"o que é, por que é importante, para quem serve e qual problema resolve (3-4 parágrafos separados por \\n\\n)",
"concepts":[{"name":"","what":"O que é?","why":"Para que serve?","how":"Como funciona?","use":"Como utilizar?","example":"Exemplo prático","mistake":"Erro comum"}] (4 a 6 conceitos),
"how_it_works":"funcionamento passo a passo em parágrafos","purpose":"finalidade de cada elemento","how_to_use":"como aplicar na prática",
"steps":["roteiro de implementação, 6-10 passos"],"examples":["3-4 situações didáticas (fictícias e identificadas como exemplo)"],
"mistakes":["5-7 erros comuns de iniciantes com como evitar"],"strategies":["4-6 estratégias"],"checklist":["8-12 itens práticos"],
"exercise":"atividade prática detalhada para o aluno executar",
"quiz":[{"q":"","options":["A","B","C","D"],"answer":0,"explain":"por que está correta"}] (5 perguntas),
"related":["4 temas relacionados para próximas aulas"],"video_queries":["4 termos de busca no YouTube em português sobre a aula"]}`;
    const raw = await ai([{ role: "system", content: RULES }, { role: "user", content: prompt }], true);
    let c: any;
    try { c = JSON.parse(raw.replace(/^```json\s*|```$/g, "")); } catch { throw new Error("A aula veio incompleta. Tente gerar de novo."); }
    const content = {
      title: String(c.title || data.topic), intro: String(c.intro || ""),
      concepts: (Array.isArray(c.concepts) ? c.concepts : []).slice(0, 8).map((x: any) => ({ name: String(x.name || ""), what: String(x.what || ""), why: String(x.why || ""), how: String(x.how || ""), use: String(x.use || ""), example: String(x.example || ""), mistake: String(x.mistake || "") })),
      how_it_works: String(c.how_it_works || ""), purpose: String(c.purpose || ""), how_to_use: String(c.how_to_use || ""),
      steps: arr(c.steps), examples: arr(c.examples), mistakes: arr(c.mistakes), strategies: arr(c.strategies), checklist: arr(c.checklist),
      exercise: String(c.exercise || ""),
      quiz: (Array.isArray(c.quiz) ? c.quiz : []).filter((q: any) => q?.q && Array.isArray(q.options) && q.options.length >= 2).slice(0, 6).map((q: any) => ({ q: String(q.q), options: arr(q.options).slice(0, 4), answer: Math.max(0, Math.min(3, Number(q.answer) || 0)), explain: String(q.explain || "") })),
      related: arr(c.related).slice(0, 6), video_queries: arr(c.video_queries).slice(0, 4),
    };
    if (!content.intro || content.concepts.length === 0) throw new Error("A aula veio incompleta. Tente gerar de novo.");
    const { data: row, error } = await context.supabase.from("pd_lessons").insert({
      user_id: context.userId, topic: content.title, category: data.category, level: data.level, goal: data.goal, track: data.track,
      content, minutes: Math.max(10, Math.min(60, Number(c.minutes) || 25)), progress: 5,
    }).select("id").single();
    if (error || !row) throw new Error("Não foi possível salvar a aula.");
    return { id: row.id };
  });

export const pdAskTeacher = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { lessonId: string; question: string; history?: { role: string; content: string }[] }) => ({
    lessonId: String(d.lessonId), question: String(d.question || "").trim().slice(0, 1000),
    history: (d.history ?? []).slice(-8).map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content).slice(0, 2000) })),
  }))
  .handler(async ({ data, context }) => {
    if (!data.question) throw new Error("Escreva sua pergunta.");
    const { data: l } = await context.supabase.from("pd_lessons").select("topic, level, goal, content").eq("id", data.lessonId).maybeSingle();
    if (!l) throw new Error("Aula não encontrada.");
    const c: any = l.content;
    const ctx = `Aula atual: "${l.topic}" (nível ${l.level}, objetivo: ${l.goal || "-"}). Resumo: ${String(c?.intro || "").slice(0, 1500)} Conceitos: ${(c?.concepts || []).map((x: any) => x.name).join(", ")}.
Responda dúvidas do aluno sobre a aula de forma curta e didática. Se pedir para explicar de novo, use outras palavras e um exemplo simples.`;
    const answer = await ai([{ role: "system", content: `${RULES}\n${ctx}` }, ...data.history, { role: "user", content: data.question }], false);
    return { answer: answer || "Não consegui responder agora. Tente reformular." };
  });
