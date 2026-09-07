/**
 * CROSS-SECTION SEMANTIC AUDIT — a página é avaliada como um todo.
 * Duas seções que dizem a mesma coisa não podem coexistir.
 */
import type { CompositionTree, SectionNode } from "./types";
import { jaccard } from "./seed";

const MANDATORY = new Set(["hero", "services", "cta", "contact", "footer"]);

function tokens(sec: SectionNode): string[] {
  const bag: string[] = [];
  sec.components.forEach((c) => {
    Object.values(c.content).forEach((v) => {
      if (typeof v === "string") bag.push(v);
    });
    c.data.forEach((d) => Object.values(d).forEach((v) => bag.push(v)));
  });
  return Array.from(
    new Set(
      bag
        .join(" ")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 3),
    ),
  );
}

export type CrossIssue = { code: string; sections: string[]; message: string; action: "MERGE" | "REMOVE" | "KEEP" };

export function auditCrossSections(tree: CompositionTree): CrossIssue[] {
  const out: CrossIssue[] = [];
  const page = tree.pages[0];
  if (!page) return out;
  const secs = page.sections;
  for (let i = 0; i < secs.length; i++) {
    for (let j = i + 1; j < secs.length; j++) {
      const a = secs[i]!;
      const b = secs[j]!;
      const sim = jaccard(tokens(a), tokens(b));
      if (sim > 0.62) {
        const victim = MANDATORY.has(b.type) ? a : b;
        out.push({
          code: "REDUNDANT_SECTION",
          sections: [a.type, b.type],
          message: `"${a.type}" e "${b.type}" comunicam a mesma coisa (${Math.round(sim * 100)}%)`,
          action: MANDATORY.has(a.type) && MANDATORY.has(b.type) ? "MERGE" : "REMOVE",
        });
        if (!MANDATORY.has(victim.type)) victim.components.forEach((c) => (c.style["redundant"] = "true"));
      }
    }
  }
  const titles = secs.map((s) => String(s.components[0]?.content["title"] ?? "").toLowerCase()).filter(Boolean);
  const dup = titles.filter((t, i) => titles.indexOf(t) !== i);
  dup.forEach((t) => out.push({ code: "DUPLICATE_TITLE", sections: [t], message: `título repetido: "${t}"`, action: "MERGE" }));
  return out;
}

/** Aplica: remove a seção redundante que não é obrigatória. */
export function applyCrossSections(tree: CompositionTree, issues: CrossIssue[]): CompositionTree {
  const toRemove = new Set(
    issues
      .filter((i) => i.code === "REDUNDANT_SECTION" && i.action === "REMOVE")
      .map((i) => i.sections.find((t) => !MANDATORY.has(t)))
      .filter(Boolean) as string[],
  );
  if (!toRemove.size) return tree;
  const pages = tree.pages.map((p) => ({ ...p, sections: p.sections.filter((s) => !toRemove.has(s.type)) }));
  return { ...tree, pages, variantsUsed: pages.flatMap((p) => p.sections.map((s) => `${s.type}:${s.variant}`)) };
}
