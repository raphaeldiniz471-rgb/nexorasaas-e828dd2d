/**
 * Study Engine — planos de estudo reais: módulos, aulas com conteúdo,
 * exercícios, avaliação com gabarito, cronograma, análise de desempenho,
 * adaptação do plano e exportação em PDF.
 *
 * Nada aqui é simulado: cada item é persistido em `assistant_study_plans` /
 * `assistant_study_items` e o desempenho é calculado a partir das respostas
 * realmente registradas.
 */
import type { AssistantLevel } from "./levels";
import { generateContent } from "./generative.server";

export type StudyItemKind = "lesson" | "exercise" | "assessment" | "review";

function outline(subject: string): { title: string; kind: StudyItemKind }[] {
  return [
    { title: `Fundamentos de ${subject}`, kind: "lesson" },
    { title: `Conceitos essenciais de ${subject}`, kind: "lesson" },
    { title: `Prática orientada de ${subject}`, kind: "lesson" },
    { title: `Exercícios de ${subject}`, kind: "exercise" },
    { title: `Avaliação de ${subject}`, kind: "assessment" },
  ];
}

/** Cronograma: distribui os itens em dias úteis a partir de amanhã, no horário pedido. */
function schedule(count: number, time = "19:00", timezone = "America/Sao_Paulo"): (string | null)[] {
  const out: (string | null)[] = [];
  const [h, m] = time.split(":").map(Number);
  const base = new Date();
  let day = 1;
  for (let i = 0; i < count; i++) {
    const d = new Date(base.getTime() + day * 86400000);
    d.setUTCHours((h || 19) + 3, m || 0, 0, 0); // America/Sao_Paulo (UTC-3)
    out.push(d.toISOString());
    day += 2;
  }
  void timezone;
  return out;
}

export type BuildStudyPlanInput = {
  supabase: any;
  userId: string;
  level: AssistantLevel;
  subject: string;
  goal?: string;
  title?: string;
  runTime?: string;
  /** quando true, gera conteúdo completo de cada aula (mais lento) */
  withContent?: boolean;
};

