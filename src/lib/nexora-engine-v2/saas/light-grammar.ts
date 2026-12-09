/** Gramática de luz e profundidade (pura): acabamento de estúdio calculado da cor da marca e de uma semente do pedido — nunca molde, cena diferente por app. */

/** Uma lista só: o que a IA deve conferir e o que o núcleo confere no CSS pronto. */
export const DEPTH_CHECKS: { label: string; test: RegExp }[] = [
  { label: "perspectiva 3D real (perspective + rotateX/rotateY) na vitrine do produto", test: /perspective\([^)]+\)[^;}]*rotate[XY]\(/ },
  { label: "luz ambiente em gradiente radial nascida da cor da marca", test: /radial-gradient\(/ },
  { label: "borda de luz de 1px no topo das superfícies (inset)", test: /inset 0 1px 0/ },
  { label: "sombra em pelo menos duas camadas (contato + ambiente)", test: /box-shadow:[^;}]*\)[^;}]*,[^;}]*/ },
  { label: "números tabulares nos indicadores", test: /tabular-nums/ },
];

/** Dimensões de acabamento ausentes num CSS (vazio = aprovado). */
export function depthAudit(css: string): string[] {
  return DEPTH_CHECKS.filter((c) => !c.test.test(css)).map((c) => c.label);
}

/** Semente estável do pedido (FNV-1a). */
export function lightSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export type LightScene = { side: "left" | "right"; x: number; tiltX: number; tiltY: number; perspective: number; sheen: number };

/** Cena de luz do app: de que lado vem a luz, quanto a vitrine inclina e de que distância é vista. */
export function lightScene(seed: number): LightScene {
  const side = seed & 1 ? "right" : "left", pick = (shift: number, span: number) => (seed >>> shift) % span;
  const mag = 5 + pick(1, 7); // 5–11°
  return {
    side,
    x: side === "right" ? 78 + pick(5, 15) : 8 + pick(5, 15),
    tiltX: 3 + pick(9, 6), // 3–8°
    tiltY: side === "right" ? -mag : mag, // a tela vira para a luz
    perspective: 1100 + pick(13, 7) * 100, // 1100–1700px
    sheen: side === "right" ? 205 + pick(17, 41) : 115 + pick(17, 41),
  };
}

/** Camada final do CSS compilado: só tokens já existentes (--nx-primary, --glow, --sh-*), nenhuma cor fixa. */
export function lightGrammarCss(seed: number): string {
  const s = lightScene(seed), cast = -s.tiltY * 3;
  const brand = (pct: number) => `color-mix(in oklab,var(--nx-primary) ${pct}%,transparent)`;
  return `
:root{--lg-x:${s.x}%;--lg-rim:rgb(255 255 255/.09);--lg-lift:var(--sh-1),0 18px 40px -28px ${brand(55)}}
.nx-pub{background-image:radial-gradient(64rem 30rem at var(--lg-x) -8rem,var(--glow),transparent 70%),radial-gradient(40rem 24rem at calc(100% - var(--lg-x)) 60%,${brand(6)},transparent 72%);background-repeat:no-repeat}
.nx-main{background-image:radial-gradient(56rem 26rem at var(--lg-x) -10rem,var(--glow),transparent 70%);background-repeat:no-repeat}
.nx-panel,.nx-card,.nx-feat{box-shadow:inset 0 1px 0 var(--lg-rim),var(--lg-lift)}
.nx-card,.nx-feat{transition:transform .2s,box-shadow .2s}.nx-card:hover,.nx-feat:hover{transform:translateY(-2px);box-shadow:inset 0 1px 0 var(--lg-rim),var(--sh-2),0 0 0 1px ${brand(22)}}
[data-nx-metric],.nx-kpi strong,.nx-kpi b{font-variant-numeric:tabular-nums}
.nx-spark{height:auto;overflow:visible;filter:drop-shadow(0 0 6px ${brand(60)})}.nx-spark:empty{display:none}.nx-spark circle,.nx-area circle{fill:var(--nx-primary);stroke:var(--nx-surface);stroke-width:1.5}
.nx-delta{justify-self:start;padding:2px 9px;border-radius:999px;font:600 var(--fs-m2)/1.5 var(--f-body);font-variant-numeric:tabular-nums;color:var(--nx-success,var(--nx-primary));background:color-mix(in oklab,var(--nx-success,var(--nx-primary)) 14%,transparent);box-shadow:inset 0 0 0 1px color-mix(in oklab,var(--nx-success,var(--nx-primary)) 32%,transparent)}.nx-delta[data-dir="down"]{color:var(--nx-danger);background:color-mix(in oklab,var(--nx-danger) 14%,transparent);box-shadow:inset 0 0 0 1px color-mix(in oklab,var(--nx-danger) 32%,transparent)}.nx-delta[hidden],.nx-area[hidden]{display:none}
.nx-area{display:grid;gap:var(--sp-4);padding:var(--sp-5)}.nx-area header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:var(--sp-2) var(--sp-4)}.nx-area h2{font-size:var(--fs-2)}.nx-area small{color:var(--nx-text-muted);font-size:var(--fs-m2);font-variant-numeric:tabular-nums}
.nx-area svg{display:block;width:100%;height:auto;max-height:260px;overflow:visible;color:var(--nx-primary);filter:drop-shadow(0 0 10px ${brand(55)})}.nx-area polyline{fill:none;stroke:currentColor;stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round}.nx-area-grid{stroke:var(--nx-border);stroke-width:1;stroke-dasharray:3 7}
.nx-pub .nx-frame{position:relative;box-shadow:inset 0 1px 0 var(--lg-rim),var(--sh-2),${cast}px 48px 80px -40px ${brand(45)}}
.nx-pub .nx-frame::after{content:"";position:absolute;inset:0;pointer-events:none;border-radius:inherit;background:linear-gradient(${s.sheen}deg,rgb(255 255 255/.1),transparent 38%)}
@media(min-width:861px){.nx-pub .nx-frame{max-width:880px;margin-inline:${s.side === "right" ? "auto 0" : "0 auto"};transform:perspective(${s.perspective}px) rotateX(${s.tiltX}deg) rotateY(${s.tiltY}deg);transform-origin:${s.side === "right" ? "right" : "left"} center;transition:transform .5s cubic-bezier(.2,.7,.2,1)}.nx-pub .nx-frame:hover{transform:perspective(${s.perspective}px) rotateX(0deg) rotateY(0deg)}}`;
}
