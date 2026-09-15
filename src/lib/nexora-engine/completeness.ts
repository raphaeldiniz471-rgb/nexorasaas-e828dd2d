/**
 * ETAPA 9 — CONTENT COMPLETENESS ENGINE (ZERO BURACOS).
 * Analisa a experiência verticalmente e decide EXPANDIR / REDUZIR /
 * REORGANIZAR / ADICIONAR / SUBSTITUIR / REMOVER.
 * Nunca preenche espaço só para aumentar a página.
 */
import { recordEngineError } from "./errors";
import type { CompositionTree, SectionNode } from "./types";

export type CompletenessDecision = {
  sectionId: string;
  type: string;
  /** ADAPT_PRESENTATION = mantém TODO o conteúdo e troca a apresentação. */
  action: "EXPAND" | "ADAPT_PRESENTATION" | "REORGANIZE" | "ADD" | "REPLACE" | "REMOVE" | "KEEP";
  reason: string;
};

const MIN_ITEMS: Record<string, number> = {
  services: 2,
  benefits: 3,
  gallery: 3,
  faq: 2,
  process: 3,
  highlights: 2,
  pricing: 2,
  team: 2,
};
/** Acima disso a APRESENTAÇÃO muda (grid/carrossel/accordion) — nunca o conteúdo. */
const DENSE_ABOVE: Record<string, number> = {
  services: 8,
  benefits: 6,
  gallery: 9,
  faq: 6,
  process: 5,
  highlights: 4,
  pricing: 4,
  team: 6,
};
/** Formato que suporta muitos itens sem apagar nada. */
const DENSE_VARIANT: Record<string, string> = {
  gallery: "grid",
  faq: "accordion",
  pricing: "table",
  services: "grid",
  team: "grid",
  benefits: "grid",
  process: "timeline",
  highlights: "grid",
};

function itemCount(sec: SectionNode): number {
  return sec.components.reduce((n, c) => n + c.data.length, 0);
}

export function auditCompleteness(
  tree: CompositionTree,
  protectedTypes: string[] = [],
): CompletenessDecision[] {
  const guarded = new Set(protectedTypes);
  const out: CompletenessDecision[] = [];
  tree.pages.forEach((page) => {
    page.sections.forEach((sec) => {
      const n = itemCount(sec);
      const min = MIN_ITEMS[sec.type];
      const dense = DENSE_ABOVE[sec.type];
      if (min && n === 0) {
        // Seção pedida pelo usuário NUNCA é removida por regra genérica.
        out.push(
          guarded.has(sec.type)
            ? {
                sectionId: sec.id,
                type: sec.type,
                action: "KEEP",
                reason: "seção pedida explicitamente pelo usuário — prioridade máxima",
              }
            : {
                sectionId: sec.id,
                type: sec.type,
                action: "REMOVE",
                reason:
                  "seção sem conteúdo real disponível — melhor não existir do que ficar vazia",
              },
        );
        return;
      }

      if (min && n < min) {
        out.push({
          sectionId: sec.id,
          type: sec.type,
          action: "REORGANIZE",
          reason: `conteúdo insuficiente (${n}) para a geometria escolhida; muda para um formato que respeite ${n} item(ns)`,
        });
        return;
      }
      if (dense && n > dense) {
        out.push({
          sectionId: sec.id,
          type: sec.type,
          action: "ADAPT_PRESENTATION",
          reason: `${n} itens pedidos pelo cliente: apresentação adaptada (${DENSE_VARIANT[sec.type] ?? "grid"}) sem remover conteúdo`,
        });
        return;
      }
      out.push({
        sectionId: sec.id,
        type: sec.type,
        action: "KEEP",
        reason: "densidade coerente com a função da seção",
      });
    });
  });
  return out;
}

/** Aplica as decisões: valida, preserva e adapta apresentação. Nunca apaga conteúdo do cliente. */
export function applyCompleteness(
  tree: CompositionTree,
  decisions: CompletenessDecision[],
): CompositionTree {
  const byId = new Map(decisions.map((d) => [d.sectionId, d]));
  const pages = tree.pages.map((page) => ({
    ...page,
    sections: page.sections
      .filter((sec) => byId.get(sec.id)?.action !== "REMOVE")
      .map((sec) => {
        const d = byId.get(sec.id);
        if (!d) return sec;
        if (d.action === "ADAPT_PRESENTATION") {
          const variant = DENSE_VARIANT[sec.type] ?? "grid";
          return { ...sec, variant, components: sec.components.map((c) => ({ ...c, variant })) };
        }
        if (d.action === "REORGANIZE") {
          const fallback =
            sec.type === "services" ? "editorial-list" : sec.type === "gallery" ? "grid" : "cards";
          return {
            ...sec,
            variant: fallback,
            components: sec.components.map((c) => ({ ...c, variant: fallback })),
          };
        }
        return sec;
      }),
  }));
  // ZERO BURACOS: página que perdeu todo o conteúdo real não é publicada nem
  // fica no menu (a pendência é reportada, nunca preenchida com invenção).
  const kept = pages.filter((p, i) => i === 0 || p.sections.some((sec) => sec.type !== "footer"));
  for (const dropped of pages.filter((p) => !kept.includes(p))) {
    recordEngineError({
      code: "PAGE_WITHOUT_CONTENT",
      stage: "COMPOSITION",
      cause: `página "${dropped.slug}" ficou sem conteúdo real`,
      severity: "warning",
      recovery: "página removida do site e do menu",
      context: { page: dropped.slug },
    });
  }
  return {
    ...tree,
    pages: kept,
    variantsUsed: kept.flatMap((p) => p.sections.map((s) => `${s.type}:${s.variant}`)),
  };
}
