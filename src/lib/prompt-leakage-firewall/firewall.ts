/**
 * PROMPT LEAKAGE FIREWALL — gate central executado em TODAS as gerações.
 *
 *   AI OUTPUT → PARSER → SCHEMA → PROVENANCE → **FIREWALL** →
 *   SEMANTIC VALIDATOR → SANITIZER → PERSISTENCE → RENDERER
 *
 * Regeneração LOCAL: apenas o fragmento contaminado é isolado, substituído ou
 * removido — o site inteiro nunca é regenerado por causa de um card.
 */
import { classifyContentFragment } from "./detector";
import { logFirewallReport, recordFirewallRun } from "./metrics";
import type { FirewallOptions, FirewallReport, LeakageFinding } from "./types";

const TEXT_ELEMENT_RE =
  /<(h1|h2|h3|h4|h5|h6|p|span|li|blockquote|figcaption|small|strong|em|a|button|td|th|dt|dd|summary|label)\b([^>]*)>([\s\S]*?)<\/\1>/gi;

const strip = (s: string): string =>
  s
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

const uid = (): string =>
  `plf_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;

const baseReport = (opts: FirewallOptions): FirewallReport => ({
  version: "PLF-V1",
  generationId: opts.generationId ?? uid(),
  projectId: opts.projectId ?? null,
  pageId: opts.pageId ?? null,
  passed: true,
  blocked: false,
  fragmentsAnalyzed: 0,
  findings: [],
  durationMs: 0,
});

/**
 * Fragmento contaminado que ainda contém informação real do negócio é
 * REGENERADO localmente (mantém o dado, remove a instrução). Caso contrário,
 * o nó é removido.
 */
export function regenerateFragment(text: string, internal: string[]): string | null {
  const parts = String(text)
    .split(/(?<=[.!?;])\s+|\s*[—–|]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) return null;
  const kept = parts.filter(
    (p) => classifyContentFragment(p, { internal }).classification === "clean" && p.length >= 12,
  );
  if (!kept.length) return null;
  const out = kept.join(" ").replace(/\s+/g, " ").trim();
  return out.length >= 12 ? out : null;
}

/** Executa o firewall sobre HTML gerado (websites, landing pages, páginas de venda…). */
export function runPromptLeakageFirewall(
  html: string,
  opts: FirewallOptions = {},
): { html: string; report: FirewallReport } {
  const started = Date.now();
  const report = baseReport(opts);
  const internal = [...(opts.internalInstructions ?? []), ...(opts.rawPrompt ? [opts.rawPrompt] : [])].filter(
    Boolean,
  );
  if (!html) return { html, report };

  let out = html;
  const findings: LeakageFinding[] = [];
  let index = 0;

  out = out.replace(TEXT_ELEMENT_RE, (block, tag: string, attrs: string, inner: string) => {
    const text = strip(inner);
    index += 1;
    if (text.length < 3) return block;
    report.fragmentsAnalyzed += 1;
    const verdict = classifyContentFragment(text, {
      internal,
      allowedLiterals: opts.allowedLiterals ?? [],
    });
    if (verdict.classification === "clean") return block;

    const path = `${opts.pageId ?? "page"}#${tag}:${index}`;
    if (verdict.classification === "suspicious") {
      findings.push({ path, field: tag, text, ...verdict, action: "kept" });
      return block;
    }

    // regeneração local: preserva a parte legítima do fragmento
    const replacement = regenerateFragment(text, internal);
    if (replacement) {
      findings.push({ path, field: tag, text, ...verdict, action: "regenerated", replacement });
      return `<${tag}${attrs}>${replacement}</${tag}>`;
    }
    findings.push({ path, field: tag, text, ...verdict, action: "removed" });
    return "";
  });

  // limpeza de resíduos vazios deixados pela remoção local
  out = out
    .replace(/<(p|h[1-6]|li|span|blockquote)\b[^>]*>\s*<\/\1>/gi, "")
    .replace(/>\s*[—–|]\s*</g, "><");

  report.findings = findings;
  report.passed = !findings.some((f) => f.classification === "leak" && f.action === "kept");
  report.blocked = !report.passed;
  report.durationMs = Date.now() - started;
  recordFirewallRun(report);
  logFirewallReport(report);
  return { html: out, report };
}

/**
 * Executa o firewall sobre CONTEÚDO ESTRUTURADO (page_components.content,
 * styles, props de qualquer componente presente ou futuro). Percorre a árvore
 * inteira, então novos componentes herdam a proteção automaticamente.
 */
export function sanitizeContentTree<T>(
  value: T,
  opts: FirewallOptions & { componentId?: string } = {},
): { value: T; report: FirewallReport } {
  const started = Date.now();
  const report = baseReport(opts);
  const internal = [...(opts.internalInstructions ?? []), ...(opts.rawPrompt ? [opts.rawPrompt] : [])].filter(
    Boolean,
  );

  const NON_CONTENT_KEYS = /^(id|type|kind|variant|href|src|url|icon|class|className|style|color|align|size|slug|name_id)$/i;

  const walk = (node: unknown, path: string, key: string): unknown => {
    if (typeof node === "string") {
      if (NON_CONTENT_KEYS.test(key) || node.trim().length < 3) return node;
      report.fragmentsAnalyzed += 1;
      const verdict = classifyContentFragment(node, {
        internal,
        allowedLiterals: opts.allowedLiterals ?? [],
      });
      if (verdict.classification !== "leak") {
        if (verdict.classification === "suspicious")
          report.findings.push({ path, field: key, text: node, ...verdict, action: "kept" });
        return node;
      }
      const replacement = regenerateFragment(node, internal);
      report.findings.push({
        path,
        field: key,
        text: node,
        ...verdict,
        action: replacement ? "regenerated" : "removed",
        ...(replacement ? { replacement } : {}),
      });
      return replacement ?? "";
    }
    if (Array.isArray(node)) return node.map((v, i) => walk(v, `${path}[${i}]`, key));
    if (node && typeof node === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        out[k] = walk(v, `${path}.${k}`, k);
      }
      return out;
    }
    return node;
  };

  const sanitized = walk(value, opts.componentId ?? "component", "root") as T;
  report.passed = true;
  report.blocked = false;
  report.durationMs = Date.now() - started;
  recordFirewallRun(report);
  logFirewallReport(report);
  return { value: sanitized, report };
}
