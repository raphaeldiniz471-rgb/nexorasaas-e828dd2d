/**
 * Banco extensível de sinais de intenção educacional.
 * Sinais NÃO são comandos rígidos: cada padrão contribui com um peso; o resolver
 * combina sinais + entidades + contexto + memória. Novas intenções entram com
 * `registerIntent` sem alterar o resolver.
 */
export type EduIntent =
  | "START_STUDY" | "CONTINUE_STUDY" | "CREATE_STUDY_PLAN" | "CREATE_DIAGNOSTIC" | "START_LESSON" | "EXPLAIN_TOPIC"
  | "SIMPLIFY_EXPLANATION" | "ASK_QUESTION" | "SOLVE_EXERCISE" | "CREATE_EXERCISES" | "CREATE_ASSIGNMENT" | "CREATE_TEST"
  | "CREATE_SIMULATION" | "CORRECT_ACTIVITY" | "REVIEW_TOPIC" | "CREATE_REVIEW" | "IDENTIFY_DIFFICULTY" | "TRACK_PROGRESS"
  | "SHOW_PROGRESS" | "SHOW_GRADES" | "SHOW_PERFORMANCE" | "CREATE_SUMMARY" | "CREATE_FLASHCARDS" | "CREATE_APOSTILA"
  | "CREATE_PDF" | "CREATE_SLIDES" | "SEARCH_CONTENT" | "SEARCH_VIDEO" | "SEARCH_SOURCE" | "INTERPRET_EDICT" | "ANALYZE_EXAM"
  | "CREATE_CURRICULUM" | "CHANGE_STUDY_PLAN" | "RESUME_COURSE" | "CHANGE_SUBJECT" | "CHANGE_DIFFICULTY" | "PRACTICE"
  | "PREPARE_FOR_EXAM" | "PREPARE_FOR_CONTEST" | "PREPARE_FOR_SCHOOL" | "PREPARE_FOR_COLLEGE" | "PREPARE_FOR_CERTIFICATION"
  | "LEARN_LANGUAGE" | "ASK_EDUCATIONAL_QUESTION" | "HELP" | "WHAT_TO_STUDY" | "GOAL_TO_PASS";

export type Signal = { re: RegExp; w: number };
export type IntentDef = { intent: EduIntent | string; signals: Signal[]; /** exige entidade educacional para disparar sozinho */ needsEntity?: boolean };

const S = (re: RegExp, w = 1): Signal => ({ re, w });

