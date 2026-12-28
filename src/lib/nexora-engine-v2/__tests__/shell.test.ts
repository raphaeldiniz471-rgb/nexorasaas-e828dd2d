import { describe, it, expect } from "vitest";
import { applyShell, sanitizeShellCss } from "../shell";

const HTML = `<html><head><style>x{}</style></head><body><div class="m-app" data-app="modular"></div><nav class="m-nav"></nav><script type="application/json" id="m-data">{}</script><script>run()</script></body></html>`;
const GOOD = `:root{--ac:#ff8a00}.m-card{border-radius:22px;box-shadow:0 10px 30px rgba(0,0,0,.4);background:linear-gradient(160deg,#1b1d22,#111)}.m-btn{min-height:48px;letter-spacing:.04em;text-transform:uppercase}.m-hero{border-radius:28px;padding:24px}.m-nav{background:#0b0c0f;display:none;opacity:0}`;

describe("casca livre", () => {
  it("remove script, import e url externa", () => {
    const s = sanitizeShellCss(`@import url(https://x.com/a.css);</style><script>alert(1)</script>.m-card{background:url(https://evil.com/a.png)}`);
    expect(s).not.toMatch(/@import|evil\.com|<script|<\/style/i);
  });
  it("nunca deixa esconder a barra inferior", () => {
    const r = applyShell(HTML, GOOD);
    expect(r.applied).toBe(true);
    const shell = r.html.match(/<style id="nx-shell">([^<]*)<\/style>/)![1];
    expect(shell).not.toMatch(/\.m-nav\{[^}]*(display|opacity)/);
  });
  it("injeta SDK somente leitura e mantém o núcleo", () => {
    const r = applyShell(HTML, GOOD);
    expect(r.html).toContain("window.NexoraApp=Object.freeze");
    expect(r.html).toContain("run()");
    expect(r.html).toContain('data-shell="1"');
  });
  it("CSS inválido ou fora do contrato mantém o visual nativo", () => {
    expect(applyShell(HTML, ".x{color:red}").applied).toBe(false);
    expect(applyShell(HTML, GOOD + "{").html).toBe(HTML);
    expect(applyShell(HTML, null).html).toBe(HTML);
  });
});

describe("casca livre fase 2 (HTML)", () => {
  const LAY = `<div class="x-grid" onclick="alert(1)"><header class="x-band"><nx-slot name="top"></nx-slot></header><script>evil()</script><a href="https://evil.com">x</a><section class="x-col"><nx-slot name="list"></nx-slot><nx-slot name="list"></nx-slot><nx-slot name="hack"></nx-slot></section><img src="https://evil.com/a.png"></div>`;
  it("remove script, eventos, links, imagens e encaixes falsos/duplicados", () => {
    const r = applyShell(HTML, { css: GOOD, layout: LAY });
    expect(r.layout).toBe(true);
    const j = r.html.match(/id="nx-layout">([^<]*)<\/script>/)![1];
    const lay = JSON.parse(j) as string;
    expect(lay).not.toMatch(/onclick|evil|<script|<a|<img|hack/);
    expect(lay.match(/name="list"/g)!.length).toBe(1);
    expect(r.html).toContain('data-shell="2"');
  });
  it("layout sem lista de tarefas é descartado, CSS continua", () => {
    const r = applyShell(HTML, { css: GOOD, layout: `<div><nx-slot name="top"></nx-slot></div>` });
    expect(r.applied).toBe(true);
    expect(r.layout).toBe(false);
    expect(r.html).not.toContain("nx-layout");
  });
  it("tags desbalanceadas descartam o layout", () => {
    expect(applyShell(HTML, { css: GOOD, layout: `<div><section><nx-slot name="list"></nx-slot></div>` }).layout).toBe(false);
  });
});
