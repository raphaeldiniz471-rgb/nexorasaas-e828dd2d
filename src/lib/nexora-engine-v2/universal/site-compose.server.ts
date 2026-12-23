/** Creator step: one composition call for a native website. Any failure keeps the native page. */
import { auditFreeSite } from "../site/free-render";
import { auditHtmlLeaks } from "../core/sanitizer";
import { isRequestCopy, publicClaimIssues } from "./saas-bridge";
import { applySiteSynthesis, readSiteDoc, siteSynthesisIR, SITE_HOME, type SiteDoc } from "./site-bridge";
import { requestUniversalSynthesis } from "./synthesis.server";

export type SiteComposeResult = { applied: true; html: string } | { applied: false; reason: string };
export function siteBrief(doc: SiteDoc): string {
  const fixed = doc.sections.filter(s => !s.free), open = doc.sections.filter(s => s.free);
  return `SITE PÚBLICO (uma página, tela ${SITE_HOME}): cabeçalho com marca e menu e o rodapé já existem — não os repita. Componha do zero a abertura (h1, proposta e chamadas) e os trechos de ligação, na forma, ordem e proporção que ESTE negócio pede; sem repetir a estrutura de outro site.
SEÇÕES NATIVAS (encaixe cada uma exatamente uma vez com r "p:<id>", como filha direta da raiz; ocupam a largura toda e já trazem título, container e botões próprios — não repita o título nem o conteúdo delas): ${fixed.map(s => `${s.key} = ${s.title}`).join("; ") || "nenhuma"}.
${open.length ? `SEÇÕES DE TEXTO (encaixe com p:<id> OU redesenhe; ao redesenhar, o título é o x exato de um nó e cada texto aparece literal, sozinho no x de um nó): ${open.map(s => `${s.key} = ${JSON.stringify(s.texts)}`).join("; ")}.` : ""}
DESTINOS de navegação (t a com r "g:<id>"): ${[...doc.sections.map(s => `${s.key} = seção ${s.title}`), ...doc.actions.map(a => `${a.key} = ${a.label}`)].join("; ")}.${doc.actions[0] ? ` A abertura traz obrigatoriamente um CTA para ${doc.actions[0].key}.` : ""}
${doc.title && doc.title !== doc.brand ? `O h1 é exatamente: ${JSON.stringify(doc.title)}.` : "O h1 é uma proposta de valor escrita só com fatos do pedido."}${doc.cover ? " A foto de capa do dono já aparece acima da sua composição." : ""}
${doc.lead ? `A copy já foi escrita e validada. O texto de apoio é exatamente ${JSON.stringify(doc.lead)}, em um único nó p; não redija outra versão.` : ""}
Nós livres ficam centralizados (width:min(1180px,100% - 2rem);margin:0 auto) com respiro vertical próprio; os encaixes p: não recebem largura nem padding.
Proibido: preço, percentual, quantidade de clientes, depoimento, selo, prazo, garantia ou serviço que o pedido não escreveu. A instrução do pedido ("Crie um site…") nunca vira texto. bindings é [] e nenhum nó usa b: ou k:.`;
}
export async function composeSite(html: string, prompt: string): Promise<SiteComposeResult> {
  try {
    const doc = readSiteDoc(html);
    if (!doc || html.includes('id="nx-universal-bridge"')) return { applied: false, reason: "skipped" };
    const ir = siteSynthesisIR(doc);
    const r = await requestUniversalSynthesis({ prompt, ir, screenIds: [SITE_HOME], brief: siteBrief(doc), slots: doc.sections.map(s => s.key) });
    if (!r.ok) return { applied: false, reason: r.reason };
    const texts = r.synthesis.screens.flatMap(s => s.nodes.map(n => n.text ?? ""));
    // Native acceptance: nothing the owner did not write, and never the request sentence as copy.
    if (publicClaimIssues(texts, `${prompt}\n${doc.sections.flatMap(s => s.texts).join("\n")}`).length) return { applied: false, reason: "claims" };
    if (texts.some(isRequestCopy)) return { applied: false, reason: "request_copy" };
    const out = applySiteSynthesis(html, r.synthesis);
    if (!out) return { applied: false, reason: "structure" };
    return auditFreeSite(out).length || auditHtmlLeaks(out).length ? { applied: false, reason: "audit" } : { applied: true, html: out };
  } catch { return { applied: false, reason: "invalid" }; }
}
