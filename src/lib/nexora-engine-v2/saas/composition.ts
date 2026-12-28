/** Native presentation grammar. Never changes fields, SQL or record authority. */
import type { Entity, EntityView, Field } from "../structure";

export type Anatomy = { view: EntityView; title: string; secondary: string[]; date: string | null; status: string | null; numeric: boolean };
export function inferAnatomy(entity: Entity): Anatomy {
  const fs = entity.fields.filter((f) => f.type !== "calc");
  const date = fs.find((f) => f.type === "datetime" || f.type === "date");
  // Format options such as 16:9/9:16 are not a workflow: stages never advance an aspect ratio.
  const statuses = fs.filter((f) => f.type === "status" && (f.options?.length ?? 0) > 1 && !(f.options ?? []).every((o) => /^\d{1,2}:\d{1,2}$/.test(o.trim())));
  // A field named as the workflow wins over earlier option fields (e.g. Resolução before Status).
  const status = statuses.find((f) => /status|etapa|situa|fase|andamento/i.test(f.label)) ?? statuses[0];
  const narrative = fs.some((f) => f.type === "longtext");
  const numeric = fs.filter((f) => f.type === "money" || f.type === "number").length >= Math.ceil(fs.length / 2);
  const flow = status && (status.options?.length ?? 0) >= 3;
  // Scheduling records with a real date open as a month agenda; the label only chooses the format, never fields.
  const agenda = !!date && /agend|consult|reserv|plantao|plantoes|sess(?:ao|oes)|compromiss|visita|atendiment/.test(entity.label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase());
  const view = entity.view ?? (agenda ? "calendar" : date && narrative ? "timeline" : numeric ? "table" : flow ? "kanban" : fs.length > 5 ? "master_detail" : "table");
  // Unsupported combinations degrade to readable lists, never invented dates/stages.
  const valid = view === "kanban" && !status || (view === "timeline" || view === "calendar") && !date ? "table" : view;
  const title = fs.find((f) => !["status", "date", "datetime", "money", "number"].includes(f.type)) ?? fs[0];
  return { view: valid, title: title?.name ?? "", secondary: fs.filter((f) => f !== title && f !== status).slice(0, 3).map((f) => f.name), date: date?.name ?? null, status: status?.name ?? null, numeric };
}

/** Mask metadata is derived from existing fields, not a new database type. */
export function maskOf(f: Field): "cpf" | "phone" | "money" | null {
  return /^cpf$/i.test(f.label.trim()) ? "cpf" : f.type === "phone" ? "phone" : f.type === "money" ? "money" : null;
}