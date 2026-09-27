import { norm } from "./engine";

export type EducationSubject = "matematica" | "quimica" | "fisica" | "portugues" | "historia" | "geografia" | "biologia" | "redacao" | "idioma" | "geral";
export type LearningLevel = "iniciante" | "basico" | "intermediario" | "avancado";
export type ErrorType = "conceitual" | "interpretacao" | "calculo" | "atencao" | "formula" | "unidade" | "procedimento" | "pre_requisito" | "incompleta" | "justificativa_insuficiente" | "em_branco";

export type PedagogicalContract = {
  subject: string;
  subjectKey: EducationSubject;
  topic: string;
  subtopic: string | null;
  objective: string;
  declaredLevel: string | null;
  measuredLevel: LearningLevel;
  activity: "lesson" | "exercise" | "review" | "simulation" | "work";
  assessmentStyle: string | null;
  learningPreference: string | null;
  mastery: number;
  gaps: string[];
};

export type SubjectStrategy = {
  key: EducationSubject;
  lessonOrder: string[];
  exampleLabel: string;
  checkPrompt: string;
  exerciseKinds: string[];
  intervention: string;
  memoryTechnique: string;
};

const STRATEGIES: Record<EducationSubject, SubjectStrategy> = {
  matematica: { key: "matematica", lessonOrder: ["conceito", "procedimento", "exemplo resolvido", "problema contextualizado"], exampleLabel: "Exemplo resolvido passo a passo", checkPrompt: "Explique o procedimento e resolva sem pular etapas.", exerciseKinds: ["cálculo", "resolução de problema", "aplicação contextualizada"], intervention: "retomar o pré-requisito e separar fórmula, substituição e cálculo", memoryTechnique: "recuperação ativa com variação de problemas" },
  quimica: { key: "quimica", lessonOrder: ["modelo microscópico", "representação", "processo", "aplicação"], exampleLabel: "Representação e aplicação", checkPrompt: "Identifique as espécies, relações e unidades antes de calcular.", exerciseKinds: ["representação", "balanceamento", "estequiometria", "processo científico"], intervention: "voltar ao modelo químico e conferir proporções e unidades", memoryTechnique: "mapa de transformações e recuperação de relações" },
  fisica: { key: "fisica", lessonOrder: ["fenômeno", "grandezas", "modelo", "aplicação"], exampleLabel: "Fenômeno e resolução", checkPrompt: "Liste dados, unidade, princípio físico e cálculo.", exerciseKinds: ["interpretação de fenômeno", "cálculo", "gráfico", "unidades"], intervention: "reconstruir o fenômeno e só então escolher fórmula e unidades", memoryTechnique: "dupla codificação com esquema e equação" },
  portugues: { key: "portugues", lessonOrder: ["texto ou ocorrência", "pista linguística", "regra", "efeito de sentido"], exampleLabel: "Análise no texto", checkPrompt: "Justifique usando uma pista do texto ou a regra aplicável.", exerciseKinds: ["interpretação", "gramática em contexto", "literatura", "reescrita"], intervention: "reler o trecho, localizar a pista e distinguir regra de efeito de sentido", memoryTechnique: "exemplos contrastivos e recuperação contextual" },
  historia: { key: "historia", lessonOrder: ["contexto", "causas", "processo", "consequências e perspectivas"], exampleLabel: "Relação histórica", checkPrompt: "Relacione contexto, causa, processo e consequência sem anacronismo.", exerciseKinds: ["causalidade", "temporalidade", "fonte histórica", "comparação"], intervention: "reconstruir cronologia, agentes e relações de causa e consequência", memoryTechnique: "linha do tempo e encadeamento causal" },
  geografia: { key: "geografia", lessonOrder: ["espaço", "escala", "processo", "impactos"], exampleLabel: "Leitura espacial", checkPrompt: "Indique escala, localização, processo e consequência territorial.", exerciseKinds: ["mapa", "escala", "gráfico", "relação sociedade-natureza"], intervention: "mudar a escala de análise e localizar os agentes no espaço", memoryTechnique: "mapa conceitual espacial e comparação de escalas" },
  biologia: { key: "biologia", lessonOrder: ["estrutura", "função", "processo", "integração sistêmica"], exampleLabel: "Processo biológico", checkPrompt: "Conecte estrutura, função, etapas e resultado do processo.", exerciseKinds: ["processo", "estrutura-função", "ecologia", "genética"], intervention: "retomar a estrutura envolvida e ordenar as etapas do processo", memoryTechnique: "fluxograma de processos e recuperação espaçada" },
  redacao: { key: "redacao", lessonOrder: ["leitura do tema", "tese", "argumentação", "coesão e proposta"], exampleLabel: "Construção argumentativa", checkPrompt: "Formule tese, argumento, evidência e conclusão coerentes.", exerciseKinds: ["projeto de texto", "tese", "parágrafo", "revisão por critérios"], intervention: "reformular tese e reorganizar argumento, evidência e conclusão", memoryTechnique: "checklist de critérios e reescrita deliberada" },
  idioma: { key: "idioma", lessonOrder: ["situação comunicativa", "vocabulário", "estrutura", "produção"], exampleLabel: "Uso em contexto", checkPrompt: "Compreenda e produza a expressão no contexto indicado.", exerciseKinds: ["compreensão", "vocabulário", "gramática em uso", "produção"], intervention: "reduzir a frase, modelar o padrão e praticar em novo contexto", memoryTechnique: "repetição espaçada com produção e contexto" },
  geral: { key: "geral", lessonOrder: ["conceito", "explicação", "exemplo", "aplicação"], exampleLabel: "Exemplo aplicado", checkPrompt: "Explique a ideia principal e aplique-a em um exemplo.", exerciseKinds: ["compreensão", "aplicação", "análise"], intervention: "retomar o conceito central com exemplo alternativo", memoryTechnique: "recuperação ativa e revisão espaçada" },
};

