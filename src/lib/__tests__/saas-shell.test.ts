import { describe, it, expect } from "vitest";
import { sanitizeSaasTemplates, applySaasShell } from "@/lib/nexora-engine-v2/shell";

const html = `<html><head></head><body><div class="app" data-app="saas"></div><script type="application/json" id="nx-data">{"kind":"saas"}</script></body></html>`;

describe("Casca SaaS da IA", () => {
  it("remove script e mantém só ações permitidas", () => {
    const t = sanitizeSaasTemplates({ kcard: '<div class="x-k"><script>alert(1)</script><strong>{{title}}</strong><button data-act="hack">x</button><button data-act="edit">Editar</button></div>' });
    expect(t.kcard).not.toContain("script");
    expect(t.kcard).not.toContain("hack");
    expect(t.kcard).toContain('data-act="edit"');
  });
  it("descarta cartão de plano sem botão de assinar", () => {
    expect(sanitizeSaasTemplates({ plan: "<div>{{name}} {{price}}</div>" }).plan).toBeUndefined();
  });
  it("grava os desenhos no app e trava a estrutura", () => {
    const r = applySaasShell(html, { css: null, head: '<div class="x-t">{{view}}</div>' }, []);
    expect(r.tpl).toBe(1);
    expect(r.html).toContain('"shell":{"head"');
    expect(r.html).toContain('id="nx-saas-lock"');
  });
});
