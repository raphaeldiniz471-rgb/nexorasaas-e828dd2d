/** Public presentation is metadata-only: never reads records, infers integrations or invents results. */
import type { Requirements } from "../structure";
import type { SemanticContract } from "./semantic-contract";
import { inferAnatomy } from "./composition";

type Screen = SemanticContract["screens"][number];

/** Explicit commercial copy is preserved as literal evidence in the existing contract, including chat edits. */
export function presentationCopy(prompt: string): Screen["blocks"] {
  const blocks: Screen["blocks"] = [];
  for (const line of prompt.split("\n")) {
    const m = line.match(/^\s*(?:[-*]\s*)?(headline|proposta de valor|descri[cç][aã]o da apresenta[cç][aã]o|benef[ií]cio(?: da apresenta[cç][aã]o)?|diferencial)\s*:\s*(.{1,600})\s*$/i);
    if (!m?.[1] || !m[2]) continue;
    const text = m[2].trim();
    if (/<\/?[a-z][^>]*>|javascript:|\b(?:function\s*\(|document\.|window\.|@import)|\{[^}]*:[^}]*\}/i.test(text)) continue;
    if (blocks.some((b) => b.text === text)) continue;
    blocks.push({ kind: /^headline$/i.test(m[1]) ? "heading" : /^(?:benef|diferencial)/i.test(m[1]) ? "list_item" : "paragraph", text, source: "user_prompt", evidence: line.trim() });
  }
  return blocks.slice(0, 12);
}

/** Only entities with an actual list screen are advertised. Labels/steps come from executable metadata. */
export function presentationModel(req: Requirements, screens: Screen[]) {
  const modules = req.entities.flatMap((entity) => {
    const screen = screens.find((s) => s.kind === "list" && s.access === "authenticated" && !s.audience && (s.entity === entity.slug || s.entity === entity.label));
    if (!screen) return [];
    const anatomy = inferAnatomy(entity);
    const fields = entity.fields.filter((f) => f.type !== "calc" && (!screen.fields.length || screen.fields.includes(f.name) || screen.fields.includes(f.label)));
    const status = fields.find((f) => f.name === anatomy.status);
    const details = fields.slice(0, 3).map((f) => f.label).join(", ");
    const description = anatomy.view === "timeline" ? `Consulte os registros de ${entity.label.toLowerCase()} em ordem cronológica.`
      : anatomy.view === "kanban" && status ? `Acompanhe ${entity.label.toLowerCase()} pelas etapas ${status.options?.join(" → ")}.`
      : anatomy.view === "master_detail" ? `Encontre ${entity.label.toLowerCase()} na lista e consulte a ficha de cada registro.`
      : `Organize ${entity.label.toLowerCase()} com ${details}.`;
    const zones = screen.composition?.zones ?? [];
    const view = zones.some((z) => z.content === "stage") ? "studio" : zones.some((z) => z.content === "queue") ? "kanban" : zones.some((z) => z.content === "gallery") ? "cards" : anatomy.view;
    return [{ entity, screen, anatomy, view, fields, stages: status?.options ?? [], description }];
  });
  const metrics = (req.dash ?? []).filter((d) => modules.some((m) => m.entity.slug === d.entity)).map((d) => d.title);
  return { modules, metrics: metrics.length ? metrics.slice(0, 3) : modules.slice(0, 3).map((m) => m.entity.label), flowFirst: modules.some((m) => m.anatomy.view === "kanban" || m.anatomy.view === "timeline") };
}