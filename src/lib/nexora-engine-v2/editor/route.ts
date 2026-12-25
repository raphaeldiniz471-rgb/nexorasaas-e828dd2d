import { isAppDesignAsk } from "../universal/app-edit-ask";

/** Roteador único da edição pelo chat (puro e leve: pode ir ao navegador). O documento salvo decide o editor. */
const DATA_RE = /<script type="application\/json" id="nx-data">[\s\S]*?<\/script>/;
/** Documento do motor atual: estado em `#nx-data` (ou `#nx-cham` nos apps pessoais). */
export const isV2Doc = (html: string): boolean => DATA_RE.test(html) || html.includes('id="nx-cham"');

export type EditLane = "state" | "code" | "html" | "components" | "none";
/**
 * state: editor por estado do motor atual; code: projeto de aplicativo com código gerado;
 * html: página salva antes do motor atual (edição cirúrgica do HTML, mantida por compatibilidade);
 * components: projeto sem página salva; none: nada a editar ainda.
 * `skipCode` reencaminha quando o editor de código responde que não há código gerado.
 */
export function editLane(doc: { html: string | null | undefined; versions: number; application: boolean; active: boolean; skipCode?: boolean; prompt?: string }): EditLane {
  if (!doc.active) return "none";
  const html = doc.html ?? "";
  // A design request for a composed app goes to the state editor even when the app keeps its data outside #nx-data.
  if (doc.versions > 0 && doc.prompt && html.includes('id="nx-app-composition"') && isAppDesignAsk(doc.prompt)) return "state";
  if (doc.versions > 0 && isV2Doc(html)) return "state";
  if (doc.versions > 0 && doc.application && !doc.skipCode) return "code";
  if (doc.versions > 0 && html.trim().length > 0) return "html";
  return "components";
}