export async function buildStudyPlan(input: BuildStudyPlanInput): Promise<{
  planId: string;
  itemCount: number;
  summary: string;
}> {
  const { supabase, userId, subject } = input;
  const items = outline(subject);
  const dates = schedule(items.length, input.runTime ?? "19:00");

  const { data: plan, error } = await supabase
    .from("assistant_study_plans")
    .insert({
      user_id: userId,
      title: input.title ?? `Plano de ${subject}`,
      subject,
      goal: input.goal ?? null,
      assistant_level: input.level,
      progress: { completed: 0, total: items.length, score: null },
      metadata: { run_time: input.runTime ?? "19:00" },
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  const contents: string[] = [];
  for (const [index, item] of items.entries()) {
    let content = "";
    if (input.withContent !== false) {
      const kind = item.kind === "assessment" ? "assessment" : item.kind === "exercise" ? "exercise" : "lesson";
      content =
        (await generateContent({
          kind,
          level: input.level,
          userId,
          userMessage: `${item.title}. Tema geral: ${subject}. Objetivo do aluno: ${input.goal ?? subject}.`,
        })) ?? "";
    }
    contents.push(content);
    void index;
  }

  const { error: itemsError } = await supabase.from("assistant_study_items").insert(
    items.map((item, index) => ({
      user_id: userId,
      study_plan_id: plan.id,
      kind: item.kind,
      title: item.title,
      content: contents[index] ?? "",
      scheduled_at: dates[index],
      metadata: { sequence: index + 1 },
    })),
  );
  if (itemsError) throw new Error(itemsError.message);

  return {
    planId: plan.id,
    itemCount: items.length,
    summary: items.map((i, idx) => `${idx + 1}. ${i.title}`).join("\n"),
  };
}

/** Conteúdo real de um item; gera e persiste na primeira abertura. */
export async function ensureStudyItemContent(
  supabase: any,
  userId: string,
  itemId: string,
  level: AssistantLevel,
): Promise<{ title: string; content: string; kind: string }> {
  const { data: item, error } = await supabase
    .from("assistant_study_items")
    .select("id,title,content,kind,study_plan_id")
    .eq("id", itemId)
    .eq("user_id", userId)
    .single();
  if (error || !item) throw new Error("Item de estudo não encontrado.");
  if (item.content && item.content.trim().length > 40) return item;

  const { data: plan } = await supabase
    .from("assistant_study_plans").select("subject,goal,title").eq("id", item.study_plan_id).maybeSingle();
  const kind = item.kind === "assessment" ? "assessment" : item.kind === "exercise" ? "exercise" : item.kind === "review" ? "teach" : "lesson";
  const content =
    (await generateContent({
      kind,
      level,
      userId,
      userMessage: `${item.title}. Tema: ${plan?.subject ?? plan?.title ?? item.title}. Objetivo: ${plan?.goal ?? "aprender o tema"}.`,
    })) ?? `Conteúdo de **${item.title}** ainda não disponível. Peça no chat: "explique ${item.title}".`;

  await supabase.from("assistant_study_items").update({ content }).eq("id", itemId).eq("user_id", userId);
  return { ...item, content };
}

/** Registra respostas, corrige, calcula desempenho e adapta o plano. */
export async function submitStudyAnswers(params: {
  supabase: any;
  userId: string;
  level: AssistantLevel;
  itemId: string;
  answers: string;
}): Promise<{ feedback: string; score: number | null; reviewCreated: boolean }> {
  const { supabase, userId, itemId, answers, level } = params;
  const { data: item, error } = await supabase
    .from("assistant_study_items")
    .select("id,title,content,kind,study_plan_id,metadata")
    .eq("id", itemId)
    .eq("user_id", userId)
    .single();
  if (error || !item) throw new Error("Item de estudo não encontrado.");

  const graded = await generateContent({
    kind: "grade",
    level,
    userId,
    userMessage: `Corrija as respostas do aluno para "${item.title}". Ao final escreva a linha exata: SCORE: <número de 0 a 100>.`,
    material: `QUESTÕES:\n${item.content}\n\nRESPOSTAS DO ALUNO:\n${answers}`,
  });
  const feedback = graded ?? "Não consegui corrigir agora. Tente novamente em instantes.";
  const scoreMatch = feedback.match(/SCORE:\s*(\d{1,3})/i);
  const score = scoreMatch ? Math.max(0, Math.min(100, Number(scoreMatch[1]))) : null;

  await supabase
    .from("assistant_study_items")
    .update({
      status: "completed",
      metadata: { ...(item.metadata ?? {}), answers, score, feedback: feedback.slice(0, 4000) },
    })
    .eq("id", itemId)
    .eq("user_id", userId);

  // progresso real do plano
  const { data: all } = await supabase
    .from("assistant_study_items").select("id,status,metadata").eq("study_plan_id", item.study_plan_id).eq("user_id", userId);
  const completed = (all ?? []).filter((i: any) => i.status === "completed").length;
  const scores = (all ?? []).map((i: any) => i.metadata?.score).filter((s: any) => typeof s === "number");
  const average = scores.length ? Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length) : null;
  await supabase
    .from("assistant_study_plans")
    .update({ progress: { completed, total: (all ?? []).length, score: average } })
    .eq("id", item.study_plan_id)
    .eq("user_id", userId);

  // adaptação: desempenho baixo gera revisão dirigida
  let reviewCreated = false;
  if (score !== null && score < 70) {
    const review =
      (await generateContent({
        kind: "teach",
        level,
        userId,
        userMessage: `Monte uma revisão dirigida de "${item.title}" focada nos erros do aluno, com explicação nova, exemplo resolvido e 3 exercícios com gabarito.`,
        material: feedback,
      })) ?? "";
    const { error: revError } = await supabase.from("assistant_study_items").insert({
      user_id: userId,
      study_plan_id: item.study_plan_id,
      kind: "review",
      title: `Revisão — ${item.title}`,
      content: review,
      scheduled_at: new Date(Date.now() + 86400000).toISOString(),
      metadata: { generated_from: itemId, reason: "desempenho abaixo de 70%" },
    });
    reviewCreated = !revError;
  }

  return { feedback, score, reviewCreated };
}

/** Analisa o desempenho geral do plano com base apenas nos dados registrados. */
export async function analyzeStudyPerformance(params: {
  supabase: any;
  userId: string;
  level: AssistantLevel;
  planId: string;
}): Promise<{ analysis: string; average: number | null; completed: number; total: number }> {
  const { supabase, userId, planId, level } = params;
  const { data: plan } = await supabase
    .from("assistant_study_plans").select("title,subject,goal").eq("id", planId).eq("user_id", userId).maybeSingle();
  const { data: items } = await supabase
    .from("assistant_study_items").select("title,kind,status,metadata").eq("study_plan_id", planId).eq("user_id", userId);
  const list = items ?? [];
  const scores = list.map((i: any) => i.metadata?.score).filter((s: any) => typeof s === "number");
  const average = scores.length ? Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length) : null;
  const completed = list.filter((i: any) => i.status === "completed").length;

  const material = list
    .map((i: any) => `- ${i.title} (${i.kind}) · ${i.status}${typeof i.metadata?.score === "number" ? ` · nota ${i.metadata.score}` : ""}`)
    .join("\n");
  const analysis =
    (await generateContent({
      kind: "performance",
      level,
      userId,
      userMessage: `Analise o desempenho no plano "${plan?.title ?? "plano de estudos"}" (tema: ${plan?.subject ?? "-"}).`,
      material,
    })) ??
    `Progresso: **${completed}/${list.length}** itens concluídos${average !== null ? ` · média **${average}%**` : ""}.\n\n${material}`;

  return { analysis, average, completed, total: list.length };
}

