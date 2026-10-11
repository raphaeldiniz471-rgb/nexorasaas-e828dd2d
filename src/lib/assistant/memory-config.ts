// Configuração de comportamento do Assistente (aba Memória). Puro: usado na UI e no servidor.
export const CONFIG_KEY = "__assistant_config";

export type Setting = { id: string; label: string; hint: string; options: string[] };
export type Module = { id: string; n: number; title: string; desc: string; tone: string; example: string; settings: Setting[] };

export const MODULES: Module[] = [
  { id: "personality", n: 2, title: "Personalidade e Comportamento", desc: "Defina o jeito que o assistente se apresenta e se comunica com você.", tone: "var(--chart-1)",
    example: "Comportamento profissional, tom de voz formal, mas com um leve toque de proximidade.",
    settings: [
      { id: "style", label: "Estilo de personalidade", hint: "profissional, criativo, direto, amigável", options: ["Profissional", "Criativo", "Direto", "Amigável"] },
      { id: "tone", label: "Tom de voz", hint: "formal, descontraído, motivador", options: ["Formal", "Equilibrado", "Descontraído", "Motivador"] },
      { id: "humor", label: "Nível de humor", hint: "sério, equilibrado, divertido", options: ["Sério", "Equilibrado", "Divertido"] },
      { id: "proactivity", label: "Nível de proatividade", hint: "espera comando, médio, iniciativa", options: ["Espera comando", "Médio", "Iniciativa"] },
    ] },
  { id: "communication", n: 3, title: "Comunicação e Respostas", desc: "Controle como ele responde e se expressa.", tone: "var(--chart-5)",
    example: "Respostas mais diretas, mas com exemplos práticos sempre que possível.",
    settings: [
      { id: "objectivity", label: "Objetividade", hint: "direto ou detalhado", options: ["Direto", "Equilibrado", "Detalhado"] },
      { id: "length", label: "Tamanho das respostas", hint: "curtas, médias ou longas", options: ["Curtas", "Médias", "Longas"] },
      { id: "explanation", label: "Nível de explicação", hint: "básico, intermediário ou avançado", options: ["Básico", "Intermediário", "Avançado"] },
      { id: "examples", label: "Uso de exemplos", hint: "com exemplos práticos ou sem", options: ["Sem exemplos", "Com exemplos"] },
    ] },
  { id: "reasoning", n: 4, title: "Inteligência e Raciocínio", desc: "Defina o quanto ele analisa, planeja e explora soluções.", tone: "var(--chart-4)",
    example: "Analisar prós e contras, sugerir alternativas e pensar no longo prazo.",
    settings: [
      { id: "depth", label: "Profundidade de análise", hint: "superficial, média, profunda", options: ["Superficial", "Média", "Profunda"] },
      { id: "planning", label: "Planejamento", hint: "curto, médio, longo prazo", options: ["Curto", "Médio", "Longo prazo"] },
      { id: "creativity", label: "Criatividade", hint: "baixa, média, alta", options: ["Baixa", "Média", "Alta"] },
      { id: "alternatives", label: "Avaliação de alternativas", hint: "1 opção, várias opções", options: ["1 opção", "Várias opções"] },
    ] },
  { id: "empathy", n: 5, title: "Sensibilidade e Empatia", desc: "Ajuste o quanto ele leva em conta o seu contexto e o lado emocional.", tone: "var(--chart-2)",
    example: "Ser mais compreensivo quando estiver frustrado e adaptar a linguagem ao seu momento.",
    settings: [
      { id: "sensitivity", label: "Sensibilidade emocional", hint: "baixa, média, alta", options: ["Baixa", "Média", "Alta"] },
      { id: "warmth", label: "Empatia na conversa", hint: "direta, equilibrada, acolhedora", options: ["Direta", "Equilibrada", "Acolhedora"] },
      { id: "language", label: "Adaptação de linguagem", hint: "técnica, simples, acessível", options: ["Técnica", "Acessível", "Simples"] },
      { id: "focus", label: "Leitura de contexto", hint: "foco no problema, foco na pessoa", options: ["Foco no problema", "Equilibrado", "Foco na pessoa"] },
    ] },
  { id: "autonomy", n: 7, title: "Autonomia e Decisões", desc: "Defina quando ele pode agir sozinho e quando precisa da sua aprovação.", tone: "var(--chart-3)",
    example: "Sugerir soluções e pedir sua aprovação em mudanças importantes.",
    settings: [
      { id: "decision", label: "Tomada de decisão", hint: "sozinho, com confirmação, sempre perguntar", options: ["Sempre perguntar", "Com confirmação", "Sozinho"] },
      { id: "suggest", label: "Sugestão de alternativas", hint: "nunca, às vezes, sempre", options: ["Nunca", "Às vezes", "Sempre"] },
      { id: "risk", label: "Risco de ação", hint: "baixo, médio, alto", options: ["Baixo", "Médio", "Alto"] },
      { id: "validation", label: "Validação de tarefas", hint: "antes de executar, após executar", options: ["Antes de executar", "Após executar"] },
    ] },
];

export const PERSONAL_FIELDS = [
  { id: "info", label: "Informações pessoais", hint: "Nome, profissão, objetivos, estilo de vida." },
  { id: "projects", label: "Projetos e interesses", hint: "Seus projetos, nichos, ideias e metas." },
  { id: "prefs", label: "Preferências", hint: "O que você gosta e não gosta." },
  { id: "current", label: "Contexto atual", hint: "O que está em andamento e o que é prioridade." },
];

