/**
 * NEXORA — CÉREBRO UNIVERSAL DE EDIÇÃO (Edit Engine V52).
 *
 * Última camada de compreensão: quando as regras determinísticas não
 * reconhecem o pedido, o núcleo da Nexora recebe um resumo REAL da estrutura
 * do projeto (seções, elementos, textos) e devolve operações concretas do
 * Change Engine — ou uma pergunta curta com opções reais.
 *
 * Nada é inventado: o cérebro só pode agir sobre elementos que existem.
 */

import { z } from "zod";
import { nexoraCore } from "@/lib/nexora-core.server";
import type { ChangeOperation, ChangeOpName, ChangeScope } from "./change-engine.server";
import { selectorFor, type SemanticMap } from "./semantic-map.server";
import type { EditQuestion } from "./disambiguation.server";
import type { Viewport } from "./viewport";

const OPS: ChangeOpName[] = [
  "SET_TEXT",
  "SET_COLOR",
  "SET_BACKGROUND",
  "SET_IMAGE",
  "SET_FONT",
  "SET_SIZE",
  "SET_SPACING",
  "SET_ALIGNMENT",
  "SET_LINK",
  "SET_BUTTON_LABEL",
  "SET_BUTTON_STYLE",
  "ADD_SECTION",
  "REMOVE_ELEMENT",
  "REMOVE_SECTION",
  "MOVE_SECTION",
  "DUPLICATE_ELEMENT",
  "UPDATE_SITE_NAME",
  "UPDATE_CONTACT",
  "SET_TYPOGRAPHY",
  "SET_RADIUS",
  "SET_SHADOW",
  "SET_WIDTH",
  "SET_HEIGHT",
  "SHOW_ELEMENT",
  "SET_GRADIENT",
  "REPLACE_TEXT_ALL",
  "SET_SEO",
  "SET_STYLE",
  "APPLY_GOAL",
];

const schema = z.object({
  changes: z.array(
    z.object({
      op: z.string(),
      target_id: z.string(),
      property: z.string(),
      old_value: z.string(),
      new_value: z.string(),
      css_declarations: z.string(),
      viewport: z.string(),
      scope: z.string(),
      reason: z.string(),
      confidence: z.number(),
    }),
  ),
  question: z.object({
    ask: z.string(),
    options: z.array(z.object({ id: z.string(), label: z.string() })),
  }),
  summary: z.string(),
});

/** Resumo textual da estrutura real — o cérebro nunca vê HTML cru inteiro. */
export function structureDigest(map: SemanticMap): string {
  return map.sections
    .map((s) => {
      const els = s.elements
        .slice(0, 14)
        .map((e) => `    ${e.id} [${e.role}] "${e.text.slice(0, 70)}"`)
        .join("\n");
      return `- ${s.id} (${s.role}) título: "${s.title.slice(0, 70)}"\n${els}`;
    })
    .join("\n");
}

export type UniversalResult = {
  changes: ChangeOperation[];
  question: EditQuestion | null;
  summary: string;
};

