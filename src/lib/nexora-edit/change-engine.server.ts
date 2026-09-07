/**
 * NEXORA — CHANGE ENGINE (Edit Engine V50).
 *
 * Contrato único de alteração de projeto. Cada operação declara alvo,
 * propriedade, valor anterior, valor novo, motivo, confiança e escopo
 * afetado — e é compilada em operações cirúrgicas já suportadas pelo
 * aplicador determinístico (sem regenerar o site).
 */

import type { EditOp } from "../site-chat-edit.server";
import { buildSemanticMap, selectorFor, type SemanticMap } from "./semantic-map.server";

export type ChangeOpName =
  | "SET_TEXT"
  | "SET_COLOR"
  | "SET_BACKGROUND"
  | "SET_IMAGE"
  | "SET_FONT"
  | "SET_SIZE"
  | "SET_SPACING"
  | "SET_ALIGNMENT"
  | "SET_LINK"
  | "SET_BUTTON_LABEL"
  | "SET_BUTTON_STYLE"
  | "ADD_SECTION"
  | "REMOVE_ELEMENT"
  | "REMOVE_SECTION"
  | "MOVE_SECTION"
  | "DUPLICATE_ELEMENT"
  | "UPDATE_SITE_NAME"
  | "UPDATE_CONTACT"
  | "UPDATE_GLOBAL_STYLE";

export type ChangeScope = "global" | "section" | "element";

export type ChangeTarget = {
  kind: ChangeScope;
  /** data-nx-id da seção/elemento (ausente em global) */
  id?: string;
  /** seletor CSS resolvido */
  selector: string;
  /** rótulo humano ("o botão principal do topo") */
  label: string;
};

export type ChangeOperation = {
  op: ChangeOpName;
  target: ChangeTarget;
  property?: string;
  old_value?: string | null;
  new_value?: string | null;
  reason: string;
  confidence: number;
  affected_scope: ChangeScope;
  meta?: Record<string, unknown>;
};

export type CompileResult = {
  html: string;
  map: SemanticMap;
  ops: EditOp[];
  descriptions: string[];
  skipped: string[];
};

const css = (selector: string, decls: string): EditOp => ({
  op: "add_css",
  css: `${selector}{${decls}}`,
});

/** Compila operações semânticas em operações cirúrgicas de HTML/CSS. */
export function compileChanges(rawHtml: string, changes: ChangeOperation[]): CompileResult {
  const map = buildSemanticMap(rawHtml);
  const ops: EditOp[] = [];
  const descriptions: string[] = [];
  const skipped: string[] = [];

  for (const c of changes) {
    const sel = c.target.selector;
    const v = c.new_value ?? "";

    switch (c.op) {
      case "SET_TEXT":
      case "SET_BUTTON_LABEL":
      case "UPDATE_SITE_NAME":
      case "UPDATE_CONTACT": {
        const find = c.old_value ?? "";
        if (find.length < 2 || !v) {
          skipped.push(`Não localizei o texto atual para "${c.target.label}".`);
          break;
        }
        ops.push({
          op: "replace_text",
          find,
          replace: v,
          all: c.affected_scope === "global",
        });
        descriptions.push(`Texto de ${c.target.label} atualizado`);
        break;
      }

      case "SET_COLOR":
        ops.push(css(`${sel}, ${sel} *`, `color:${v} !important;`));
        descriptions.push(`Cor de ${c.target.label} alterada`);
        break;

      case "SET_BACKGROUND":
        ops.push(css(sel, `background-color:${v} !important;background-image:none !important;`));
        descriptions.push(`Fundo de ${c.target.label} alterado`);
        break;

      case "SET_BUTTON_STYLE":
        ops.push(
          css(
            `${sel} button, ${sel} .btn, ${sel} a[class*=btn], ${sel}`,
            `background-color:${v} !important;border-color:${v} !important;`,
          ),
        );
        descriptions.push(`Botões de ${c.target.label} atualizados`);
        break;

      case "SET_FONT":
        ops.push(css(`${sel}, ${sel} *`, `font-family:${v} !important;`));
        descriptions.push(`Tipografia de ${c.target.label} atualizada`);
        break;

      case "SET_SIZE":
        ops.push(css(`${sel}`, `font-size:${v} !important;`));
        descriptions.push(`Tamanho em ${c.target.label} ajustado`);
        break;

      case "SET_SPACING":
        ops.push(css(sel, `padding-top:${v} !important;padding-bottom:${v} !important;`));
        descriptions.push(`Espaçamento de ${c.target.label} ajustado`);
        break;

      case "SET_ALIGNMENT":
        ops.push(css(`${sel}, ${sel} h1, ${sel} h2, ${sel} h3, ${sel} p`, `text-align:${v} !important;`));
        descriptions.push(`Alinhamento de ${c.target.label} ajustado`);
        break;

      case "SET_IMAGE":
        ops.push({
          op: "replace_image",
          ...(c.meta?.["url"] ? { url: String(c.meta["url"]) } : {}),
          ...(typeof c.meta?.["index"] === "number" ? { index: c.meta["index"] as number } : {}),
          ...(c.affected_scope === "global" ? { all: true } : {}),
          ...(c.meta?.["query"] ? { query: String(c.meta["query"]) } : {}),
        });
        descriptions.push(`Imagem de ${c.target.label} substituída`);
        break;

      case "SET_LINK":
        if (!c.target.id || !v) {
          skipped.push(`Não identifiquei o link de "${c.target.label}".`);
          break;
        }
        ops.push({ op: "set_attr", find: `data-nx-id="${c.target.id}"`, attr: "href", value: v });
        descriptions.push(`Link de ${c.target.label} atualizado`);
        break;

      case "REMOVE_ELEMENT":
        ops.push(css(sel, "display:none !important;"));
        descriptions.push(`${c.target.label} ocultado`);
        break;

      case "REMOVE_SECTION":
        if (!c.target.id) {
          skipped.push("Não identifiquei a seção para remover.");
          break;
        }
        ops.push({ op: "remove_block", find: `data-nx-id="${c.target.id}"` });
        descriptions.push(`${c.target.label} removida`);
        break;

      case "MOVE_SECTION":
        if (!c.target.id) {
          skipped.push("Não identifiquei a seção para mover.");
          break;
        }
        ops.push({
          op: "move_block",
          find: `data-nx-id="${c.target.id}"`,
          direction: (c.meta?.["direction"] as "up" | "down" | "start" | "end") ?? "up",
        });
        descriptions.push(`${c.target.label} reposicionada`);
        break;

      case "DUPLICATE_ELEMENT":
        if (!c.target.id) {
          skipped.push("Não identifiquei o bloco para duplicar.");
          break;
        }
        ops.push({ op: "duplicate_block", find: `data-nx-id="${c.target.id}"` });
        descriptions.push(`${c.target.label} duplicado`);
        break;

      case "ADD_SECTION":
        ops.push({
          op: "add_section",
          kind: (c.meta?.["kind"] as never) ?? ("beneficios" as never),
          position: (c.meta?.["position"] as never) ?? ("end" as never),
        });
        descriptions.push(`Nova seção (${String(c.meta?.["kind"] ?? "conteúdo")}) adicionada`);
        break;

      case "UPDATE_GLOBAL_STYLE":
        ops.push({ op: "add_css", css: v });
        descriptions.push(`Identidade visual atualizada`);
        break;

      default:
        skipped.push(`Operação não suportada: ${String(c.op)}`);
    }
  }

  return { html: map.html, map, ops, descriptions, skipped };
}

export { selectorFor };
