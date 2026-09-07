/**
 * NEXORA — CAMADA DE DESAMBIGUAÇÃO (Edit Engine V51).
 *
 * Não adivinha quando existe mais de uma interpretação razoável, e não
 * pergunta quando o contexto já basta. As opções são geradas a partir dos
 * elementos REAIS do projeto e descritas em linguagem humana — nunca IDs.
 */

export type EditQuestionOption = {
  /** identidade interna (nunca exibida ao usuário) */
  id: string;
  label: string;
};

export type EditQuestion = {
  /** cláusula original que ficou ambígua */
  clause: string;
  question: string;
  /** radio quando só um alvo faz sentido; checkbox quando vários podem receber */
  selection: "single" | "multi";
  options: EditQuestionOption[];
  /** verdadeiro quando a operação é destrutiva (postura mais conservadora) */
  destructive: boolean;
};

export type Candidate = {
  id: string;
  label: string;
};

/** Monta a pergunta interativa a partir dos candidatos reais. */
export function buildQuestion(input: {
  clause: string;
  candidates: Candidate[];
  /** o que o usuário quer fazer, em linguagem humana ("alterar a cor") */
  actionLabel: string;
  /** o alvo genérico ("botão", "imagem", "seção") */
  targetNoun: string;
  /** a alteração pode valer para vários alvos ao mesmo tempo? */
  allowMultiple: boolean;
  destructive: boolean;
}): EditQuestion {
  const { clause, candidates, actionLabel, targetNoun, allowMultiple, destructive } = input;
  const selection: "single" | "multi" = allowMultiple && !destructive ? "multi" : "single";

  const options: EditQuestionOption[] = candidates.map((c) => ({ id: c.id, label: c.label }));
  if (selection === "multi") {
    options.push({ id: "__all__", label: "Todos" });
  } else if (candidates.length === 2 && !destructive) {
    options.push({ id: "__all__", label: "Os dois" });
  }
  options.push({ id: "__other__", label: "Outro / Especificar" });

  const question =
    `Encontrei ${candidates.length} ${candidates.length === 1 ? targetNoun : `${targetNoun}s`}` +
    ` que podem ser o alvo${actionLabel ? ` de ${actionLabel}` : ""}. ` +
    (selection === "multi" ? "Quais devem receber a alteração?" : "Qual você quer alterar?");

  return { clause, question, selection, options, destructive };
}

/** Texto do campo aberto quando o usuário escolhe "Outro / Especificar". */
export const SPECIFY_PLACEHOLDER =
  "Descreva exatamente onde ou como você quer fazer a alteração.";
