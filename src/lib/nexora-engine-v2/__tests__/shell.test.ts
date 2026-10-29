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