/** Interpreta qualquer pedido usando a estrutura real do projeto. */
export async function planWithUniversalBrain(input: {
  prompt: string;
  map: SemanticMap;
  brandName?: string | null;
  userId?: string | null;
  projectId?: string | null;
}): Promise<UniversalResult | null> {
  const digest = structureDigest(input.map);

  const system = [
    "Você é o motor de evolução de sites da Nexora.",
    "Recebe um pedido em linguagem natural do dono do site e a estrutura REAL do projeto.",
    "Devolva operações concretas que realizem o pedido, agindo somente sobre elementos que existem na estrutura.",
    `Operações permitidas em "op": ${OPS.join(", ")}.`,
    'Em "target_id" use o identificador exato da estrutura (ex.: sec-2 ou sec-2-button-1) ou "global" para o site inteiro.',
    'Para ajustes visuais livres use op SET_STYLE e escreva o CSS em "css_declarations" (ex.: "padding-top:80px !important;").',
    'Para trocar/reescrever texto use SET_TEXT com "old_value" contendo o texto atual EXATO do elemento e "new_value" com o texto novo.',
    "Reescreva copy com qualidade profissional em português do Brasil, sem clichês, sem inventar dados, preços, prazos, telefones ou depoimentos.",
    'Em "viewport" escreva mobile, tablet, desktop ou vazio. Só preencha quando o pedido for exclusivo daquele dispositivo.',
    'Se houver duas ou mais interpretações realmente diferentes, deixe "changes" vazio e preencha "question" com uma pergunta curta e opções reais (use os identificadores da estrutura como id).',
    'Se o pedido for claro, execute: nunca peça confirmação. Quando não houver pergunta, devolva question com ask vazio e options vazio.',
    '"summary" é uma frase curta em português dizendo o que foi feito.',
  ].join("\n");

  const prompt = [
    `NOME DO SITE: ${input.brandName ?? "(não informado)"}`,
    "ESTRUTURA DO PROJETO:",
    digest,
    "",
    `PEDIDO DO DONO: ${input.prompt}`,
  ].join("\n");

  let out: z.infer<typeof schema>;
  try {
    const res = await nexoraCore.plan({
      schema,
      system,
      prompt,
      task: "complex",
      flow: "site_edit_universal",
      brainName: "universal_edit_brain",
      userId: input.userId ?? null,
      projectId: input.projectId ?? null,
    });
    out = res.output;
  } catch {
    return null;
  }

  const allowed = new Set(OPS as string[]);
  const changes: ChangeOperation[] = [];

  for (const c of out.changes) {
    const op = c.op.trim().toUpperCase() as ChangeOpName;
    if (!allowed.has(op)) continue;

    const el = input.map.elements.find((e) => e.id === c.target_id);
    const sec = input.map.sections.find((s) => s.id === c.target_id);
    const kind: ChangeScope = el ? "element" : sec ? "section" : "global";
    const selector = el || sec ? selectorFor(c.target_id) : "body";
    const label = el ? `${el.role} de ${el.sectionRole}` : sec ? `a seção ${sec.role}` : "o site";
    const viewport = ["mobile", "tablet", "desktop"].includes(c.viewport) ? (c.viewport as Viewport) : null;

    const oldValue = c.old_value || (op === "SET_TEXT" && el ? el.text : "");

    changes.push({
      op,
      target: { kind, ...(el || sec ? { id: c.target_id } : {}), selector, label },
      ...(c.property ? { property: c.property } : {}),
      old_value: oldValue || null,
      new_value: c.new_value || null,
      reason: c.reason || input.prompt.slice(0, 160),
      confidence: Math.min(Math.max(c.confidence || 0.75, 0.5), 0.99),
      affected_scope: kind,
      meta: {
        ...(c.css_declarations ? { decls: c.css_declarations } : {}),
        ...(viewport ? { viewport } : {}),
        ...(op === "SET_SEO" ? { field: c.property || "title" } : {}),
        ...(op === "APPLY_GOAL" ? { goal: c.new_value } : {}),
        ...(op === "ADD_SECTION" ? { kind: c.new_value, position: "end" } : {}),
        ...(op === "SET_IMAGE" ? { ...(el ? { index: el.globalIndex } : {}), query: c.new_value } : {}),
      },
    });
  }

  const question: EditQuestion | null =
    !changes.length && out.question?.ask
      ? {
          clause: input.prompt,
          question: out.question.ask,
          selection: "single",
          destructive: false,
          options: [
            ...out.question.options.map((o) => ({ id: o.id, label: o.label })),
            { id: "__other__", label: "Quero explicar" },
          ],
        }
      : null;

  if (!changes.length && !question) return null;
  return { changes, question, summary: out.summary || "" };
}
