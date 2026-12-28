import { ZodError } from "zod";
import { strategyFor } from "../education/pedagogy";
import { documentGeminiJson } from "./gemini.server";
import { applyEditorialPlan, documentSources, editorialReviewSchema, validateChapterDraft, validateEditorialPlan, type EditorialCheckpoint } from "./editorial";
import type { Chapter, DocumentModel, DocSpec } from "./model";

const PLAN = `Você é o editor responsável. Responda objetivamente:
1. definition: o que é ESTE documento, finalidade e público.
2. qualityCriteria: o que precisa ter para ser útil e de alto nível neste tipo específico.
3. organization: melhor sequência, do pré-requisito à aplicação ou da conclusão executiva às evidências, conforme o tipo.
Não imponha capa, exercícios, gráficos, mapa mental ou ficha técnica a todo tipo. Respeite o pedido, volume e recursos solicitados.
Entregue {definition,qualityCriteria:[...],organization,subtitle,objective,chapters:[{title,objective,sourceKeys:[chaves reais das fontes],outline:[seções específicas]}]}.
Planeje somente conteúdo que as fontes suportem. Não repita capítulos nem crie fontes. Sem dados suficientes, não preencha lacunas com invenções.`;

function planningInput(spec: DocSpec, request: string, material: string) {
  return { request, spec, strategy: strategyFor(spec.subject, spec.topic), sources: documentSources(material).map((source) => ({ ...source, parts: source.parts.map((part) => ({ heading: part.heading, text: part.text.slice(0, 1800) })) })).slice(0, 24) };
}

/** Each step makes at most ONE provider request; checkpoint carries decisions, not hidden reasoning. */
export async function editorialPlanningStep(spec: DocSpec, model: DocumentModel, cp: EditorialCheckpoint, request: string, material: string): Promise<boolean> {
  const input = planningInput(spec, request, material);
  if (!cp.plan) {
    cp.plan = validateEditorialPlan(await documentGeminiJson(PLAN, input, 16000), material, spec);
    return false;
  }
  if (!cp.planReviewed) {
    cp.plan = validateEditorialPlan(await documentGeminiJson(`${PLAN}\nAudite o plano anterior contra o pedido e as fontes; corrija omissões, repetição e organização. Devolva o plano revisado no MESMO formato. Não se limite a aprovar a própria proposta.`, { ...input, previousPlan: cp.plan }, 16000), material, spec);
    cp.planReviewed = true;
  }
  applyEditorialPlan(model, cp.plan, material);
  return true;
}

const WRITE = `Redija o capítulo de um documento profissional. Ensine ou explique com clareza e profundidade apropriadas ao público.
Use APENAS as fontes do capítulo. Não substitua explicações por listas vazias. Defina termos antes de usá-los, mantenha progressão e evite repetir a introdução nas seções.
Formato: {intro:"...",sections:[{heading:"...",body:"...",example:"Exemplo hipotético: ..." (opcional),evidence:[{ref:"id real",quote:"trecho literal de 60 a 2500 caracteres da fonte"}]}],summary:"..."}.
Escreva de 2 a 6 seções, no mínimo 350 caracteres por body. Cada afirmação factual deve estar sustentada pelas citações da seção. Datas/quantidades/estatísticas devem aparecer no trecho citado.
Se incluir exemplo, identifique como "Exemplo hipotético:"; sem pessoas, clientes, dados ou resultados reais inventados. Não gere URLs, imagens ou fórmulas executáveis.`;

function validationErrors(error: unknown): string[] {
  if (error instanceof ZodError) return error.issues.slice(0, 12).map((issue) => `${issue.path.join(".")}: ${issue.message}`);
  return [error instanceof Error ? error.message : "Conteúdo inválido."];
}

/** Draft, repair, review and revision are separate steps; each makes at most one provider call. */
export async function editorialChapterStep(model: DocumentModel, chapter: Chapter, cp: EditorialCheckpoint, material: string, request: string, fix?: string): Promise<Chapter | null> {
  const sources = documentSources(material).filter((source) => (chapter.sourceKeys ?? [chapter.outline[0]]).includes(source.key));
  const input = { request, spec: model.spec, editorial: model.editorial, chapter: { title: chapter.title, objective: chapter.objective, outline: chapter.outline.slice(1) }, sources, strategy: strategyFor(model.spec.subject, model.spec.topic), correction: fix ?? "" };
  const attempt = (raw: unknown, repairs: number) => {
    try {
      cp.chapter = { id: chapter.id, phase: "review", draft: validateChapterDraft(raw, chapter, material), repairs };
    } catch (error) {
      if (repairs >= 2) throw error;
      cp.chapter = { id: chapter.id, phase: "repair", rejected: raw, errors: validationErrors(error), repairs: repairs + 1 };
    }
  };
  if (!cp.chapter || cp.chapter.id !== chapter.id) {
    attempt(await documentGeminiJson(WRITE, input, 24000), 0);
    return null;
  }
  if (cp.chapter.phase === "repair") {
    attempt(await documentGeminiJson(`${WRITE}\nO rascunho anterior foi recusado pela verificação nativa. Corrija todos os erros listados. Cada quote deve ser copiado caractere por caractere de sources[].parts[].text, sem resumir nem traduzir.`, { ...input, rejected: cp.chapter.rejected, validationErrors: cp.chapter.errors }, 24000), cp.chapter.repairs ?? 1);
    return null;
  }
  const draft = cp.chapter.draft;
  if (!draft) throw new Error("Rascunho ausente.");
  if (cp.chapter.phase === "review") {
    const review = editorialReviewSchema.parse(await documentGeminiJson(`Audite o capítulo contra as fontes e o pedido, não contra sua própria confiança. Verifique suporte factual, qualidade didática, exemplos identificados, repetição e lacunas. Responda {approved:boolean,issues:[correções objetivas]}. Só aprove se não há correções necessárias.`, { ...input, draft }, 8000));
    if (review.approved && !review.issues.length) {
      const written: Chapter = { ...chapter, ...draft, status: "written", generation: { provider: "gemini", reviewed: true } };
      delete cp.chapter;
      return written;
    }
    if (cp.chapter.review) {
      // Second review still lists issues: keep the validated, revised draft and mark it as not fully approved.
      const written: Chapter = { ...chapter, ...draft, status: "written", generation: { provider: "gemini", reviewed: false } };
      delete cp.chapter;
      return written;
    }
    cp.chapter.review = review;
    cp.chapter.phase = "revise";
    return null;
  }
  cp.chapter.draft = validateChapterDraft(await documentGeminiJson(`${WRITE}\nCorrija o rascunho conforme todas as falhas apontadas. Preserve fatos sustentados e remova o que não possui evidência.`, { ...input, draft, review: cp.chapter.review }, 24000), chapter, material);
  cp.chapter.phase = "review";
  return null;
}
