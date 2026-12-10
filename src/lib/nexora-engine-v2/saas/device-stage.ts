/** Vitrine com aparelhos (pura): notebook e celular desenhados em CSS em volta da prévia real do app, sobre uma mesa com reflexo. Ângulo, lado e luz vêm da cena do pedido (`lightScene`); só tokens da paleta, nenhum dado inventado. */
import { lightScene, lightSeed } from "./light-grammar";

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export type DeviceStageInput = {
  /** Telas reais do app (rótulo + ícone SVG já montado pelo núcleo). */
  menu: { label: string; icon: string }[];
  /** Títulos reais de indicadores ou cadastros — nunca valores. */
  kpis: string[];
  /** Rótulos reais de campos do primeiro cadastro. */
  cols: string[];
  /** Linhas de exemplo ilustrativas (só vitrine); sem elas ficam traços neutros. */
  rows?: string[][];
  /** Tipo de cada coluna ("status" para campos de opção) — só define o desenho da célula. */
  types?: string[];
  /** Valor ilustrativo por indicador, calculado das próprias linhas de exemplo; vazio mantém o traço neutro. */
  values?: string[];
  /** Foto de capa já validada (vira o cenário desfocado). */
  cover?: string | null;
};

/** Desenho do gráfico do painel: curva ilustrativa sem eixo, rótulo ou valor; a forma nasce dos rótulos do próprio app. */
function chartSketch(seed: number): string {
  const ys = Array.from({ length: 9 }, (_, i) => 62 - i * 4 - ((seed >>> (i * 3)) % 17)), pts = ys.map((y, i) => `${(i * 37.5).toFixed(1)},${y}`);
  const peak = ys.indexOf(Math.min(...ys)), id = `nxdv${seed.toString(36)}`;
  return `<svg class="nx-dv-chart" viewBox="0 0 300 80" preserveAspectRatio="none"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".42"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path d="M0,80 L${pts.join(" L")} L300,80Z" fill="url(#${id})"/><polyline points="${pts.join(" ")}"/><circle cx="${pts[peak]?.split(",")[0]}" cy="${ys[peak]}" r="3"/></svg>`;
}

/** Marcação da vitrine: só rótulos reais; números e linhas são traços neutros. */
export function deviceStage(d: DeviceStageInput): string {
  const kpis = (n: number) => d.kpis.length ? `<div class="nx-frame-kpis">${d.kpis.slice(0, n).map((t, i) => `<span>${esc(t)}${d.values?.[i] ? `<b>${esc(d.values[i])}</b>` : ""}</span>`).join("")}</div>` : "";
  const rows = (n: number) => d.cols.length ? `<div class="nx-frame-rows"><div>${d.cols.slice(0, 3).map((t) => `<span>${esc(t)}</span>`).join("")}</div>${Array.from({ length: n }, (_, r) => `<div>${d.cols.slice(0, 3).map((_c, c) => d.rows?.[r]?.[c] ? `<span${d.types?.[c] ? ` data-type="${esc(d.types[c])}"` : ""}>${esc(d.rows[r]?.[c])}</span>` : "<i></i>").join("")}</div>`).join("")}</div>` : "";
  const side = d.menu.length ? `<ul class="nx-frame-side">${d.menu.slice(0, 7).map((m) => `<li>${m.icon}${esc(m.label)}</li>`).join("")}</ul>` : "";
  const chart = d.kpis.length ? chartSketch(lightSeed(d.kpis.join("|") + d.cols.join("|"))) : "";
  const tabs = d.menu.length ? `<ul class="nx-dv-tabs">${d.menu.slice(0, 4).map((m) => `<li>${m.icon}</li>`).join("")}</ul>` : "";
  return `<div class="nx-stage" aria-hidden="true">${d.cover ? `<img class="nx-stage-bg" src="${esc(d.cover)}" alt="" loading="lazy" decoding="async">` : ""}<div class="nx-dv-laptop"><div class="nx-dv-lid"><i class="nx-dv-cam"></i><div class="nx-dv-screen"><div class="nx-frame-bar"><i></i><i></i><i></i>${d.menu[0] ? `<b>${esc(d.menu[0].label)}</b>` : ""}</div><div class="nx-frame-in${side ? "" : " nx-dv-solo"}">${side}<div class="nx-frame-main">${kpis(3)}${chart}${rows(3)}</div></div></div></div><div class="nx-dv-deck"><i class="nx-dv-keys"></i><i class="nx-dv-pad"></i></div></div><div class="nx-dv-phone"><i class="nx-dv-island"></i><div class="nx-dv-screen">${d.menu[0] ? `<b>${esc(d.menu[0].label)}</b>` : ""}${kpis(2)}${chart}${rows(2)}${tabs}</div></div>${d.rows?.length ? `<small class="nx-stage-note">Exemplo ilustrativo</small>` : ""}</div>`;
}

