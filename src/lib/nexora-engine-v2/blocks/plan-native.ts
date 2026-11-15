import { pickGeometry } from "./synthesis";
/** Planta de segurança (puro): monta cada tela pela INTENÇÃO dos dados (campos/ferramentas), não por palavra solta. */
import type { AppPlan, Block, ScreenPlan } from "./catalog";
type Field = { key: string; label: string; type: string };
export type PlanInput = { tabs: string[]; fields: Field[]; tools?: Array<{ id: string }>; hasPhotos?: boolean; plural?: string; prompt?: string };
export type Intent = "workout" | "money" | "health" | "cook" | "tasks" | "collection";

export function intentOf(s: PlanInput): Intent {
  if (s.fields.some((f) => f.key === "sets")) return "workout";
  if (s.fields.some((f) => f.type === "number" && /R\$/.test(f.label))) return "money";
  // Saúde/nutrição: 2+ números de consumo (kcal, proteína, carbo, gordura, água, passos).
  if (s.fields.filter((f) => f.type === "number" && /kcal|calor|prote|carbo|gord|macro|[áa]gua|ml\b|passos|sono/i.test(f.label)).length >= 2) return "health";
  if (s.tools?.some((t) => t.id === "scaler") || s.fields.some((f) => f.key === "time")) return "cook";
  if (s.fields.some((f) => f.type === "check")) return "tasks";
  return "collection";
}

const HOME: Record<Intent, Block[]> = {
  workout: [{ type: "hero", variant: "photo" }, { type: "streak", variant: "week" }, { type: "kpi", variant: "grid" }, { type: "workout", variant: "list" }],
  money: [{ type: "hero", variant: "text" }, { type: "composite", variant: "budget" }, { type: "chart", variant: "bars" }, { type: "ledger", variant: "flat" }],
  health: [{ type: "hero", variant: "photo" }, { type: "composite", variant: "macros" }, { type: "split", variant: "tool-pair" }, { type: "hydro", variant: "glass" }, { type: "streak", variant: "week" }, { type: "timeline", variant: "rich" }],
  cook: [{ type: "hero", variant: "photo" }, { type: "carousel", variant: "photo" }, { type: "kpi", variant: "row" }, { type: "tool", variant: "inline" }, { type: "cards", variant: "big" }],
  tasks: [{ type: "hero", variant: "split" }, { type: "days", variant: "strip" }, { type: "chart", variant: "ring" }, { type: "timeline", variant: "rich" }, { type: "checklist", variant: "round" }],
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

/** Reserva de medição: escalas citadas no prompt viram mostradores mesmo sem IA (só limites escritos). */
const UNITS: Array<[RegExp, string]> = [[/km\/h/i, "km/h"], [/rpm/i, "rpm"], [/bpm/i, "bpm"], [/psi/i, "psi"], [/°c|graus/i, "°C"], [/horas?|\bh\b/i, "h"], [/kg/i, "kg"], [/%/, "%"]];
export function promptMeters(prompt = ""): Block[] {
  const out: Block[] = [];
  const rx = /(veloc[ií]metro|r[eé]gua|disco|medidor|mostrador)\s+(?:de\s+)?["“]?([^"”\n]{2,30}?)["”]?\s+de\s+(\d+(?:[.,]\d+)?)\s+(?:a|até)\s+(\d+(?:[.,]\d+)?)[ \t]*([a-zA-Z%°/]*)/gi;
  for (const m of prompt.matchAll(rx)) {
    const min = Number(m[3].replace(",", ".")), max = Number(m[4].replace(",", "."));
    if (!(max > min)) continue;
    const unit = (UNITS.find(([r]) => r.test(m[5] || ""))?.[1]) ?? (m[5] || "").slice(0, 8);
    const variant = /r[eé]gua/i.test(m[1]) ? "ruler" : /disco/i.test(m[1]) ? "dial" : /veloc[ií]metro/i.test(m[1]) ? "arc" : pickGeometry(m[2], m[5] || "", prompt);
    const label = m[2].trim().replace(/^(a|o)\s+/i, "");
    out.push({ type: "meter", variant, meter: { label: label.charAt(0).toUpperCase() + label.slice(1), min, max, unit, step: max - min > 50 ? 1 : max - min > 10 ? 0.5 : 1 } } as Block);
    if (out.length >= 4) break;
  }
  const first = out.find((b) => ["arc", "zen", "battery", "pill", "bento"].includes(b.variant));
  if (first && /tend[eê]ncia|gr[aá]fico|evolu/i.test(prompt)) out.push({ type: "meter", variant: "spark", meter: { ...(first as any).meter } } as Block);
  return out;
}

export function nativePlan(s: PlanInput): AppPlan { return withWaterGoal(nativePlan0(s), s.prompt); }
function nativePlan0(s: PlanInput): AppPlan {
  const it = intentOf(s);
  const meters = promptMeters(s.prompt);
  if (meters.length && it === "collection") {
    return { intent: "telemetry", answers: { pain: "", best: "", useful: "" }, screens: s.tabs.map((t, i) => (!t ? { tab: "", goal: "", blocks: [] } : i === 0 ? { tab: t, goal: "Painel", blocks: [{ type: "hero", variant: "photo" }, ...meters] } : forTab(t, i, it))) };
  }
  return {
    intent: it,
    answers: { pain: "", best: "", useful: "" },
    screens: s.tabs.map((t, i) => (t ? forTab(t, i, it) : { tab: "", goal: "", blocks: [] })),
  };
}

/** Meta de água escrita no prompt ("2,5 L", "3 litros", "2500 ml") em ml; sem número → null. */
export function waterGoal(prompt = ""): number | null {
  const m = prompt.match(/(?:[áa]gua|hidrata\w*)[^\n.]{0,40}?(\d+(?:[.,]\d+)?)\s*(ml|l\b|litros?)/i) ?? prompt.match(/(\d+(?:[.,]\d+)?)\s*(ml|l\b|litros?)[^\n.]{0,30}?(?:de\s+)?[áa]gua/i);
  if (!m) return null; const n = Number(m[1].replace(",", ".")); const ml = /ml/i.test(m[2]) ? n : n * 1000;
  return ml >= 250 && ml <= 10000 ? Math.round(ml) : null;
}
export function withWaterGoal(plan: AppPlan, prompt = ""): AppPlan {
  const g = waterGoal(prompt); if (!g) return plan;
  return { ...plan, screens: plan.screens.map((sc) => ({ ...sc, blocks: sc.blocks.map((b) => (b.type === "hydro" ? { ...b, goal: g } : b)) })) };
}
