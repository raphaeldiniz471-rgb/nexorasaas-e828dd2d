/**
 * Etapa 2 — Compilador visual nativo (puro, determinístico): contrato semântico validado → HTML + CSS.
 * A IA nunca escreve CSS/classe: cores vêm de palette.ts (OKLCH + WCAG), container de layout.ts,
 * escala tipográfica e espaçamento são calculados aqui. Navegação base por :target; o micro-runtime (runtime.ts) só acrescenta interação.
 */
import { lightGrammarCss, lightSeed } from "./light-grammar";
import { deviceStage, deviceStageCss } from "./device-stage";
import { COMMERCIAL_FINISH_CSS } from "./commercial-finish";
import { OPERATION_CSS, operationHost } from "./operation-views";
import { workspaceAtmosphere } from "./workspace-atmosphere";
import { brandEmblem } from "./emblem";
import { auditPaletteContrast, buildSemanticPalette, paletteToCss, PALETTE_STYLE_ID, relativeLuminance, type ThemeMode } from "../../site-state/palette";
import { LAYOUT_CSS, LAYOUT_STYLE_ID } from "../../site-state/layout";
import { detectSaasNiche, iconForLabel, svgIcon, type SaasNiche } from "./art-direction";
import { appAccent, citedAccents } from "../apps";
import { wantsLightTheme } from "../intent";
import type { Entity, Field, Requirements } from "../structure";
import { semanticSchema, validateSemantic, type SemanticContract, type SemanticPlan } from "./semantic-contract";
import { planningWarnings } from "./business-contract";
import { SAAS_RUNTIME } from "./runtime";
import { inferAnatomy, maskOf } from "./composition";
import { contextualCopy, presentationCopy, presentationModel, presentationComposition, sampleRows, type PresentationDirection } from "./presentation";
import { validateCommercialCopy, type CommercialCopy } from "./presentation-ai";
import { renderComposition, resolveComposition, SYNTHESIS_CSS, SYNTHESIS_READABILITY_CSS, SYNTHESIS_FINISH_CSS, SYNTHESIS_STUDIO_CSS } from "./screen-synthesis";
import { businessBindings } from "./business-execution";
import { effectNotes } from "./business-effects";
import { softwareManifest } from "../universal/software";
import { guardNotes } from "./business-guards";
import { completeWorkspaceScreens, hasInlineCreation } from "./workspace-policy";
import { ownerOnlyScreens } from "./audience";
import { ownerMayReadClients } from "../../app-records";

import { applySaasSynthesis, auditSaasSynthesis, SAAS_SYNTHESIS_RUNTIME } from "../universal/saas-bridge";
import type { UniversalSynthesis } from "../universal/synthesis";

export const VISUAL_VERSION = "nexora.visual.v1" as const;
type Screen = SemanticContract["screens"][number];
export type SavedPresentation = { direction: PresentationDirection; blocks: Screen["blocks"]; seed?: number };
type NicheStyle = { head: string; body: string; ratio: number; radius: number; color: string; mode: ThemeMode };
export type VisualTokens = NicheStyle & { niche: SaasNiche; primary: string; accent?: string; background?: string; density: "compact" | "comfortable"; light?: number };

/** Direção de arte por nicho: par tipográfico, razão da escala, raio, cor e tema padrão. */
const NICHE: Record<SaasNiche, NicheStyle> = {
  health: { head: "Manrope", body: "Manrope", ratio: 1.2, radius: 14, color: "#0f766e", mode: "light" },
  sales: { head: "Space Grotesk", body: "DM Sans", ratio: 1.25, radius: 10, color: "#2563eb", mode: "dark" },
  finance: { head: "Sora", body: "IBM Plex Sans", ratio: 1.2, radius: 10, color: "#10b981", mode: "dark" },
  education: { head: "Plus Jakarta Sans", body: "Plus Jakarta Sans", ratio: 1.25, radius: 18, color: "#4f46e5", mode: "light" },
  legal: { head: "Fraunces", body: "Manrope", ratio: 1.25, radius: 6, color: "#8a6d3b", mode: "light" },
  realestate: { head: "Outfit", body: "DM Sans", ratio: 1.25, radius: 16, color: "#b45309", mode: "light" },
  logistics: { head: "Space Grotesk", body: "IBM Plex Sans", ratio: 1.2, radius: 8, color: "#f59e0b", mode: "dark" },
  people: { head: "Plus Jakarta Sans", body: "DM Sans", ratio: 1.2, radius: 14, color: "#db2777", mode: "light" },
  projects: { head: "Outfit", body: "Inter Tight", ratio: 1.25, radius: 12, color: "#7c3aed", mode: "dark" },
  general: { head: "Manrope", body: "DM Sans", ratio: 1.25, radius: 12, color: "#2563eb", mode: "light" },
};
const NEUTRAL_INK = new Set(["#0a0b0e", "#f4f4f5", "#4b5563"]);