/** CSS da vitrine: corpo dos aparelhos nasce do texto/fundo da paleta (grafite no escuro, alumínio no claro); 3D só em tela larga. */
export function deviceStageCss(seed: number): string {
  const s = lightScene(seed), right = s.side === "right", cast = -s.tiltY * 3;
  const brand = (pct: number) => `color-mix(in oklab,var(--nx-primary) ${pct}%,transparent)`;
  const deck = 62 + ((seed >>> 21) % 9); // 62–70°: quanto do teclado aparece
  const turn = (right ? -1 : 1) * (17 + ((seed >>> 3) % 7)), lift = 6 + ((seed >>> 9) % 4); // 17–23° de giro, 6–9° de inclinação
  const near = right ? "right" : "left"; // lado do celular
  const edge = (side: string, w: number) => `content:"";position:absolute;${side}:-2px;width:${w}px;transform-origin:${side} center;transform:rotateY(${side === "left" ? 90 : -90}deg);background:linear-gradient(180deg,var(--dv-hi),var(--dv-body) 55%,color-mix(in oklab,black 35%,var(--dv-body)))`;
  return `
.nx-stage{position:relative;isolation:isolate;display:grid;justify-items:center;width:100%;margin-block:var(--sp-6);padding:var(--sp-7) var(--sp-4) var(--sp-8);border-radius:calc(var(--r) + 6px);overflow:hidden;--dv-body:color-mix(in oklab,var(--nx-text) 24%,var(--nx-bg));--dv-hi:color-mix(in oklab,var(--nx-text) 42%,var(--nx-bg));--dv-bezel:color-mix(in oklab,black 88%,var(--nx-primary));background:radial-gradient(46rem 22rem at var(--lg-x) 0,var(--glow),transparent 70%)}
.nx-stage::before{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(ellipse 60% 22% at 50% 82%,${brand(26)},transparent 70%),linear-gradient(180deg,transparent 0 66%,${brand(9)} 66%,transparent 100%),linear-gradient(180deg,color-mix(in oklab,var(--nx-bg) 22%,transparent),color-mix(in oklab,var(--nx-bg) 66%,transparent))}
.nx-stage::after{content:"";position:absolute;left:0;right:0;top:66%;height:1px;z-index:-1;background:linear-gradient(90deg,transparent,var(--lg-rim) ${right ? 70 : 30}%,transparent)}
.nx-stage-bg{position:absolute;inset:0;z-index:-2;width:100%;height:100%;object-fit:cover;filter:blur(10px) saturate(1.15);transform:scale(1.08)}
.nx-dv-laptop{position:relative;width:min(700px,88%)}
.nx-dv-lid{position:relative;padding:16px 10px 10px;border-radius:16px 16px 3px 3px;background:var(--dv-bezel);box-shadow:0 0 0 2px var(--dv-body),inset 0 1px 0 var(--lg-rim),${cast}px 30px 70px -30px ${brand(55)}}
.nx-dv-cam{position:absolute;top:6px;left:50%;width:5px;height:5px;margin-left:-2px;border-radius:50%;background:${brand(45)};box-shadow:0 0 0 1px rgb(255 255 255/.08)}
.nx-dv-screen{position:relative;overflow:hidden;border-radius:5px;background:var(--nx-bg)}
.nx-dv-screen::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(${s.sheen}deg,rgb(255 255 255/.11),transparent 34%)}
.nx-dv-screen .nx-frame-bar{justify-content:flex-start}.nx-dv-lid .nx-frame-in{min-height:0;aspect-ratio:16/8.6}.nx-frame-in.nx-dv-solo{grid-template-columns:minmax(0,1fr)}
.nx-dv-deck{position:relative;height:15px;margin-inline:-6%;border-radius:2px 2px 16px 16px;background:linear-gradient(180deg,var(--dv-hi),var(--dv-body));box-shadow:inset 0 1px 0 rgb(255 255 255/.22),0 26px 34px -20px rgb(0 0 0/.55),0 40px 60px -30px ${brand(40)}}
.nx-dv-deck::after{content:"";position:absolute;top:0;left:50%;width:15%;height:6px;translate:-50% 0;border-radius:0 0 8px 8px;background:color-mix(in oklab,black 28%,var(--dv-body))}
.nx-dv-keys,.nx-dv-pad{display:none}
.nx-dv-chart{display:block;width:100%;height:clamp(22px,9vw,84px);overflow:visible;color:var(--nx-primary);filter:drop-shadow(0 0 7px ${brand(60)})}.nx-dv-chart polyline{fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round;vector-effect:non-scaling-stroke}.nx-dv-chart circle{fill:currentColor}
.nx-dv-phone .nx-dv-chart{height:34px}
.nx-dv-screen .nx-frame-bar b{margin-inline:auto;padding-right:39px;font-size:var(--fs-m2);font-weight:600;color:var(--nx-text-muted)}
.nx-frame-kpis span:has(b)::after{display:none}.nx-frame-kpis b{font:700 var(--fs-1)/1.1 var(--f-head);color:var(--nx-text);font-variant-numeric:tabular-nums}.nx-dv-phone .nx-frame-kpis b{font-size:9px}
.nx-stage .nx-frame-rows span[data-type="status"]{justify-self:start;max-width:100%;padding:2px 8px;border-radius:999px;background:${brand(16)};color:var(--nx-primary);font-weight:600}
.nx-stage-note{margin-top:var(--sp-4);font-size:var(--fs-m2);color:var(--nx-text-muted)}
.nx-dv-phone{position:absolute;bottom:var(--sp-6);${right ? "right" : "left"}:max(3%,calc(50% - 410px));width:clamp(98px,18%,168px);aspect-ratio:9/18.5;padding:6px;border-radius:26px;background:var(--dv-bezel);box-shadow:0 0 0 2px var(--dv-hi),inset 0 1px 0 var(--lg-rim),0 26px 40px -18px rgb(0 0 0/.6),${cast}px 30px 60px -26px ${brand(55)};-webkit-box-reflect:below 3px linear-gradient(transparent 74%,rgb(0 0 0/.2))}
.nx-dv-island{position:absolute;top:11px;left:50%;z-index:1;width:32%;height:8px;translate:-50% 0;border-radius:8px;background:var(--dv-bezel)}
.nx-dv-phone .nx-dv-screen{display:grid;grid-template-rows:auto auto auto minmax(0,1fr) auto;gap:6px;height:100%;padding:24px 7px 6px;border-radius:20px;font-size:9px;color:var(--nx-text)}
.nx-dv-phone b{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:10px}
.nx-dv-phone .nx-frame-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}.nx-dv-phone .nx-frame-kpis span{padding:5px;gap:4px;border-radius:6px;font-size:7px}.nx-dv-phone .nx-frame-kpis span::after{height:5px}
.nx-dv-phone .nx-frame-rows{align-self:start;border-radius:6px}.nx-dv-phone .nx-frame-rows div{padding:5px;gap:4px;font-size:7px}.nx-dv-phone .nx-frame-rows span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.nx-dv-tabs{display:flex;justify-content:space-around;padding-top:6px;border-top:1px solid var(--nx-border);color:var(--nx-text-muted)}.nx-dv-tabs .nx-ic{width:12px;height:12px}.nx-dv-tabs li:first-child{color:var(--nx-primary);filter:drop-shadow(0 0 4px ${brand(70)})}
@media(max-width:860px){.nx-stage{padding:var(--sp-5) var(--sp-3) var(--sp-7)}.nx-dv-laptop{width:92%}.nx-dv-lid{padding:10px 6px 6px;border-radius:10px 10px 2px 2px}.nx-dv-cam{top:3px}.nx-dv-deck{height:9px}.nx-dv-phone{bottom:var(--sp-4);${right ? "right" : "left"}:2%}}
@media(min-width:861px){.nx-stage{padding-bottom:var(--sp-9)}
.nx-dv-laptop{width:min(640px,74%);transform-style:preserve-3d;transform:perspective(${s.perspective + 300}px) rotateX(${lift}deg) rotateY(${turn}deg);transform-origin:50% 60%;margin-bottom:96px}
.nx-dv-lid{transform-style:preserve-3d}.nx-dv-lid::before{${edge(turn > 0 ? "left" : "right", 9)};top:6px;bottom:0;border-radius:3px}
.nx-dv-deck{height:210px;margin-inline:0;margin-bottom:-210px;padding:16px 20px;display:grid;grid-template-rows:minmax(0,1fr) 62px;gap:12px;justify-items:center;border-radius:3px 3px 20px 20px;transform-origin:top center;transform:rotateX(${deck}deg);transform-style:preserve-3d;box-shadow:inset 0 1px 0 rgb(255 255 255/.22);background:linear-gradient(180deg,var(--dv-body),var(--dv-hi))}
.nx-dv-laptop::after{content:"";position:absolute;left:-6%;right:-6%;bottom:-${Math.round(210 * Math.cos(deck * Math.PI / 180)) + 26}px;height:46px;border-radius:50%;background:radial-gradient(ellipse,rgb(0 0 0/.5),${brand(22)} 45%,transparent 72%);filter:blur(8px)}
.nx-dv-deck::before{content:"";position:absolute;left:0;right:0;bottom:0;height:12px;transform-origin:bottom;transform:rotateX(90deg);border-radius:0 0 14px 14px;background:linear-gradient(0deg,var(--dv-hi),var(--dv-body) 45%,color-mix(in oklab,black 40%,var(--dv-body)))}
.nx-dv-deck::after{top:auto;bottom:0;border-radius:8px 8px 0 0;height:5px}
.nx-dv-keys{display:block;width:100%;border-radius:6px;background-color:var(--dv-bezel);background-image:repeating-linear-gradient(90deg,transparent 0 5.4%,var(--dv-body) 5.4% 6.25%),repeating-linear-gradient(0deg,transparent 0 17.5%,var(--dv-body) 17.5% 20%),linear-gradient(${s.sheen}deg,${brand(34)},transparent 60%)}
.nx-dv-pad{display:block;width:34%;border-radius:8px;background:color-mix(in oklab,black 10%,var(--dv-body));box-shadow:inset 0 0 0 1px rgb(255 255 255/.16)}
.nx-dv-phone{bottom:var(--sp-7);${near}:max(2%,calc(50% - 440px));width:clamp(120px,17%,176px);-webkit-box-reflect:none;transform-style:preserve-3d;transform:perspective(${s.perspective}px) rotateX(${Math.round(lift / 2)}deg) rotateY(${-Math.round(turn * 0.8)}deg)}
.nx-dv-phone::before{${edge(turn > 0 ? "right" : "left", 11)};top:24px;bottom:24px;border-radius:4px}
.nx-dv-phone::after{content:"";position:absolute;inset:auto 6% -14px;height:16px;z-index:-1;border-radius:50%;background:rgb(0 0 0/.5);filter:blur(9px);transform:translateZ(-12px)}}`;
}
