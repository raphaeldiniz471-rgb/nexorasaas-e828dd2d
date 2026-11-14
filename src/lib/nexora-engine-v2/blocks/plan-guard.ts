/** Porteiro da planta (puro): aceita só peças/formas do catálogo, repara abas faltantes com a planta nativa. */
import { isBlock, variantOf, type AppPlan, type Block } from "./catalog";
import { normalizeMeter, pickGeometry } from "./synthesis";
import { nativePlan, type PlanInput } from "./plan-native";
const s = (v: unknown, m = 120) => (typeof v === "string" ? v.trim().slice(0, m) : "");

export function guardPlan(raw: unknown, input: PlanInput): AppPlan {
  const base = nativePlan(input);
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, any>;
  const list = Array.isArray(r.screens) ? r.screens : [];
  const flat = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const screens = base.screens.map((b) => {
    if (!b.tab) return b;
    const hit = list.find((x: any) => flat(s(x?.tab, 40)) === flat(b.tab));
    const blocks: Block[] = (Array.isArray(hit?.blocks) ? hit.blocks : []).filter((x: any) => isBlock(x?.type)).slice(0, 7)
      .map((x: any) => ({ type: x.type, variant: x.type === "meter" && normalizeMeter(x.meter) && (variantOf("meter", x.variant) !== String(x.variant) || (String(x.variant) === "arc" && pickGeometry(normalizeMeter(x.meter)!.label, normalizeMeter(x.meter)!.unit) !== "arc")) ? pickGeometry(normalizeMeter(x.meter)!.label, normalizeMeter(x.meter)!.unit, `${s(r.intent, 200)} ${input.prompt ?? ""}`) : variantOf(x.type, x.variant), ...(s(x.source, 40) ? { source: s(x.source, 40) } : {}), ...(x.type === "meter" && normalizeMeter(x.meter) ? { meter: normalizeMeter(x.meter)! } : {}) }))
      // Mostrador sem escala válida é descartado (nunca desenha número inventado).
      .filter((x: Block) => x.type !== "meter" || !!x.meter);
    // Uma única capa por tela, e só na primeira posição.
    const clean = blocks.filter((x, i) => x.type !== "hero" || i === 0);
    return clean.length >= 1 ? { tab: b.tab, goal: s(hit?.goal) || b.goal, blocks: clean } : b;
  });
  const a = r.answers ?? {};
  return { intent: s(r.intent, 200) || base.intent, answers: { pain: s(a.pain, 200), best: s(a.best, 200), useful: s(a.useful, 200) }, screens };
}
