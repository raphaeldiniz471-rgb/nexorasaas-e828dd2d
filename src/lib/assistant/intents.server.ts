/**
 * Intent Layer do Assistente — detecta deterministicamente o que o usuário
 * pediu (ensinar, exercitar, corrigir, resumir, traduzir, escrever, revisar,
 * ideias, roteiro, curso, avaliação, apostila) e entrega o conteúdo real
 * através do Generative Engine.
 *
 * O gate de nível é aplicado AQUI, no servidor, antes de qualquer geração.
 */
import type { AssistantPlan } from "./agent.server";
import { capabilityDeniedMessage, levelAllows, type AssistantCapability, type AssistantLevel } from "./levels";
import { generateContent, type GenerativeKind } from "./generative.server";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

type Detected = {
  capability: AssistantCapability;
  kind: GenerativeKind;
  /** anexa vídeos reais relacionados ao tema */
  videos?: boolean;
  /** entrega também em PDF */
  pdf?: boolean;
  /** planilha: gera tabela estruturada e entrega em PDF */
  sheet?: boolean;
  intent: string;
};

/** Ordem importa: o padrão mais específico vence. */
const RULES: { test: RegExp; value: Detected }[] = [
  {
    test: /\b(apresenta[cç][aã]o|slides?|pitch deck)\b.*\b(sobre|de|do|da|para)\b|\b(cri[ae]r?|ger[ae]r?|fa[cz]a|mont[ae]r?|elabor\w*)\b.*\b(apresenta[cç][aã]o|slides?|pitch deck)\b/,
    value: { capability: "create_pdf", kind: "write_text", intent: "criar_apresentacao" },
  },
  {
    test: /\b(corrij[ae]|corrigir|corrige|veja se acertei|minhas respostas)\b/,
    value: { capability: "grade_exercise", kind: "grade", intent: "corrigir_exercicios" },
  },
  {
    // "gere uma planilha de gastos" — cria a tabela e já entrega o PDF (perguntas conceituais não entram)
    test: /^(?!.*\b(o que (e|sao)|como (usar|funciona|faco|fazer)|para que serve|explique|diferenca)\b).*(\b(ger[ae]r?|cri[ae]r?|mont[ae]r?|fa[cz]a|fazer|elabor\w*|prepar\w*|quero|preciso|me (de|da|manda|envie))\b.*\bplanilhas?\b|^planilhas? (de|para|com)\b)/,
    value: { capability: "create_pdf", kind: "write_text", pdf: true, sheet: true, intent: "criar_planilha" },
  },
  {
    test: /\b(apostila|e-?book|ebook|material didatico|material de estudo|guia de estudo|mapa mental)\b/,
    value: { capability: "workbook_pdf", kind: "workbook", pdf: true, intent: "criar_apostila" },
  },
  {
    // "crie um pdf sobre fotossíntese" — gera o conteúdo do tema e entrega em PDF
    test: /\bpdf\b.*\b(sobre|a respeito|acerca|de|do|da)\b|\b(sobre|a respeito)\b.*\bem pdf\b|\b(cri[ae]r?|ger[ae]r?|fa[cz]a|mont[ae]r?)\b.*\bpdf\b/,
    value: { capability: "create_pdf", kind: "write_text", pdf: true, intent: "criar_pdf" },
  },
  {
    test: /\b(avaliacao|prova|simulado|gabarito)\b/,
    value: { capability: "assessment", kind: "assessment", intent: "criar_avaliacao" },
  },
  {
    test: /\b(curso de|curso completo|aulas sequenciais|modulos de|trilha de aprendizado)\b/,
    value: { capability: "course", kind: "course", videos: true, intent: "criar_curso" },
  },
  {
    test: /\b(exercicio|exercicios|questoes|atividades sobre)\b/,
    value: { capability: "exercise_basic", kind: "exercise", intent: "criar_exercicios" },
  },
  {
    test: /\b(roteiro|script de video|storyboard)\b/,
    value: { capability: "script", kind: "script", intent: "criar_roteiro" },
  },
  {
    test: /\b(traduz[ae]|traduzir|traducao|para (o )?(ingles|espanhol|frances|alemao|italiano|portugues)|em ingles|em espanhol)\b/,
    value: { capability: "translate", kind: "translate", intent: "traduzir" },
  },
  {
    test: /\b(resuma|resumir|resumo|sintetize|tldr)\b/,
    value: { capability: "summarize", kind: "summarize", intent: "resumir" },
  },
  {
    test: /\b(melhore|melhorar|revise|revisar|reescreva|ortografia|gramatica)\b/,
    value: { capability: "improve_text", kind: "improve_text", intent: "revisar_texto" },
  },
  {
    test: /\b(ideias|ideia de|sugestoes de|brainstorm|nomes para|sugira nomes)\b/,
    value: { capability: "ideas", kind: "ideas", intent: "gerar_ideias" },
  },
  {
    test: /\b(escreva|redija|crie um texto|faca um texto|monte um texto|post para|legenda para|e-?mail para|carta|artigo sobre|discurso)\b/,
    value: { capability: "write_text", kind: "write_text", intent: "escrever_texto" },
  },
  {
    test: /\b(quero aprender|me ensine|ensina|ensine|aula de|aula sobre|como estudar|me explique|explique|explica)\b/,
    value: { capability: "teach", kind: "teach", videos: true, intent: "ensinar" },
  },
  {
    test: /\b(videos?|video aula|videoaula|aula em video)\b/,
    value: { capability: "videos", kind: "answer", videos: true, intent: "buscar_videos" },
  },
];