export const LEARNING_FIELDS = [
  { id: "history", label: "Histórico de conversas", hint: "Mantém o contexto das conversas." },
  { id: "patterns", label: "Padrões de comportamento", hint: "Identifica o que funciona melhor para você." },
  { id: "evolution", label: "Evolução constante", hint: "Melhora com base nas suas interações." },
];

export type AssistantConfig = { settings: Record<string, string>; personal: Record<string, string>; learning: Record<string, boolean> };

export const DEFAULT_CONFIG: AssistantConfig = {
  settings: {
    style: "Profissional", tone: "Equilibrado", humor: "Equilibrado", proactivity: "Médio",
    objectivity: "Direto", length: "Curtas", explanation: "Intermediário", examples: "Com exemplos",
    depth: "Média", planning: "Médio", creativity: "Média", alternatives: "1 opção",
    sensitivity: "Média", warmth: "Equilibrada", language: "Acessível", focus: "Foco no problema",
    decision: "Com confirmação", suggest: "Às vezes", risk: "Médio", validation: "Antes de executar",
  },
  personal: {},
  learning: { history: true, patterns: true, evolution: true },
};

export function parseConfig(raw?: string | null): AssistantConfig {
  try {
    const j = raw ? JSON.parse(raw) : {};
    return {
      settings: { ...DEFAULT_CONFIG.settings, ...(j.settings ?? {}) },
      personal: { ...(j.personal ?? {}) },
      learning: { ...DEFAULT_CONFIG.learning, ...(j.learning ?? {}) },
    };
  } catch { return DEFAULT_CONFIG; }
}

const LENGTH: Record<string, string> = { Curtas: "no máximo 2 a 4 linhas", "Médias": "1 a 3 parágrafos curtos", Longas: "completa e aprofundada" };

/** Converte a configuração em diretrizes obrigatórias para o modelo. */
export function configDirectives(c: AssistantConfig): string {
  const s = c.settings;
  const lines = [
    `Personalidade: ${s.style}; tom ${s.tone}; humor ${s.humor}; proatividade ${s.proactivity}.`,
    `Objetividade: ${s.objectivity}. Tamanho: ${LENGTH[s.length] ?? s.length}. Explicação nível ${s.explanation}. ${s.examples === "Com exemplos" ? "Inclua exemplo prático quando ajudar." : "Não use exemplos."}`,
    `Raciocínio: análise ${s.depth}; planejamento ${s.planning}; criatividade ${s.creativity}; ${s.alternatives === "Várias opções" ? "compare várias alternativas com prós e contras" : "entregue a melhor opção única"}.`,
    `Empatia: sensibilidade ${s.sensitivity}; postura ${s.warmth}; linguagem ${s.language}; ${s.focus}.`,
    `Autonomia: decisão "${s.decision}"; sugerir alternativas: ${s.suggest}; risco ${s.risk}; validar ${s.validation.toLowerCase()}.`,
  ];
  const p = PERSONAL_FIELDS.map((f) => c.personal[f.id]?.trim() ? `${f.label}: ${c.personal[f.id].trim()}` : "").filter(Boolean);
  if (p.length) lines.push(`MEMÓRIA PESSOAL DO USUÁRIO:\n${p.join("\n")}`);
  if (c.learning.patterns === false) lines.push("Não infira padrões de comportamento do usuário.");
  return `CONFIGURAÇÃO DO USUÁRIO (obrigatória, prevalece sobre o estilo padrão):\n${lines.join("\n")}`;
}

/** Nome pelo qual o usuário quer ser chamado (memórias salvas > campo pessoal). */
export function preferredName(memories: { key?: string; value?: unknown }[]): string | undefined {
  const NOISE = /^(salv[aeo]r?|guard[ae]r?|lembr[ae]r?|anot[ae]r?|ess[ae]|est[ae]|isso|na|no|minha|mem[oó]ria|por|favor|pfv|pf|ok|t[aá]|beleza|obrigad[oa]|e|de|do|da)$/i;
  const clean = (s: string) => {
    const w = s.trim().replace(/[.!,;?].*$/, "").split(/\s+/);
    const cut = w.findIndex((x, i) => i > 0 && NOISE.test(x));
    return w.slice(0, cut > 0 ? Math.min(cut, 2) : 2).join(" ") || undefined;
  };
  const pick = (text: string) => {
    const m = text.match(/(?:me\s+cham[ae]r?\s+(?:de|como)|quero\s+ser\s+chamad[oa]\s+(?:de|como)|pode\s+me\s+chamar\s+de|apelido\s*[:=-]?|chamar\s+de|nome\s+preferido\s*[:=-]?|meu\s+nome\s+[eé]|nome\s*[:=-])\s*([\p{L}][\p{L}' -]{0,40})/iu);
    return m ? clean(m[1]) : undefined;
  };
  for (const m of memories) {
    const k = String(m.key ?? "").toLowerCase();
    if (k === CONFIG_KEY || !m.value) continue;
    if (/(nome_preferido|apelido|como_me_chamar|chamar|^nome$)/.test(k)) return clean(String(m.value));
  }
  const cfg = memories.find((m) => m.key === CONFIG_KEY);
  if (cfg) { const n = pick(String(parseConfig(cfg.value as never).personal?.info ?? "")); if (n) return n; }
  for (const m of memories) if (m.key !== CONFIG_KEY && m.value) { const n = pick(String(m.value)); if (n) return n; }
  return undefined;
}