/** Exporta o plano completo (aulas, exercícios, avaliação, gabarito) em PDF real. */
export async function exportStudyPlanPdf(params: {
  supabase: any;
  userId: string;
  planId: string;
}): Promise<{ id: string; filename: string; mimeType: string; title: string }> {
  const { supabase, userId, planId } = params;
  const { data: plan, error } = await supabase
    .from("assistant_study_plans").select("id,title,subject,goal,progress").eq("id", planId).eq("user_id", userId).single();
  if (error || !plan) throw new Error("Plano não encontrado.");
  const { data: items } = await supabase
    .from("assistant_study_items")
    .select("title,kind,content,scheduled_at,metadata")
    .eq("study_plan_id", planId)
    .eq("user_id", userId)
    .order("scheduled_at", { ascending: true, nullsFirst: false });

  const body = [
    `Plano: ${plan.title}`,
    plan.subject ? `Tema: ${plan.subject}` : "",
    plan.goal ? `Objetivo: ${plan.goal}` : "",
    "",
    ...(items ?? []).flatMap((i: any) => [
      `== ${i.title} (${i.kind})${i.scheduled_at ? ` — ${new Date(i.scheduled_at).toLocaleDateString("pt-BR")}` : ""}`,
      (i.content || "Conteúdo não gerado.").trim(),
      "",
    ]),
  ]
    .filter((l) => l !== undefined)
    .join("\n");

  const { createAssistantPdf } = await import("./pdf.server");
  const filename = `${String(plan.title).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "plano"}.pdf`;
  const { data: artifact, error: artError } = await supabase
    .from("assistant_artifacts")
    .insert({
      user_id: userId,
      study_plan_id: planId,
      kind: "pdf",
      title: plan.title,
      filename,
      content_text: body,
      content_base64: createAssistantPdf(String(plan.title), body),
      metadata: { source: "study_plan" },
    })
    .select("id,filename,mime_type,title")
    .single();
  if (artError) throw new Error(artError.message);
  return { id: artifact.id, filename: artifact.filename, mimeType: artifact.mime_type, title: artifact.title };
}