export function detectIntent(message: string): Detected | null {
  const q = norm(message);
  for (const rule of RULES) if (rule.test.test(q)) return rule.value;
  return null;
}

/** Tema da mensagem, sem os verbos de comando nem o formato pedido. */
export function extractTopic(message: string): string {
  let t = message
    .replace(
      /^\s*(por favor,?\s*)?(eu\s+)?(me\s+)?(faz\s+|faca\s+|faça\s+)?(pode\s+|poderia\s+|queria\s+|quero\s+|preciso de\s+)?(quero aprender|me ensine|ensine|ensina|me explique|explique|explica|resuma|resumir|traduza|traduzir|escreva|redija|crie|criar|monte|montar|faca|faça|fazer|gere|gerar|elabore|elaborar|sugira|corrija|corrige|revise|melhore|me\s+d[êe])?\s*(me\s+)?/i,
      "",
    )
    .trim();
  // remove o formato pedido ("uma apostila", "um pdf", "em pdf", "um mapa mental")
  t = t
    .replace(/^(um|uma|o|a|uns|umas)?\s*(apostila|e-?book|ebook|pdf|material( didatico| didático| de estudo)?|guia de estudo|mapa mental|documento|resumo|texto|aula|curso|avaliacao|avaliação|prova|simulado|lista de exercicios|lista de exercícios|exercicios|exercícios|roteiro)(\s+(completa|completo|em pdf|interativa|interativo|detalhada|detalhado))*\s*/i, "")
    .replace(/^(sobre|de|do|da|dos|das|acerca de|a respeito de|referente a)\s+/i, "")
    .replace(/^(um|uma|o|a|uns|umas)\s+/i, "")
    .replace(/\s+(em|no formato de|como)\s+(pdf|mapa mental)\b.*$/i, "")
    .replace(/[?!.]+$/, "")
    .trim();
  return t;
}

