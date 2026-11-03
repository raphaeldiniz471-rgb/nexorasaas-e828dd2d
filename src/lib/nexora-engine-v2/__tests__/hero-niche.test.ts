import { describe, it, expect } from "vitest";
import { heroNicheTag } from "../images.server";
import { applyTabsShell } from "../shell";
import { runEngineV2 } from "../index";

describe("capa instantânea e topo blindado", () => {
  it("barbearia e hospital viram nicho do acervo", () => {
    expect(heroNicheTag('App da "Barbearia Don Corleone"')).toBe("barbearia");
    expect(heroNicheTag("Aplicativo do Hospital Lumina")).toBe("hospital");
  });
  it("topo não vira cartão extra mesmo com CSS da IA", () => {
    const r = runEngineV2({ prompt: 'App "Barbearia X".\n1. Aba "Início":\n - Cortes modernos\n2. Aba "Serviços":\n - Corte - R$ 50,00' });
    if (!r.ok) throw new Error("motor falhou");
    expect(applyTabsShell(r.html, { css: "header{background:#000;border-radius:20px}" }, [".c"]).html).toContain('id="nx-head-lock"');
  });
});