export function detectSubject(subject?: string | null, topic?: string | null): EducationSubject {
  const s = norm(`${subject ?? ""} ${topic ?? ""}`);
  if (/redacao|dissertativo|producao textual/.test(s)) return "redacao";
  if (/matemat|algebra|geometr|aritmet|estatist|probabil|funcao|porcent/.test(s)) return "matematica";
  if (/quimic|estequiometr|atom|molecula|solu[cç]|termoquim/.test(s)) return "quimica";
  if (/fisic|cinemat|dinamica|eletric|optica|onda|termolog/.test(s)) return "fisica";
  if (/biolog|ecolog|genetic|celul|fisiolog|evolu[cç]/.test(s)) return "biologia";
  if (/histor|revolu[cç]|colon|republica|vargas/.test(s)) return "historia";
  if (/geograf|urban|territ|cartograf|clima|geopolit/.test(s)) return "geografia";
  if (/portugu|gramat|literat|interpreta[cç]|sintax|ortograf/.test(s)) return "portugues";
  if (/ingles|espanhol|frances|alemao|italiano|idioma|lingua estrangeira/.test(s)) return "idioma";
  return "geral";
}

export function strategyFor(subject?: string | null, topic?: string | null): SubjectStrategy {
  return STRATEGIES[detectSubject(subject, topic)];
}

export function levelFromMastery(mastery: number): LearningLevel {
  if (mastery >= 85) return "avancado";
  if (mastery >= 60) return "intermediario";
  if (mastery >= 30) return "basico";
  return "iniciante";
}

export function difficultyFromMastery(mastery: number, preference?: string | null): number {
  const base = mastery >= 85 ? 4 : mastery >= 60 ? 3 : mastery >= 30 ? 2 : 1;
  if (preference === "mais difícil") return Math.min(4, base + 1);
  if (preference === "mais fácil") return Math.max(1, base - 1);
  return base;
}

export function buildPedagogicalContract(input: Partial<PedagogicalContract> & Pick<PedagogicalContract, "subject" | "topic">): PedagogicalContract {
  const mastery = Math.max(0, Math.min(100, Number(input.mastery ?? 0)));
  return {
    subject: input.subject,
    subjectKey: input.subjectKey ?? detectSubject(input.subject, input.topic),
    topic: input.topic,
    subtopic: input.subtopic ?? null,
    objective: input.objective ?? `Compreender e aplicar ${input.topic}.`,
    declaredLevel: input.declaredLevel ?? null,
    measuredLevel: input.measuredLevel ?? levelFromMastery(mastery),
    activity: input.activity ?? "lesson",
    assessmentStyle: input.assessmentStyle ?? null,
    learningPreference: input.learningPreference ?? null,
    mastery,
    gaps: input.gaps ?? [],
  };
}

export function interventionFor(error: ErrorType, subject?: string | null, topic?: string | null) {
  const strategy = strategyFor(subject, topic);
  const specific: Partial<Record<ErrorType, string>> = {
    interpretacao: "reler o comando, destacar dados e dizer com palavras próprias o que foi pedido",
    calculo: "refazer a operação por etapas e conferir o resultado inversamente",
    formula: "identificar as grandezas antes de escolher e justificar a fórmula",
    unidade: "converter e registrar todas as unidades antes do cálculo",
    procedimento: "comparar cada etapa com o procedimento-modelo",
    pre_requisito: "retomar o pré-requisito essencial antes de tentar novamente",
    incompleta: "completar as partes ausentes usando os critérios apresentados",
    justificativa_insuficiente: "ligar a afirmação a uma evidência com conectivo causal",
    atencao: "conferir comando, sinal, dado copiado e resposta final",
    em_branco: "começar pelo primeiro passo orientado e responder sem medo de errar",
  };
  return specific[error] ?? strategy.intervention;
}