const MINDMAP_INSTRUCTION = `Você está escrevendo uma APOSTILA COMPLETA, não um resumo e não uma lista solta.
FORMATO OBRIGATÓRIO DE SAÍDA: responda SOMENTE com um JSON válido, sem texto antes ou depois, no formato:
{"title": "<tema exato pedido>", "topics": [{"title": "<tópico>", "summary": "<explicação de 3 a 5 frases>", "points": ["<ponto-chave>", "..."]}], "questions": [{"question": "<pergunta>", "answer": "<resposta>"}]}
Regras obrigatórias:
- Crie de 10 a 14 capítulos progressivos, cada um com título específico.
- Cada summary deve ter de 5 a 8 frases explicativas, com contexto, relações de causa e consequência e exemplos quando aplicáveis.
- Cada capítulo deve ter de 5 a 8 pontos-chave completos; cada ponto precisa explicar uma ideia, não apenas nomeá-la.
- Cubra origem/contexto, conceitos ou cronologia, acontecimentos/desenvolvimento, protagonistas, consequências, diferentes perspectivas, legado e revisão. Adapte esses eixos ao tema em vez de forçar subtítulos genéricos.
- Para temas históricos, diferencie o nome tradicional do processo histórico mais amplo, inclua povos e perspectivas afetadas e evite anacronismos.
- Crie de 10 a 15 perguntas variadas e um gabarito comentado. Toda resposta deve estar sustentada pelos capítulos.
- O conteúdo textual total deve superar 6.500 caracteres e permanecer exclusivamente no tema pedido.
- Não invente dados, datas, citações, empresas ou acontecimentos. Não misture textos de outro assunto.`;

async function buildMindMapWorkbook(input: IntentTurnInput, topic: string, noun = "a apostila"): Promise<AssistantPlan | null> {
  // Nexora Document Creation System: apostilas são produzidas por etapas no workspace de documentos.
  if (input.userId) {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { createDocument } = await import("@/lib/documents/orchestrator.server");
      const { documentId, jobId } = await createDocument(supabaseAdmin as never, input.userId, input.message, null);
      return {
        reply: `✓ Pedido entendido\n✓ Estrutura definida\n⏳ Criando seu material\n\nEstou criando ${noun} sobre **${topic}**. O PDF vai aparecer aqui no chat assim que ficar pronto.\n\n[[nx-doc-job:${documentId}|${jobId}]]`,
        intent: "criar_apostila",
        actions: [],
        suggestions: [{ label: "Abrir documentos", prompt: "Abrir meus documentos" }],
      };
    } catch (error) {
      const msg = (error as Error)?.message ?? "";
      console.error("[documents] falha ao iniciar documento:", msg);
      if (/cr[eé]ditos/i.test(msg)) {
        return { reply: `${msg} Seus créditos diários renovam amanhã, ou você pode comprar mais.\n\n[Ver créditos](/planos)`, intent: "documento_sem_creditos", actions: [], suggestions: [] };
      }
    }
  }
  const { parseMindMap, mindMapToMarkdown } = await import("./mindmap-pdf.server");
  const { buildRequestContract, validateAgainstContract } = await import("./reliability/request-contract");
  const requestContract = buildRequestContract(input.message, (input.history ?? []).map((item) => ({
    role: item.role === "assistant" ? "assistant" as const : "user" as const,
    text: item.content,
  })));
  let lastError = "";
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const raw = await generateContent({
      kind: "workbook",
      level: input.level,
      userId: input.userId,
      userMessage: `Tema da apostila: ${topic}\nPedido original: ${input.message}`,
      material: input.material,
      extraInstruction: [MINDMAP_INSTRUCTION, lastError].filter(Boolean).join("\n\n"),
    });
    if (!raw) return null;
    const doc = parseMindMap(raw, topic);
    if (doc) {
      const md = mindMapToMarkdown(doc);
      const coherence = validateAgainstContract(requestContract, md);
      if (!coherence.overallValid) {
        lastError = `A TENTATIVA ANTERIOR FOI DESCARTADA POR DESVIO DO PEDIDO: ${coherence.failures.join("; ")}. Reescreva exclusivamente sobre "${topic}" e mantenha o formato completo exigido.`;
        continue;
      }
      return {
        reply: `Pronto! Montei a apostila **${doc.title}** em PDF, no formato de mapa mental interativo: ${doc.topics.length} tópicos clicáveis e ${doc.questions.length} perguntas no final (com gabarito).\n\n${doc.topics.map((t, i) => `${i + 1}. ${t.title}`).join("\n")}`,
        intent: "criar_apostila",
        actions: [{ type: "create_pdf" as const, title: doc.title.slice(0, 110), content: md, mindmap: doc }],
        suggestions: [
          { label: "Mais exercícios", prompt: `Crie mais exercícios com gabarito sobre ${topic}.` },
          { label: "Aprofundar um tópico", prompt: `Aprofunde o tópico "${doc.topics[0].title}".` },
        ],
      };
    }
    lastError = "A TENTATIVA ANTERIOR FOI DESCARTADA: o JSON veio inválido, superficial ou incompleto. Refaça com 10 a 14 capítulos, pelo menos 5 pontos explicativos por capítulo, mais de 6.500 caracteres e 10 a 15 perguntas. Devolva apenas JSON válido.";
  }
  return {
    reply: `Não consegui montar a apostila sobre "${topic}" com qualidade suficiente agora. Tente novamente em instantes.`,
    intent: "criar_apostila_falhou",
    actions: [],
    suggestions: [{ label: "Tentar de novo", prompt: input.message }],
  };
}

