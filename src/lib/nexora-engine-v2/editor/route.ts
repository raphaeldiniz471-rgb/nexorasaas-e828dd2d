import { isAppDesignAsk } from "../universal/app-edit-ask";

/** Roteador único da edição pelo chat (puro e leve: pode ir ao navegador). O documento salvo decide o editor. */
const DATA_RE = /<script type="application\/json" id="nx-data">[\s\S]*?<\/script>/;
/** Documento do motor atual: estado em `#nx-data` (ou `#nx-cham` nos apps pessoais). */
export const isV2Doc = (html: string): boolean => DATA_RE.test(html) || html.includes('id="nx-cham"');

export type EditIntent = "question" | "design" | "structure" | "media";

/** Classifica a intenção sem executar ações; pedidos compostos continuam sendo processados pelo editor completo. */
export function classifyEditIntent(prompt: string, assetCount = 0): EditIntent {
  const t = prompt.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const action = /\b(adicione|adicionar|crie|criar|remova|remover|exclua|excluir|apague|apagar|renomeie|renomear|mude|mudar|altere|alterar|troque|trocar|deixe|deixar|coloque|colocar|mostre|mostrar|inclua|incluir)\b/.test(t);
  if (action && /\b(tela|aba|campo|cadastro|modulo|etapa|coluna|indicador|regra)\b/.test(t)) return "structure";
  const visual = /\b(cor|cores|tema|escuro|claro|dark|light|visual|aparencia|layout|estilo|espacamento|tipografia|fonte)\b/.test(t);
  if (action && visual) return "design";
  if (assetCount > 0 || /\b(foto|imagem|arquivo|anexo|banner|logo|midia|video|audio)\b/.test(t) && /\b(troque|mude|adicione|use|coloque|anexe|aplique|substitua)\b/.test(t)) return "media";
  if (!action && (/\?$/.test(t) || /^(o que|como|por que|porque|qual|quais|quando|onde|quem|quanto|quantos|quantas)\b/.test(t))) return "question";
  if (visual) return "design";
  return "structure";
}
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
