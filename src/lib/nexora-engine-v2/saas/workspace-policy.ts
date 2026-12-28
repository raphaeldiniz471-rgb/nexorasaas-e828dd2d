/** Presentation decisions only: reuse validated screens, fields and native executors. */
import type { Entity, Requirements } from "../structure";
import type { SemanticContract } from "./semantic-contract";
import { declaredScreens } from "./prompt-rules";

type Screen = SemanticContract["screens"][number];
export function hasInlineCreation(screen: Screen): boolean {
  return screen.kind === "form" || !!screen.composition?.zones.some((z) => z.content === "controls");
}

/** An explicit menu wins. Otherwise expose supported alternate views, never new entities/presets. */
export function completeWorkspaceScreens(screens: Screen[], req: Requirements, prompt: string): Screen[] {
  const out = [...screens];
  if (declaredScreens(prompt).length) return out;
  const bound = (s: Screen, e: Entity) => s.entity === e.slug || s.entity === e.label;
  for (const e of req.entities) {
    const source = screens.find((s) => s.kind === "list" && bound(s, e));
    if (!source) continue;
    const flow = e.fields.some((f) => f.type === "status" && /status|etapa|fase|andamento/i.test(f.label) && (f.options?.length ?? 0) >= 3 && !f.options?.every((v) => /^\d{1,2}:\d{1,2}$/.test(v)));
    for (const content of ["queue", "gallery"] as const) {
      if (content === "queue" ? !flow : e.view !== "cards") continue;
      if (out.some((s) => bound(s, e) && (s.composition?.zones.some((z) => z.content === content) || content === "queue" && !s.composition && e.view === "kanban"))) continue;
      let id = `${source.id.slice(0, 29)}-${content}`;
      while (out.some((s) => s.id === id || s.path === `/${id}`)) id += "-a";
      if (out.length >= 24 || id.length > 40) continue;
      out.push({ ...source, id, path: `/${id}`, label: `${content === "queue" ? "Etapas" : "Galeria"} · ${e.label}`.slice(0, 80), actions: source.actions.filter((a) => a.kind === "create" || a.kind === "export"),
        composition: { version: "nexora.composition.v1", topology: content, density: source.composition?.density ?? "comfortable", metrics: [], facets: [], inspector: null,
          zones: [{ id: "root", parent: null, layout: "flow", columns: 1, span: 1, content: "container" }, { id: "items", parent: "root", layout: "flow", columns: 1, span: 1, content }] } });
    }
  }
  return out;
}