export type IntentTurnInput = {
  message: string;
  level: AssistantLevel;
  userId?: string | null;
  journeyId?: string | null;
  history?: { role: string; content: string }[];
  /** material anexado/pesquisado */
  material?: string;
};

/**
 * Resolve o turno quando há intenção generativa clara.
 * Devolve `null` quando a mensagem não se encaixa (o motor nativo segue o fluxo).
 */
export async function resolveIntentTurn(input: IntentTurnInput): Promise<AssistantPlan | null> {
  // Education Orchestrator: jornadas de estudo delegadas ao sistema educacional.
  const nq = norm(input.message);
  if (input.userId) {
    const { buildIntentContract } = await import("./intent-contract");
    const c = buildIntentContract(input.message);
    if (c.intent === "task_creation") {
      const title = input.message.replace(/^\s*(por favor,?\s*)?(cri[ae]r?|adicion[ae]r?|agend[ae]r?|marc[ae]r?|me lembr[ae]r?)\s+(uma?\s+)?(tarefa|lembrete|compromisso)?\s*(de|para|pra)?\s*/i, "").replace(/(^|\s)(para |pra )?(amanh[ãa]|hoje|(segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo)(-feira)?|\d{1,2}\/\d{1,2})(?=\s|[.!]|$)/i, " ").replace(/[.!]+$/, "").replace(/\s+/g, " ").trim() || "Nova tarefa";
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const since = new Date(Date.now() - 2 * 60_000).toISOString();
      const { data: dup } = await supabaseAdmin.from("tasks").select("id").eq("user_id", input.userId).eq("title", title).gte("created_at", since).limit(1).maybeSingle();
      if (!dup) {
        const { error } = await supabaseAdmin.from("tasks").insert({ user_id: input.userId, title, status: "pending", priority: c.urgency === "alta" ? "high" : "medium", due_date: c.deadline });
        if (error) {
          console.error("[assistant] tarefa", error.message);
          return { reply: "Não consegui salvar a tarefa agora. Nada foi duplicado — tente de novo em instantes.", intent: "tarefa_falhou", actions: [], suggestions: [] };
        }
      }
      const when = c.deadline ? ` para ${c.deadline.split("-").reverse().join("/")}` : "";
      return { reply: `✓ Tarefa criada: **${title}**${when}\n✓ Agenda e Dashboard atualizados\n\n[Abrir tarefas](/tasks)`, intent: "criar_tarefa", actions: [], suggestions: [{ label: "Ver minhas tarefas", prompt: "Quais são minhas tarefas?" }] };
    }
  }
  if (input.userId) {
    try {
      const { runEducationTurn } = await import("@/lib/education/intent/engine.server");
      const edu = await runEducationTurn({ userId: input.userId, message: input.message, history: input.history, journeyId: input.journeyId });
      if (edu) return edu;
    } catch (e) { console.error("[education] intent engine", e); }
  }
  if (input.userId && /\b(continu[ae]r?|retom[ae]r?)\b.*\bestudos?\b|\b(meus estudos|meu progresso|minha jornada de estudo)\b/.test(nq)) {
    try {
      const { resumeState } = await import("@/lib/education/orchestrator.server");
      const s = await resumeState(input.userId);
      if (s) {
        const na = s.journey.next_action ?? {};
        const where = s.openAttempt ? `Você tem uma avaliação em andamento (${(s.openAttempt as any).edu_assessments?.title}).` : s.openLesson ? "Você parou no meio de uma aula." : na.title ? `Próximo passo: ${na.title} — ${na.reason ?? ""}` : na.reason ?? "";
        const weak = s.weakest.length ? `\nPontos a reforçar: ${s.weakest.map((w) => `${w.title} (${Math.round(w.mastery)}%)`).join(", ")}.` : "";
        return { reply: `✓ Estudo ativo encontrado\n\nRetomando **${s.journey.goal}**.\n${where}${weak}${s.dueReviews ? `\nRevisões pendentes: ${s.dueReviews}.` : ""}\n\n[Abrir meus estudos](/estudos/${s.journey.id})`, intent: "education_resume", actions: [], suggestions: [] };
      }
    } catch (e) { console.error("[education] resume", e); }
  }
  if (input.userId && /\b(me preparar|preparar|estudar|passar|aprovad[oa])\b.*\b(para|pra|no|na)\b.*\b(concurso|guarda|policia|enem|vestibular|prova|exame|certifica\w*|oab|faculdade|inss|bombeiro|tribunal)\b|\b(quero|vou|preciso) estudar (para|pra)\b|\b(professor particular|plano de estudos? (para|pra)|me (ensine|ensina) .+ do zero|quero aprender .+ do zero)\b/.test(nq)) {
    try {
      const { startJourney } = await import("@/lib/education/orchestrator.server");
      const r = await startJourney(input.userId, input.message);
      return {
        reply: r.resumed
          ? `Você já tem uma jornada para **${r.goal}**. Vou continuar de onde parou.\n\n[Abrir meus estudos](/estudos/${r.journeyId})`
          : `✓ Objetivo identificado\n✓ Matérias organizadas\n✓ Diagnóstico preparado\n\nVou preparar seu diagnóstico para **${r.goal}**. Já pesquisei e organizei as matérias. Marque onde sente mais dificuldade e faça o diagnóstico — depois monto seu plano e começo a primeira aula.\n\n[Abrir diagnóstico](/estudos/${r.journeyId})`,
        intent: "education_start", actions: [], suggestions: [{ label: "Continuar meus estudos", prompt: "Continue meus estudos" }],
      };
    } catch (e) { console.error("[education] start", e); }
  }
  const detected = detectIntent(input.message);
  if (!detected) return null;

  if (!levelAllows(input.level, detected.capability)) {
    return {
      reply: `${capabilityDeniedMessage(detected.capability)}\n\nNo seu nível atual eu já explico o tema, dou exemplos e monto exercícios com gabarito.`,
      intent: `${detected.intent}_bloqueado`,
      actions: [],
      suggestions: [
        { label: "Fazer no nível atual", prompt: `Explique ${extractTopic(input.message) || "o tema"} com exemplos e exercícios.` },
        { label: "Ver planos", prompt: "Quais planos liberam esse recurso?" },
      ],
    };
  }

  const topic = extractTopic(input.message) || input.message.trim();
  if (detected.intent === "criar_apresentacao" && input.userId) {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { createPresentation } = await import("@/lib/slides/orchestrator.server");
      const deck = await createPresentation(supabaseAdmin, input.userId, input.message);
      return {
        reply: `Apresentação **${deck.title}** criada com ${deck.slideCount} slides e revisão visual concluída.\n\n[[nx-slides:${deck.presentationId}]]`,
        intent: "criar_apresentacao", actions: [],
        suggestions: [{ label: "Deixar mais visual", prompt: "Edite a apresentação deixando os slides mais visuais e objetivos." }, { label: "Criar versão executiva", prompt: "Crie uma versão executiva desta apresentação." }],
      };
    } catch (error) {
      const message = (error as Error).message;
      return { reply: /cr[eé]ditos/i.test(message) ? message : "Não consegui concluir a apresentação com qualidade agora. Tente novamente em instantes.", intent: "criar_apresentacao_falhou", actions: [], suggestions: [{ label: "Tentar novamente", prompt: input.message }] };
    }
  }
  if (detected.kind === "workbook") return buildMindMapWorkbook(input, topic);
  // PDFs sobre um tema usam o sistema de documentos (pesquisa, imagens, layout, histórico).
  if (detected.intent === "criar_pdf" && input.userId) {
    const doc = await buildMindMapWorkbook(input, topic.replace(/\s+com\s+(imagens?|fotos?|figuras?).*$/i, ""), "o seu PDF");
    if (doc) return { ...doc, intent: "criar_pdf" };
  }
  if (detected.sheet) return buildSpreadsheet(input, topic);
  const previous = [...(input.history ?? [])].reverse().find((t) => t.role === "assistant" && t.content.trim())?.content;
  const material =
    input.material ??
    (["grade", "summarize", "improve_text", "translate"].includes(detected.kind) ? previous : undefined);

  // CONTRATO DO PEDIDO: interpretação obrigatória + validação de coerência.
  const { buildRequestContract, contractPromptBlock, validateAgainstContract, contractClarification } =
    await import("./reliability/request-contract");
  const contract = buildRequestContract(
    input.message,
    (input.history ?? [])
      .filter((h) => h.role === "user" || h.role === "assistant")
      .map((h) => ({ role: h.role as "user" | "assistant", text: h.content })),
  );

  // BANCO DE CONHECIMENTO OPERACIONAL (NOKB): recupera o playbook da capacidade
  // identificada e injeta SOMENTE ele no prompt, com gate real de nível.
  const { resolveOperationalContext } = await import("./nokb/retrieval.server");
  const nokb = await resolveOperationalContext(
    null,
    input.message,
    input.level,
    { hasHistory: (input.history ?? []).length > 0 },
  );
  if (nokb && !nokb.allowed) {
    return {
      reply: `${capabilityDeniedMessage(detected.capability)}\n\nEssa entrega exige o nível ${nokb.playbook.capability.minLevel}. No nível atual eu explico o tema, dou exemplos e monto exercícios com gabarito.`,
      intent: `${detected.intent}_bloqueado`,
      actions: [],
      suggestions: [{ label: "Fazer no nível atual", prompt: `Explique ${extractTopic(input.message) || "o tema"} com exemplos e exercícios.` }],
    };
  }

  let text: string | null = null;
  let lastFailures: string[] = [];
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const candidate = await generateContent({
      kind: detected.kind,
      level: input.level,
      userId: input.userId,
      userMessage: input.message,
      material,
      history: input.history,
      extraInstruction: [
        contractPromptBlock(contract),
        nokb?.promptBlock ?? "",
        attempt > 1 && lastFailures.length
          ? `A TENTATIVA ANTERIOR FOI DESCARTADA por: ${lastFailures.join("; ")}. Produza de novo respeitando o contrato.`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
    });
    if (!candidate) break;
    const verdict = validateAgainstContract(contract, candidate);
    if (verdict.overallValid || attempt === 2) {
      text = candidate; // filtro flexível: a 2ª tentativa é entregue mesmo com ressalvas
      break;
    }
    lastFailures = verdict.failures;
  }

  if (!text && lastFailures.length > 0) {
    return {
      reply: contractClarification(contract),
      intent: `${detected.intent}_validacao_falhou`,
      actions: [],
      suggestions: [
        { label: "Tentar com mais detalhe", prompt: `${input.message} — foque exatamente nesse tema.` },
      ],
    };
  }
  if (!text) return null; // sem provider disponível: o motor nativo assume

  let reply = text;
  if (detected.videos) {
    const { findVideos, formatVideos } = await import("./videos.server");
    reply += formatVideos(await findVideos(topic, 3));
  }

  const actions = detected.pdf
    ? [{ type: "create_pdf" as const, title: topic.slice(0, 110) || "Material Nexora", content: text }]
    : [];

  return {
    reply,
    intent: detected.intent,
    actions,
    suggestions: [
      { label: "Exercícios com gabarito", prompt: `Crie exercícios com gabarito sobre ${topic}.` },
      { label: "Transformar em PDF", prompt: "Transforme esse conteúdo em PDF." },
    ],
  };
}

