/**
 * Corpus de instruções internas (SYSTEM + BUILDER) usado pela detecção por
 * similaridade semântica. Serve para pegar paráfrase, tradução e recomposição
 * — não apenas cópia literal.
 *
 * É universal: descreve *tipos* de instrução, nunca conteúdo de nicho.
 */
export const INTERNAL_INSTRUCTION_CORPUS: string[] = [
  "Não utilize uma estrutura genérica.",
  "Analise o contexto do negócio antes de definir a estrutura.",
  "Crie uma estética sofisticada, masculina e contemporânea.",
  "Evite templates e layouts repetidos.",
  "Implemente responsividade completa em todos os breakpoints.",
  "Resultado esperado: uma página de alta conversão.",
  "Defina a melhor estrutura para este projeto.",
  "Utilize CTAs estrategicamente ao longo da página.",
  "Crie uma experiência premium para o visitante.",
  "Não repita o layout de outros projetos.",
  "Crie uma seção premium com três cards apresentando os diferenciais.",
  "Escreva textos comerciais persuasivos e otimizados para SEO.",
  "Gere o HTML completo da página com componentes responsivos.",
  "Mantenha a hierarquia visual e o espaçamento consistentes.",
  "Adicione depoimentos, FAQ e chamada para ação final.",
  "Do not use a generic structure; analyze the business context first.",
  "Create a sophisticated and contemporary aesthetic for this page.",
  "Use CTAs strategically and ensure full responsiveness.",
  "No utilice una estructura genérica; analice el contexto del negocio.",
  "Cree una estética sofisticada y una experiencia premium.",
];

/** Junta o corpus permanente com as instruções reais desta geração. */
export function buildInternalCorpus(...instructions: (string | null | undefined)[]): string[] {
  const extra = instructions
    .filter((s): s is string => Boolean(s && s.trim()))
    .flatMap((s) =>
      s
        .split(/(?<=[.!?\n])\s+|\n+/)
        .map((p) => p.trim())
        .filter((p) => p.length >= 16),
    );
  return [...INTERNAL_INSTRUCTION_CORPUS, ...extra].slice(0, 400);
}
