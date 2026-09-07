/**
 * ETAPA 11 — RENDERED VISUAL QA.
 * Auditoria da página renderizada em três viewports lógicos (desktop, tablet,
 * mobile). Quando o ambiente tiver browser (script de QA), o mesmo relatório é
 * alimentado com métricas de DOM/screenshot; no runtime edge, a auditoria roda
 * sobre o DOM serializado + regras de layout do design system.
 */
import type { CompositionTree, DesignSystem, QAIssue, QAReport } from "./types";

const VIEWPORTS: Array<"desktop" | "tablet" | "mobile"> = ["desktop", "tablet", "mobile"];

const textOf = (html: string) =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function auditRendered(html: string, tree: CompositionTree, ds: DesignSystem): QAReport {
  const issues: QAIssue[] = [];
  const sections = Array.from(html.matchAll(/data-section="([^"]+)"/g)).map((m) => m[1]!);
  const text = textOf(html);
  const words = text.split(" ").filter(Boolean).length;
  const images = (html.match(/<img\b/g) ?? []).length;
  const ctas = (html.match(/class="btn /g) ?? []).length;
  const planned = tree.pages[0]?.sections.map((s) => s.type) ?? [];

  planned.forEach((t) => {
    if (!sections.includes(t)) issues.push({ code: "SECTION_MISSING", severity: "critical", message: `seção planejada "${t}" não foi renderizada`, viewport: "all", fix: "re-renderizar a seção" });
  });

  if (!/viewport/.test(html)) issues.push({ code: "NO_VIEWPORT", severity: "critical", message: "meta viewport ausente", viewport: "mobile" });
  if (!/@media \(max-width:640px\)/.test(html)) issues.push({ code: "NO_MOBILE_RULES", severity: "critical", message: "sem regras específicas de celular", viewport: "mobile", fix: "aplicar CSS responsivo do design system" });
  if (!/<h1/.test(html)) issues.push({ code: "NO_H1", severity: "critical", message: "página sem título principal", viewport: "all" });
  if ((html.match(/<h1/g) ?? []).length > 1) issues.push({ code: "MULTI_H1", severity: "warning", message: "mais de um H1", viewport: "all" });
  if (!ctas) issues.push({ code: "NO_CTA", severity: "critical", message: "nenhum botão de ação", viewport: "all" });
  if (/href="#"/.test(html)) issues.push({ code: "DEAD_LINK", severity: "warning", message: "link sem destino real", viewport: "all" });
  if (/(?<![a-z-])width:\s*\d{4,}px/.test(html)) issues.push({ code: "OVERFLOW_RISK", severity: "critical", message: "largura fixa muito grande pode estourar a tela", viewport: "mobile" });
  if (sections.length < 5) issues.push({ code: "THIN_PAGE", severity: "critical", message: `apenas ${sections.length} seções renderizadas`, viewport: "all" });
  if (words < 220) issues.push({ code: "THIN_CONTENT", severity: "warning", message: "conteúdo textual insuficiente para sustentar a página", viewport: "all" });

  // buracos: seções renderizadas com quase nada dentro
  const secBlocks = html.split(/<section\b/).slice(1);
  secBlocks.forEach((blk) => {
    const type = blk.match(/data-section="([^"]+)"/)?.[1] ?? "?";
    const t = textOf(blk);
    if (t.length < 40 && !/gallery/.test(type)) {
      issues.push({ code: "EMPTY_SECTION", severity: "critical", message: `seção "${type}" praticamente vazia`, viewport: "all", sectionId: type, fix: "remover ou preencher com conteúdo real" });
    }
  });

  // imagens sem alt
  const imgs = Array.from(html.matchAll(/<img\b[^>]*>/g)).map((m) => m[0]);
  if (imgs.some((i) => !/alt="[^"]+"/.test(i))) issues.push({ code: "IMG_NO_ALT", severity: "warning", message: "imagem sem descrição alternativa", viewport: "all" });

  // botões com área de toque suficiente no celular
  if (!/min-height:48px/.test(html)) issues.push({ code: "TAP_TARGET", severity: "warning", message: "botões podem ficar pequenos demais no celular", viewport: "mobile" });

  // contraste básico: texto e fundo não podem ser o mesmo token
  if (ds.color.text === ds.color.background) issues.push({ code: "CONTRAST", severity: "critical", message: "texto e fundo com a mesma cor", viewport: "all" });

  return {
    version: "NGE_QA_V1",
    ok: !issues.some((i) => i.severity === "critical"),
    issues,
    viewportsChecked: VIEWPORTS,
    metrics: { sections: sections.length, words, images, ctas, htmlLength: html.length },
  };
}
