/**
 * NEXORA — SISTEMA DE CONFLITOS.
 *
 * Quando o pedido tem duas exigências incompatíveis, o motor não pode escolher
 * em silêncio. Aqui o conflito é DETECTADO, a decisão é tomada por hierarquia
 * explícita e o motivo fica registrado no relatório do projeto.
 *
 * Hierarquia (maior vence):
 *   1 SEGURANÇA/ACESSIBILIDADE  2 PEDIDO EXPLÍCITO  3 OBJETIVO DE NEGÓCIO
 *   4 REALIDADE DO CONTEÚDO     5 RESTRIÇÃO TÉCNICA 6 PREFERÊNCIA ESTÉTICA
 *   7 CRIATIVIDADE DO MOTOR
 */
import type { Briefing } from "./types";
import type { RequirementGraph } from "./requirement-graph";

export const CONFLICT_PRIORITY = [
  "SAFETY_ACCESSIBILITY",
  "EXPLICIT_REQUEST",
  "BUSINESS_GOAL",
  "CONTENT_REALITY",
  "TECHNICAL_CONSTRAINT",
  "AESTHETIC_PREFERENCE",
  "ENGINE_CREATIVITY",
] as const;

export type ConflictLayer = (typeof CONFLICT_PRIORITY)[number];

export type SiteConflict = {
  code: string;
  description: string;
  sideA: { statement: string; layer: ConflictLayer };
  sideB: { statement: string; layer: ConflictLayer };
  chosen: "A" | "B";
  decision: string;
  reason: string;
  /** true quando a decisão precisa ser confirmada pelo cliente. */
  needsUserDecision: boolean;
};

export type ConflictReport = {
  version: "NGE_CONFLICTS_V1";
  conflicts: SiteConflict[];
  /** Conflitos que dependem de decisão do cliente para melhorar o resultado. */
  pendingQuestions: string[];
};

const rank = (l: ConflictLayer) => CONFLICT_PRIORITY.indexOf(l);

function decide(
  code: string,
  description: string,
  a: { statement: string; layer: ConflictLayer },
  b: { statement: string; layer: ConflictLayer },
  opts: { decisionA: string; decisionB: string; needsUserDecision?: boolean },
): SiteConflict {
  const chosen: "A" | "B" = rank(a.layer) <= rank(b.layer) ? "A" : "B";
  const win = chosen === "A" ? a : b;
  const lose = chosen === "A" ? b : a;
  return {
    code,
    description,
    sideA: a,
    sideB: b,
    chosen,
    decision: chosen === "A" ? opts.decisionA : opts.decisionB,
    reason: `"${win.statement}" (${win.layer}) tem prioridade sobre "${lose.statement}" (${lose.layer}).`,
    needsUserDecision: opts.needsUserDecision ?? false,
  };
}

const has = (p: string, rx: RegExp) => rx.test(p);