/** Tokens visuais: cor/tema citados no pedido prevalecem sobre o padrão do nicho. */
export function visualTokens(prompt: string): VisualTokens {
  const niche = detectSaasNiche(prompt), n = NICHE[niche];
  const cited = appAccent(prompt).base, fallback = appAccent("").base;
  // A hex the owner labelled as background is the page colour, never the action colour; the next cited hexes are the accents.
  const hexes = [...prompt.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((m) => ({ hex: m[0].toLowerCase(), bg: /\b(?:fundo|background)\b[^,;.)\n#]{0,40}$/i.test(prompt.slice(Math.max(0, m.index - 60), m.index)), surface: /\b(?:cart(?:[õo]es|[ãa]o)|cards?|superf[íi]cies?|bordas?)\b[^,;.)\n#]{0,50}$/i.test(prompt.slice(Math.max(0, m.index - 70), m.index)) }));
  const background = hexes.find((h) => h.bg)?.hex, roles = background ? hexes.filter((h) => !h.bg && !h.surface).map((h) => h.hex) : [];
  const primary = roles[0] ?? (background ? (citedAccents(prompt)[0] ?? n.color) : cited !== fallback && !NEUTRAL_INK.has(cited) ? cited : /\b(verde|green)\b/i.test(prompt) ? fallback : n.color);
  const p = prompt.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const mode: ThemeMode = background ? (relativeLuminance(background) < 0.3 ? "dark" : "light") : /\b(tema|fundo|visual|modo)\s+(escuro|preto|dark)\b|\bdark mode\b|\b(?:design|tema|visual|identidade|interface|layout|estilo|fundo)\b[^.\n]{0,40}\b(?:escuro|dark)\b/.test(p) ? "dark" : wantsLightTheme(prompt) ? "light" : n.mode;
  const accent = roles[1] ?? citedAccents(prompt).find((c) => c !== primary); // second colour the owner wrote
  return { ...n, niche, primary, ...(accent ? { accent } : {}), ...(background ? { background } : {}), mode, light: lightSeed(prompt), density: /compact|dens[oa]|anal[ií]tic|financeir|log[ií]stic/i.test(prompt) ? "compact" : "comfortable" };
}

/** Only when the owner cited two colours: the second marks secondary highlights; actions keep the primary. */
const SECOND_ACCENT_CSS = `.nx-eyebrow::before,.nx-composition .nx-kpi::before{background:var(--nx-accent2)}.nx-public-flow>li::before,.nx-composition .nx-kpi .nx-ico{color:var(--nx-accent2)}.nx-public-flow>li{border-top-color:color-mix(in oklab,var(--nx-accent2) 45%,var(--nx-border))}.nx-synth-col>header span{color:var(--nx-accent2)}`;
/** Universal private shell: one sticky command bar, bounded search and an icon rail for short menus. */
const ENTERPRISE_SHELL_CSS = `.nx-enterprise .nx-main{--nx-gut:clamp(var(--sp-5),3.2vw,var(--sp-8));padding:0 var(--nx-gut) var(--sp-8)}.nx-topbar{position:sticky;top:0;z-index:6;display:flex;align-items:center;gap:var(--sp-4);min-height:56px;margin:0 calc(var(--nx-gut) * -1) var(--sp-5);padding:var(--sp-2) var(--nx-gut);border-bottom:1px solid var(--nx-border);background:color-mix(in oklab,var(--nx-bg) 88%,transparent);backdrop-filter:blur(14px)}.nx-topbar-title{display:flex;align-items:baseline;gap:var(--sp-3);flex:1 1 auto;min-width:0}.nx-topbar h1{min-width:0;margin:0;font-size:var(--fs-1);line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.nx-topbar .nx-count{flex:none;margin:0;font-size:var(--fs-m2)}.nx-topbar .nx-acts{flex:none}.nx-topbar .nx-acts .nx-btn{min-height:38px}.nx-topbar .nx-acct{flex:none;width:auto;margin:0;flex-wrap:nowrap}.nx-workarea{min-width:0}.nx-topbar h1:focus{outline:none}.nx-who{display:inline-flex;align-items:center;gap:var(--sp-2);min-width:0;max-width:220px;padding:var(--sp-1) var(--sp-2);border:0;border-radius:var(--r-in);background:none;color:var(--nx-text);font:inherit;font-weight:600;cursor:pointer}.nx-who:hover{background:var(--nx-surface)}.nx-who>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.nx-who-ph{flex:none;width:28px;height:28px;border-radius:50%;object-fit:cover}.nx-me{display:grid;gap:var(--sp-4);padding:var(--sp-5)}.nx-me-ph{display:flex;align-items:center;flex-wrap:wrap;gap:var(--sp-3)}.nx-me-ph img{width:64px;height:64px;border-radius:50%;object-fit:cover;border:1px solid var(--nx-border)}.nx-ws:has(.nx-workarea [data-nx-empty]:not([hidden])) .nx-topbar .nx-acts{display:none}.nx-tools input[type=search]{max-width:360px}.nx-enterprise .nx-zone[data-content="controls"]>.nx-form{top:calc(56px + var(--sp-4))}
@media(min-width:861px){.nx-ws.nx-compact-nav{grid-template-columns:76px minmax(0,1fr)}.nx-compact-nav .nx-side{align-items:center;padding:var(--sp-4) var(--sp-2)}.nx-compact-nav .nx-side>.nx-brand>span:last-child,.nx-compact-nav .nx-nav span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.nx-compact-nav .nx-nav{justify-content:center;width:48px;padding:0}}
@media(max-width:860px){.nx-enterprise .nx-main{--nx-gut:var(--sp-4);padding-bottom:calc(var(--sp-9) + var(--sp-6))}.nx-topbar{flex-wrap:wrap;gap:var(--sp-2) var(--sp-3);margin-bottom:var(--sp-4)}.nx-topbar-title{flex-basis:100%}.nx-topbar .nx-acts{flex:1 1 auto}.nx-topbar .nx-acct{margin-left:auto}.nx-tools input[type=search]{max-width:none}}`;
const rem = (px: number) => `${+(px / 16).toFixed(4)}rem`;
/** CSS compilado: tokens de cor (paleta canônica), escala modular, espaçamento 4/8 e superfícies. */
export function compileVisualCss(t: VisualTokens): { palette: string; css: string; fonts: string } {
  const pal = buildSemanticPalette(t.primary, t.mode, { ...(t.accent ? { accent: t.accent } : {}), ...(t.background ? { background: t.background } : {}) });
  const fs = [-2, -1, 0, 1, 2, 3, 4, 5, 6].map((n) => `--fs-${n < 0 ? "m" + -n : n}:${rem(16 * t.ratio ** n)}`).join(";");
  const sp = [4, 8, 12, 16, 24, 32, 48, 64, 80].map((v, i) => `--sp-${i + 1}:${rem(v)}`).join(";");
  const dark = t.mode === "dark";
  const depth = (dark: boolean) => { const ink = dark ? "0 0 0" : "15 23 42"; return `--sh-1:0 1px 2px rgb(${ink}/${dark ? 0.4 : 0.06}),0 1px 1px rgb(${ink}/${dark ? 0.3 : 0.04});--sh-2:0 24px 48px -24px rgb(${ink}/${dark ? 0.7 : 0.22}),0 2px 8px rgb(${ink}/${dark ? 0.35 : 0.06})`; };
  const sh = depth(dark);
  // Tema escolhido pela conta: mesma autoridade de cores, no modo oposto ao que o dono definiu (só vale com a conta aberta).
  const other: ThemeMode = dark ? "light" : "dark";
  const altTheme = `\n:root[data-nx-theme="${other}"]{${(paletteToCss(buildSemanticPalette(t.primary, other, t.accent ? { accent: t.accent } : {})).split("\n")[0] ?? "").replace(/^:root\{|\}$/g, "")};${depth(!dark)};--glow:color-mix(in oklab,var(--nx-primary) ${dark ? 12 : 22}%,transparent)}`;
  const fam = (f: string) => `'${f}',ui-sans-serif,system-ui,sans-serif`;
  const fonts = [...new Set([t.head, t.body])].map((f) => "family=" + f.replace(/ /g, "+") + ":wght@400;500;600;700").join("&") + "&family=Instrument+Serif:ital@1";
  const css = `:root{${fs};${sp};${sh};--r:${t.radius}px;--r-in:${Math.max(4, t.radius - 4)}px;--f-head:${fam(t.head)};--f-body:${fam(t.body)};--nx-surface-ground:var(--nx-bg);--nx-surface-card:var(--nx-surface);--nx-edge:color-mix(in oklab,var(--nx-primary) 14%,var(--nx-border));--nx-depth:linear-gradient(155deg,color-mix(in oklab,var(--nx-surface-elevated) 96%,var(--nx-primary)),var(--nx-surface-card));--nx-row-pad:${t.density === "compact" ? "10px" : "16px"};--glow:color-mix(in oklab,var(--nx-primary) ${dark ? 22 : 12}%,transparent)}
*,*::before,*::after{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;font:400 var(--fs-0)/1.55 var(--f-body);background:var(--nx-bg);color:var(--nx-text);-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
h1,h2,h3{font-family:var(--f-head);line-height:1.1;letter-spacing:0;margin:0;font-weight:700}p,ul,dl,dd{margin:0;padding:0}ul{list-style:none}a{color:inherit;text-decoration:none}
:focus-visible{outline:2px solid var(--nx-primary);outline-offset:2px}
.nx-screen{display:none;min-height:100vh}.nx-screen:target,body:not(:has(.nx-screen:target)) .nx-screen[data-default]{display:block}
.nx-ws:target,body:not(:has(.nx-screen:target)) .nx-ws[data-default]{display:grid}
.nx-wrap{width:var(--nx-site-container);margin-inline:auto}
.nx-btn{display:inline-flex;align-items:center;justify-content:center;gap:var(--sp-2);min-height:44px;padding:0 var(--sp-5);border-radius:var(--r-in);border:1px solid var(--nx-border);background:var(--nx-surface-elevated);color:var(--nx-text);font:600 var(--fs-m1)/1 var(--f-body);cursor:pointer;white-space:nowrap;transition:background-color .18s,border-color .18s,box-shadow .18s}
.nx-btn:hover{border-color:color-mix(in oklab,var(--nx-primary) 50%,var(--nx-border))}
.nx-btn-primary{background:var(--nx-primary);color:var(--nx-primary-foreground);border-color:var(--nx-primary);box-shadow:inset 0 1px 0 rgb(255 255 255/.16),var(--sh-1)}.nx-btn-primary:hover{background:var(--nx-interactive-hover)}
.nx-eyebrow{display:inline-flex;align-items:center;gap:var(--sp-2);font:600 var(--fs-m2)/1.2 var(--f-body);letter-spacing:0;text-transform:uppercase;color:var(--nx-text-muted)}.nx-eyebrow::before{content:"";width:18px;height:2px;border-radius:2px;background:var(--nx-primary)}
.nx-brand{display:inline-flex;align-items:center;gap:var(--sp-3);font:700 var(--fs-1)/1 var(--f-head);letter-spacing:0;min-width:0}
.nx-mark{display:grid;place-items:center;flex:none;width:34px;height:34px;border-radius:var(--r-in);background:linear-gradient(140deg,var(--nx-primary),var(--nx-accent2));color:var(--nx-primary-foreground);font-size:var(--fs-0)}
.nx-pub{background:var(--nx-bg)}
.nx-top{display:flex;align-items:center;justify-content:space-between;gap:var(--sp-5);padding-block:var(--sp-5)}
.nx-top nav{display:flex;gap:var(--sp-6);font-size:var(--fs-m1);color:var(--nx-text-muted)}.nx-top nav a:hover{color:var(--nx-text)}
.nx-hero{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--sp-7);align-items:center;padding-block:var(--sp-7)}.nx-hero>div{max-width:76ch}.nx-hero>.nx-frame{width:100%;max-width:100%;margin-top:var(--sp-5)}
.nx-hero h1{font-size:var(--fs-5);margin-top:var(--sp-4);text-wrap:balance}
.nx-cover{position:relative;isolation:isolate;grid-template-columns:minmax(0,1fr);min-height:440px;padding:var(--sp-7);overflow:hidden;margin-bottom:var(--sp-7);background:var(--nx-surface)}.nx-cover>img{position:absolute;inset:0;z-index:-2;width:100%;height:100%;object-fit:cover}.nx-cover::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,color-mix(in oklab,var(--nx-bg) 94%,transparent),color-mix(in oklab,var(--nx-bg) 75%,transparent) 50%,transparent)}.nx-cover>div{max-width:60ch}.nx-auth-cover{position:relative;isolation:isolate}.nx-auth-cover>img{position:absolute;inset:0;z-index:-2;width:100%;height:100%;object-fit:cover}.nx-auth-cover::before{content:"";position:absolute;inset:0;z-index:-1;background:color-mix(in oklab,var(--nx-bg) 68%,transparent)}
.nx-lead{font-size:var(--fs-1);color:var(--nx-text-muted);max-width:56ch;margin-top:var(--sp-5)}
.nx-cta{display:flex;flex-wrap:wrap;gap:var(--sp-3);margin-top:var(--sp-7)}
.nx-frame{border:1px solid var(--nx-border);border-radius:calc(var(--r) + 6px);background:var(--nx-surface-elevated);box-shadow:var(--sh-2);overflow:hidden}
.nx-frame-bar{display:flex;gap:6px;padding:var(--sp-3) var(--sp-4);border-bottom:1px solid var(--nx-border)}.nx-frame-bar i{width:9px;height:9px;border-radius:50%;background:var(--nx-border)}
.nx-frame-in{display:grid;grid-template-columns:150px minmax(0,1fr);min-height:300px}
.nx-frame-side{display:grid;align-content:start;gap:2px;padding:var(--sp-3);background:var(--nx-surface);border-right:1px solid var(--nx-border);font-size:var(--fs-m2);color:var(--nx-text-muted)}
.nx-frame-side li{display:flex;align-items:center;gap:var(--sp-2);padding:6px var(--sp-2);border-radius:6px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.nx-frame-side li:first-child{background:var(--nx-surface-elevated);color:var(--nx-text);box-shadow:inset 2px 0 0 var(--nx-primary)}
.nx-frame-side .nx-ic{width:14px;height:14px;flex:none}
.nx-frame-main{display:grid;align-content:start;gap:var(--sp-3);padding:var(--sp-4)}
.nx-frame-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:var(--sp-2)}
.nx-frame-kpis span{display:grid;gap:8px;padding:var(--sp-3);border:1px solid var(--nx-border);border-radius:8px;font-size:var(--fs-m2);color:var(--nx-text-muted);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.nx-frame-kpis span::after,.nx-sk{content:"";display:block;height:8px;border-radius:4px;background:linear-gradient(90deg,color-mix(in oklab,var(--nx-primary) 55%,transparent),color-mix(in oklab,var(--nx-primary) 12%,transparent))}
.nx-frame-rows{display:grid;border:1px solid var(--nx-border);border-radius:8px;overflow:hidden}
.nx-frame-rows div{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--sp-3);align-items:center;padding:10px var(--sp-3);border-top:1px solid var(--nx-border);font-size:var(--fs-m2);color:var(--nx-text-muted)}.nx-frame-rows div:first-child{border-top:0;background:var(--nx-surface)}
.nx-frame-rows div:not(:first-child) i{height:6px;border-radius:3px;background:var(--nx-border)}.nx-frame-rows div:not(:first-child) span{color:var(--nx-text);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.nx-feats{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:var(--sp-4);padding-bottom:var(--sp-9)}
.nx-feat{display:grid;gap:var(--sp-3);padding:var(--sp-5);border:1px solid var(--nx-border);border-radius:var(--r);background:color-mix(in oklab,var(--nx-surface-elevated) 70%,transparent)}
.nx-product-section{padding-block:var(--sp-7);border-top:1px solid var(--nx-border)}.nx-product-section h2{font-size:var(--fs-3);margin-bottom:var(--sp-6)}.nx-product-section .nx-feats{padding-bottom:0}.nx-feat h3{font-size:var(--fs-2);overflow-wrap:anywhere}.nx-feat p{font-size:var(--fs-m1);color:var(--nx-text-muted);overflow-wrap:anywhere}.nx-product-fields{display:flex;flex-wrap:wrap;gap:var(--sp-2);margin-top:var(--sp-3)}.nx-product-fields li{font-size:var(--fs-m2);border-bottom:1px solid var(--nx-border);padding-bottom:var(--sp-1);color:var(--nx-text-muted)}.nx-product-intro{max-width:64ch}.nx-product-intro h2{font-size:var(--fs-3)}
.nx-ico{display:grid;place-items:center;flex:none;width:38px;height:38px;border-radius:var(--r-in);background:var(--glow);color:var(--nx-text)}
.nx-foot{padding-block:var(--sp-6);border-top:1px solid var(--nx-border);color:var(--nx-text-muted);font-size:var(--fs-m1)}
.nx-ws{grid-template-columns:264px minmax(0,1fr)}
.nx-side{position:sticky;top:0;height:100vh;display:flex;flex-direction:column;gap:var(--sp-6);padding:var(--sp-5) var(--sp-4);background:var(--nx-surface);border-right:1px solid var(--nx-border)}
.nx-side nav{display:grid;gap:2px}
.nx-nav{display:flex;align-items:center;gap:var(--sp-3);min-height:42px;padding:0 var(--sp-3);border-radius:var(--r-in);color:var(--nx-text-muted);font-size:var(--fs-m1);font-weight:500}
.nx-nav span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.nx-nav .nx-ic{flex:none}
.nx-nav:hover{background:var(--nx-surface-elevated);color:var(--nx-text)}.nx-nav[aria-current="page"]{background:var(--nx-surface-elevated);color:var(--nx-text);box-shadow:var(--sh-1),inset 2px 0 0 var(--nx-primary)}
.nx-main{min-width:0;padding:var(--sp-7) clamp(var(--sp-5),3.2vw,var(--sp-8)) var(--sp-9)}
.nx-bar{display:flex;align-items:flex-end;justify-content:space-between;gap:var(--sp-5);padding-bottom:var(--sp-6);margin-bottom:var(--sp-6);border-bottom:1px solid var(--nx-border)}
.nx-bar h1{font-size:var(--fs-4);margin-top:var(--sp-3)}.nx-sub{color:var(--nx-text-muted);margin-top:var(--sp-2);max-width:68ch}
.nx-acts{display:flex;flex-wrap:wrap;gap:var(--sp-3)}
.nx-panel{background:var(--nx-depth);border:1px solid var(--nx-edge);border-radius:var(--r);box-shadow:var(--sh-1);overflow:hidden}
.nx-grid{display:grid;gap:var(--sp-5)}
.nx-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:var(--sp-4)}
.nx-kpi{display:grid;gap:var(--sp-4);padding:var(--sp-5)}.nx-kpi header{display:flex;align-items:center;justify-content:space-between;gap:var(--sp-3);color:var(--nx-text-muted);font-size:var(--fs-m1);font-weight:500}
.nx-kpi b{font:700 var(--fs-5)/1 var(--f-head);font-variant-numeric:tabular-nums;letter-spacing:0}.nx-kpi small{color:var(--nx-text-muted);font-size:var(--fs-m2)}
.nx-ph{display:flex;align-items:center;justify-content:space-between;gap:var(--sp-3);padding:var(--sp-4) var(--sp-5);border-bottom:1px solid var(--nx-border)}.nx-ph h2{font-size:var(--fs-1)}
.nx-links a{display:flex;align-items:center;gap:var(--sp-3);padding:var(--sp-4) var(--sp-5);border-top:1px solid var(--nx-border)}.nx-links a:first-child{border-top:0}.nx-links a:hover{background:var(--nx-surface)}.nx-links small{margin-left:auto;color:var(--nx-text-muted)}
.nx-tools{display:flex;gap:var(--sp-3);padding:var(--sp-4);border-bottom:1px solid var(--nx-border)}
input,select,textarea{width:100%;min-height:44px;padding:var(--sp-3) var(--sp-4);border-radius:var(--r-in);border:1px solid var(--nx-border);background:var(--nx-bg);color:var(--nx-text);font:inherit;font-size:var(--fs-m1)}
textarea{min-height:120px;resize:vertical}input::placeholder,textarea::placeholder{color:var(--nx-text-muted)}
input:focus,select:focus,textarea:focus{outline:none;border-color:var(--nx-primary);box-shadow:0 0 0 3px var(--glow)}
/* Papéis: telas do dono somem do menu de quem não é dono (o servidor é quem decide o papel). */
:root:not([data-nx-role="owner"]) [data-nx-aud="owner"]{display:none!important}
.nx-scroll{position:relative;overflow-x:auto}.nx-table{width:100%;border-collapse:collapse}
.nx-table th{text-align:left;font:600 var(--fs-m2)/1.2 var(--f-body);letter-spacing:0;text-transform:uppercase;color:var(--nx-text-muted);padding:var(--sp-3) var(--sp-5);border-bottom:1px solid var(--nx-border);white-space:nowrap;background:var(--nx-surface)}.nx-table .nx-num{text-align:right}
.nx-empty{display:grid;justify-items:center;gap:var(--sp-3);padding:var(--sp-9) var(--sp-5);text-align:center;color:var(--nx-text-muted);font-size:var(--fs-m1)}.nx-empty .nx-ico{width:56px;height:56px;border-radius:50%}
.nx-empty strong{color:var(--nx-text);font:600 var(--fs-1)/1.3 var(--f-head)}
.nx-kb{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(240px,1fr);gap:var(--sp-4);overflow-x:auto;padding:var(--sp-4)}
.nx-col{display:grid;align-content:start;gap:var(--sp-3);padding:var(--sp-3);border-radius:var(--r-in);background:var(--nx-surface)}.nx-col header{display:flex;justify-content:space-between;font-size:var(--fs-m1);font-weight:600}.nx-col small{color:var(--nx-text-muted)}
.nx-slot{min-height:96px;border:1px dashed var(--nx-border);border-radius:var(--r-in)}
.nx-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--sp-5);padding:var(--sp-6)}
.nx-ws .nx-workarea>form.nx-form{max-width:960px;margin-inline:auto;border:1px solid var(--nx-border);border-radius:var(--r);background:var(--nx-surface);box-shadow:var(--sh-1)}.nx-form .nx-f :is(input,select,textarea){min-height:44px}.nx-form .nx-end .nx-btn{min-height:44px}@media(max-width:700px){.nx-ws .nx-workarea>form.nx-form{padding:var(--sp-4)}.nx-form .nx-end .nx-btn{flex:1}}
.nx-f{display:grid;gap:var(--sp-2);align-content:start}.nx-f label{font-weight:600;font-size:var(--fs-m1)}.nx-f.nx-wide{grid-column:1/-1}.nx-f em{font-style:normal;color:var(--nx-text-muted)}
.nx-end{grid-column:1/-1;display:flex;justify-content:flex-end;gap:var(--sp-3);padding-top:var(--sp-5);border-top:1px solid var(--nx-border)}
.nx-dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))}.nx-dl div{display:grid;gap:var(--sp-1);padding:var(--sp-5);border-bottom:1px solid var(--nx-border)}.nx-dl dt{color:var(--nx-text-muted);font-size:var(--fs-m2);text-transform:uppercase;letter-spacing:0}
.nx-prose{display:grid;gap:var(--sp-4);padding:var(--sp-6);max-width:72ch}.nx-prose h2{font-size:var(--fs-2)}.nx-prose p,.nx-prose li{color:var(--nx-text-muted)}
.nx-auth{display:grid;place-items:center;min-height:100vh;padding:var(--sp-6);background:radial-gradient(40rem 24rem at 50% 0,var(--glow),transparent 70%),var(--nx-bg)}
.nx-auth .nx-panel{width:min(420px,100%);display:grid;gap:var(--sp-5);padding:var(--sp-7)}.nx-auth h1{font-size:var(--fs-3)}.nx-auth-scene{display:none}.nx-auth-split{grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:var(--sp-8);padding:var(--sp-8);background:var(--nx-surface-ground)}.nx-auth-split .nx-auth-scene{display:grid;align-content:end;position:relative;isolation:isolate;min-height:70vh;width:100%;overflow:hidden;padding:var(--sp-7);color:var(--nx-text);border-radius:var(--r)}.nx-auth-scene img{position:absolute;inset:0;z-index:-2;width:100%;height:100%;object-fit:cover}.nx-auth-scene::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(0deg,var(--nx-bg),color-mix(in oklab,var(--nx-bg) 55%,transparent) 70%,transparent)}.nx-auth-scene h2{font-size:var(--fs-5);overflow-wrap:anywhere}.nx-auth-scene ul{display:flex;flex-wrap:wrap;gap:var(--sp-4);margin-top:var(--sp-5);color:var(--nx-text-muted);font-size:var(--fs-m1)}@media(max-width:860px){.nx-auth-split{grid-template-columns:minmax(0,1fr);padding:var(--sp-5)}.nx-auth-split .nx-auth-scene{display:none}}
.nx-err{color:var(--nx-danger,#dc2626);font-size:var(--fs-m2);font-weight:500}[aria-invalid="true"]{border-color:var(--nx-danger,#dc2626)}[aria-invalid="true"]:focus{box-shadow:0 0 0 3px color-mix(in oklab,var(--nx-danger,#dc2626) 22%,transparent)}
.nx-table td{padding:var(--sp-3) var(--sp-5);border-top:1px solid var(--nx-border);font-size:var(--fs-m1);white-space:nowrap;max-width:28ch;overflow:hidden;text-overflow:ellipsis}.nx-table td.nx-num{font-variant-numeric:tabular-nums}.nx-table tbody tr:hover{background:var(--nx-surface)}
.nx-cell-main{display:inline-flex;align-items:center;gap:var(--sp-3);min-width:0;max-width:100%;vertical-align:middle}.nx-cell-main b{font-weight:600;overflow:hidden;text-overflow:ellipsis}.nx-cell-av{flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:50%;font:700 var(--fs-m2)/1 var(--f-body);letter-spacing:.02em;color:var(--nx-primary);background:color-mix(in oklab,var(--nx-primary) 16%,var(--nx-surface));border:1px solid color-mix(in oklab,var(--nx-primary) 30%,var(--nx-border))}
.nx-st{--nx-st-c:color-mix(in oklab,var(--nx-primary) var(--nx-st,0%),var(--nx-text-muted));display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:99px;font:600 var(--fs-m2)/1.4 var(--f-body);color:color-mix(in oklab,var(--nx-st-c) 78%,var(--nx-text));background:color-mix(in oklab,var(--nx-st-c) 14%,transparent);border:1px solid color-mix(in oklab,var(--nx-st-c) 34%,transparent)}.nx-st[data-st="1"]{--nx-st:25%}.nx-st[data-st="2"]{--nx-st:50%}.nx-st[data-st="3"]{--nx-st:75%}.nx-st[data-st="4"]{--nx-st:100%}.nx-st::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--nx-st-c)}
@media(max-width:700px){.nx-table thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.nx-table,.nx-table tbody{display:block}.nx-table tbody{display:grid;gap:var(--sp-3)}.nx-table tbody tr{display:grid;gap:var(--sp-2);padding:var(--sp-4);border:1px solid var(--nx-border);border-radius:var(--r);background:var(--nx-surface)}.nx-table td{display:flex;align-items:center;justify-content:space-between;gap:var(--sp-4);padding:0;border:0;max-width:none;white-space:normal;text-align:right}.nx-table td::before{content:attr(data-label);flex:none;font:600 var(--fs-m2)/1.2 var(--f-body);text-transform:uppercase;color:var(--nx-text-muted);text-align:left}.nx-table td:first-child{justify-content:flex-start;text-align:left;padding-bottom:var(--sp-3);border-bottom:1px solid var(--nx-border);font-size:var(--fs-0)}.nx-table td:first-child::before,.nx-table td.nx-row-acts::before{content:none}.nx-table td.nx-row-acts{justify-content:flex-start;padding-top:var(--sp-2)}.nx-table td.nx-row-acts .nx-btn{flex:1 1 0;min-height:44px}.nx-table tbody tr:hover{background:var(--nx-surface)}.nx-scroll{overflow:visible}}
.nx-racts{display:inline-flex;gap:var(--sp-2)}.nx-btn-sm{min-height:34px;padding:0 var(--sp-3);font-size:var(--fs-m2)}.nx-btn-ghost{background:transparent}
.nx-card{display:grid;gap:var(--sp-3);padding:var(--sp-4);border:1px solid var(--nx-border);border-radius:var(--r-in);background:var(--nx-surface-elevated);box-shadow:var(--sh-1)}.nx-card strong{font-size:var(--fs-m1);overflow-wrap:anywhere}.nx-slot:has(.nx-card){border:0;min-height:0;display:grid;gap:var(--sp-3)}
.nx-none{padding:var(--sp-7) var(--sp-5);text-align:center;color:var(--nx-text-muted)}.nx-count{color:var(--nx-text-muted);font-size:var(--fs-m1);margin-top:var(--sp-2)}.nx-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.nx-dlg{width:min(640px,calc(100vw - 2*var(--sp-4)));max-height:calc(100vh - 2*var(--sp-6));padding:0;border:1px solid var(--nx-border);border-radius:calc(var(--r) + 4px);background:var(--nx-surface-elevated);color:var(--nx-text);box-shadow:var(--sh-2)}.nx-dlg::backdrop{background:rgb(8 10 14/.55);backdrop-filter:blur(4px)}
.nx-dlg-h{display:flex;align-items:center;justify-content:space-between;gap:var(--sp-3);padding:var(--sp-4) var(--sp-5);border-bottom:1px solid var(--nx-border)}.nx-dlg-h h2{font-size:var(--fs-2)}.nx-dlg .nx-form{border:0;box-shadow:none;border-radius:0}
.nx-toast{position:fixed;inset-inline:var(--sp-4);margin-inline:auto;width:fit-content;max-width:calc(100vw - 2*var(--sp-4));bottom:calc(var(--sp-6) + 64px);z-index:30;text-align:center;padding:var(--sp-3) var(--sp-5);border-radius:999px;background:var(--nx-text);color:var(--nx-bg);font-weight:600;font-size:var(--fs-m1);box-shadow:var(--sh-2)}
@media (min-width:861px){.nx-toast{bottom:var(--sp-6)}}
.nx-acct{display:flex;align-items:center;justify-content:flex-end;gap:var(--sp-3);min-width:0;margin-bottom:var(--sp-4);font-size:var(--fs-m2);color:var(--nx-text-muted)}.nx-acct>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--nx-text);font-weight:600}
.nx-sync{display:inline-flex;align-items:center;gap:var(--sp-2);min-width:0}.nx-sync:empty{display:none}.nx-sync::before{content:"";flex:none;width:7px;height:7px;border-radius:50%;background:var(--nx-success,#16a34a)}.nx-sync[data-state="wait"]::before{background:var(--nx-warning,#d97706)}.nx-sync[data-state="local"]::before{background:var(--nx-text-muted)}
.nx-auth-tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--sp-2)}.nx-auth-tabs [aria-pressed="true"]{background:var(--nx-primary);color:var(--nx-primary-foreground);border-color:var(--nx-primary)}
.nx-amsg{font-size:var(--fs-m1);color:var(--nx-text-muted)}.nx-amsg[data-bad]{color:var(--nx-danger,#dc2626);font-weight:500}
@media (max-width:860px){.nx-hero{grid-template-columns:minmax(0,1fr);padding-block:var(--sp-6) var(--sp-8)}.nx-top{flex-wrap:wrap}.nx-top nav{order:3;width:100%;overflow-x:auto;gap:var(--sp-5);padding-bottom:var(--sp-1)}
.nx-frame-in{grid-template-columns:110px minmax(0,1fr);min-height:240px}
.nx-ws{grid-template-columns:minmax(0,1fr)}
.nx-side{position:fixed;inset:auto 0 0 0;z-index:10;height:auto;padding:var(--sp-1) var(--sp-2) calc(var(--sp-1) + env(safe-area-inset-bottom));border-right:0;border-top:1px solid var(--nx-border);background:color-mix(in oklab,var(--nx-surface) 90%,transparent);backdrop-filter:blur(14px)}
.nx-side>.nx-brand{display:none}.nx-side nav{display:flex;overflow-x:auto;gap:2px}
.nx-nav{flex:1 0 72px;flex-direction:column;justify-content:center;gap:4px;min-height:56px;padding:var(--sp-1);font-size:var(--fs-m2);text-align:center}.nx-nav span{max-width:100%;white-space:normal;overflow-wrap:anywhere;text-wrap:balance;line-height:1.2}
.nx-nav[aria-current="page"]{box-shadow:inset 0 2px 0 var(--nx-primary)}
.nx-main{padding:var(--sp-5) var(--sp-4) calc(var(--sp-9) + var(--sp-6))}.nx-bar{flex-direction:column;align-items:stretch}.nx-bar h1{font-size:var(--fs-3)}
.nx-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--sp-3)}.nx-kpi{padding:var(--sp-4);gap:var(--sp-3)}.nx-kpi b{font-size:var(--fs-3)}.nx-kpi .nx-ico{width:32px;height:32px}.nx-form{grid-template-columns:minmax(0,1fr);padding:var(--sp-5)}.nx-dlg{width:100vw;max-width:100vw;max-height:92vh;margin:auto 0 0;border-radius:calc(var(--r) + 4px) calc(var(--r) + 4px) 0 0}.nx-auth .nx-panel{padding:var(--sp-6)}}
.nx-main h1,.nx-brand,.nx-kpi header>span{overflow-wrap:anywhere}.nx-workspace{min-width:0}.nx-workspace>.nx-tools{padding-inline:0;flex-wrap:wrap}.nx-tools input{flex:1 1 190px}.nx-tools select{flex:0 1 190px}.nx-tools .nx-btn{margin-left:auto}
.nx-command{display:flex;align-items:center;gap:var(--sp-3);min-height:44px;margin-bottom:var(--sp-6);border-bottom:1px solid var(--nx-border);padding-bottom:var(--sp-4);font-size:var(--fs-m2);color:var(--nx-text-muted)}.nx-command a{display:inline-flex;align-items:center;gap:var(--sp-2)}.nx-command .nx-ic{width:16px;height:16px}.nx-acct{margin-left:auto;margin-bottom:0;flex-wrap:wrap}
.nx-master{display:grid;grid-template-columns:minmax(220px,.85fr) minmax(0,1.5fr);gap:var(--sp-6);padding-top:var(--sp-5)}.nx-record-list{display:grid;align-content:start;gap:var(--sp-2)}.nx-record{display:grid;grid-template-columns:38px minmax(0,1fr);gap:var(--sp-3);text-align:left;min-height:72px;padding:var(--nx-row-pad);border:1px solid var(--nx-border);border-radius:var(--r-in);background:var(--nx-surface-card);color:var(--nx-text);font:inherit;cursor:pointer}.nx-record[aria-pressed="true"]{border-color:var(--nx-primary);background:var(--glow);box-shadow:inset 3px 0 var(--nx-primary)}.nx-record strong,.nx-record small{display:block;overflow-wrap:anywhere}.nx-record small{color:var(--nx-text-muted);font-size:var(--fs-m2)}.nx-initials{display:grid;place-items:center;width:38px;height:38px;background:var(--glow);border-radius:50%;font-size:var(--fs-m1);font-weight:700}.nx-detail{min-width:0;border-left:1px solid var(--nx-border);padding-left:var(--sp-5)}.nx-detail h2{font-size:var(--fs-3);overflow-wrap:anywhere}.nx-detail .nx-racts{margin-top:var(--sp-5)}.nx-detail dd{overflow-wrap:anywhere;white-space:pre-wrap}.nx-detail-back{display:none}.nx-badge{display:inline-flex;align-items:center;border:1px solid var(--nx-edge);background:var(--glow);border-radius:4px;padding:3px 8px;font-size:var(--fs-m2);color:var(--nx-text)}
.nx-timeline{display:grid;gap:0;padding-block:var(--sp-5)}.nx-event{position:relative;display:grid;grid-template-columns:140px minmax(0,1fr);gap:var(--sp-6);padding-bottom:var(--sp-6)}.nx-event::before{content:"";position:absolute;left:156px;top:12px;bottom:-12px;width:1px;background:var(--nx-border)}.nx-event::after{content:"";position:absolute;left:152px;top:10px;width:9px;height:9px;background:var(--nx-primary);border:2px solid var(--nx-surface-ground);border-radius:50%}.nx-event:last-child::before{display:none}.nx-event time{font-size:var(--fs-m1);color:var(--nx-text-muted);font-variant-numeric:tabular-nums}.nx-event-body{padding-left:var(--sp-3);min-width:0}.nx-event h2{font-size:var(--fs-2);margin-bottom:var(--sp-3);overflow-wrap:anywhere}.nx-event p{white-space:pre-wrap;overflow-wrap:anywhere;margin-top:var(--sp-3);color:var(--nx-text-muted)}.nx-meta{display:flex;flex-wrap:wrap;gap:var(--sp-2) var(--sp-4);font-size:var(--fs-m2);color:var(--nx-text-muted)}.nx-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:var(--sp-4);padding-top:var(--sp-5)}
.nx-empty{position:relative;isolation:isolate;min-height:320px;border-bottom:1px solid var(--nx-border)}.nx-ghost{position:absolute;inset:var(--sp-5);z-index:-1;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--sp-4);opacity:.2;pointer-events:none;mask-image:linear-gradient(transparent,transparent 45%,black)}.nx-ghost i{display:block;border:1px solid var(--nx-border);border-radius:var(--r-in);background:repeating-linear-gradient(0deg,var(--nx-border) 0 1px,transparent 1px 42px)}.nx-empty[data-anatomy="timeline"] .nx-ghost{grid-template-columns:1fr}.nx-empty[data-anatomy="master_detail"] .nx-ghost{grid-template-columns:1fr 2fr}.nx-setup{display:flex;gap:var(--sp-4);flex-wrap:wrap;justify-content:center;margin-block:var(--sp-4);padding:0;list-style:none;text-align:left}.nx-setup li{display:grid;gap:4px;max-width:22ch;font-size:var(--fs-m2)}.nx-setup b{font-variant-numeric:tabular-nums;color:var(--nx-primary)}
.nx-analysis{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:var(--sp-6)}.nx-analysis section{min-width:0;border-top:1px solid var(--nx-border);padding-top:var(--sp-5)}.nx-analysis h2{font-size:var(--fs-2);margin-bottom:var(--sp-4)}.nx-spark{width:100%;height:42px;color:var(--nx-primary)}.nx-spark polyline{fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round}.nx-feed{display:grid;gap:var(--sp-3)}.nx-feed li{display:flex;gap:var(--sp-3);justify-content:space-between;padding-block:var(--sp-3);border-bottom:1px solid var(--nx-border);font-size:var(--fs-m1)}.nx-feed li span{min-width:0;overflow-wrap:anywhere}.nx-feed time{color:var(--nx-text-muted);font-size:var(--fs-m2);flex:none}.nx-dist{display:grid;gap:var(--sp-3)}.nx-dist label{display:flex;justify-content:space-between;gap:var(--sp-3);font-size:var(--fs-m1)}.nx-dist progress{width:100%;height:8px;accent-color:var(--nx-primary)}.nx-auth form{box-shadow:var(--sh-2);background:color-mix(in oklab,var(--nx-surface-elevated) 95%,transparent);backdrop-filter:blur(20px);border-color:var(--nx-edge)}.nx-auth .nx-mark{width:44px;height:44px}.nx-auth .nx-brand{font-size:var(--fs-2);margin-bottom:var(--sp-3)}
@media(max-width:860px){.nx-master{grid-template-columns:minmax(0,1fr)}.nx-detail{border:0;padding:0}.nx-master:not([data-selected]) .nx-detail{display:none}.nx-master[data-selected] .nx-record-list{display:none}.nx-detail-back{display:inline-flex;margin-bottom:var(--sp-5)}.nx-analysis{grid-template-columns:minmax(0,1fr)}.nx-event{grid-template-columns:minmax(0,1fr);gap:var(--sp-3);padding-left:var(--sp-5)}.nx-event::before{left:4px}.nx-event::after{left:0}.nx-event-body{padding-left:0}.nx-tools select{flex-basis:100%}.nx-command{flex-wrap:wrap}.nx-acct{width:100%;justify-content:flex-start}.nx-bar h1{font-size:var(--fs-3)}.nx-kpi b{font-size:var(--fs-2)}.nx-setup{display:grid;justify-content:start}.nx-empty{padding:var(--sp-6) var(--sp-4)}.nx-dl{grid-template-columns:minmax(0,1fr)}.nx-racts{flex-wrap:wrap}}
.nx-pub.nx-commercial{--nx-public-band:linear-gradient(135deg,var(--nx-surface-elevated),var(--nx-surface));overflow-wrap:anywhere}
.nx-commercial .nx-top{border-bottom:1px solid var(--nx-border);min-height:80px}.nx-commercial .nx-brand{max-width:48%;line-height:1.2}.nx-commercial .nx-top nav{flex-wrap:wrap}
.nx-commercial .nx-hero{padding-block:var(--sp-9) var(--sp-7);gap:var(--sp-5)}.nx-commercial .nx-hero>div{max-width:80ch;min-width:0}.nx-commercial .nx-hero h2{font-size:var(--fs-3);line-height:1.25;margin-top:var(--sp-4);max-width:34ch}.nx-commercial .nx-hero h1{font-size:var(--fs-6);max-width:22ch}.nx-commercial .nx-lead{max-width:65ch;line-height:1.65}.nx-commercial .nx-cta{margin-top:var(--sp-6)}
.nx-commercial .nx-cover{min-height:min(460px,60svh);margin-bottom:0;width:100vw;margin-inline:calc((100% - 100vw)/2);padding-inline:max(var(--sp-5),calc((100vw - var(--nx-site-container))/2));padding-block:var(--sp-7)}.nx-commercial .nx-cover h1{max-width:16ch}
.nx-commercial .nx-btn{white-space:normal;line-height:1.4;padding-block:var(--sp-3);text-align:center}
.nx-public-topics{display:flex;flex-wrap:wrap;gap:var(--sp-3);margin-top:var(--sp-6);font-size:var(--fs-m1);color:var(--nx-text-muted)}.nx-public-topics li{display:flex;align-items:center;gap:var(--sp-2)}.nx-public-topics .nx-ic{width:16px;height:16px;color:var(--nx-primary)}
.nx-public-preview{padding-block:var(--sp-6) var(--sp-7)}.nx-public-preview>header h2{font-size:var(--fs-2);color:var(--nx-text);max-width:40ch}.nx-preview-fields div{min-width:0;padding:var(--sp-3);border-bottom:1px solid var(--nx-border)}.nx-preview-fields dt{font-size:var(--fs-m2);color:var(--nx-text-muted)}.nx-preview-fields dd{margin-top:var(--sp-2);font-size:var(--fs-m1);overflow-wrap:anywhere}.nx-preview-monitor{position:relative;display:grid;place-content:center;justify-items:center;gap:var(--sp-3);aspect-ratio:16/9;max-height:320px;width:100%;background:var(--nx-bg);border:1px solid var(--nx-edge);color:var(--nx-text-muted)}.nx-preview-monitor>.nx-ic{width:40px;height:40px;color:var(--nx-primary)}.nx-preview-monitor[data-format="9:16"]{aspect-ratio:9/16;width:min(180px,100%);justify-self:center}.nx-preview-monitor[data-format="1:1"]{aspect-ratio:1;width:min(320px,100%);justify-self:center}.nx-preview-table .nx-preview-fields{grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr))}.nx-preview-kanban .nx-preview-stages{margin-top:0;gap:var(--sp-3)}.nx-preview-kanban .nx-preview-stages li{flex:1 1 140px;border-top:2px solid var(--nx-primary);min-height:72px}.nx-public-preview>header{display:flex;justify-content:space-between;gap:var(--sp-4);margin-bottom:var(--sp-4);font-size:var(--fs-m2);color:var(--nx-text-muted)}
.nx-commercial .nx-frame{border-radius:var(--r);border-color:var(--nx-edge);box-shadow:var(--sh-2)}.nx-commercial .nx-frame-bar{justify-content:space-between;align-items:center;background:var(--nx-public-band);font-size:var(--fs-m2);color:var(--nx-text-muted)}.nx-commercial .nx-frame-in{grid-template-columns:180px minmax(0,1fr)}.nx-commercial .nx-frame-main{padding:var(--sp-5);gap:var(--sp-5)}
.nx-preview-head{display:flex;align-items:center;justify-content:space-between;gap:var(--sp-3);padding-bottom:var(--sp-4);border-bottom:1px solid var(--nx-border)}.nx-preview-head h3{font-size:var(--fs-2)}.nx-preview-head small{color:var(--nx-text-muted);font-size:var(--fs-m2)}
.nx-preview-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr));gap:var(--sp-3)}.nx-preview-metrics li{display:grid;gap:var(--sp-3);border:1px solid var(--nx-edge);border-radius:var(--r-in);background:var(--nx-public-band);padding:var(--sp-4)}.nx-preview-metrics span{font-size:var(--fs-m2);color:var(--nx-text-muted)}.nx-preview-metrics b{font-size:var(--fs-3);color:var(--nx-primary)}
.nx-preview-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr));gap:var(--sp-3)}.nx-preview-fields li{display:grid;gap:var(--sp-2);padding:var(--sp-3);border-bottom:1px solid var(--nx-border)}.nx-preview-fields span{font-size:var(--fs-m2);color:var(--nx-text-muted)}.nx-preview-fields strong{font-size:var(--fs-m1)}
.nx-preview-stages{display:flex;flex-wrap:wrap;gap:var(--sp-2);margin-top:var(--sp-4)}.nx-preview-stages li{padding:var(--sp-2) var(--sp-3);border:1px solid var(--nx-edge);border-radius:4px;background:var(--glow);font-size:var(--fs-m2)}
.nx-commercial .nx-product-section{padding-block:var(--sp-9)}.nx-commercial .nx-product-section>header{max-width:68ch;margin-bottom:var(--sp-7)}.nx-commercial .nx-product-section h2{font-size:var(--fs-4);margin-block:var(--sp-3) var(--sp-4);text-wrap:balance}.nx-commercial .nx-product-section>header p:last-child{color:var(--nx-text-muted)}
.nx-commercial .nx-feat{border-radius:var(--r-in);background:var(--nx-public-band);gap:var(--sp-4);padding:var(--sp-6);align-content:start;transition:border-color .18s,box-shadow .18s}.nx-commercial .nx-feat:hover{border-color:var(--nx-primary);box-shadow:var(--sh-1)}.nx-commercial .nx-feat .nx-ico{color:var(--nx-primary)}.nx-commercial .nx-feat .nx-btn{justify-self:start;margin-top:var(--sp-3)}
.nx-public-flow{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:var(--sp-6);counter-reset:public-step}.nx-public-flow>li{counter-increment:public-step;border-top:2px solid var(--nx-edge);padding-top:var(--sp-5)}.nx-public-flow>li::before{content:counter(public-step,decimal-leading-zero);font:700 var(--fs-3)/1 var(--f-head);color:var(--nx-primary);display:block;margin-bottom:var(--sp-5)}.nx-public-flow h3{font-size:var(--fs-2);margin-bottom:var(--sp-3)}.nx-public-flow p{font-size:var(--fs-m1);color:var(--nx-text-muted)}
.nx-public-points{display:flex;flex-wrap:wrap;gap:var(--sp-3) var(--sp-6);margin-top:var(--sp-5)}.nx-public-points li{display:flex;align-items:flex-start;gap:var(--sp-2);min-width:0}.nx-public-points .nx-ic{flex:none;width:18px;height:18px;margin-top:3px;color:var(--nx-primary)}
.nx-modules{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--sp-5)}.nx-module{display:grid;align-content:space-between;gap:var(--sp-5);min-width:0;padding:var(--sp-6);border:1px solid var(--nx-edge);border-radius:var(--r);background:var(--nx-public-band)}.nx-module-copy{display:grid;gap:var(--sp-3);min-width:0}.nx-module-copy .nx-ico{color:var(--nx-primary)}.nx-module-copy h3{font-size:var(--fs-2);margin-top:var(--sp-2)}.nx-module-copy p{color:var(--nx-text-muted);line-height:1.6;max-width:52ch}
.nx-module-view{display:grid;align-content:start;gap:var(--sp-3);min-width:0;margin:0;padding:var(--sp-4);border:1px solid var(--nx-border);border-radius:var(--r-in);background:var(--nx-bg)}.nx-module-view figcaption{display:flex;justify-content:space-between;gap:var(--sp-3);font-size:var(--fs-m2);color:var(--nx-text-muted)}.nx-module-view figcaption span{font-weight:600;color:var(--nx-text)}.nx-module-view .nx-preview-stages{margin-top:0;padding:0;list-style:none;flex-wrap:nowrap}.nx-module-view .nx-preview-stages li{flex:1 1 0;min-width:0;min-height:0;border-top:2px solid var(--nx-primary);overflow:hidden}.nx-module-view .nx-preview-stages span{display:block;color:var(--nx-text-muted);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.nx-module-view .nx-preview-stages b{display:block;margin-top:var(--sp-3);font-weight:500;line-height:1.5;overflow-wrap:anywhere}
.nx-public-close{display:flex;align-items:center;justify-content:space-between;gap:var(--sp-7);padding-block:var(--sp-9);border-top:1px solid var(--nx-border)}.nx-public-close h2{font-size:var(--fs-4);max-width:24ch}.nx-public-close p{color:var(--nx-text-muted);margin-top:var(--sp-4);max-width:55ch}.nx-public-close .nx-cta{flex:none;margin:0;max-width:42%}
.nx-public-footer{display:flex;flex-wrap:wrap;justify-content:space-between;gap:var(--sp-5);padding-block:var(--sp-7);border-top:1px solid var(--nx-border);font-size:var(--fs-m1);color:var(--nx-text-muted)}.nx-public-footer nav{display:flex;flex-wrap:wrap;gap:var(--sp-5)}
@media(max-width:860px){.nx-commercial .nx-hero{padding-block:var(--sp-7)}.nx-commercial .nx-hero h1{font-size:var(--fs-4)}.nx-commercial .nx-cover{padding:var(--sp-5);min-height:min(380px,55svh)}.nx-commercial .nx-cover::before{background:color-mix(in oklab,var(--nx-bg) 94%,transparent)}.nx-commercial .nx-top{gap:var(--sp-3)}.nx-commercial .nx-top .nx-btn{padding-inline:var(--sp-3)}.nx-commercial .nx-frame-in{grid-template-columns:minmax(0,1fr)}.nx-commercial .nx-frame-side{display:none}.nx-commercial .nx-frame-main{padding:var(--sp-4)}.nx-preview-head{flex-wrap:wrap}.nx-commercial .nx-product-section{padding-block:var(--sp-7)}.nx-commercial .nx-product-section h2,.nx-public-close h2{font-size:var(--fs-3)}.nx-public-close{display:block;padding-block:var(--sp-7)}.nx-public-close .nx-cta{max-width:100%;margin-top:var(--sp-5)}.nx-commercial .nx-cta .nx-btn{flex:1 1 150px}.nx-public-preview>header{flex-wrap:wrap}.nx-commercial .nx-feat{padding:var(--sp-5)}.nx-modules,.nx-module:first-child:nth-last-child(odd){grid-template-columns:minmax(0,1fr)}.nx-module,.nx-module:first-child:nth-last-child(odd){padding:var(--sp-5);gap:var(--sp-5)}.nx-module-view .nx-preview-stages{flex-wrap:wrap}.nx-module-view .nx-preview-stages li{flex:1 1 120px}}
.nx-pub.nx-commercial{position:relative;isolation:isolate}.nx-commercial::before{content:"";position:absolute;inset:0 0 auto;height:min(1000px,100%);z-index:-1;pointer-events:none;background-image:linear-gradient(var(--nx-border) 1px,transparent 1px),linear-gradient(90deg,var(--nx-border) 1px,transparent 1px);background-size:56px 56px;opacity:.4;mask-image:radial-gradient(75% 62% at var(--lg-x) 0,black,transparent 76%)}
.nx-commercial .nx-hero{padding-block:var(--sp-9) var(--sp-8);gap:var(--sp-8)}.nx-commercial .nx-has-head h1{font-size:var(--fs-3);letter-spacing:-.02em;max-width:none}.nx-commercial .nx-hero .nx-eyebrow{margin-top:var(--sp-3);letter-spacing:.18em;color:color-mix(in oklab,var(--nx-primary) 72%,var(--nx-text))}
.nx-commercial .nx-has-head h2{font-size:clamp(var(--fs-4),4.6vw,calc(var(--fs-6) * 1.1));line-height:1.04;letter-spacing:-.035em;margin-top:var(--sp-6);max-width:17ch;text-wrap:balance}.nx-commercial h2 em{font-style:normal;color:var(--nx-primary)}
@supports (background-clip:text){.nx-commercial h2 em{background:linear-gradient(100deg,var(--nx-primary),color-mix(in oklab,var(--nx-accent2) 55%,var(--nx-text)));-webkit-background-clip:text;background-clip:text;color:transparent}}
.nx-commercial .nx-lead{font-size:var(--fs-1);line-height:1.6;max-width:50ch;margin-top:var(--sp-5)}.nx-commercial .nx-hero .nx-btn,.nx-public-close .nx-btn{min-height:52px;padding-inline:var(--sp-6);font-size:var(--fs-0)}.nx-commercial .nx-hero .nx-btn-primary,.nx-public-close .nx-btn-primary{box-shadow:inset 0 1px 0 rgb(255 255 255/.24),0 16px 36px -14px color-mix(in oklab,var(--nx-primary) 75%,transparent)}
.nx-hero-points{display:grid;min-width:0;padding:var(--sp-3);border:1px solid var(--nx-edge);border-radius:calc(var(--r) + 6px);background:linear-gradient(160deg,color-mix(in oklab,var(--nx-surface-elevated) 84%,transparent),color-mix(in oklab,var(--nx-surface) 55%,transparent));backdrop-filter:blur(14px);box-shadow:inset 0 1px 0 var(--lg-rim),var(--sh-2)}.nx-hero-points li{display:grid;grid-template-columns:46px minmax(0,1fr);gap:var(--sp-4);align-items:center;padding:var(--sp-4) var(--sp-3)}.nx-hero-points li+li{border-top:1px solid var(--nx-border)}.nx-hero-points .nx-ico,.nx-module-copy .nx-ico{width:46px;height:46px;border-radius:14px;border:1px solid var(--nx-edge);background:linear-gradient(140deg,color-mix(in oklab,var(--nx-primary) 30%,transparent),transparent 80%);color:var(--nx-primary)}.nx-hero-points b{display:block;font:600 var(--fs-0)/1.3 var(--f-head);letter-spacing:-.01em}.nx-hero-points small{display:block;margin-top:2px;font-size:var(--fs-m1);line-height:1.45;color:var(--nx-text-muted)}
.nx-commercial .nx-product-section{border-top:0;padding-block:var(--sp-9)}.nx-commercial .nx-product-section .nx-eyebrow{letter-spacing:.16em}.nx-commercial .nx-product-section h2,.nx-public-close h2{font-size:clamp(var(--fs-3),3.4vw,var(--fs-5));line-height:1.08;letter-spacing:-.03em}
.nx-module{position:relative;overflow:hidden;box-shadow:inset 0 1px 0 var(--lg-rim),var(--lg-lift);transition:transform .2s,border-color .2s,box-shadow .2s}.nx-module::before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(30rem 15rem at 0 0,var(--glow),transparent 70%);opacity:.75}.nx-module>*{position:relative}.nx-module:hover{transform:translateY(-3px);border-color:color-mix(in oklab,var(--nx-primary) 45%,var(--nx-border));box-shadow:inset 0 1px 0 var(--lg-rim),var(--sh-2)}.nx-module-tag{margin-top:var(--sp-3);font:600 var(--fs-m2)/1.2 var(--f-body);letter-spacing:.14em;text-transform:uppercase;color:color-mix(in oklab,var(--nx-primary) 72%,var(--nx-text))}.nx-module-copy h3{font-size:clamp(var(--fs-2),2.2vw,var(--fs-3));line-height:1.15;letter-spacing:-.02em;margin-top:0;text-wrap:balance}.nx-module-copy p{font-size:var(--fs-0)}.nx-module-view{box-shadow:var(--sh-2)}
.nx-public-flow>li{padding:var(--sp-6);border:1px solid var(--nx-edge);border-radius:var(--r);background:var(--nx-public-band);box-shadow:inset 0 1px 0 var(--lg-rim)}.nx-public-flow>li::before{font-size:var(--fs-5);letter-spacing:-.04em}.nx-public-flow h3{letter-spacing:-.01em}
.nx-public-close{position:relative;overflow:hidden;margin-block:var(--sp-7) var(--sp-8);padding:var(--sp-8);border:1px solid var(--nx-edge);border-radius:calc(var(--r) + 8px);background:radial-gradient(42rem 18rem at var(--lg-x) 0,color-mix(in oklab,var(--nx-primary) 26%,transparent),transparent 70%),var(--nx-public-band);box-shadow:inset 0 1px 0 var(--lg-rim),var(--sh-2)}.nx-public-footer{border-top:0}
@media(min-width:861px){.nx-commercial .nx-hero:not(.nx-cover){grid-template-columns:minmax(0,1.2fr) minmax(0,.8fr)}}@media(max-width:860px){.nx-public-close{padding:var(--sp-6)}.nx-commercial .nx-hero{gap:var(--sp-6)}.nx-commercial .nx-cta .nx-btn{flex:1 1 220px;padding-inline:var(--sp-4)}}
.nx-auto{margin:0 0 var(--sp-3);padding:var(--sp-2) var(--sp-3);border:1px solid var(--nx-edge);border-radius:var(--r-in);color:var(--nx-muted);font-size:var(--fs-m2)}.nx-auto strong{color:var(--nx-text)}
.nx-business-alert{display:inline-flex;align-items:center;min-height:34px;padding:0 var(--sp-3);border:1px solid var(--nx-warning,#d97706);border-radius:var(--r-in);color:var(--nx-text);background:color-mix(in oklab,var(--nx-warning,#d97706) 12%,transparent);font-size:var(--fs-m2);font-weight:600;overflow-wrap:anywhere}.nx-business-body{display:grid;gap:var(--sp-4);padding:var(--sp-5)}.nx-business-item{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--sp-3);padding-block:var(--sp-3);border-bottom:1px solid var(--nx-border)}.nx-business-item>div:first-child{display:grid;gap:var(--sp-2)}.nx-business-item label{display:flex;align-items:center;gap:var(--sp-3);min-width:0;overflow-wrap:anywhere}.nx-business-item>:first-child{flex:1 1 12ch;min-width:0;overflow-wrap:anywhere}.nx-business-item input[type=checkbox]{flex:none;width:20px;min-height:20px;accent-color:var(--nx-primary)}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}`;
  return { palette: paletteToCss(pal) + altTheme, css: css + SYNTHESIS_CSS + SYNTHESIS_READABILITY_CSS + SYNTHESIS_FINISH_CSS + SYNTHESIS_STUDIO_CSS + OPERATION_CSS + ENTERPRISE_SHELL_CSS + (t.accent ? SECOND_ACCENT_CSS : "") + lightGrammarCss(t.light ?? lightSeed(t.primary + t.head)) + deviceStageCss(t.light ?? lightSeed(t.primary + t.head)) + COMMERCIAL_FINISH_CSS + workspaceAtmosphere(t), fonts: `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fonts}&display=swap">` };
}

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
const ico = (label: string) => `<span class="nx-ico">${svgIcon(iconForLabel(label))}</span>`;
const INPUT: Partial<Record<Field["type"], string>> = { email: "email", phone: "tel", number: "number", date: "date", datetime: "datetime-local" };

function entityOf(req: Requirements, s: Screen): Entity | undefined { return req.entities.find((e) => e.slug === s.entity || e.label === s.entity); }
function fieldsOf(e: Entity, s: Screen): Field[] {
  const picked = s.fields.map((n) => e.fields.find((f) => f.name === n || f.label === n)).filter((f): f is Field => !!f);
  return picked.length ? picked : e.fields;
}
function control(f: Field, id: string): string {
  const mask = maskOf(f);
  const req = (mask ? ` data-nx-mask="${mask}"` : "") + (f.required ? " required" : "") + ` aria-describedby="${id}-e"`;
  if (f.type === "status") return `<select id="${id}" name="${esc(f.name)}"${req}>${(f.options ?? []).map((o) => `<option>${esc(o)}</option>`).join("")}</select>`;
  if (f.type === "longtext") return `<textarea id="${id}" name="${esc(f.name)}"${req}></textarea>`;
  if (f.type === "money") return `<input id="${id}" name="${esc(f.name)}" inputmode="decimal" placeholder="R$ 0,00"${req}>`;
  return `<input id="${id}" name="${esc(f.name)}" type="${INPUT[f.type] ?? "text"}"${req}>`;
}

const RATIO = /^\d{1,2}:\d{1,2}$/;
const isRatio = (f: Field) => f.type === "status" && !!f.options?.length && f.options.every((o) => RATIO.test(o.trim()));
/** Stage/queue group by the workflow field, never by a format field such as "16:9". */
function stageField(e: Entity): Field | undefined {
  const st = e.fields.filter((f) => f.type === "status" && f.options?.length);
  const flow = st.filter((f) => !isRatio(f));
  return flow.find((f) => /status|etapa|situa|fase|andamento/i.test(f.label)) ?? flow.find((f) => f.name === inferAnatomy(e).status) ?? flow[0] ?? st[0];
}
/** Short option sets become pressable chips mirroring a hidden select, so saving/validation stay native. */
function chipControl(f: Field, id: string): string {
  const req = (f.required ? " required" : "") + ` aria-describedby="${id}-e"`;
  return `<select id="${id}" name="${esc(f.name)}" hidden tabindex="-1"${req}>${(f.options ?? []).map((o) => `<option>${esc(o)}</option>`).join("")}</select><div class="nx-chips" role="group" aria-labelledby="${id}-l">${(f.options ?? []).map((o) => `<button class="nx-chip" type="button" data-nx-chip="${id}" data-value="${esc(o)}" aria-pressed="false">${RATIO.test(o.trim()) ? `<i data-nx-ratio="${esc(o.trim())}" aria-hidden="true"></i>` : ""}<span>${esc(o)}</span></button>`).join("")}</div>`;
}

/** Dock specs: the entity's own short fields beyond title/format/flow — never invented metrics. */
function stageSpecs(e: Entity, skip: (string | undefined)[]): Field[] {
  return e.fields.filter((f) => !skip.includes(f.name) && f.type !== "longtext" && f.type !== "calc").slice(0, 4);
}
/** Studio console end: the owner's execute label leads; without a connected provider it only records the request. */
function consoleEnd(s: Screen, e: Entity): string {
  const run = s.actions.find((a) => a.kind === "execute"), save = s.actions.find((a) => a.kind === "submit" || a.kind === "create");
  const label = run?.label ?? save?.label ?? `Salvar ${e.singular.toLowerCase()}`;
  return `<div class="nx-end nx-console-end"><button class="nx-btn nx-btn-primary nx-run-cta" type="submit"${run ? " data-nx-run" : ""}>${svgIcon(iconForLabel(label))}<span>${esc(label)}</span></button><button class="nx-btn nx-btn-ghost" type="reset">Limpar</button>${run ? `<p class="nx-console-note">Nenhum provedor conectado: o pedido fica registrado e acompanhado pelas etapas.</p>` : ""}</div>`;
}

function composedBody(s: Screen, req: Requirements, all: Screen[]): string | null {
  if (!s.composition) return null;
  const e = entityOf(req, s), c = resolveComposition(s.composition, req, e);
  const fieldNames = e ? fieldsOf(e, s).map((f) => f.name) : [];
  const inspector = (fields: string[], quiet = false) => e ? `<div class="nx-synth-inspector" data-nx-inspector="${esc(e.slug)}" data-fields="${esc(JSON.stringify(fields))}" aria-live="polite">${quiet ? "" : `<p class="nx-sub">Nenhum registro selecionado</p>`}</div>` : "";
  return renderComposition(c, (zone) => {
    if (zone.content === "metrics") return c.metrics.map((m) => `<article class="nx-kpi"><header><span>${esc(m.title)}</span>${ico(m.title)}</header><b data-nx-metric="${esc(JSON.stringify(m))}"${m.unit === "R$" ? " data-nx-money" : ""}>—</b>${m.unit && m.unit !== "R$" ? `<small>${esc(m.unit)}</small>` : ""}<span class="nx-delta" hidden></span><svg class="nx-spark" viewBox="0 0 120 32" data-nx-mspark aria-hidden="true"></svg></article>`).join("");
    if (zone.content === "facets" && e) return c.facets.map((f) => `<fieldset class="nx-facet"><legend>${esc(e.fields.find((v) => v.name === f.field)?.label ?? f.field)}</legend>${["", ...f.values].map((value) => `<button class="nx-btn nx-btn-sm" type="button" data-nx-facet="${esc(e.slug)}" data-field="${esc(f.field)}" data-value="${esc(value)}" aria-pressed="${value === ""}">${esc(value || "Todos")}</button>`).join("")}</fieldset>`).join("");
    if (zone.content === "inspector") return inspector(c.inspector?.fields ?? fieldNames);
    // Native fallback for studio zones until their dedicated renderers: same executors, no new behavior.
    if (zone.content === "stage" && e) {
      const ratio = e.fields.find(isRatio), status = stageField(e), flow = status && status !== ratio ? status : undefined;
      const title = inferAnatomy(e).title, specs = stageSpecs(e, [title, ratio?.name, flow?.name]);
      const res = ratio ? specs.find((f) => /resolu|qualidade/i.test(f.label)) : undefined, dur = ratio ? specs.find((f) => /dura|tempo|minuto/i.test(f.label)) : undefined;
      const hasConsole = (s.composition?.zones ?? []).some((z) => z.content === "controls");
      const steps = flow ? `<ol class="nx-stepper" data-nx-steps aria-label="${esc(flow.label)}">${(flow.options ?? []).map((o, i) => `<li data-step="${i}"><i aria-hidden="true"></i><span>${esc(o)}</span></li>`).join("")}</ol>` : "";
      const dock = `<div class="nx-stage-dock">${steps}${specs.length ? `<dl class="nx-specs">${specs.map((f) => `<div><dt>${esc(f.label)}</dt><dd data-nx-spec="${esc(f.name)}">—</dd></div>`).join("")}</dl>` : ""}${inspector(c.inspector?.fields ?? fieldNames, true)}</div>`;
      // Monitor HUD: only the record's own format/resolution/duration/stage — thirds grid and safe frame are guides, never output.
      const hud = ratio ? `<div class="nx-hud" aria-hidden="true"><i class="nx-hud-thirds"></i><i class="nx-hud-safe"></i><span class="nx-hud-tl"><b data-nx-hud="ratio"></b>${res ? `<b data-nx-hud="res"></b>` : ""}</span>${flow ? `<span class="nx-hud-tr"><b data-nx-hud="state"></b></span>` : ""}${dur ? `<span class="nx-hud-tc"><b><span>00:00:00</span> / <span data-nx-hud="dur">--:--:--</span></b></span>` : ""}</div>` : "";
      const hint = hasConsole ? "Preencha o console e acompanhe aqui" : `Salve ${esc(e.singular.toLowerCase())} para ver aqui`;
      return `<div class="nx-stage" data-nx-stage="${esc(e.slug)}" data-state="empty"${ratio ? ` data-ratio-field="${esc(ratio.name)}"` : ""}${flow ? ` data-status-field="${esc(flow.name)}"` : ""}${res ? ` data-res-field="${esc(res.name)}"` : ""}${dur ? ` data-dur-field="${esc(dur.name)}"` : ""}><header class="nx-stage-top"><strong data-nx-stage-title>Pré-visualização</strong>${hasConsole ? `<span class="nx-badge nx-stage-live" data-nx-stage-live hidden>Prévia ao vivo</span>` : ""}${ratio ? `<span class="nx-badge" data-nx-stage-ratio hidden></span>` : ""}<span class="nx-badge nx-stage-pill" data-nx-stage-status hidden></span></header><div class="nx-stage-screen"${ratio ? " data-media" : ""}>${hud}<div class="nx-stage-in"><span class="nx-stage-disc">${svgIcon(ratio ? "play" : iconForLabel(e.label))}</span><small data-nx-stage-hint>${hint}</small></div>${ratio ? "" : `<p class="nx-stage-meta" data-nx-stage-meta hidden></p>`}</div>${dock}</div>`;
    }
    if (zone.content === "controls" && e) return body({ ...s, kind: "form", id: `${s.id}-${zone.id}` }, req, all, true, true);
    if ((zone.content === "records" || zone.content === "queue" || zone.content === "gallery") && e) {
      if (zone.content === "records" && s.kind === "form") return body({ ...s, id: `${s.id}-${zone.id}` }, req, all, true);
      if (zone.content === "records" && s.kind === "detail") return inspector(fieldNames);
      const add = s.actions.find((a) => a.kind === "create")?.label ?? `Adicionar ${e.singular.toLowerCase()}`;
      const exp = s.actions.find((a) => a.kind === "export");
      const flow = zone.content === "records" ? undefined : stageField(e);
      const ratio = zone.content === "gallery" ? e.fields.find(isRatio) : undefined, media = ratio ? stageSpecs(e, [inferAnatomy(e).title, ratio.name, flow?.name]) : [];
      const res = media.find((f) => /resolu|qualidade/i.test(f.label)), dur = media.find((f) => /dura|tempo|minuto/i.test(f.label));
      const view = zone.content === "records" ? "" : ` data-nx-view="${zone.content}"${flow ? ` data-nx-${zone.content === "queue" ? "group" : "badge"}="${esc(flow.name)}"` : ""}${ratio ? ` data-nx-ratio-field="${esc(ratio.name)}"` : ""}${res ? ` data-nx-res-field="${esc(res.name)}"` : ""}${dur ? ` data-nx-dur-field="${esc(dur.name)}"` : ""}`;
      return `<div class="nx-workspace" data-nx-list="${esc(e.slug)}" data-nx-scope="${esc(s.id)}"${view}>${zone.content === "queue" ? `<h2 class="nx-tray-h">${esc(e.label)}</h2>` : ""}${zone.content === "gallery" ? `<template data-nx-thumb>${ratio ? `<span class="nx-thumb-play">${svgIcon("play")}</span>` : ico(e.label)}</template>` : ""}<div class="nx-tools"><input type="search" data-nx-q="${esc(e.slug)}" aria-label="Buscar em ${esc(e.label)}" placeholder="Buscar em ${esc(e.label.toLowerCase())}">${zone.content === "records" ? `<button class="nx-btn nx-btn-ghost" type="button" data-nx-export="${esc(e.slug)}" aria-label="${esc(exp?.label ?? "Exportar CSV")}" title="${esc(exp?.label ?? "Exportar CSV")}">↓</button>` : ""}</div>${zone.content === "records" ? operationHost(inferAnatomy(e).view) : ""}<p class="nx-none" data-nx-none hidden></p><div data-nx-compose-records data-fields="${esc(JSON.stringify(fieldNames))}" hidden></div><div class="nx-empty" role="status" data-nx-empty>${ico(e.label)}<strong>${esc(e.label)}</strong><span>Nenhum registro ainda</span><button class="nx-btn nx-btn-primary" type="button" data-nx-new="${esc(e.slug)}">+ ${esc(add)}</button></div></div>`;
    }
    return "";
  });
}

function body(s: Screen, req: Requirements, all: Screen[], legacy = false, studio = false): string {
  if (s.composition && !legacy) return composedBody(s, req, all) ?? "";
  const e = entityOf(req, s);
  const listOf = (en: Entity) => all.find((x) => x.kind === "list" && entityOf(req, x) === en);
  if (s.kind === "dashboard") {
    const kpis = [...req.entities.map((x) => [x.label, x.singular, `${x.slug}:count`] as const), ...(req.dash ?? []).map((d) => [d.title, req.entities.find((x) => x.slug === d.entity)?.singular ?? "", `${d.entity}:${d.kind}`] as const)].slice(0, 12);
    const links = req.entities.map((x) => { const l = listOf(x); return l ? `<a href="#s-${l.id}">${ico(x.label)}<span>${esc(x.label)}</span><small>${esc(x.fields.length)} campos</small></a>` : ""; }).join("");
    return `<div class="nx-grid"><div class="nx-kpis">${kpis.map(([t, sub, k]) => `<article class="nx-panel nx-kpi"><header><span>${esc(t)}</span>${ico(t)}</header><b data-kpi="${esc(k)}">—</b><span class="nx-delta" hidden></span><small>${esc(sub)} · sem registros ainda</small><svg class="nx-spark" viewBox="0 0 120 32" data-nx-spark="${esc(k.split(":")[0])}" aria-hidden="true"></svg></article>`).join("")}</div><section class="nx-panel nx-area" hidden><header><h2>Novos registros</h2><small data-nx-area-total></small></header><svg data-nx-area viewBox="0 0 600 180" aria-hidden="true"></svg></section>${links ? `<div class="nx-analysis"><section><h2>Atividade recente</h2><ul class="nx-feed" data-nx-feed></ul><div data-nx-distributions></div></section><section><h2>Cadastros</h2><div class="nx-links">${links}</div></section></div>` : ""}</div>`;
  }
  if (e && s.kind === "list") {
    const anatomy = inferAnatomy(e), fs = fieldsOf(e, s).slice(0, 6), status = e.fields.find((f) => f.name === anatomy.status);
    const add = s.actions.find((a) => a.kind === "create")?.label ?? `Adicionar ${e.singular.toLowerCase()}`;
    const required = e.fields.filter((f) => f.required).map((f) => esc(f.label)).join(" · ");
    const empty = `<p class="nx-none" data-nx-none hidden></p><div class="nx-empty" role="status" data-nx-empty data-anatomy="${anatomy.view}"><div class="nx-ghost" aria-hidden="true"><i></i><i></i><i></i></div>${ico(e.label)}<strong>${esc(e.label)}</strong><span>Nenhum registro ainda</span><ol class="nx-setup"><li><b>01</b><span>${required || esc(e.fields[0]?.label ?? e.singular)}</span></li><li><b>02</b><span>${esc(e.fields.filter((f) => !f.required && f.type !== "calc").slice(0, 3).map((f) => f.label).join(" · ") || e.singular)}</span></li><li><b>03</b><span>${esc(s.purpose || e.label)}</span></li></ol><button class="nx-btn nx-btn-primary" type="button" data-nx-new="${esc(e.slug)}">+ ${esc(add)}</button></div>`;
    const view = anatomy.view === "master_detail" ? `<div class="nx-master" data-nx-master hidden><div class="nx-record-list" data-nx-master-list></div><section class="nx-detail" data-nx-detail aria-live="polite"></section></div>`
      : anatomy.view === "calendar" ? operationHost("calendar")
      : anatomy.view === "timeline" ? `<div class="nx-timeline" data-nx-timeline hidden></div>`
      : anatomy.view === "cards" ? `<div class="nx-cards" data-nx-cards hidden></div>`
      : anatomy.view === "kanban" && status ? `<div class="nx-kb" data-nx-kb="${esc(status.name)}">${(status.options ?? []).map((o) => `<section class="nx-col" data-col="${esc(o)}"><header><span>${esc(o)}</span><small>0</small></header><div class="nx-slot"></div></section>`).join("")}</div>`
      : `${operationHost(anatomy.view)}<div class="nx-scroll"><table class="nx-table"><thead><tr>${fs.map((f) => `<th${f.type === "money" || f.type === "number" ? ' class="nx-num"' : ""}>${esc(f.label)}</th>`).join("")}<th class="nx-num"><span class="nx-sr">Ações</span></th></tr></thead><tbody data-nx-rows data-cols="${esc(fs.map((f) => f.name).join(","))}"></tbody></table></div>`;
    const filter = status ? `<select data-nx-filter="${esc(e.slug)}" aria-label="Filtrar por ${esc(status.label)}"><option value="">${esc(status.label)} · Todos</option>${(status.options ?? []).map((o) => `<option>${esc(o)}</option>`).join("")}</select>` : "";
    const exp = s.actions.find((a) => a.kind === "export");
    return `<section class="nx-workspace" data-nx-list="${esc(e.slug)}"><div class="nx-tools"><input type="search" data-nx-q="${esc(e.slug)}" aria-label="Buscar em ${esc(e.label)}" placeholder="Buscar em ${esc(e.label.toLowerCase())}">${filter}<button class="nx-btn nx-btn-ghost" type="button" data-nx-export="${esc(e.slug)}" aria-label="${esc(exp?.label ?? "Exportar CSV")}" title="${esc(exp?.label ?? "Exportar CSV")}">↓</button></div>${view}${empty}</section>`;
  }
  if (e && s.kind === "form") {
    return `<form class="nx-panel nx-form" data-entity="${esc(e.slug)}" novalidate>${studio ? `<header class="nx-console-h"><p class="nx-eyebrow">${esc(e.label)}</p><h2>Novo ${esc(e.singular.toLowerCase())}</h2></header>` : ""}${fieldsOf(e, s).filter((f) => f.type !== "calc").map((f, i) => { const chips = studio && f.type === "status" && (f.options?.length ?? 0) >= 2 && (f.options?.length ?? 0) <= 6 && (f.options ?? []).every((o) => o.length <= 24); return `<div class="nx-f${f.type === "longtext" ? " nx-wide" : ""}"><label for="f-${s.id}-${i}"${chips ? ` id="f-${s.id}-${i}-l"` : ""}>${esc(f.label)}${f.required ? " <em>*</em>" : ""}</label>${chips ? chipControl(f, `f-${s.id}-${i}`) : control(f, `f-${s.id}-${i}`)}<small class="nx-err" id="f-${s.id}-${i}-e" role="alert" hidden></small></div>`; }).join("")}${studio ? consoleEnd(s, e) : `<div class="nx-end"><button class="nx-btn nx-btn-primary" type="submit">${esc(s.actions.find((a) => a.kind === "submit" || a.kind === "create")?.label ?? "Salvar")}</button></div>`}</form>`;
  }
  if (e && s.kind === "detail") return `<section class="nx-panel"><dl class="nx-dl">${fieldsOf(e, s).map((f) => `<div><dt>${esc(f.label)}</dt><dd>—</dd></div>`).join("")}</dl></section>`;
  const prose = s.blocks.map((b) => b.kind === "heading" ? `<h2>${esc(b.text)}</h2>` : b.kind === "list_item" ? `<li>${esc(b.text)}</li>` : `<p>${esc(b.text)}</p>`).join("");
  return prose ? `<section class="nx-panel nx-prose">${prose}</section>` : "";
}

const nav = (a: Screen["actions"][number], primary: boolean) => a.kind === "navigate" && a.target ? `<a class="nx-btn${primary ? " nx-btn-primary" : ""}" href="#s-${a.target}">${esc(a.label)}</a>` : "";

/** Vitrine com aparelhos: rótulos reais das telas, indicadores e campos; as linhas são exemplos ilustrativos em memória. */
function stageOf(req: Requirements, all: Screen[], cover: string | null): string {
  const ws = all.filter((x) => x.access === "authenticated" && !["auth", "form", "detail"].includes(x.kind));
  // A tela do aparelho mostra o cadastro mais rico (com andamento), e a coluna de opções entra sempre entre as três visíveis.
  const rich = (e: Requirements["entities"][number]) => e.fields.filter((f) => f.options?.length).length * 3 + e.fields.length;
  const e0 = req.entities.reduce<Requirements["entities"][number] | undefined>((best, e) => !best || rich(e) > rich(best) ? e : best, undefined);
  const all0 = (e0?.fields ?? []).filter((f) => f.type !== "calc"), st = all0.find((f) => f.options?.length), cols = st ? [...all0.filter((f) => f !== st).slice(0, 2), st] : all0.slice(0, 3);
  // Só o total em dinheiro ganha valor: a soma das mesmas linhas de exemplo; os demais indicadores ficam sem número.
  const values = (req.dash ?? []).map((d) => {
    const e = d.kind === "sum_money" ? req.entities.find((x) => x.slug === d.entity) : undefined, m = e?.fields.find((f) => f.type === "money");
    if (!e || !m) return "";
    const sum = sampleRows(req, e, [m]).reduce((a, r) => a + (Number((r[0] ?? "").replace(/[^\d,]/g, "").replace(",", ".")) || 0), 0);
    return sum ? `R$ ${sum.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "";
  });
  return deviceStage({ menu: ws.map((x) => ({ label: x.label, icon: svgIcon(iconForLabel(x.label)) })), kpis: req.dash?.length ? req.dash.map((d) => d.title) : req.entities.map((x) => x.label), cols: cols.map((f) => f.label), rows: e0 ? sampleRows(req, e0, cols.slice(0, 3)) : [], types: cols.slice(0, 3).map((f) => f.options?.length ? "status" : f.type), values, cover });
}

function commercialScreen(s: Screen, brand: string, req: Requirements, all: Screen[], def: boolean, cover: string | null, prompt: string, generated?: CommercialCopy, presentation?: SavedPresentation): string {
  const pub = all.filter((x) => x.access === "public" && x.kind !== "auth"), auth = all.find((x) => x.kind === "auth");
  const userBlocks = s.blocks.filter((b) => b.source === "user_prompt");
  const savedBlocks = (presentation?.blocks ?? presentationCopy(prompt)).filter((b) => !(b.kind === "list_item" && userBlocks.some((u) => u.kind === "list_item")));
  const facts = [...userBlocks, ...savedBlocks].filter((b, i, list) => list.findIndex((x) => x.text === b.text) === i), model = presentationModel(req, all), copy = generated ?? contextualCopy(prompt, req, all, presentation?.seed);
  const composition = presentationComposition(prompt, req, all, presentation?.direction ?? generated?.direction);
  const sentence = (t: string | undefined) => t ? t.charAt(0).toLocaleUpperCase("pt-BR") + t.slice(1) : t;
  // Trecho de destaque só em texto gerado; o que o dono escreveu sai literal.
  const hl = (t: string, mark: string) => mark && t.includes(mark) ? esc(t).replace(esc(mark), `<em>${esc(mark)}</em>`) : esc(t);
  const own = facts.find((b) => b.kind === "heading")?.text, head = own ?? (copy.headline || undefined), first = model.modules[0];
  const lead = sentence(facts.find((b) => b.kind === "paragraph")?.text) ?? (copy.lead || first?.description);
  const items = facts.filter((b) => b.kind === "list_item");
  const login = auth ? `<a class="nx-btn nx-btn-ghost" href="#s-${auth.id}" data-nx-mode="login" role="button">Acessar sistema</a>` : "";
  const account = auth ? `<a class="nx-btn nx-btn-primary" href="#s-${auth.id}" data-nx-signup>Criar minha conta <svg class="nx-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>${login}` : "";
  const extra = s.actions.filter((a) => !(auth && a.kind === "navigate" && a.target === auth.id));
  const ctas = account + extra.map((a, i) => nav(a, !account && i === 0)).join("");
  const publicLinks = pub.map((x) => `<a href="#s-${x.id}"${x.id === s.id ? ' aria-current="page"' : ""}>${esc(x.label)}</a>`).join("");
  // Emphasis follows the richest executable preview, not the first item or a niche preset.
  const weight = (m: typeof model.modules[number]) => m.stages.length * 3 + m.fields.length + (m.view === "studio" ? 8 : 0);
  const prominent = model.modules.reduce<(typeof model.modules)[number] | undefined>((best, m) => !best || weight(m) > weight(best) ? m : best, undefined);
  // Cartões abertos por módulo: texto do contrato executável + exemplo ilustrativo em memória, sem registros nem ganchos do runtime.
  const preview = first ? `<section class="nx-product-section nx-public-modules" aria-labelledby="${esc(s.id)}-modules"><header><p class="nx-eyebrow">Recursos</p><h2 id="${esc(s.id)}-modules">${hl(copy.section.title, copy.section.mark)}</h2>${items.length ? `<ul class="nx-public-points">${items.map((b) => `<li>${svgIcon("star")}<span>${esc(b.text)}</span></li>`).join("")}</ul>` : ""}</header><ul class="nx-modules">${(prominent ? [prominent, ...model.modules.filter((m) => m !== prominent)] : model.modules).map((m) => {
    const pillar = copy.pillars.find((p) => p.entity === m.entity.slug);
    const rows = sampleRows(req, m.entity, m.fields, Math.max(3, Math.min(m.stages.length, 4)));
    // Colunas com exemplo vêm primeiro: campo sem exemplo ilustrável não ocupa a prévia com traços.
    const indexed = m.fields.map((f, j) => [f, j] as const), filled = indexed.filter(([, j]) => (rows[0]?.[j] ?? "—") !== "—"), cols = (filled.length ? filled : indexed).slice(0, 3);
    const plain = m.fields.map((f, j) => [f, j] as const).filter(([f]) => !f.options?.length).slice(0, 2);
    const ratio = m.fields.find((f) => f.options?.some((o) => /^\d{1,2}:\d{1,2}$/.test(o)))?.options?.find((o) => /^\d{1,2}:\d{1,2}$/.test(o));
    const monitor = m.view === "studio" ? `<div class="nx-preview-monitor"${ratio ? ` data-format="${esc(ratio)}"` : ""}><span>${esc(ratio ?? m.entity.label)}</span>${svgIcon(iconForLabel(m.entity.label))}</div>` : "";
    const board = m.view === "kanban" && m.stages.length ? `<ol class="nx-preview-stages">${m.stages.slice(0, 4).map((t, i) => `<li><span>${esc(t)}</span>${plain.length ? `<b>${plain.map(([, j]) => esc(rows[i]?.[j] ?? "")).join("<br>")}</b>` : ""}</li>`).join("")}</ol>` : "";
    const table = board || !cols.length ? "" : `<div class="nx-frame-rows" data-cols="${cols.length}"><div>${cols.map(([f]) => `<span>${esc(f.label)}</span>`).join("")}</div>${rows.slice(0, 3).map((r) => `<div>${cols.map(([f, j]) => `<span class="nx-public-cell" data-type="${esc(f.options?.length ? "status" : f.type)}">${esc(r[j] ?? "")}</span>`).join("")}</div>`).join("")}</div>`;
    return `<li class="nx-module"${m === prominent ? " data-prominent" : ""}><div class="nx-module-copy">${ico(m.entity.label)}${pillar ? `<small class="nx-module-tag">${esc(pillar.tag)}</small>` : ""}<h3>${esc(pillar?.title ?? m.entity.label)}</h3><p>${esc(pillar?.text ?? m.description)}</p></div><figure class="nx-module-view nx-preview-${esc(m.view)}"><figcaption><span>${esc(m.screen.label)}</span><small>Exemplo ilustrativo</small></figcaption>${monitor}${board}${table}</figure></li>`;
  }).join("")}</ul></section>` : "";
  const benefits = !first && items.length ? `<section class="nx-product-section"><ul class="nx-feats">${items.map((b) => `<li class="nx-feat">${ico(b.text)}<p>${esc(b.text)}</p></li>`).join("")}</ul></section>` : "";
  const how = copy.steps.length ? `<section class="nx-product-section" aria-labelledby="${esc(s.id)}-how"><header><p class="nx-eyebrow">Passo a passo</p><h2 id="${esc(s.id)}-how">Como funciona</h2></header><ol class="nx-public-flow">${copy.steps.map((t) => `<li><h3>${esc(sentence(t.title) ?? "")}</h3><p>${esc(t.text)}</p></li>`).join("")}</ol></section>` : "";
  // Insígnia: moldura pela semente do pedido, glifo pelas palavras do pedido ou, sem elas, do primeiro rótulo (marca, depois cadastros) com ícone próprio; não depende da letra da marca.
  const glyph = [brand, prominent?.entity.label ?? "", ...model.modules.map((m) => m.entity.label)].map(iconForLabel).find((n) => n !== "layers") ?? "layers", emblem = brandEmblem(presentation?.seed ?? lightSeed(prompt), `${brand} ${prompt}`, glyph);
  // Antes × Depois: pares da copy (IA validada ou nativa), lado a lado; a marca do lado "depois" segue renomeações.
  const pairs = copy.compare.before.map((b, i) => [b, copy.compare.after[i] ?? ""] as const).filter(([b, a]) => b && a);
  const compare = pairs.length ? `<section class="nx-product-section nx-compare" aria-labelledby="${esc(s.id)}-compare"><header><p class="nx-eyebrow">O que muda</p><h2 id="${esc(s.id)}-compare">Antes e <em>depois</em></h2></header><ol class="nx-compare-rows"><li class="nx-compare-head" aria-hidden="true"><span>Antes</span><span>Com <span data-nx-brand>${esc(brand)}</span></span></li>${pairs.map(([b, a]) => `<li><p data-side="before"><svg class="nx-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg><span><small>Antes</small>${esc(b)}</span></p><p data-side="after"><svg class="nx-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span><small>Depois</small>${esc(a)}</span></p></li>`).join("")}</ol></section>` : "";
  // Perguntas frequentes: só a copy validada (IA ou nativa); abre e fecha com <details> nativo, sem script, a primeira já aberta.
  const faq = copy.faq.length ? `<section class="nx-product-section nx-faq" aria-labelledby="${esc(s.id)}-faq"><header><p class="nx-eyebrow">Dúvidas</p><h2 id="${esc(s.id)}-faq">Perguntas <em>frequentes</em></h2></header><div class="nx-faq-list">${copy.faq.map((f, i) => `<details name="${esc(s.id)}-faq"${i === 0 ? " open" : ""}><summary><span>${esc(f.q)}</span><svg class="nx-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></summary><p>${esc(f.a)}</p></details>`).join("")}</div></section>` : "";
  // Fechamento sem repetir marca nem título do topo; a marca aparece uma única vez no rodapé.
  const end = ctas ? `<section class="nx-public-close"><div>${copy.close ? `<h2>${esc(copy.close)}</h2><p>${esc(copy.closeText)}</p>` : `<h2 data-nx-brand>${esc(brand)}</h2>`}</div><div class="nx-cta">${ctas}</div></section>` : "";
  const metrics = composition.metrics.length ? `<section class="nx-product-section nx-public-metrics" aria-labelledby="${esc(s.id)}-metrics"><header><p class="nx-eyebrow">Visão do produto</p><h2 id="${esc(s.id)}-metrics">Indicadores dos seus registros</h2></header><ul>${composition.metrics.map((d) => `<li>${ico(d.title)}<h3>${esc(d.title)}</h3><p>${esc(model.modules.find((m) => m.entity.slug === d.entity)?.entity.label ?? "")}</p></li>`).join("")}</ul></section>` : "";
  const sections = { how, modules: preview + benefits, compare, metrics };
  return `<section id="s-${s.id}" class="nx-screen nx-pub nx-commercial" data-direction="${composition.direction}"${def ? " data-default" : ""}><div class="nx-wrap"><header class="nx-top"><a class="nx-brand" href="#s-${s.id}">${emblem}${esc(brand)}</a>${pub.length > 1 ? `<nav aria-label="Páginas">${publicLinks}</nav>` : ""}${auth ? `<a class="nx-btn" href="#s-${auth.id}" data-nx-mode="login" role="button">Entrar</a>` : ""}</header><main class="nx-hero${cover ? " nx-cover" : composition.direction === "analytical" ? " nx-hero-centered" : " nx-hero-split"}">${cover ? `<img src="${esc(cover)}" alt="" fetchpriority="high">` : ""}<div class="nx-hero-copy${head && head !== brand ? " nx-has-head" : ""}"><h1 data-nx-brand>${esc(brand)}</h1>${copy.eyebrow ? `<p class="nx-eyebrow">${esc(copy.eyebrow)}</p>` : ""}${head && head !== brand ? `<h2>${own ? esc(head) : hl(head, copy.mark)}</h2>` : ""}${lead ? `<p class="nx-lead">${esc(lead)}</p>` : ""}${ctas ? `<div class="nx-cta">${ctas}</div>` : ""}${copy.seals.length ? `<ul class="nx-seals">${copy.seals.map((t) => `<li><svg class="nx-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>${esc(t)}</li>`).join("")}</ul>` : ""}</div>${cover ? "" : stageOf(req, all, null)}${copy.pillars.length ? `<ul class="nx-hero-points">${copy.pillars.slice(0, 4).map((p) => `<li>${ico(model.modules.find((m) => m.entity.slug === p.entity)?.entity.label ?? p.tag)}<div><b>${esc(p.tag)}</b><small>${esc(p.short)}</small></div></li>`).join("")}</ul>` : ""}</main>${cover ? stageOf(req, all, cover) : ""}${composition.sections.map((key) => sections[key]).join("")}${faq}${end}<footer class="nx-public-footer"><p>© <span data-nx-brand>${esc(brand)}</span></p>${pub.length > 1 ? `<nav aria-label="Rodapé">${publicLinks}</nav>` : ""}</footer></div></section>`;
}

function publicScreen(s: Screen, brand: string, req: Requirements, all: Screen[], def: boolean, cover: string | null, prompt: string, generated?: CommercialCopy, presentation?: SavedPresentation): string {
  if (s.kind === "presentation" && s.id !== "planos" && s.path !== "/planos") return commercialScreen(s, brand, req, all, def, cover, prompt, generated, presentation);
  const pub = all.filter((x) => x.access === "public" && x.kind !== "auth"), auth = all.find((x) => x.kind === "auth"), ws = all.filter((x) => x.access === "authenticated" && !["auth", "form", "detail"].includes(x.kind));
  const facts = s.blocks.filter((b) => b.source === "user_prompt");
  const h1 = facts.find((b) => b.kind === "heading")?.text ?? brand, lead = facts.find((b) => b.kind === "paragraph")?.text;
  const items = facts.filter((b) => b.kind === "list_item");
  const ctas = s.actions.map((a, i) => nav(a, i === 0)).join("") || (auth ? `<a class="nx-btn nx-btn-primary" href="#s-${auth.id}" data-nx-signup>Criar minha conta</a><a class="nx-btn nx-btn-ghost" href="#s-${auth.id}">Acessar sistema</a>` : "");
  const frame = stageOf(req, all, null);
  return `<section id="s-${s.id}" class="nx-screen nx-pub"${def ? " data-default" : ""}><div class="nx-wrap"><header class="nx-top"><a class="nx-brand" href="#s-${pub[0]?.id ?? s.id}"><span class="nx-mark">${esc(brand.trim().charAt(0).toUpperCase())}</span>${esc(brand)}</a>${pub.length > 1 ? `<nav aria-label="Páginas">${pub.map((x) => `<a href="#s-${x.id}"${x.id === s.id ? ' aria-current="page"' : ""}>${esc(x.label)}</a>`).join("")}</nav>` : ""}${auth ? `<a class="nx-btn" href="#s-${auth.id}">${esc(auth.label)}</a>` : ""}</header>
<main class="nx-hero${cover ? " nx-cover" : ""}">${cover ? `<img src="${esc(cover)}" alt="" fetchpriority="high">` : ""}<div><p class="nx-eyebrow">${esc(s.label)}</p><h1>${esc(h1)}</h1>${lead ? `<p class="nx-lead">${esc(lead)}</p>` : ""}${ctas ? `<div class="nx-cta">${ctas}</div>` : ""}</div>${cover ? "" : frame}</main>
${s.id !== "planos" && req.entities.length ? `<section class="nx-product-section" aria-labelledby="${s.id}-resources"><h2 id="${s.id}-resources">${esc(brand)} · Recursos</h2><ul class="nx-feats">${req.entities.map((en) => `<li class="nx-feat">${ico(en.label)}<h3>${esc(en.label)}</h3><ul class="nx-product-fields">${en.fields.filter((f) => f.type !== "calc").map((f) => `<li>${esc(f.label)}</li>`).join("")}</ul>${en.fields.filter((f) => f.options?.length).map((f) => `<p>${esc(f.label)}: ${esc(f.options?.join(" → "))}</p>`).join("")}<a class="nx-btn nx-btn-ghost" href="#s-${ws.find((x) => x.entity === en.slug || x.entity === en.label)?.id ?? auth?.id ?? s.id}">${esc(en.label)} →</a></li>`).join("")}</ul></section>` : ""}
${items.length ? `<section class="nx-product-section"><ul class="nx-feats">${items.map((b) => `<li class="nx-feat">${ico(b.text)}<span>${esc(b.text)}</span></li>`).join("")}</ul></section>` : ""}<footer class="nx-foot">© ${esc(brand)}</footer></div></section>`;
}

function authScreen(s: Screen, brand: string, all: Screen[], def: boolean, cover: string | null, home: string | null = null): string {
  // Tela escolhida pelo dono para abrir após entrar; senão o painel; senão a primeira área privada.
  const open = all.filter((x) => !x.audience); // quem entra nunca cai numa tela exclusiva do dono
  const next = open.find((x) => x.id === home && x.access === "authenticated" && !["auth", "form", "detail"].includes(x.kind)) ?? open.find((x) => x.kind === "dashboard") ?? open.find((x) => x.access === "authenticated" && x.kind !== "auth");
  const head = s.blocks.find((b) => b.kind === "heading")?.text ?? s.label, sub = s.blocks.find((b) => b.kind === "paragraph")?.text;
  return `<section id="s-${s.id}" class="nx-screen"${def ? " data-default" : ""}><div class="nx-auth${cover ? " nx-auth-split" : ""}">${cover ? `<aside class="nx-auth-scene"><img src="${esc(cover)}" alt=""><h2>${esc(brand)}</h2><ul>${all.filter((x) => x.kind === "list").map((x) => `<li>${esc(x.label)}</li>`).join("")}</ul></aside>` : ""}<form class="nx-panel" data-nx-auth novalidate><a class="nx-brand" href="#s-${all.find((x) => x.access === "public")?.id ?? s.id}"><span class="nx-mark">${esc(brand.trim().charAt(0).toUpperCase())}</span>${esc(brand)}</a><h1>${esc(head)}</h1>${sub ? `<p class="nx-sub">${esc(sub)}</p>` : ""}<div class="nx-auth-tabs" role="group" aria-label="Acesso"><button class="nx-btn" type="button" data-nx-mode="signup" aria-pressed="true">Criar conta</button><button class="nx-btn" type="button" data-nx-mode="login" aria-pressed="false">Entrar</button></div><div class="nx-f" data-nx-up><label for="a-${s.id}-n">Nome</label><input id="a-${s.id}-n" name="n" autocomplete="name" aria-describedby="a-${s.id}-n-e"><small class="nx-err" id="a-${s.id}-n-e" role="alert" hidden></small></div><div class="nx-f"><label for="a-${s.id}-e">E-mail</label><input id="a-${s.id}-e" name="e" type="email" autocomplete="email" required aria-describedby="a-${s.id}-e-e"><small class="nx-err" id="a-${s.id}-e-e" role="alert" hidden></small></div><div class="nx-f"><label for="a-${s.id}-p">Senha</label><input id="a-${s.id}-p" name="pw" type="password" autocomplete="new-password" required aria-describedby="a-${s.id}-p-e"><small class="nx-err" id="a-${s.id}-p-e" role="alert" hidden></small></div>${next ? `<a class="nx-btn nx-btn-primary" href="#s-${next.id}" data-nx-login>Criar conta e entrar</a>` : `<button class="nx-btn nx-btn-primary" type="button" data-nx-login>Criar conta e entrar</button>`}${all.some(isClientRecords) ? `<p class="nx-sub">Neste app, o dono pode consultar os registros dos clientes, sem alterá-los.</p>` : ""}<p class="nx-amsg" data-nx-amsg role="status" aria-live="polite" hidden></p></form></div></section>`;
}

/** Tela nativa do dono: quem tem conta no app (nome, e-mail, papel, data) — nunca o conteúdo das contas. */
const isAccounts = (s: Screen) => s.audience === "owner" && s.kind === "settings" && s.id.startsWith("nx-accounts");
const ACCOUNTS_BODY = `<section class="nx-panel" data-nx-accounts><p class="nx-sub">Quem criou conta neste app. O conteúdo de cada conta é privado e não aparece aqui.</p><div data-nx-accounts-list role="status" aria-live="polite"></div></section>`;
const isClientRecords = (s: Screen) => s.audience === "owner" && s.kind === "settings" && s.id.startsWith("nx-client-records");
const CLIENT_RECORDS_BODY = `<section class="nx-panel" data-nx-client-records><div data-nx-client-records-list role="status" aria-live="polite"></div></section>`;

function workspaceScreen(s: Screen, brand: string, req: Requirements, all: Screen[], def: boolean, warnings: string[] = [], auto: Record<string, string[]> = {}): string {
  const ws = all.filter((x) => x.access === "authenticated" && x.kind !== "auth" && x.kind !== "form" && x.kind !== "detail");
  // An icon-only rail must never show two identical icons for different screens.
  const used = new Set<string>(), icons = ws.map((x) => { const first = iconForLabel(x.label), n = used.has(first) ? ["grid", "layers", "file", "tag", "star", "box", "book", "clock"].find((v) => !used.has(v)) ?? first : first; used.add(n); return n; });
  const e = entityOf(req, s), form = e && s.kind === "list" ? all.find((x) => x.kind === "form" && entityOf(req, x) === e) : undefined;
  const inline = hasInlineCreation(s);
  const acts = inline ? "" : s.actions.map((a, i) => a.kind === "navigate" ? nav(a, i === 0) : a.kind === "create" && form ? `<a class="nx-btn nx-btn-primary" href="#s-${form.id}">${esc(a.label)}</a>` : "").join("")
    || (form ? `<a class="nx-btn nx-btn-primary" href="#s-${form.id}">${esc(form.label)}</a>` : "");
  return `<section id="s-${s.id}" class="nx-screen nx-ws nx-enterprise${ws.length <= 4 ? " nx-compact-nav" : ""}"${def ? " data-default" : ""}${s.audience ? ' data-nx-aud="owner"' : ""}><aside class="nx-side"><span class="nx-brand" title="${esc(brand)}"><span class="nx-mark">${esc(brand.trim().charAt(0).toUpperCase())}</span><span>${esc(brand)}</span></span><nav aria-label="Telas">${ws.map((x, i) => `<a class="nx-nav" href="#s-${x.id}" title="${esc(x.label)}" aria-label="${esc(x.label)}"${x.audience ? ' data-nx-aud="owner"' : ""}${x.id === s.id || (["form", "detail"].includes(s.kind) && e && entityOf(req, x) === e && x.kind === "list") ? ' aria-current="page"' : ""}>${svgIcon(icons[i] ?? "layers")}<span>${esc(x.label)}</span></a>`).join("")}</nav></aside>
<div class="nx-main"><header class="nx-topbar"><div class="nx-topbar-title"><h1>${esc(s.label)}</h1>${e && s.kind === "list" ? `<small class="nx-count" data-nx-count>0 registros</small>` : ""}</div>${acts ? `<div class="nx-acts">${acts}</div>` : ""}<div class="nx-acct"><small class="nx-sync" data-nx-sync role="status" aria-live="polite"></small><button class="nx-who" type="button" data-nx-who title="Minha conta" hidden></button><button class="nx-btn nx-btn-ghost nx-btn-sm" type="button" data-nx-logout hidden>Sair</button></div></header>${warnings.length ? `<details class="nx-sub" data-nx-limitations><summary>Recursos não ativados (${warnings.length})</summary><ul>${warnings.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></details>` : ""}${e && s.kind === "list" && auto[e.slug]?.length ? `<p class="nx-auto"><strong>Automático na conta conectada:</strong> ${esc((auto[e.slug] ?? []).join("; "))}.</p>` : ""}${e && s.kind === "list" && auto[`rule:${e.slug}`]?.length ? `<p class="nx-auto"><strong>Regras deste cadastro:</strong> ${esc((auto[`rule:${e.slug}`] ?? []).join("; "))}.</p>` : ""}<div class="nx-workarea">${isAccounts(s) ? ACCOUNTS_BODY : isClientRecords(s) ? CLIENT_RECORDS_BODY : body(s, req, all)}</div></div></section>`;
}

/** Compila o app inteiro a partir do contrato. Contrato inválido → null (nunca desenha referência quebrada). */
export const appKey = (brand: string) => (brand || "app").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
/** Tokens do pedido com sobreposições salvas no app (nicho/cor/tema escolhidos depois, pelo chat). */
export function resolveTokens(prompt: string, o: CompileInput["tokens"] = {}): VisualTokens {
  const base = visualTokens(prompt), n = o.niche && NICHE[o.niche] ? { ...NICHE[o.niche], niche: o.niche } : {};
  const out: VisualTokens = { ...base, ...n, primary: o.primary ?? base.primary, mode: o.mode ?? base.mode, density: o.density ?? base.density };
  if (out.mode !== base.mode) delete out.background; // a theme chosen later in the chat outranks the background written at creation
  return out;
}
export type CompileInput = { synthesis?: UniversalSynthesis; brand: string; prompt: string; plan: SemanticPlan; commercialCopy?: CommercialCopy; presentation?: SavedPresentation; key?: string; cover?: string | null; home?: string | null; tokens?: { niche?: SaasNiche; primary?: string; mode?: ThemeMode; density?: VisualTokens["density"] } };
/** Only an existing image asset is displayed; rejected URLs leave the native appearance intact. */
export function safeCover(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  if (/^\/api\/public\/site-image\?path=[a-zA-Z0-9%_.-]+$/.test(value)) return value;
  try { const u = new URL(value); return u.protocol === "https:" && !u.username && !u.password ? u.href : null; } catch { return null; }
}
export function compileSemanticApp(input: CompileInput): string | null {
  const parsed = semanticSchema.safeParse(input.plan.semantic);
  const req = { ...input.plan.requirements, entities: input.plan.requirements.entities.map((e) => ({ ...e, view: inferAnatomy(e).view })) };
  if (!parsed.success || validateSemantic(parsed.data, req, input.prompt).length) return null;
  const brand = input.brand.trim().slice(0, 60) || "App", screens = completeWorkspaceScreens(parsed.data.screens, req, input.prompt);
  // Todo cadastro ganha tela de inclusão derivada dos próprios campos quando o contrato não declarou uma.
  for (const list of parsed.data.screens.filter((s) => s.kind === "list")) {
    const e = entityOf(req, list);
    if (!e || screens.some((s) => s.kind === "form" && entityOf(req, s) === e)) continue;
    screens.push({ id: `${list.id.slice(0, 33)}-novo`, path: `${list.path === "/" ? "" : list.path}/novo`, label: `Cadastrar ${e.singular.toLowerCase()}`, purpose: e.label, kind: "form", access: "authenticated", entity: e.slug, fields: [], blocks: [], actions: [], ...(list.composition ? { composition: { version: "nexora.composition.v1" as const, topology: `Cadastro de ${e.label}`, density: list.composition.density, zones: [
      { id: "root", parent: null, layout: "flow" as const, columns: 1, span: 1, content: "container" as const },
      { id: "fields", parent: "root", layout: "grid" as const, columns: 2, span: 1, content: "records" as const },
    ], metrics: [], facets: [], inspector: null } } : {}) });
  }
  // Toda área privada precisa de uma entrada real quando a ponte de banco estiver ativa.
  if (screens.some((s) => s.access === "authenticated") && !screens.some((s) => s.kind === "auth")) {
    let id = "nx-access";
    while (screens.some((s) => s.id === id || s.path === "/" + id)) id += "-a";
    screens.push({ id, path: "/" + id, label: "Entrar", purpose: "Entrar", kind: "auth", access: "public", entity: null, fields: [], blocks: [], actions: [] });
  }
  // Papéis: telas que o pedido reserva ao dono (e seus formulários) + a lista de contas, sempre só do dono.
  const reserved = ownerOnlyScreens(screens, input.prompt);
  for (const s of screens) {
    const e = entityOf(req, s);
    if (reserved.has(s.id) || (e && ["form", "detail"].includes(s.kind) && screens.some((x) => x.kind === "list" && reserved.has(x.id) && entityOf(req, x) === e))) s.audience = "owner";
  }
  if (screens.some((s) => s.kind === "auth")) {
    let id = "nx-accounts";
    while (screens.some((s) => s.id === id || s.path === "/" + id)) id += "-a";
    const label = screens.some((s) => s.label.trim().toLowerCase() === "contas") ? "Contas de acesso" : "Contas";
    screens.push({ id, path: "/" + id, label, purpose: "Contas do app", kind: "settings", access: "authenticated", entity: null, fields: [], blocks: [], actions: [], audience: "owner" });
    if (ownerMayReadClients(input.prompt)) {
      let rid = "nx-client-records";
      while (screens.some((s) => s.id === rid || s.path === "/" + rid)) rid += "-a";
      screens.push({ id: rid, path: "/" + rid, label: "Registros dos clientes", purpose: "Consulta dos registros dos clientes", kind: "settings", access: "authenticated", entity: null, fields: [], blocks: [], actions: [], audience: "owner" });
    }
  }
  const t = resolveTokens(input.prompt, input.tokens), { palette, css, fonts } = compileVisualCss(t);
  const defaultScreen = screens.find((s) => s.access === "public" && s.kind === "presentation" && s.id !== "planos") ?? screens.find((s) => s.kind === "auth") ?? screens[0];
  if (!defaultScreen) return null;
  const def = defaultScreen.id, cover = safeCover(input.cover);
  const generated = input.commercialCopy ? validateCommercialCopy(input.commercialCopy, input.prompt, req, screens) ?? undefined : undefined;
  const rawSeed = input.presentation?.seed, savedSeed = typeof rawSeed === "number" && Number.isSafeInteger(rawSeed) && rawSeed >= 0 ? rawSeed : undefined;
  const presentation: SavedPresentation = { direction: presentationComposition(input.prompt, req, screens, input.presentation?.direction ?? generated?.direction).direction, blocks: input.presentation?.blocks ?? presentationCopy(input.prompt), seed: savedSeed ?? lightSeed(input.prompt) };
  const description = defaultScreen.blocks.find((b) => b.kind === "paragraph" && b.source === "user_prompt")?.text ?? presentation.blocks.find((b) => b.kind === "paragraph")?.text ?? generated?.lead ?? brand;
  const warnings = planningWarnings(parsed.data);
  const auto = effectNotes(parsed.data.business, req);
  for (const [slug, notes] of Object.entries(guardNotes(parsed.data.business, req))) auto[`rule:${slug}`] = notes;
  const html = screens.map((s) => s.kind === "auth" ? authScreen(s, brand, screens, s.id === def, cover, input.home ?? null) : s.access === "public" ? publicScreen(s, brand, req, screens, s.id === def, cover, input.prompt, generated, presentation) : workspaceScreen(s, brand, req, screens, s.id === def, warnings, auto)).join("\n");
  // A contract whose business references cannot be resolved is never drawn.
  let business: ReturnType<typeof businessBindings>;
  try { business = businessBindings(parsed.data.business, req); } catch { return null; }
  const data = JSON.stringify({ software: softwareManifest(input.plan), kind: "saas", compiler: VISUAL_VERSION, key: input.key ?? appKey(brand), brand, cover, lead: "", items: [], presentation, ...(generated ? { commercialCopy: generated } : {}), business, views: screens.map((s) => [s.id, s.label]), ent: req.entities.map((e) => ({ ...e, anatomy: inferAnatomy(e) })), routes: req.routes, dash: req.dash ?? [], tables: req.tables ?? null, home: input.home ?? null, semantic: parsed.data, runtimeScreens: screens.map(({ id, kind, access, path, label, audience }) => ({ id, kind, access, path, label, ...(audience ? { aud: audience } : {}) })), tokens: { niche: t.niche, mode: t.mode, primary: t.primary, density: t.density } }).replace(/</g, "\\u003c");
  const compiled = `<!doctype html><html lang="pt-BR" data-app="saas" data-compiler="${VISUAL_VERSION}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(brand)}</title><meta name="description" content="${esc(description)}"><meta property="og:title" content="${esc(brand)}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image">${cover?.startsWith("https://") ? `<meta property="og:image" content="${esc(cover)}"><meta name="twitter:image" content="${esc(cover)}">` : ""}${fonts}<style id="${PALETTE_STYLE_ID}">${palette}</style><style id="${LAYOUT_STYLE_ID}">${LAYOUT_CSS}</style><style id="nx-visual">${css}</style></head><body>${html}<div class="nx-toast" role="status" aria-live="polite" data-nx-toast hidden></div><script type="application/json" id="nx-data">${data}</script><script id="nx-runtime">${SAAS_RUNTIME}</script></body></html>`;
  return input.synthesis ? applySaasSynthesis(compiled, input.synthesis, input.plan, brand, input.prompt) : compiled;
}

/** Auditoria do resultado: telas presentes, links internos válidos, só o runtime nativo íntegro como script, sem estilo/evento inline, contraste da paleta. */
export function auditCompiledApp(html: string, plan: SemanticPlan, prompt: string, tokens?: CompileInput["tokens"]): string[] {
  const bridge = auditSaasSynthesis(html, plan, prompt), issues: string[] = [...bridge.issues];
  for (const s of plan.semantic.screens) if (!html.includes(`id="s-${s.id}"`)) issues.push(`Tela ausente: ${s.id}`);
  for (const s of plan.semantic.screens) if (!bridge.screens.has(s.id) && s.composition && s.access === "authenticated" && s.kind !== "auth") {
    const at = html.indexOf(`id="s-${s.id}"`), next = html.indexOf('<section id="s-', at + 1);
    const screenHtml = html.slice(at, next < 0 ? html.indexOf('<script type="application/json"', at) : next);
    for (const z of s.composition.zones) if (!screenHtml.includes(`data-nx-zone="${z.id}"`)) issues.push(`Zona ausente: ${s.id}.${z.id}`);
    if (s.composition.metrics.length && !screenHtml.includes("data-nx-metric=")) issues.push(`Indicador não conectado: ${s.id}`);
    if (s.composition.facets.length && !screenHtml.includes("data-nx-facet=")) issues.push(`Filtro não conectado: ${s.id}`);
    if (s.composition.inspector && !screenHtml.includes("data-nx-inspector=")) issues.push(`Ficha não conectada: ${s.id}`);
  }
  for (const [, id] of html.matchAll(/href="#s-([^"]+)"/g)) if (!html.includes(`id="s-${id}"`)) issues.push(`Link quebrado: ${id}`);
  if (/\sstyle="|\son[a-z]+="|javascript:/i.test(html)) issues.push("Estilo inline ou script em atributo.");
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  const foreign = scripts.filter(([, a, c]) => !/id="nx-data"/.test(a ?? "") && !(/id="nx-runtime"/.test(a ?? "") && c === SAAS_RUNTIME) && !(bridge.screens.size && /id="nx-universal-synthesis"/.test(a ?? "") && c === SAAS_SYNTHESIS_RUNTIME));
  if (scripts.length !== (bridge.screens.size ? 3 : 2) || foreign.length) issues.push("Script executável não permitido.");
  const t = resolveTokens(prompt, tokens);
  issues.push(...auditPaletteContrast(buildSemanticPalette(t.primary, t.mode, t.background ? { background: t.background } : {})).map((i) => `Contraste: ${i.code}`));
  return issues;
}
