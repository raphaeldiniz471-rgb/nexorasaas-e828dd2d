/** Montador (puro): transforma a planta em encaixes HTML por tela. O runtime preenche com os dados do aparelho. */
import type { AppPlan, Block } from "./catalog";
const esc = (s: string) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Peças já desenhadas pelo núcleo do Camaleão (capa, números, lista, ferramentas, compras, perfil) só mudam de forma.
const NATIVE = new Set(["hero", "kpi", "cards", "ledger", "workout", "checklist", "tool", "shop", "profile", "form", "empty"]);

export function slot(b: Block): string {
  return NATIVE.has(b.type) ? "" : `<div class="nxb nxb-${b.type} v-${esc(b.variant)}" data-blk="${b.type}" data-v="${esc(b.variant)}"${b.source ? ` data-src="${esc(b.source)}"` : ""}${b.meter ? ` data-lb="${esc(b.meter.label)}" data-mn="${b.meter.min}" data-mx="${b.meter.max}" data-un="${esc(b.meter.unit)}" data-st="${b.meter.step}"` : ""}${b.goal ? ` data-goal="${b.goal}"` : ""}${b.goals?.length ? ` data-gl="${esc(JSON.stringify(b.goals))}"` : ""}></div>`;
}
/** HTML das peças extras de cada tela + classes de forma (capa, cartões) aplicadas no corpo. */
export function composeApp(plan: AppPlan): { screens: string[]; classes: string[] } {
  const classes: string[] = [];
  const screens = plan.screens.map((sc, i) => {
    for (const b of sc.blocks) if (b.type === "hero" || b.type === "cards" || b.type === "kpi" || b.type === "checklist") classes.push(`p${i}-${b.type}-${b.variant}`);
    const head = sc.goal && i > 0 ? `<h2 class="nxg">${esc(sc.goal)}</h2>` : "";
    // split: as 2 peças seguintes dividem a mesma linha (2 colunas travadas).
    let out = "";
    for (let k = 0; k < sc.blocks.length; k++) {
      const b = sc.blocks[k];
      if (b.type !== "split") { out += slot(b); continue; }
      const pair = sc.blocks.slice(k + 1, k + 3).filter((x) => !NATIVE.has(x.type) && x.type !== "split" && x.type !== "hero");
      if (pair.length === 2) { out += `<div class="nxsp v-${esc(b.variant)}">${pair.map(slot).join("")}</div>`; k += 2; }
    }
    return head + out;
  });
  return { screens, classes };
}
