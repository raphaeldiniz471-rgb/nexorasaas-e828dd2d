/** Native art direction: bounded values from the request, never provider-generated CSS. */
import { visualDna } from "../visual-dna";
import type { Blueprint } from "../vision";

export type SiteDesign = { family: string; display: string; radius: number; editorial: boolean; glass: boolean; palette: { bg: string; fg: string } | null };
export function siteDesign(brand: string, prompt: string, reference?: Blueprint | null): SiteDesign {
  const dna = visualDna(brand, prompt);
  const explicitSans = /sem\s+serifa|sans[- ]serif|minimalista\s+(?:e\s+)?(?:t[eé]cnico|moderno)/i.test(prompt);
  const editorial = !explicitSans && /luxo|editorial|alta\s+costura|serifad|cormorant|est[eé]tica|joalher|spa\b|sofisticad/i.test(prompt);
  const family = /manrope/i.test(prompt) ? "Manrope" : /outfit/i.test(prompt) ? "Outfit" : dna.font.css.replace(/'/g, "");
  return { family, display: editorial ? "Cormorant Garamond" : family, radius: /cantos?\s+retos?|sem\s+arredond/i.test(prompt) ? 2 : dna.radius, editorial, glass: !/sem\s+(?:vidro|glassmorphism)/i.test(prompt), palette: reference && /^#[0-9a-f]{6}$/i.test(reference.palette.bg) && /^#[0-9a-f]{6}$/i.test(reference.palette.fg) ? { bg: reference.palette.bg, fg: reference.palette.fg } : null };
}
export function designFonts(d: SiteDesign): string {
  const names = [...new Set([d.family, d.display])];
  return names.map((f) => `family=${encodeURIComponent(f).replace(/%20/g, "+")}:wght@${f === "Cormorant Garamond" ? "400;500;600;700" : "400;600;700;800"}`).join("&");
}
export function designCss(d: SiteDesign): string {
  // Every value is selected from native bounded data; reference images only provide hex palette values.
  const radius = Math.max(0, Math.min(32, d.radius));
  const font = /^[A-Za-z ]{2,32}$/.test(d.family) ? d.family : "Manrope";
  const display = /^[A-Za-z ]{2,32}$/.test(d.display) ? d.display : font;
  const palette = d.palette && /^#[0-9a-f]{6}$/i.test(d.palette.bg) && /^#[0-9a-f]{6}$/i.test(d.palette.fg) ? d.palette : null;
  return `.nx-sc{font-family:"${font}",system-ui,sans-serif;--nx-site-radius:${radius}px}
.nx-sc h1,.nx-sc h2,.nx-sc h3,.nx-sc-logo{font-family:"${display}",${d.editorial ? "Georgia,serif" : "system-ui,sans-serif"}}
.nx-fs-card,.nx-sc-item,.nx-sc-media,.nx-fs-gallery figure{border-radius:var(--nx-site-radius)}
${palette ? `.nx-sc{--bg:${palette.bg};--fg:${palette.fg};--mut:color-mix(in oklab,var(--fg) 72%,var(--bg));--line:color-mix(in oklab,var(--fg) 16%,transparent)}` : ""}
${d.glass ? "" : ".nx-sc.is-dark .nx-fs-card,.nx-sc.is-dark .nx-sc-item{background:var(--card);backdrop-filter:none}"}
${d.editorial ? `.nx-sc h1{font-weight:500;font-size:clamp(2.6rem,6.4vw,5.4rem);letter-spacing:-.025em;line-height:1.02}
.nx-sc h2{font-weight:500;font-size:clamp(2rem,4vw,3.2rem)}.nx-sc-logo{font-size:1.5rem;font-weight:600}
.nx-sc.is-dark h1,.nx-sc.is-dark .nx-sc-logo{color:var(--acc);background:linear-gradient(120deg,color-mix(in oklab,var(--acc) 55%,white),color-mix(in oklab,var(--acc) 90%,white) 48%,var(--acc));background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent}
.nx-sc.is-dark .nx-fs-card,.nx-sc.is-dark .nx-sc-item{border-color:color-mix(in oklab,var(--acc) 26%,var(--line));box-shadow:0 20px 60px -40px var(--glow)}
.nx-sc.is-dark .nx-sc-hero::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(ellipse at 85% 25%,color-mix(in oklab,var(--acc) 18%,transparent),transparent 65%)}
.nx-sc.is-dark .nx-sc-btn:not(.ghost){background:linear-gradient(115deg,color-mix(in oklab,var(--acc) 82%,white),var(--acc));border:1px solid color-mix(in oklab,var(--acc) 60%,white)}` : ""}`;
}