// Famílias de expressões reutilizadas (base inicial; ampliável).
export const FAM = {
  study: /\b(estudar|estudo|estudando|comecar a estudar|voltar a estudar|continuar estudando|estudar melhor|me preparar|preparar|preparacao|treinar|treino|praticar|pratica|revisar|revisao|aprender|focar|me dedicar)\b/,
  exam: /\b(enem|exame nacional|vestibular\w*|fuvest|unicamp|prova|provas|exame|avaliacao|simulados?)\b/,
  contest: /\b(concursos?|concurseiro|edital|guarda municipal|guarda|policia\w*|pm|pf|prf|bombeiros?|tribunal|trt|tre|tj|banco do brasil|caixa|inss|prefeitura|camara|orgao publico|carreira publica|receita federal)\b/,
  lesson: /\b(aula|me de uma aula|me da uma aula|comecar aula|proxima aula|continuar aula|aula (completa|detalhada|rapida|resumida))\b/,
  exercise: /\b(exercicios?|questoes?|atividades?|lista( de exercicios)?|me passe questoes|crie questoes|questoes para praticar)\b/,
  assess: /\b(simulados?|simulacao|simular (a )?prova|fazer (uma )?prova|fazer (um )?teste|me avalie|avalie meu conhecimento|saber meu nivel|diagnostico|teste diagnostico)\b/,
  review: /\b(revisar|revisao|relembrar|nao lembro|esqueci|preciso revisar|quero revisar)\b/,
  confused: /\b(nao entendi|nao entendo|nao consegui entender|nao estou entendendo|explica (melhor|de novo|mais simples)|simplifica\w*|mais simples|faca uma analogia|de um exemplo|outro exemplo|ficou confuso|nao ficou claro)\b/,
  difficulty: /\b((tenho|estou com|sinto|sinto muita|ando com)\s+(muita |bastante |alguma |uma )?dificuldade|nao consigo|estou errando|erro muito|tenho duvida|esta dificil|nao consigo aprender|sou pessimo|sou fraco|tenho problema com)\b/,
  progress: /\b(meu desempenho|meu progresso|minha evolucao|como estou( indo)?|minhas? notas?|meus erros|onde estou errando|onde tenho dificuldade|meu nivel|meu dominio|quanto evolui|meu rendimento)\b/,
  plan: /\b(plano( de estudos?)?|planejamento|cronograma( de estudos)?|organiz\w+ (meus )?estudos|rotina( de estudos)?|calendario|agenda de estudos?)\b/,
  what: /\b(o que (eu )?(devo|preciso|tenho que) estudar|o que estudar( hoje| agora)?|por onde (eu )?comeco|qual (o )?proximo passo|quando estudar)\b/,
  cont: /^(continuar|continua|continue|vamos continuar|bora continuar|proxima|proximo|seguir|segue|vamos la|bora)[.! ]*$|\b(continue (minha aula|meus estudos)|continuar (meus )?estudos|onde paramos|de onde parei|retomar (meus )?estudos|voltar a estudar|continuar de onde parei)\b/,
  change: /\b(quero mudar|mud[ae] (meu |o )?(plano|objetivo)|troc[ae] (a |de )?materia|estudar outra coisa|quero focar em|focar mais em|quero parar (isso|com isso)|outro assunto|mudar (de )?materia)\b/,
  harder: /\b(muito facil|esta facil|aumenta\w* a dificuldade|mais dificeis?|nivel avancado|mais puxad\w+)\b/,
  easier: /\b(muito dificil|diminu\w* a dificuldade|mais faceis?|nivel basico|mais leve)\b/,
  pass: /\b(quero passar|preciso passar|passar (no|na|em|nesse|nessa)|conseguir (a |minha )?vaga|ser aprovad\w|aprovacao)\b/,
  help: /^(me ajuda|me ajude|ajuda|socorro|pode me ajudar|preciso de ajuda)[?!. ]*$/,
  video: /\b(videos?|videoaula|youtube|me indica\w* (um )?video)\b/,
  doc: /\b(apostila|material( de estudo)?|pdf|documento|fichamento|mapa mental|resumo)\b/,
};