export function detectConflicts(args: {
  prompt: string;
  briefing: Briefing;
  graph?: RequirementGraph;
}): ConflictReport {
  const p = args.prompt ?? "";
  const b = args.briefing;
  const conflicts: SiteConflict[] = [];

  const minimal = has(p, /\bminimalista|clean|limpo|pouco conte[úu]do|enxuto|sem excesso\b/i);
  const manyBlocks =
    b.services.length + b.products.length >= 12 ||
    has(p, /\b(?:1[0-9]|[2-9][0-9])\s+(?:cards?|blocos?|se[çc][õo]es|itens)\b/i);
  if (minimal && manyBlocks) {
    conflicts.push(
      decide(
        "MINIMAL_VS_VOLUME",
        "Pedido pede visual minimalista e ao mesmo tempo muito conteúdo na mesma página.",
        { statement: "muito conteúdo listado no pedido", layer: "CONTENT_REALITY" },
        { statement: "visual minimalista", layer: "AESTHETIC_PREFERENCE" },
        {
          decisionA:
            "Todo o conteúdo é mantido; o minimalismo é aplicado em respiro, tipografia e menos ornamento por bloco.",
          decisionB: "Conteúdo reduzido.",
          needsUserDecision: true,
        },
      ),
    );
  }

  const wantsDark = has(p, /\b(?:tema |modo |fundo |visual )?escur[oa]|dark\b/i);
  const wantsLight = has(p, /\b(?:tema |modo |fundo )?clar[oa]|light mode|fundo branco\b/i);
  if (wantsDark && wantsLight) {
    conflicts.push(
      decide(
        "DARK_VS_LIGHT",
        "O pedido menciona tema escuro e tema claro para o mesmo site.",
        { statement: "contraste legível garantido (WCAG)", layer: "SAFETY_ACCESSIBILITY" },
        { statement: "duas paletas opostas pedidas", layer: "AESTHETIC_PREFERENCE" },
        {
          decisionA:
            "Uma base única é adotada (a citada primeiro no pedido) e a outra vira contraste de seção, preservando legibilidade.",
          decisionB: "Alternância de temas.",
          needsUserDecision: true,
        },
      ),
    );
  }

  const noImages = has(p, /\bsem imagens?|sem fotos?|nada de imagem\b/i);
  const wantsGallery =
    !!args.graph?.requestedSections.includes("gallery") || (b.galleryRequests?.length ?? 0) > 0;
  if (noImages && wantsGallery) {
    conflicts.push(
      decide(
        "NO_IMAGES_VS_GALLERY",
        "O pedido recusa imagens e também pede galeria de fotos.",
        { statement: "galeria pedida explicitamente", layer: "EXPLICIT_REQUEST" },
        { statement: "site sem imagens", layer: "AESTHETIC_PREFERENCE" },
        {
          decisionA:
            "A galeria é mantida porque é um pedido explícito; o resto do site fica sem imagens decorativas.",
          decisionB: "Nenhuma imagem no site.",
          needsUserDecision: true,
        },
      ),
    );
  }

  const onePage = has(p, /\b(?:uma|1)\s+(?:[úu]nica\s+)?p[áa]gina|one ?page|p[áa]gina [úu]nica\b/i);
  const multiPage = has(
    p,
    /\bv[áa]rias p[áa]ginas|multi ?p[áa]gina|p[áa]ginas separadas|\b[2-9]\s+p[áa]ginas\b/i,
  );
  if (onePage && multiPage) {
    conflicts.push(
      decide(
        "ONEPAGE_VS_MULTIPAGE",
        "O pedido descreve página única e páginas separadas.",
        { statement: "páginas separadas pedidas", layer: "EXPLICIT_REQUEST" },
        { statement: "página única pedida", layer: "EXPLICIT_REQUEST" },
        {
          decisionA: "Vale a estrutura de páginas separadas, citada com mais detalhe no pedido.",
          decisionB: "Vale a página única.",
          needsUserDecision: true,
        },
      ),
    );
  }

  for (const forbidden of args.graph?.forbiddenSections ?? []) {
    if (args.graph?.requestedSections.includes(forbidden)) {
      conflicts.push(
        decide(
          "SECTION_REQUESTED_AND_REFUSED",
          `A seção "${forbidden}" aparece como pedida e como recusada no mesmo pedido.`,
          { statement: `não usar ${forbidden}`, layer: "EXPLICIT_REQUEST" },
          { statement: `incluir ${forbidden}`, layer: "EXPLICIT_REQUEST" },
          {
            decisionA: `A recusa prevalece: a seção "${forbidden}" não é criada.`,
            decisionB: `A seção "${forbidden}" é criada.`,
            needsUserDecision: true,
          },
        ),
      );
    }
  }

  const wantsTestimonials = !!args.graph?.requestedSections.includes("testimonials");
  if (wantsTestimonials && b.testimonials.length === 0) {
    conflicts.push(
      decide(
        "TESTIMONIALS_WITHOUT_CONTENT",
        "Depoimentos foram pedidos, mas nenhum depoimento real foi informado.",
        { statement: "nenhum depoimento real disponível", layer: "CONTENT_REALITY" },
        { statement: "seção de depoimentos pedida", layer: "EXPLICIT_REQUEST" },
        {
          decisionA:
            "A seção não é inventada: fica de fora até o cliente enviar depoimentos reais.",
          decisionB: "Depoimentos genéricos.",
          needsUserDecision: true,
        },
      ),
    );
  }

  const pendingQuestions = conflicts
    .filter((c) => c.needsUserDecision)
    .map((c) => `${c.description} Decisão aplicada: ${c.decision}`);

  return { version: "NGE_CONFLICTS_V1", conflicts, pendingQuestions };
}

export function conflictDirective(report: ConflictReport): string {
  if (!report.conflicts.length) return "";
  return [
    "CONFLITOS DETECTADOS NO PEDIDO (decisões já tomadas por hierarquia — respeite-as):",
    ...report.conflicts.map((c) => `- ${c.code}: ${c.decision} (${c.reason})`),
  ].join("\n");
}