/** Planilha → tabela estruturada (sem inventar valores) → PDF entregue direto no chat. */
export function parseSheet(raw: string | null, topic: string): import("./pdf.server").SheetTable | null {
  if (!raw) return null;
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]) as { title?: unknown; columns?: unknown; rows?: unknown; totals?: unknown; notes?: unknown };
    const columns = Array.isArray(j.columns) ? j.columns.map((c) => String(c ?? "").trim()).filter(Boolean).slice(0, 12) : [];
    if (columns.length < 2) return null;
    const fit = (r: unknown) => columns.map((_, i) => (Array.isArray(r) ? String(r[i] ?? "").trim() : ""));
    let rows = Array.isArray(j.rows) ? j.rows.slice(0, 400).map(fit) : [];
    if (!rows.length) rows = Array.from({ length: 15 }, () => columns.map(() => ""));
    const totals = Array.isArray(j.totals) && j.totals.some((t) => String(t ?? "").trim()) ? fit(j.totals) : null;
    return {
      title: String(j.title ?? "").trim().slice(0, 110) || `Planilha: ${topic}`.slice(0, 110),
      columns, rows, totals,
      notes: typeof j.notes === "string" && j.notes.trim() ? j.notes.trim().slice(0, 400) : null,
    };
  } catch { return null; }
}

