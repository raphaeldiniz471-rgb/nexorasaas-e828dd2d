/** Montador (puro): transforma a planta em encaixes HTML por tela. O runtime preenche com os dados do aparelho. */
import type { AppPlan, Block } from "./catalog";
const esc = (s: string) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Peças já desenhadas pelo núcleo do Camaleão (capa, números, lista, ferramentas, compras, perfil) só mudam de forma.
const NATIVE = new Set(["hero", "kpi", "cards", "ledger", "workout", "checklist", "tool", "shop", "profile", "form", "empty"]);

export function slot(b: Block): string {
  return NATIVE.has(b.type) ? "" : `<div class="nxb nxb-${b.type} v-${esc(b.variant)}" data-blk="${b.type}" data-v="${esc(b.variant)}"${b.source ? ` data-src="${esc(b.source)}"` : ""}${b.meter ? ` data-lb="${esc(b.meter.label)}" data-mn="${b.meter.min}" data-mx="${b.meter.max}" data-un="${esc(b.meter.unit)}" data-st="${b.meter.step}"` : ""}></div>`;
}
/** HTML das peças extras de cada tela + classes de forma (capa, cartões) aplicadas no corpo. */
export function composeApp(plan: AppPlan): { screens: string[]; classes: string[] } {
  const classes: string[] = [];
  const screens = plan.screens.map((sc, i) => {
    for (const b of sc.blocks) if (b.type === "hero" || b.type === "cards" || b.type === "kpi" || b.type === "checklist") classes.push(`p${i}-${b.type}-${b.variant}`);
    const head = sc.goal && i > 0 ? `<h2 class="nxg">${esc(sc.goal)}</h2>` : "";
    return head + sc.blocks.map(slot).join("");
  });
  return { screens, classes };
}
