/** Operation formats (month agenda and sale counter): presentation only, palette tokens only; the canonical runtime fills them from real records. */
import type { EntityView } from "../structure";

export function operationHost(view: EntityView): string {
  return view === "calendar" || view === "pos" ? `<div class="nx-op" data-nx-op="${view === "pos" ? "counter" : "calendar"}" hidden></div>` : "";
}

export const OPERATION_CSS = `.nx-op{display:grid;gap:var(--sp-4);min-width:0;padding-block:var(--sp-4)}.nx-op[hidden]{display:none}
.nx-cal{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(260px,1fr);gap:var(--sp-5);align-items:start;min-width:0}.nx-cal-month,.nx-cal-side{min-width:0}
.nx-cal-top{display:flex;align-items:center;justify-content:space-between;gap:var(--sp-3);margin-bottom:var(--sp-3)}.nx-cal-top h2{font-size:var(--fs-2);min-width:0}.nx-cal-top .nx-racts{flex-wrap:nowrap;flex:none}.nx-cal-top h2::first-letter,.nx-cal-side h3::first-letter{text-transform:uppercase}
.nx-cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:1px;background:var(--nx-border);border:1px solid var(--nx-border);border-radius:var(--r-in);overflow:hidden}
.nx-cal-grid>*{background:var(--nx-surface);min-width:0}.nx-cal-wd{padding:var(--sp-2);font-size:var(--fs-m2);color:var(--nx-text-muted);text-align:center;text-transform:uppercase;letter-spacing:.06em}
.nx-cal-day{position:relative;display:grid;align-content:start;gap:3px;min-height:96px;padding:var(--sp-2);border:0;font:inherit;color:var(--nx-text);text-align:left;cursor:pointer}.nx-cal-day:hover{background:var(--nx-surface-elevated)}
.nx-cal-day>b{font-size:var(--fs-m1);font-variant-numeric:tabular-nums;font-weight:500;color:var(--nx-text-muted)}.nx-cal-day[data-today]>b{color:var(--nx-primary);font-weight:700}
.nx-cal-day[aria-pressed="true"]{background:var(--nx-surface-elevated);box-shadow:inset 0 0 0 2px var(--nx-primary)}.nx-cal-day:focus-visible{outline:2px solid var(--nx-primary);outline-offset:-2px}
.nx-cal-day>span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow:hidden;overflow-wrap:anywhere;line-height:1.3;padding:2px 6px;border-left:2px solid var(--nx-primary);background:var(--nx-bg);border-radius:3px;font-size:var(--fs-m2)}.nx-cal-day time{font-variant-numeric:tabular-nums;color:var(--nx-text-muted)}
.nx-cal-day>small{font-size:var(--fs-m2);color:var(--nx-text-muted)}.nx-cal-day>em{display:none;font-style:normal}
.nx-cal-side{display:grid;gap:var(--sp-3);align-content:start}.nx-cal-side>header{display:flex;align-items:center;justify-content:space-between;gap:var(--sp-3)}.nx-cal-side h3{font-size:var(--fs-1);overflow-wrap:anywhere}
.nx-cal-item>time{font-size:var(--fs-m1);font-variant-numeric:tabular-nums;color:var(--nx-primary);font-weight:600}.nx-cal-item>strong{overflow-wrap:anywhere}
.nx-pos-h{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--sp-3)}.nx-pos-h input{flex:1 1 220px;min-width:0}
.nx-pos-sum{display:flex;flex-wrap:wrap;align-items:baseline;gap:var(--sp-3);font-variant-numeric:tabular-nums}.nx-pos-sum span{font-size:var(--fs-m2);color:var(--nx-text-muted);text-transform:uppercase;letter-spacing:.06em}
.nx-pos-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,168px),1fr));gap:var(--sp-3)}
.nx-pos-tile{display:grid;gap:var(--sp-2);align-content:start;min-height:104px;padding:var(--sp-4);border:1px solid var(--nx-border);border-radius:var(--r-in);background:var(--nx-surface-elevated);font:inherit;color:var(--nx-text);text-align:left;cursor:pointer}.nx-pos-tile[hidden]{display:none}
.nx-pos-tile:hover{border-color:var(--nx-primary)}.nx-pos-tile:active{transform:scale(.98)}.nx-pos-tile:focus-visible{outline:2px solid var(--nx-primary);outline-offset:2px}
.nx-pos-tile strong{overflow-wrap:anywhere}.nx-pos-tile b{font-size:var(--fs-1);font-variant-numeric:tabular-nums;color:var(--nx-primary)}.nx-pos-tile small{font-size:var(--fs-m2);color:var(--nx-text-muted)}
.nx-pos-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,320px);gap:var(--sp-5);align-items:start}.nx-pos-layout>section{min-width:0}
.nx-pos-cart{position:sticky;top:76px;display:grid;gap:var(--sp-4);min-width:0;padding:var(--sp-4);border:1px solid var(--nx-border);border-radius:var(--r-in);background:var(--nx-surface)}
.nx-pos-cart>header{display:flex;justify-content:space-between;align-items:center}.nx-pos-cart h2{font-size:var(--fs-1)}.nx-pos-cart header>span{font-variant-numeric:tabular-nums;color:var(--nx-text-muted)}
.nx-pos-lines{display:grid;gap:var(--sp-3)}.nx-pos-line{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:var(--sp-2);padding-bottom:var(--sp-3);border-bottom:1px solid var(--nx-border)}.nx-pos-line>strong{grid-column:1/-1;overflow-wrap:anywhere}.nx-pos-line>span{font-size:var(--fs-m1);color:var(--nx-text-muted)}.nx-pos-line>b{font-variant-numeric:tabular-nums}.nx-pos-line>.nx-racts{grid-column:1/-1;align-items:center;justify-content:flex-end}.nx-pos-line output{min-width:2ch;text-align:center;font-variant-numeric:tabular-nums}
.nx-pos-total{display:flex;justify-content:space-between;gap:var(--sp-3);font-size:var(--fs-1);font-variant-numeric:tabular-nums}.nx-pos-review{grid-column:1/-1}.nx-pos-tile:disabled{opacity:.55;cursor:not-allowed}.nx-pos-cart>.nx-btn{width:100%}
@media(max-width:860px){.nx-pos-layout{grid-template-columns:minmax(0,1fr)}.nx-pos-cart{position:static}.nx-cal{grid-template-columns:minmax(0,1fr)}.nx-cal-top h2{font-size:var(--fs-1)}.nx-cal-day{min-height:52px;padding:6px 4px;justify-items:center}.nx-cal-day>span,.nx-cal-day>small{display:none}.nx-cal-day>em{display:grid;place-items:center;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:var(--nx-primary);color:var(--nx-primary-foreground);font-size:11px;font-weight:600}.nx-cal-wd{padding:6px 0;letter-spacing:0}.nx-pos-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}`;
