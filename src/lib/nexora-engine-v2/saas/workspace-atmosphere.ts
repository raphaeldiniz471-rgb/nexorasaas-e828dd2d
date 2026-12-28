/** Private finish: continuous parameters from the product prompt, never a fixed niche theme or a zone override. */
import { lightScene } from "./light-grammar";
import type { VisualTokens } from "./visual-compiler";

export function workspaceAtmosphere(t: VisualTokens): string {
  const seed = t.light ?? 0, s = lightScene(seed);
  const lift = 12 + (seed >>> 3) % 17, tint = 2 + (seed >>> 6) % 5;
  const spacing = t.density === "compact" ? "var(--sp-3)" : "var(--sp-4)";
  return `.nx-enterprise{--ws-lift:${lift}px;--ws-tint:${tint}%;--ws-row:${spacing};--ws-rim:color-mix(in oklab,var(--nx-primary) ${15 + seed % 16}%,var(--nx-border));--ws-sheen:${s.sheen}deg}
.nx-enterprise .nx-side{background-image:linear-gradient(var(--ws-sheen),color-mix(in oklab,var(--nx-primary) var(--ws-tint),transparent),transparent 65%)}
.nx-enterprise .nx-topbar{box-shadow:0 1px 0 var(--ws-rim),0 8px var(--ws-lift) -16px var(--glow)}
.nx-enterprise .nx-nav[aria-current="page"]{background:color-mix(in oklab,var(--nx-primary) 9%,var(--nx-surface));color:var(--nx-text);border-radius:var(--r-in)}
.nx-enterprise .nx-kpi{position:relative;overflow:hidden;border-top-color:var(--ws-rim);background-image:linear-gradient(var(--ws-sheen),color-mix(in oklab,var(--nx-primary) var(--ws-tint),transparent),transparent 70%)}
.nx-enterprise .nx-kpi b{font-family:var(--f-head);font-variant-numeric:tabular-nums}
.nx-enterprise .nx-table td{padding-block:var(--ws-row)}.nx-enterprise .nx-table tbody tr:nth-child(even){background:color-mix(in oklab,var(--nx-surface) 40%,transparent)}
.nx-enterprise .nx-table th{border-bottom-color:var(--ws-rim)}
.nx-enterprise .nx-synth-record,.nx-enterprise .nx-pos-tile,.nx-enterprise .nx-cal-grid{box-shadow:inset 0 1px 0 var(--ws-rim),0 8px var(--ws-lift) -18px var(--glow)}
.nx-enterprise .nx-cal-top{padding-bottom:var(--sp-3);border-bottom:1px solid var(--ws-rim)}
.nx-enterprise .nx-pos-cart{background-image:linear-gradient(var(--ws-sheen),color-mix(in oklab,var(--nx-primary) var(--ws-tint),transparent),transparent 60%)}
@media(prefers-reduced-motion:no-preference){.nx-enterprise .nx-pos-tile{transition:border-color .18s,box-shadow .18s}.nx-enterprise .nx-pos-tile:hover{box-shadow:inset 0 1px 0 var(--ws-rim),0 12px var(--ws-lift) -16px var(--glow)}}`;
}