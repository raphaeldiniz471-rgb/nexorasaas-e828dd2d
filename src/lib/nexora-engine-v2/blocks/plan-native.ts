/** Planta de segurança (puro): monta cada tela pela INTENÇÃO dos dados (campos/ferramentas), não por palavra solta. */
import type { AppPlan, Block, ScreenPlan } from "./catalog";
type Field = { key: string; label: string; type: string };
export type PlanInput = { tabs: string[]; fields: Field[]; tools?: Array<{ id: string }>; hasPhotos?: boolean; plural?: string };
export type Intent = "workout" | "money" | "cook" | "tasks" | "collection";

export function intentOf(s: PlanInput): Intent {
  if (s.fields.some((f) => f.key === "sets")) return "workout";
  if (s.fields.some((f) => f.type === "number" && /R\$/.test(f.label))) return "money";
  if (s.tools?.some((t) => t.id === "scaler") || s.fields.some((f) => f.key === "time")) return "cook";
  if (s.fields.some((f) => f.type === "check")) return "tasks";
  return "collection";
}

const HOME: Record<Intent, Block[]> = {
  workout: [{ type: "hero", variant: "photo" }, { type: "streak", variant: "week" }, { type: "kpi", variant: "grid" }, { type: "workout", variant: "list" }],
  money: [{ type: "hero", variant: "text" }, { type: "chart", variant: "ring" }, { type: "kpi", variant: "row" }, { type: "chart", variant: "bars" }, { type: "ledger", variant: "flat" }],
  cook: [{ type: "hero", variant: "photo" }, { type: "carousel", variant: "photo" }, { type: "kpi", variant: "row" }, { type: "tool", variant: "inline" }, { type: "cards", variant: "big" }],
  tasks: [{ type: "hero", variant: "split" }, { type: "streak", variant: "week" }, { type: "chart", variant: "ring" }, { type: "checklist", variant: "round" }],
  collection: [{ type: "hero", variant: "photo" }, { type: "highlight", variant: "latest" }, { type: "kpi", variant: "row" }, { type: "carousel", variant: "photo" }, { type: "cards", variant: "side" }],
};

function forTab(name: string, i: number, it: Intent): ScreenPlan {
  const n = name.toLowerCase();
  if (/perfil|conta|config|ajuste/.test(n)) return { tab: name, goal: "Seus dados e resumo", blocks: [{ type: "profile", variant: "stats" }] };
  if (/compra|despensa|mercado|lista/.test(n) && it === "cook") return { tab: name, goal: "Lista de compras", blocks: [{ type: "shop", variant: "list" }] };
  if (/hist[oó]rico|evolu|progresso|conclu|estat/.test(n)) return { tab: name, goal: "Sua evolução", blocks: [{ type: "chart", variant: "bars" }, { type: "timeline", variant: "day" }] };
  if (/agenda|calend|semana/.test(n)) return { tab: name, goal: "Sua semana", blocks: [{ type: "agenda", variant: "week" }] };
  if (i === 0) return { tab: name, goal: "Visão do dia", blocks: HOME[it] };
  if (it === "money") return { tab: name, goal: "Por categoria", blocks: [{ type: "chart", variant: "bars" }, { type: "grid", variant: "tile" }] };
  return { tab: name, goal: "Explorar", blocks: [{ type: "grid", variant: it === "tasks" ? "tile" : "photo" }] };
}

export function nativePlan(s: PlanInput): AppPlan {
  const it = intentOf(s);
  return {
    intent: it,
    answers: { pain: "", best: "", useful: "" },
    screens: s.tabs.map((t, i) => (t ? forTab(t, i, it) : { tab: "", goal: "", blocks: [] })),
  };
}