async function buildSpreadsheet(input: IntentTurnInput, topic: string): Promise<AssistantPlan> {
  const instruction = [
    "TAREFA: montar uma PLANILHA. Responda APENAS com JSON válido, sem texto fora dele, no formato:",
    '{"title":"...","columns":["..."],"rows":[["..."]],"totals":["..."] ou null,"notes":"..." ou null}',
    "- 3 a 10 colunas úteis para o objetivo do pedido; cada linha tem exatamente o mesmo número de colunas.",
    "- Use SOMENTE valores que o usuário informou. Nunca invente números, preços, datas ou nomes.",
    "- Se o usuário não deu valores, crie um MODELO: preencha só as colunas descritivas que são estrutura (ex.: categorias, dias da semana, matérias) e deixe os campos numéricos vazios (\"\").",
    "- totals: só quando houver valores numéricos informados; some corretamente, senão null.",
    "- Valores monetários no formato brasileiro (R$ 1.234,56).",
  ].join("\n");
  let table: import("./pdf.server").SheetTable | null = null;
  for (let attempt = 0; attempt < 2 && !table; attempt += 1) {
    const raw = await generateContent({
      kind: "write_text", level: input.level, userId: input.userId, userMessage: input.message,
      history: input.history, extraInstruction: instruction,
    }).catch(() => null);
    table = parseSheet(raw, topic);
  }
  if (!table) {
    return {
      reply: "Não consegui montar a planilha agora. Peça novamente em instantes que eu gero o PDF.",
      intent: "criar_planilha_falhou", actions: [],
      suggestions: [{ label: "Tentar de novo", prompt: input.message }],
    };
  }
  const empty = table.rows.every((r) => r.every((c, i) => i === 0 || !c));
  const md = [
    `| ${table.columns.join(" | ")} |`, `| ${table.columns.map(() => "---").join(" | ")} |`,
    ...table.rows.map((r) => `| ${r.join(" | ")} |`),
    ...(table.totals ? [`| ${table.totals.join(" | ")} |`] : []),
  ].join("\n");
  return {
    reply: `Criei a planilha **${table.title}** com ${table.columns.length} colunas e ${table.rows.length} linhas${empty ? " (modelo pronto para preencher)" : ""}. O PDF está logo abaixo.`,
    intent: "criar_planilha",
    actions: [{ type: "create_pdf" as const, title: table.title, content: md, table }],
    suggestions: [
      { label: "Adicionar colunas", prompt: "Adicione mais colunas nessa planilha." },
      { label: "Preencher com meus dados", prompt: "Vou te passar os valores para preencher a planilha." },
    ],
  };
}
