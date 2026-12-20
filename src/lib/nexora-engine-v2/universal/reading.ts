/** Formatting repair only. It never adds a field, option or business rule. */
import { isEntityName } from "../saas/natural-structure";
import { structurePrompt } from "../saas/prompt-layers";
export function normalizeUniversalStructure(prompt: string): string {
  const lines = structurePrompt(prompt).split(/\r?\n/), out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "", title = line.trim().replace(/\*\*/g, "").replace(/^(?:#{1,6}\s*|\d+\s*[.)—–-]\s*)/, "").replace(/\s*[:—–-]\s*$/, "");
    if (!/^[A-Za-zÀ-ú][A-Za-zÀ-ú0-9 -]{2,50}$/.test(title) || !isEntityName(title) || /dashboard|painel|design|visual|objetivo|regras|telas|m[oó]dulos|funcionalidades|requisitos|configura|integra|notifica|relat[oó]rio|teste/i.test(title)) { out.push(line); continue; }
    const fields: string[] = []; let j = i + 1;
    for (; j < lines.length; j++) {
      const next = lines[j]?.trim() ?? "";
      if (!next || /^campos\s*:?$/i.test(next)) continue;
      const bullet = next.match(/^[-*•]\s+(.+)$/); if (!bullet) break;
      const field = (bullet[1] ?? "").replace(/\*\*/g, "").trim();
      if (field.length > 200 || !/^[A-Za-zÀ-ú][A-Za-zÀ-ú0-9 -]{1,39}(?:\s*:\s*[^()]+)?$/.test(field) || !isEntityName(field.split(":")[0] ?? "")) break;
      fields.push(field);
    }
    if (fields.length >= 2) { out.push(`${title} (${fields.join(", ")})`); i = j - 1; }
    else out.push(line);
  }
  return out.join("\n");
}
