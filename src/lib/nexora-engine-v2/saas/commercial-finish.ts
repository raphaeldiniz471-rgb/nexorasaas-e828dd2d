/** Public-only editorial finish. Content attributes drive emphasis; no theme presets or execution hooks. */
export const COMMERCIAL_FINISH_CSS = `
.nx-commercial{--nx-public-line:color-mix(in oklab,var(--nx-primary) 22%,var(--nx-border));--nx-public-glass:color-mix(in oklab,var(--nx-surface-elevated) 92%,transparent);--nx-public-shadow:var(--sh-1),0 30px 64px -42px color-mix(in oklab,var(--nx-text) 28%,transparent);background-image:linear-gradient(150deg,var(--glow),transparent 38%)}
.nx-commercial::before{background-size:88px 88px;opacity:.18;mask-image:linear-gradient(black,transparent 80%)}
.nx-commercial .nx-top{min-height:76px;border-bottom-color:var(--nx-public-line)}
.nx-commercial .nx-top .nx-brand{max-width:70%;font-size:var(--fs-0)}
.nx-commercial .nx-hero:not(.nx-cover){grid-template-columns:minmax(0,1fr);justify-items:center;text-align:center;padding-block:var(--sp-8) var(--sp-6);gap:var(--sp-6)}
.nx-commercial .nx-hero-copy{width:100%;min-width:0}
.nx-commercial .nx-has-head h1{font-size:var(--fs-3);letter-spacing:0;margin:0}
.nx-commercial .nx-has-head h2{font-size:calc(var(--fs-6) * 1.12);line-height:1.08;letter-spacing:0;max-width:22ch;margin:var(--sp-5) auto 0;text-wrap:balance}
.nx-commercial .nx-hero .nx-eyebrow{letter-spacing:0;font-size:var(--fs-m2);margin-top:var(--sp-4)}
.nx-commercial .nx-hero:not(.nx-cover) .nx-lead{margin-inline:auto;max-width:58ch;font-size:var(--fs-1)}
.nx-commercial .nx-hero:not(.nx-cover) .nx-cta{justify-content:center}
.nx-commercial .nx-hero-points{display:flex;flex-wrap:wrap;justify-content:center;gap:var(--sp-4) var(--sp-6);width:100%;padding:var(--sp-5) 0 0;border:0;border-top:1px solid var(--nx-public-line);border-radius:0;background:none;box-shadow:none;backdrop-filter:none;text-align:left}
.nx-commercial .nx-hero-points li{flex:0 1 240px;grid-template-columns:34px minmax(0,1fr);gap:var(--sp-3);padding:0}
.nx-commercial .nx-hero-points li+li{border:0}
.nx-commercial .nx-hero-points .nx-ico{width:34px;height:34px;border-radius:8px}
.nx-commercial .nx-hero-points b{font-size:var(--fs-m1);letter-spacing:0}
.nx-commercial .nx-hero-points small{font-size:var(--fs-m2)}
.nx-commercial .nx-cover .nx-has-head h2{margin-left:0;max-width:20ch}
.nx-commercial .nx-product-section{position:relative;padding-block:var(--sp-8);border-top:1px solid var(--nx-public-line)}
.nx-commercial .nx-product-section>header{display:grid;grid-template-columns:minmax(0,1fr);max-width:72ch;gap:var(--sp-3);margin-bottom:var(--sp-6)}
.nx-commercial .nx-product-section h2,.nx-commercial .nx-public-close h2{font-size:var(--fs-4);line-height:1.15;letter-spacing:0;margin:0;max-width:30ch;text-wrap:balance}
.nx-commercial .nx-product-section .nx-eyebrow,.nx-commercial .nx-module-tag{letter-spacing:0}
.nx-commercial .nx-modules{grid-template-columns:repeat(12,minmax(0,1fr));gap:var(--sp-5)}
.nx-commercial .nx-module:last-child:nth-child(even){grid-column:1/-1}
.nx-commercial .nx-module{grid-column:span 6;display:grid;grid-template-columns:minmax(0,1fr);gap:var(--sp-6);padding:var(--sp-6);border-radius:8px;border-color:var(--nx-public-line);background:linear-gradient(155deg,var(--nx-public-glass),var(--nx-surface));box-shadow:inset 0 1px 0 var(--lg-rim),var(--nx-public-shadow)}
.nx-commercial .nx-module::before{background:linear-gradient(125deg,var(--glow),transparent 55%);opacity:.45}
.nx-commercial .nx-module[data-prominent]{grid-column:1/-1;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr);align-items:center;gap:var(--sp-7);padding:var(--sp-7)}
.nx-commercial .nx-module-copy h3{font-size:var(--fs-2);letter-spacing:0;line-height:1.25}
.nx-commercial .nx-module[data-prominent] h3{font-size:var(--fs-3)}
.nx-commercial .nx-module-copy p{font-size:var(--fs-m1);line-height:1.75}
.nx-commercial .nx-module-copy .nx-ico{border-radius:8px;box-shadow:inset 0 1px 0 var(--lg-rim),var(--sh-1)}
.nx-commercial .nx-module-view{padding:var(--sp-4) 0 0;border:0;border-top:1px solid var(--nx-public-line);border-radius:0;background:none;box-shadow:none;gap:var(--sp-4)}
.nx-commercial .nx-module-view figcaption{align-items:baseline;flex-wrap:wrap;font-size:var(--fs-m2)}
.nx-commercial .nx-module-view figcaption small{font-size:inherit}
.nx-commercial .nx-module-view .nx-frame-rows{border:0;border-radius:0;background:var(--nx-public-glass)}
.nx-commercial .nx-module-view .nx-frame-rows div{padding:var(--sp-3);gap:var(--sp-3)}
.nx-commercial .nx-module-view .nx-frame-rows div:first-child{background:var(--glow);font-weight:600}
.nx-commercial .nx-module-view .nx-frame-rows div:nth-child(odd):not(:first-child){background:color-mix(in oklab,var(--nx-surface) 60%,transparent)}
.nx-commercial .nx-module-view .nx-preview-stages li{border-radius:4px;border-color:var(--nx-public-line);background:var(--nx-public-glass);box-shadow:var(--sh-1)}
.nx-commercial .nx-public-cell[data-type="status"]{justify-self:start;padding:2px 6px;border-radius:4px;border:1px solid var(--nx-public-line);background:var(--glow);max-width:100%}
.nx-commercial .nx-public-cell[data-type="money"],.nx-commercial .nx-public-cell[data-type="number"]{font-variant-numeric:tabular-nums;font-weight:600}
.nx-commercial .nx-public-flow{gap:var(--sp-6)}
.nx-commercial .nx-public-flow>li{position:relative;padding:var(--sp-5) 0;border:0;border-top:1px solid var(--nx-public-line);border-radius:0;background:none;box-shadow:none}
.nx-commercial .nx-public-flow>li::before{display:grid;place-items:center;width:56px;height:56px;margin-bottom:var(--sp-5);border:1px solid var(--nx-public-line);border-radius:8px;background:linear-gradient(145deg,var(--glow),var(--nx-surface-elevated));box-shadow:inset 0 1px 0 var(--lg-rim),var(--nx-public-shadow);font-size:var(--fs-2);letter-spacing:0}
.nx-commercial .nx-public-flow h3{letter-spacing:0;line-height:1.3}
.nx-commercial .nx-public-close{border-inline:0;border-radius:0;padding:var(--sp-8) 0;margin:var(--sp-6) 0;background:linear-gradient(115deg,var(--glow),transparent 70%);box-shadow:none;overflow:visible}
.nx-commercial .nx-public-footer{padding-block:var(--sp-6);border-top:1px solid var(--nx-public-line)}
.nx-commercial .nx-stage{border-radius:0;margin-block:0 var(--sp-7);background:linear-gradient(180deg,transparent,var(--glow));padding-top:var(--sp-6)}
@media(min-width:861px){.nx-commercial .nx-public-flow>li:not(:last-child)::after{content:"→";position:absolute;right:var(--sp-3);top:var(--sp-6);color:var(--nx-primary);font-size:var(--fs-2)}}
@media(max-width:860px){
.nx-commercial .nx-hero:not(.nx-cover){padding-block:var(--sp-6);gap:var(--sp-5)}
.nx-commercial .nx-has-head h2{font-size:var(--fs-3);max-width:23ch;line-height:1.12}
.nx-commercial .nx-has-head h1{font-size:var(--fs-2)}
.nx-commercial .nx-hero:not(.nx-cover) .nx-lead,.nx-commercial .nx-lead{font-size:var(--fs-0)}
.nx-commercial .nx-hero-points{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--sp-4);padding-top:var(--sp-4)}
.nx-commercial .nx-hero-points li{grid-template-columns:minmax(0,1fr);gap:var(--sp-2)}
.nx-commercial .nx-product-section{padding-block:var(--sp-6)}
.nx-commercial .nx-product-section h2,.nx-commercial .nx-public-close h2{font-size:var(--fs-3)}
.nx-commercial .nx-modules{grid-template-columns:minmax(0,1fr)}
.nx-commercial .nx-module,.nx-commercial .nx-module:last-child:nth-child(even),.nx-commercial .nx-module:first-child:nth-last-child(odd),.nx-commercial .nx-module[data-prominent]{grid-column:auto;grid-template-columns:minmax(0,1fr);padding:var(--sp-5);gap:var(--sp-5)}
.nx-commercial .nx-module[data-prominent] h3{font-size:var(--fs-2)}
.nx-commercial .nx-public-flow{grid-template-columns:minmax(0,1fr);gap:var(--sp-3)}
.nx-commercial .nx-public-flow>li{padding:var(--sp-4) 0 var(--sp-4) 68px}
.nx-commercial .nx-public-flow>li::before{position:absolute;left:0;top:var(--sp-4);width:48px;height:48px}
.nx-commercial .nx-public-close{padding:var(--sp-6) 0}
.nx-commercial .nx-stage{grid-template-columns:minmax(0,1fr) 76px;align-items:center;gap:var(--sp-3);padding:var(--sp-5) var(--sp-2) var(--sp-6)}
.nx-commercial .nx-dv-laptop{width:100%;min-width:0}
.nx-commercial .nx-dv-phone{position:relative;inset:auto;width:76px;border-radius:16px;box-shadow:0 0 0 1px var(--dv-hi),var(--sh-2)}
.nx-commercial .nx-dv-phone .nx-dv-screen{border-radius:10px;padding-top:26px}
.nx-commercial .nx-dv-phone .nx-dv-chart{height:22px}
.nx-commercial .nx-dv-phone .nx-frame-rows{display:none}
.nx-commercial .nx-stage .nx-dv-phone .nx-frame-kpis{grid-template-columns:minmax(0,1fr)}
.nx-commercial .nx-stage .nx-dv-phone .nx-frame-kpis span{white-space:nowrap;font-size:7px}
.nx-commercial .nx-stage .nx-frame-main{padding:var(--sp-2);gap:var(--sp-2)}
.nx-commercial .nx-stage .nx-frame-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--sp-1)}
.nx-commercial .nx-stage .nx-frame-kpis span{padding:var(--sp-1);font-size:8px;white-space:normal}
.nx-commercial .nx-dv-laptop .nx-frame-rows div{font-size:8px;padding:var(--sp-1);gap:var(--sp-1)}
}
.nx-commercial .nx-has-head h1{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.nx-seals{list-style:none;display:flex;flex-wrap:wrap;justify-content:center;gap:var(--sp-2) var(--sp-5);margin-top:var(--sp-5);padding:0;font-size:var(--fs-m2);color:var(--nx-text-muted)}
.nx-seals li{display:inline-flex;align-items:center;gap:6px}.nx-seals .nx-ic{width:14px;height:14px;color:var(--nx-primary)}
.nx-commercial .nx-cover .nx-seals{justify-content:flex-start}
.nx-commercial .nx-hero-split .nx-stage{margin:0;padding:var(--sp-5) 0;background:none;overflow:visible}
.nx-commercial .nx-hero-split .nx-stage::before,.nx-commercial .nx-hero-split .nx-stage::after{display:none}
.nx-commercial .nx-hero-split .nx-hero-points{grid-column:1/-1}
@media(min-width:861px){
.nx-commercial .nx-hero-split .nx-dv-laptop{width:min(100%,660px);margin-bottom:0;transform:none}
.nx-commercial .nx-hero-split .nx-dv-lid::before,.nx-commercial .nx-hero-split .nx-dv-deck::before,.nx-commercial .nx-hero-split .nx-dv-phone::before,.nx-commercial .nx-hero-split .nx-dv-keys,.nx-commercial .nx-hero-split .nx-dv-pad{display:none}
.nx-commercial .nx-hero-split .nx-dv-lid{box-shadow:0 0 0 2px var(--dv-body),inset 0 1px 0 var(--lg-rim),0 40px 80px -36px color-mix(in oklab,var(--nx-primary) 55%,transparent)}
.nx-commercial .nx-hero-split .nx-dv-deck{display:block;height:14px;margin:0 -4%;padding:0;transform:none;border-radius:2px 2px 14px 14px;background:linear-gradient(180deg,var(--dv-hi),var(--dv-body));box-shadow:inset 0 1px 0 rgb(255 255 255/.22),0 26px 34px -20px rgb(0 0 0/.5)}
.nx-commercial .nx-hero-split .nx-dv-deck::after{top:0;bottom:auto;height:6px;border-radius:0 0 8px 8px}
.nx-commercial .nx-hero-split .nx-dv-laptop::after{bottom:-26px;height:30px}
.nx-commercial .nx-hero-split .nx-stage{padding-bottom:var(--sp-8)}
.nx-commercial .nx-hero-split .nx-dv-phone{bottom:var(--sp-3);width:118px;transform:none}
.nx-commercial .nx-hero-split .nx-dv-phone::after{display:none}
.nx-commercial .nx-hero-split .nx-dv-laptop .nx-dv-chart{height:52px}
.nx-commercial .nx-hero-split .nx-dv-laptop .nx-frame-main{padding:var(--sp-3) var(--sp-4);gap:var(--sp-3)}
.nx-commercial .nx-hero-split .nx-dv-laptop .nx-frame-rows div{padding-block:7px}
}
@media(min-width:1024px){
.nx-commercial .nx-hero.nx-hero-split{grid-template-columns:minmax(0,.94fr) minmax(0,1.06fr);justify-items:stretch;text-align:left;gap:var(--sp-6) var(--sp-8);padding-block:var(--sp-8) var(--sp-7)}
.nx-commercial .nx-hero.nx-hero-split .nx-has-head h2{margin-inline:0;max-width:17ch;font-size:clamp(2.3rem,3.7vw,3.5rem)}
.nx-commercial .nx-hero.nx-hero-split .nx-lead{margin-inline:0;max-width:46ch}
.nx-commercial .nx-hero.nx-hero-split .nx-cta,.nx-commercial .nx-hero.nx-hero-split .nx-seals{justify-content:flex-start}
}
.nx-commercial{--f-em:'Instrument Serif',Georgia,'Times New Roman',serif}
.nx-commercial h2 em{font-family:var(--f-em);font-style:italic;font-weight:400;font-size:1.1em;letter-spacing:0;line-height:1;padding-inline-end:.08em}
.nx-commercial .nx-has-head h2{letter-spacing:-.02em;font-weight:700}
.nx-commercial .nx-hero .nx-eyebrow,.nx-commercial .nx-product-section .nx-eyebrow{letter-spacing:.14em;font-weight:600}
.nx-commercial .nx-brand{gap:var(--sp-3);font-weight:700}
.nx-emblem{width:40px;height:40px;border-radius:0;background:none;filter:drop-shadow(0 8px 14px color-mix(in oklab,var(--nx-primary) 38%,transparent))}
.nx-emblem svg{display:block;width:100%;height:100%}
.nx-emblem-a{stop-color:var(--nx-primary)}.nx-emblem-b{stop-color:color-mix(in oklab,var(--nx-accent2) 70%,var(--nx-primary))}
.nx-emblem-ring{fill:none;stroke:var(--nx-primary-foreground);stroke-opacity:.34;stroke-width:1.2}
.nx-emblem-glyph{fill:none;stroke:var(--nx-primary-foreground);stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round}
.nx-compare-rows{list-style:none;margin:0;padding:0;display:grid;gap:var(--sp-3)}
.nx-compare-rows>li{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:var(--sp-5)}
.nx-compare-head span{font:600 var(--fs-m2)/1.2 var(--f-body);letter-spacing:.14em;text-transform:uppercase;color:var(--nx-text-muted);padding-inline:var(--sp-5)}
.nx-compare-head>span:last-child,.nx-compare-head>span:last-child span{color:var(--nx-primary);padding:0}.nx-compare-head>span:last-child{padding-inline:var(--sp-5)}
.nx-compare-rows p{display:grid;grid-template-columns:28px minmax(0,1fr);gap:var(--sp-3);align-items:start;margin:0;padding:var(--sp-5);border:1px solid var(--nx-public-line);border-radius:8px;font-size:var(--fs-0);line-height:1.5;min-width:0;overflow-wrap:break-word}
.nx-compare-rows p .nx-ic{width:28px;height:28px;padding:6px;border-radius:999px}
.nx-compare-rows small{display:none;font:600 var(--fs-m2)/1.2 var(--f-body);letter-spacing:.14em;text-transform:uppercase;margin-bottom:var(--sp-1)}
.nx-compare-rows p[data-side="before"]{border-style:dashed;background:color-mix(in oklab,var(--nx-surface) 55%,transparent);color:var(--nx-text-muted)}
.nx-compare-rows p[data-side="before"] .nx-ic{background:color-mix(in oklab,var(--nx-text) 9%,transparent);color:var(--nx-text-muted)}
.nx-compare-rows p[data-side="after"]{border-color:color-mix(in oklab,var(--nx-primary) 48%,var(--nx-border));background:linear-gradient(140deg,var(--glow),var(--nx-public-glass));box-shadow:inset 0 1px 0 var(--lg-rim),var(--nx-public-shadow);font-weight:500}
.nx-compare-rows p[data-side="after"] .nx-ic{background:var(--nx-primary);color:var(--nx-primary-foreground)}
@media(min-width:861px){.nx-compare-rows>li:not(.nx-compare-head)::after{content:"→";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:grid;place-items:center;width:30px;height:30px;border:1px solid var(--nx-public-line);border-radius:999px;background:var(--nx-bg);color:var(--nx-primary);font-size:var(--fs-m1);line-height:1}}
@media(max-width:860px){.nx-compare-rows>li.nx-compare-head{display:none}.nx-compare-rows{gap:var(--sp-5)}.nx-compare-rows>li{grid-template-columns:minmax(0,1fr);gap:var(--sp-2)}.nx-compare-rows p{padding:var(--sp-4)}.nx-compare-rows small{display:block}.nx-compare-rows p[data-side="after"] small{color:var(--nx-primary)}}
@media(prefers-reduced-motion:reduce){.nx-commercial .nx-module:hover{transform:none}}
@media(min-width:861px){.nx-commercial .nx-module:not([data-prominent]):nth-child(4n+2),.nx-commercial .nx-module:not([data-prominent]):nth-child(4n+1){grid-column:span 7}.nx-commercial .nx-module:not([data-prominent]):nth-child(4n+3),.nx-commercial .nx-module:not([data-prominent]):nth-child(4n){grid-column:span 5}.nx-commercial .nx-module:not([data-prominent]):last-child:nth-child(even){grid-column:1/-1;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr);align-items:center;gap:var(--sp-7)}}
.nx-commercial .nx-module:not([data-prominent]){align-content:space-between}
.nx-commercial .nx-module[data-prominent]{border-color:color-mix(in oklab,var(--nx-primary) 40%,var(--nx-border))}
.nx-commercial .nx-module[data-prominent] .nx-module-view,.nx-commercial .nx-module:last-child:nth-child(even) .nx-module-view{padding:var(--sp-5);border:1px solid var(--nx-public-line);border-radius:8px;background:var(--nx-bg);box-shadow:var(--nx-public-shadow)}
.nx-commercial .nx-faq{interpolate-size:allow-keywords}
.nx-faq-list{display:grid;gap:var(--sp-3);min-width:0}
.nx-faq-list details{border:1px solid var(--nx-public-line);border-radius:8px;background:linear-gradient(155deg,var(--nx-public-glass),var(--nx-surface));transition:border-color .2s,box-shadow .2s}
.nx-faq-list details[open]{border-color:color-mix(in oklab,var(--nx-primary) 45%,var(--nx-border));box-shadow:inset 0 1px 0 var(--lg-rim),var(--nx-public-shadow)}
.nx-faq-list summary{display:grid;grid-template-columns:minmax(0,1fr) 28px;gap:var(--sp-4);align-items:center;min-height:56px;padding:var(--sp-4) var(--sp-5);font:600 var(--fs-0)/1.35 var(--f-head);cursor:pointer;list-style:none}
.nx-faq-list summary::-webkit-details-marker{display:none}
.nx-faq-list summary:focus-visible{outline:2px solid var(--nx-primary);outline-offset:2px;border-radius:8px}
.nx-faq-list summary .nx-ic{width:28px;height:28px;padding:6px;border-radius:999px;background:var(--glow);color:var(--nx-primary);transition:transform .25s,background-color .2s,color .2s}
.nx-faq-list details[open] summary .nx-ic{transform:rotate(45deg);background:var(--nx-primary);color:var(--nx-primary-foreground)}
.nx-faq-list details p{margin:0;padding:0 var(--sp-5) var(--sp-5);max-width:64ch;font-size:var(--fs-m1);line-height:1.7;color:var(--nx-text-muted)}
.nx-faq-list details::details-content{block-size:0;overflow:clip;transition:block-size .28s ease,content-visibility .28s allow-discrete}
.nx-faq-list details[open]::details-content{block-size:auto}
@media(min-width:861px){.nx-commercial .nx-hero-split .nx-dv-laptop{justify-self:start;width:min(calc(100% - 88px),660px)}.nx-commercial .nx-hero-split .nx-dv-phone{left:auto;right:0}.nx-commercial .nx-hero-split .nx-dv-lid .nx-frame-in{aspect-ratio:16/10.4}.nx-commercial .nx-module:not([data-prominent]):last-child:nth-child(even){padding:var(--sp-7)}.nx-commercial .nx-faq{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:var(--sp-8);align-items:start}.nx-commercial .nx-faq>header{position:sticky;top:var(--sp-6);margin:0}}
.nx-commercial .nx-btn .nx-ic{width:16px;height:16px}
.nx-commercial .nx-module-view .nx-frame-rows[data-cols="2"] div{grid-template-columns:repeat(2,minmax(0,1fr))}.nx-commercial .nx-module-view .nx-frame-rows[data-cols="1"] div{grid-template-columns:minmax(0,1fr)}
.nx-commercial .nx-btn-primary .nx-ic{transition:transform .2s}
.nx-commercial .nx-btn-primary:hover .nx-ic{transform:translateX(4px)}
.nx-commercial .nx-btn-primary{transition:background-color .18s,border-color .18s,box-shadow .18s,transform .18s}
.nx-commercial .nx-btn-primary:hover{transform:translateY(-1px);box-shadow:inset 0 1px 0 rgb(255 255 255/.16),0 14px 28px -14px var(--nx-primary)}
.nx-commercial .nx-btn-primary:active{transform:none}
.nx-compare-rows p{transition:transform .2s,box-shadow .2s}
.nx-compare-rows>li:hover p[data-side="after"]{transform:translateY(-2px)}
.nx-commercial .nx-hero-points li:last-child:nth-child(odd){grid-column:1/-1}
@media(max-width:860px){
.nx-commercial .nx-dv-lid .nx-frame-in{aspect-ratio:auto}
.nx-commercial .nx-dv-laptop .nx-dv-chart{height:30px}
.nx-commercial .nx-stage .nx-stage-note{grid-column:1/-1;margin-top:var(--sp-2)}
.nx-commercial .nx-stage .nx-dv-phone .nx-frame-kpis b{font-size:7px;letter-spacing:-.02em;white-space:nowrap}
.nx-commercial .nx-stage .nx-dv-phone .nx-frame-kpis span{font-size:6px;overflow:hidden;text-overflow:ellipsis}
.nx-commercial .nx-module[data-prominent] .nx-module-view,.nx-commercial .nx-module:last-child:nth-child(even) .nx-module-view{padding:var(--sp-3)}
.nx-commercial .nx-module-view .nx-frame-rows div{padding:var(--sp-3) var(--sp-2);gap:var(--sp-2)}
.nx-faq-list summary{padding:var(--sp-4)}.nx-faq-list details p{padding:0 var(--sp-4) var(--sp-4)}
}
@media(prefers-reduced-motion:no-preference){
@keyframes nx-rise{from{transform:translateY(18px)}to{transform:none}}
@keyframes nx-wipe{from{clip-path:inset(-14px 70% -14px 0)}to{clip-path:inset(-14px -14px -14px 0)}}
@keyframes nx-float{from{translate:0 0}to{translate:0 -8px}}
@keyframes nx-reveal{from{opacity:.25;transform:translateY(26px)}to{opacity:1;transform:none}}
.nx-commercial .nx-hero-copy>*{animation:nx-rise .7s cubic-bezier(.2,.7,.2,1) both}
.nx-commercial .nx-hero-copy>:nth-child(3){animation-delay:.06s}.nx-commercial .nx-hero-copy>:nth-child(4){animation-delay:.12s}.nx-commercial .nx-hero-copy>:nth-child(5){animation-delay:.18s}.nx-commercial .nx-hero-copy>:nth-child(6){animation-delay:.24s}
.nx-commercial .nx-hero-split .nx-dv-laptop{animation:nx-rise .9s .1s cubic-bezier(.2,.7,.2,1) both}
.nx-commercial .nx-stage .nx-dv-chart{animation:nx-wipe 1.5s .35s cubic-bezier(.3,.6,.2,1) both}
@media(min-width:861px){.nx-commercial .nx-hero-split .nx-dv-phone{animation:nx-float 5s ease-in-out infinite alternate}}
@supports (animation-timeline:view()){
.nx-commercial .nx-product-section>header,.nx-commercial .nx-module,.nx-commercial .nx-compare-rows>li,.nx-commercial .nx-public-flow>li,.nx-faq-list details,.nx-commercial .nx-public-close{animation:nx-reveal linear both;animation-timeline:view();animation-range:entry 0% cover 24%}
}
}
@media(prefers-reduced-motion:reduce){.nx-commercial .nx-btn-primary:hover,.nx-commercial .nx-btn-primary:hover .nx-ic,.nx-compare-rows>li:hover p[data-side="after"]{transform:none}.nx-faq-list details::details-content{transition:none}}
.nx-commercial .nx-public-metrics>ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:var(--sp-4)}
.nx-commercial .nx-public-metrics>ul>li{min-width:0;padding:var(--sp-5);border:1px solid var(--nx-public-line);border-radius:var(--r);background:var(--nx-depth)}
.nx-commercial .nx-public-metrics h3{margin-block:var(--sp-3);font-size:var(--fs-1)}
.nx-commercial .nx-hero-centered .nx-stage{width:min(100%,900px)}
@media(min-width:1024px){
.nx-commercial[data-direction="catalogue"] .nx-hero-split{grid-template-columns:minmax(0,1.06fr) minmax(0,.94fr);grid-template-areas:"preview copy" "points points"}
.nx-commercial[data-direction="catalogue"] .nx-hero-split>.nx-stage{grid-area:preview}
.nx-commercial[data-direction="catalogue"] .nx-hero-split>.nx-hero-copy{grid-area:copy}
.nx-commercial[data-direction="catalogue"] .nx-hero-split>.nx-hero-points{grid-area:points}
.nx-commercial[data-direction="catalogue"] .nx-module[data-prominent]{grid-column:span 7;grid-template-columns:minmax(0,1fr);padding:var(--sp-6)}
.nx-commercial[data-direction="catalogue"] .nx-module[data-prominent]:only-child{grid-column:1/-1;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr)}
.nx-commercial[data-direction="analytical"] .nx-hero-centered .nx-has-head h2{max-width:26ch;font-size:clamp(2.5rem,4vw,4rem)}
.nx-commercial[data-direction="analytical"] .nx-module[data-prominent]{grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr)}
}
`;