export const INTENT_DEFS: IntentDef[] = [
  { intent: "CONTINUE_STUDY", signals: [S(FAM.cont, 2.2)] },
  { intent: "HELP", signals: [S(FAM.help, 2.2)] },
  { intent: "WHAT_TO_STUDY", signals: [S(FAM.what, 2.2)] },
  { intent: "SHOW_PROGRESS", signals: [S(FAM.progress, 2)] },
  { intent: "SIMPLIFY_EXPLANATION", signals: [S(FAM.confused, 2)] },
  { intent: "IDENTIFY_DIFFICULTY", signals: [S(FAM.difficulty, 1.8)] },
  { intent: "CHANGE_DIFFICULTY", signals: [S(FAM.harder, 2), S(FAM.easier, 2)] },
  { intent: "CHANGE_SUBJECT", signals: [S(FAM.change, 2)] },
  { intent: "CREATE_SIMULATION", signals: [S(/\b(simulados?|simulacao|simular (a )?prova|fazer (uma )?prova)\b/, 2)] },
  { intent: "CREATE_DIAGNOSTIC", signals: [S(/\b(diagnostico|me avalie|avalie meu conhecimento|saber meu nivel|teste de nivel)\b/, 2)] },
  { intent: "REVIEW_TOPIC", signals: [S(FAM.review, 1.6)] },
  { intent: "CREATE_EXERCISES", signals: [S(FAM.exercise, 1.3), S(/\b(praticar|treinar)\b/, 0.5)], needsEntity: true },
  { intent: "START_LESSON", signals: [S(FAM.lesson, 1.8)] },
  { intent: "CREATE_STUDY_PLAN", signals: [S(FAM.plan, 1.8)] },
  { intent: "SEARCH_VIDEO", signals: [S(FAM.video, 2)] },
  { intent: "CREATE_APOSTILA", signals: [S(/\bapostila\b/, 2.5)] },
  { intent: "CREATE_FLASHCARDS", signals: [S(/\bflash ?cards?\b/, 2.5)] },
  { intent: "CREATE_SLIDES", signals: [S(/\b(slides?|apresentacao)\b/, 2)] },
  { intent: "CREATE_SUMMARY", signals: [S(/\b(resumo|resuma|fichamento)\b/, 1.6)] },
  { intent: "CREATE_PDF", signals: [S(/\bpdf\b/, 1.5)] },
  { intent: "CREATE_ASSIGNMENT", signals: [S(/\btrabalho( escolar)?\b/, 1.5)] },
  { intent: "INTERPRET_EDICT", signals: [S(/\b(edital|conteudo programatico)\b/, 1.2)] },
  { intent: "GOAL_TO_PASS", signals: [S(FAM.pass, 1.8)] },
  { intent: "PREPARE_FOR_EXAM", signals: [S(FAM.study, 1), S(FAM.exam, 1)], needsEntity: true },
  { intent: "PREPARE_FOR_CONTEST", signals: [S(FAM.study, 1), S(FAM.contest, 1.2)], needsEntity: true },
  { intent: "LEARN_LANGUAGE", signals: [S(/\b(aprender|estudar|falar|treinar)\b.*\b(ingles|espanhol|frances|alemao|italiano|japones|mandarim|idioma|lingua estrangeira)\b/, 2.2)] },
  { intent: "PREPARE_FOR_COLLEGE", signals: [S(FAM.study, 1), S(/\b(faculdade|universidade|semestre|disciplina da faculdade|calculo [0-9i]+)\b/, 1)] },
  { intent: "PREPARE_FOR_SCHOOL", signals: [S(FAM.study, 1), S(/\b(escola|colegio|ensino medio|ensino fundamental|\d+o? ano|serie)\b/, 1)] },
  { intent: "PREPARE_FOR_CERTIFICATION", signals: [S(FAM.study, 1), S(/\b(certificacao|certificado|aws|cisco|pmp|toefl|ielts|oab)\b/, 1.2)] },
  { intent: "START_STUDY", signals: [S(/\b(quero|preciso|vou|gostaria de|bora|quero comecar a|vamos)\s+(estudar|me preparar|treinar|praticar)\b/, 1.6), S(/\b(professor particular|me ensin[ae] .+ do zero|aprender .+ do zero)\b/, 2)] },
  { intent: "EXPLAIN_TOPIC", signals: [S(/^(o que (e|sao|significa)|como funciona|por que|porque|explica|explique|me explica|me ensina|ensine)\b/, 1.2)] },
];

export function registerIntent(def: IntentDef) {
  const i = INTENT_DEFS.findIndex((d) => d.intent === def.intent);
  if (i >= 0) INTENT_DEFS[i] = { ...INTENT_DEFS[i], signals: [...INTENT_DEFS[i].signals, ...def.signals] };
  else INTENT_DEFS.push(def);
}

/** Intenções que o motor executa; as demais são repassadas aos motores existentes (documentos, respostas). */
export const DELEGATED = new Set<string>(["EXPLAIN_TOPIC", "ASK_EDUCATIONAL_QUESTION", "CREATE_APOSTILA", "CREATE_PDF", "CREATE_SUMMARY", "CREATE_FLASHCARDS", "CREATE_SLIDES", "CREATE_ASSIGNMENT", "SEARCH_CONTENT", "SEARCH_SOURCE", "SOLVE_EXERCISE", "ASK_QUESTION"]);

export const PREPARE = new Set<string>(["START_STUDY", "PREPARE_FOR_EXAM", "PREPARE_FOR_CONTEST", "PREPARE_FOR_COLLEGE", "PREPARE_FOR_SCHOOL", "PREPARE_FOR_CERTIFICATION", "LEARN_LANGUAGE", "GOAL_TO_PASS", "CREATE_CURRICULUM", "INTERPRET_EDICT", "CREATE_STUDY_PLAN"]);
