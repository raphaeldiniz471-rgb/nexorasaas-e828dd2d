/**
 * NEXORA — LOCAL RECOMPOSE.
 *
 * Se apenas um heading contém "Quero criar um site...", não se regenera o site
 * inteiro: corrige-se somente aquela unidade. O fallback global continua
 * permitido quando a estrutura inteira estiver comprometida.
 */
import { stripHtml } from "../generation-fidelity/rules";
import type { FidelityViolation } from "../generation-fidelity/types";
import { normalize } from "../semantic-sanitizer/patterns";

export type LocalFix = { code: string; evidence: string; action: "removed_node" | "removed_text" };

const ELEMENT_RE = /<(h[1-6]|p|span|li|blockquote|figcaption|small|strong|em)\b[^>]*>([\s\S]*?)<\/\1>/gi;

/** Remove apenas os nós/trechos contaminados, preservando o resto do site. */
export function localRecompose(
  html: string,
  violations: FidelityViolation[],
): { html: string; fixes: LocalFix[]; remaining: FidelityViolation[] } {
  const fixes: LocalFix[] = [];
  const remaining: FidelityViolation[] = [];
  let out = html;

  for (const v of violations) {
    const evidence = (v.evidence ?? "").trim();
    if (evidence.length < 6) {
      remaining.push(v);
      continue;
    }
    const target = normalize(evidence);
    let handled = false;

    // 1. remove o elemento cujo texto é essencialmente a evidência
    out = out.replace(ELEMENT_RE, (block, _tag, inner: string) => {
      if (handled) return block;
      const t = normalize(stripHtml(inner));
      if (!t || !t.includes(target)) return block;
      // só remove o nó inteiro quando a evidência domina o conteúdo dele
      if (target.length / Math.max(t.length, 1) < 0.6) return block;
      handled = true;
      fixes.push({ code: v.code, evidence, action: "removed_node" });
      return "";
    });

    // 2. senão, remove apenas o trecho literal
    if (!handled && out.includes(evidence)) {
      out = out.split(evidence).join("");
      handled = true;
      fixes.push({ code: v.code, evidence, action: "removed_text" });
    }

    if (!handled) remaining.push(v);
  }

  out = out.replace(/>\s*[—–-]\s*</g, "><").replace(/[ \t]{3,}/g, " ");
  return { html: out, fixes, remaining };
}

/** A estrutura inteira está comprometida? Aí sim, recompose global. */
export function needsGlobalRecompose(violations: FidelityViolation[]): boolean {
  const blocking = violations.filter((v) => v.severity === "CRITICAL" || v.severity === "HIGH");
  if (blocking.length >= 5) return true;
  return blocking.some((v) => !v.evidence || v.evidence.trim().length < 6);
}
