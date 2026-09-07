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
import { scopeCss, viewportLabel, type Viewport } from "./viewport";
import { goalCss, goalHtmlHints, GOAL_LABEL, type HighLevelGoal } from "./high-level.server";
import type { ContactIntent } from "./contact.server";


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
  | "UPDATE_GLOBAL_STYLE"
  /* V52 — catálogo ampliado */
  | "SET_TYPOGRAPHY"
  | "SET_RADIUS"
  | "SET_SHADOW"
  | "SET_WIDTH"
  | "SET_HEIGHT"
  | "SHOW_ELEMENT"
  | "SET_GRADIENT"
  | "REPLACE_COLOR_ALL"
  | "REPLACE_TEXT_ALL"
  | "SET_SEO"
  | "SET_STYLE"
  | "APPLY_GOAL";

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

/** Compila operações semânticas em operações cirúrgicas de HTML/CSS. */
export function compileChanges(rawHtml: string, changes: ChangeOperation[]): CompileResult {
  const map = buildSemanticMap(rawHtml);
  const ops: EditOp[] = [];
  const descriptions: string[] = [];
  const skipped: string[] = [];

  for (const c of changes) {
    const sel = c.target.selector;
    const v = c.new_value ?? "";
    const viewport = (c.meta?.["viewport"] as Viewport | undefined) ?? null;
    const where = viewportLabel(viewport);
    const css = (selector: string, decls: string): EditOp => ({
      op: "add_css",
      css: scopeCss(`${selector}{${decls}}`, viewport),
    });

    switch (c.op) {
      case "SET_TEXT":
      case "SET_BUTTON_LABEL":
      case "UPDATE_SITE_NAME": {
        if (!v) {
          skipped.push("Não entendi qual é o novo nome do site.");
          break;
        }
        ops.push({ op: "rename_site", find: c.old_value ?? "", replace: v });
        descriptions.push(`Nome do site alterado para ${v}`);
        break;
      }

      case "UPDATE_CONTACT": {
        const contact = c.meta?.["contact"] as ContactIntent | undefined;
        if (contact) {
          ops.push({ op: "set_contact", contact });
          descriptions.push(
            contact.kind === "whatsapp"
              ? "WhatsApp atualizado nos contatos e botões"
              : `Contato (${contact.kind}) atualizado em todo o site`,
          );
          break;
        }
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
        ops.push({ op: "add_css", css: scopeCss(v, viewport) });
        descriptions.push(`Identidade visual atualizada`);
        break;

      /* ══════════ V52 — catálogo ampliado ══════════ */

      case "SET_TYPOGRAPHY": {
        const decls = String(c.meta?.["decls"] ?? (c.property && v ? `${c.property}:${v} !important;` : ""));
        if (!decls) {
          skipped.push(`Não entendi o ajuste de tipografia em ${c.target.label}.`);
          break;
        }
        ops.push(css(`${sel}, ${sel} h1, ${sel} h2, ${sel} h3, ${sel} p, ${sel} a, ${sel} button`, decls));
        descriptions.push(`Tipografia de ${c.target.label} ajustada${where}`);
        break;
      }

      case "SET_RADIUS":
        ops.push(css(`${sel}, ${sel} img, ${sel} .card, ${sel} [class*=card], ${sel} button, ${sel} .btn`, `border-radius:${v} !important;`));
        descriptions.push(`Cantos de ${c.target.label} ajustados${where}`);
        break;

      case "SET_SHADOW":
        ops.push(css(`${sel}, ${sel} .card, ${sel} [class*=card]`, `box-shadow:${v} !important;`));
        descriptions.push(`Sombras de ${c.target.label} ajustadas${where}`);
        break;

      case "SET_WIDTH":
        ops.push(css(sel, `width:${v} !important;max-width:${v} !important;`));
        descriptions.push(`Largura de ${c.target.label} ajustada${where}`);
        break;

      case "SET_HEIGHT":
        ops.push(css(sel, `min-height:${v} !important;`));
        descriptions.push(`Altura de ${c.target.label} ajustada${where}`);
        break;

      case "SHOW_ELEMENT":
        ops.push(css(sel, "display:revert !important;visibility:visible !important;"));
        descriptions.push(`${c.target.label} exibido novamente${where}`);
        break;

      case "SET_GRADIENT":
        ops.push(css(sel, `background-image:${v} !important;`));
        descriptions.push(`Degradê aplicado em ${c.target.label}${where}`);
        break;

      case "REPLACE_COLOR_ALL": {
        const from = c.old_value ?? "";
        if (!from || !v) {
          skipped.push("Não identifiquei a cor que devo substituir.");
          break;
        }
        ops.push({ op: "replace_color", from, to: v });
        descriptions.push(`Todas as ocorrências da cor ${from} viraram ${v}`);
        break;
      }

      case "REPLACE_TEXT_ALL": {
        const find = c.old_value ?? "";
        if (find.length < 2 || !v) {
          skipped.push("Não identifiquei o texto que devo substituir em todo o site.");
          break;
        }
        ops.push({ op: "replace_text", find, replace: v, all: true });
        descriptions.push(`Texto substituído em todo o site`);
        break;
      }

      case "SET_SEO": {
        const field = String(c.meta?.["field"] ?? "title");
        if (!v) {
          skipped.push("Não recebi o novo conteúdo de SEO.");
          break;
        }
        if (field === "title") {
          const cur = /<title>([\s\S]*?)<\/title>/i.exec(map.html)?.[0];
          if (cur) ops.push({ op: "replace_html", find: cur, replace: `<title>${v}</title>` });
          else skipped.push("Não encontrei o título da página.");
          descriptions.push("Título da página (SEO) atualizado");
        } else if (field === "description") {
          const cur = /<meta[^>]+name=["']description["'][^>]*>/i.exec(map.html)?.[0];
          if (cur) ops.push({ op: "replace_html", find: cur, replace: `<meta name="description" content="${v}">` });
          else skipped.push("Não encontrei a descrição da página.");
          descriptions.push("Descrição da página (SEO) atualizada");
        } else {
          skipped.push("Campo de SEO não reconhecido.");
        }
        break;
      }

      case "SET_STYLE": {
        const decls = String(c.meta?.["decls"] ?? (c.property && v ? `${c.property}:${v} !important;` : ""));
        if (!decls) {
          skipped.push(`Não entendi o ajuste visual em ${c.target.label}.`);
          break;
        }
        ops.push(css(sel, decls));
        descriptions.push(`${c.target.label} ajustado${where}`);
        break;
      }

      case "APPLY_GOAL": {
        const goal = c.meta?.["goal"] as HighLevelGoal | undefined;
        if (!goal) {
          skipped.push("Não identifiquei o objetivo pedido.");
          break;
        }
        ops.push({ op: "add_css", css: goalCss(goal) });
        if (goalHtmlHints(goal).lazyImages) {
          for (const m of map.html.matchAll(/<img\b(?![^>]*loading=)[^>]*>/gi)) {
            const tag = m[0];
            ops.push({ op: "replace_html", find: tag, replace: tag.replace(/^<img/i, '<img loading="lazy" decoding="async"') });
          }
        }
        descriptions.push(GOAL_LABEL[goal]);
        break;
      }

      default:
        skipped.push(`Operação não suportada: ${String(c.op)}`);
    }
  }

  return { html: map.html, map, ops, descriptions, skipped };
}

export { selectorFor };
